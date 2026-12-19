import { createHmac, timingSafeEqual } from "node:crypto";
import { agents, events, secrets, trigger } from "@adi/sdk";

if (!trigger.hasPayload()) {
  console.log("[box-webhook] empty payload (manual test fire) — nothing to process");
  process.exit(0);
}

const rawBytes = await trigger.rawPayload();
const headers = await trigger.headers();

function verifyBoxSignature(
  body: Uint8Array,
  timestamp: string,
  headerSig: string | undefined,
  key: string,
): boolean {
  const sig = headerSig?.trim();
  if (!sig) return false;
  const signed = Buffer.concat([Buffer.from(body), Buffer.from(timestamp, "utf8")]);
  const expected = createHmac("sha256", key).update(signed).digest("base64");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

const primaryKeyVar = trigger.extra("primary_key_env", "BOX_WEBHOOK_PRIMARY_KEY")!;
const secondaryKeyVar = trigger.extra("secondary_key_env", "BOX_WEBHOOK_SECONDARY_KEY")!;
const primaryKey = await secrets.get(primaryKeyVar);
const secondaryKey = await secrets.get(secondaryKeyVar);

if (primaryKey || secondaryKey) {
  const deliveryTs = headers["box-delivery-timestamp"]?.trim();
  if (!deliveryTs) {
    console.error("[box-webhook] missing BOX-DELIVERY-TIMESTAMP header");
    process.exit(1);
  }
  const deliveryMs = Date.parse(deliveryTs);
  const toleranceSec = Number(trigger.extra("tolerance_seconds", "600"));
  if (
    !Number.isFinite(deliveryMs) ||
    (Number.isFinite(toleranceSec) &&
      toleranceSec > 0 &&
      Math.abs(Date.now() - deliveryMs) > toleranceSec * 1000)
  ) {
    console.error("[box-webhook] BOX-DELIVERY-TIMESTAMP invalid or outside tolerance");
    process.exit(1);
  }

  const sigPrimary = headers["box-signature-primary"];
  const sigSecondary = headers["box-signature-secondary"];
  const primaryOk = primaryKey
    ? verifyBoxSignature(rawBytes, deliveryTs, sigPrimary, primaryKey)
    : false;
  const secondaryOk = secondaryKey
    ? verifyBoxSignature(rawBytes, deliveryTs, sigSecondary, secondaryKey)
    : false;

  if (!primaryOk && !secondaryOk) {
    console.error("[box-webhook] invalid Box webhook signature");
    process.exit(1);
  }
} else {
  console.warn(
    `[box-webhook] neither ${primaryKeyVar} nor ${secondaryKeyVar} is set — skipping Box signature verification`,
  );
}

let payload: Record<string, any>;
try {
  payload = JSON.parse(new TextDecoder().decode(rawBytes));
} catch (err) {
  console.error(`[box-webhook] payload is not valid JSON: ${err}`);
  process.exit(1);
}

const rawTrigger = typeof payload.trigger === "string" ? payload.trigger.toLowerCase() : "event";
const boxTrigger = rawTrigger.replace(/[^a-z0-9._-]+/g, "_") || "event";
const source = payload.source ?? {};
const createdBy = payload.created_by ?? {};

const sourceType: string = source.type ?? "";
const sourceId: string = source.id ? String(source.id) : "";
const sourceName: string =
  source.name ?? source.item?.name ?? source.message?.slice(0, 120) ?? "(unnamed)";
const actor: string = createdBy.name ?? createdBy.login ?? "";

console.log(
  `[box-webhook] ${boxTrigger}${sourceType && sourceId ? ` ${sourceType}:${sourceId}` : ""}: ${sourceName}`,
);

const summary = {
  id: payload.id ? String(payload.id) : "",
  trigger: boxTrigger,
  ...(sourceType ? { source_type: sourceType } : {}),
  ...(sourceId ? { source_id: sourceId } : {}),
  name: sourceName,
  ...(actor ? { actor } : {}),
  ...(payload.created_at ? { created_at: payload.created_at } : {}),
  ...(headers["box-delivery-id"] ? { delivery_id: headers["box-delivery-id"] } : {}),
};

if (trigger.extraBool("emit_events", true)) {
  const eventName = `box.${boxTrigger}`;
  try {
    await events.emit(eventName, summary);
  } catch (err) {
    console.error(`[box-webhook] failed to emit ${eventName}: ${err}`);
  }
}

const agent = trigger.extra("agent");
const eventsRaw = trigger.extra(
  "events",
  "file.uploaded,comment.created,task_assignment.created",
)!;
const allowedEvents =
  eventsRaw === "*"
    ? null
    : new Set(
        eventsRaw
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(Boolean),
      );

const category = boxTrigger.split(".")[0];
if (agent && (!allowedEvents || allowedEvents.has(boxTrigger) || allowedEvents.has(category))) {
  const lines = [
    `Box ${boxTrigger}: ${sourceName}`,
    sourceType && sourceId ? `Source: ${sourceType} (${sourceId})` : "",
    actor ? `Actor: ${actor}` : "",
    source.message ? `Comment/Message: ${String(source.message).slice(0, 500)}` : "",
    "",
    "Use the box MCP server to inspect the file, folder, or comment in Box and summarize key details or recommended actions.",
  ].filter((line, idx, arr) => line !== "" || (idx > 0 && idx < arr.length - 1));

  try {
    await agents.run(agent, { message: lines.join("\n") });
  } catch (err) {
    console.error(`[box-webhook] failed to launch agent ${agent}: ${err}`);
    process.exit(1);
  }
}
