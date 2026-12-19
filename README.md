# Box

Connect ADI agents and assistants to [Box](https://developer.box.com/guides/box-mcp/) through Box's official remote Model Context Protocol (MCP) server, and react automatically to Box Webhooks v2 events. Search enterprise files and folders, extract structured data from documents, and answer questions across your Box content.

| kind | name | what it is |
| --- | --- | --- |
| mcp | `box` | Box's official Streamable HTTP MCP server (`https://mcp.box.com`) |
| trigger | `box-webhook` | Webhook trigger (`POST /api/hooks/box-webhook`) that verifies `BOX-SIGNATURE-PRIMARY`/`SECONDARY` (HMAC-SHA256 base64 + timestamp), emits `box.<trigger>` ADI events, and optionally launches an agent |

## What it does

- **Enterprise search** — Locate files, folders, and metadata across Box.
- **Document Q&A** — Summarize contracts, specs, and reports stored in Box.
- **Governance-first** — Honors your organization’s Box permissions and audit controls.
- **Webhook automation** — Receive Box Webhooks v2 (`FILE.UPLOADED`, `COMMENT.CREATED`, `TASK_ASSIGNMENT.CREATED`, `FILE.SHARED`, etc.), verify HMAC-SHA256 primary/secondary keys with timestamp tolerance, emit `box.<trigger>` platform events, and optionally launch an agent.

## Install it

```sh
adi-mono marketplace install adi/box
```

This registers:

1. The `box` MCP server definition (`https://mcp.box.com`, Streamable HTTP transport) in your ADI MCP store.
2. The `box-webhook` webhook trigger (installed **disabled** by default).

Attach the MCP server to any ADI agent in **Settings → Agents** or via CLI:

```sh
adi-mono agents save <your-agent> --mcp box
```

Verify both elements:

```sh
adi-mono mcp show box
adi-mono triggers show box-webhook
```

## Configure the webhook trigger

1. **Register on ADI Relay and enable the trigger**:

```sh
adi-mono triggers save box-webhook --enabled true \
  --extra relay=public-eu \
  --extra agent=<your-agent>
```

2. **Create a Box Webhook v2** — In the Box Developer Console (**Your App → Webhooks**), generate a **Primary Key** (and optional **Secondary Key** for rotation) and create a webhook targeting your relay URL for the triggers you want (`FILE.UPLOADED`, `COMMENT.CREATED`, `TASK_ASSIGNMENT.CREATED`, etc.).

3. **Store the Primary Key in ADI** so `box-webhook` verifies `BOX-SIGNATURE-PRIMARY`:

```sh
adi-mono secrets set BOX_WEBHOOK_PRIMARY_KEY "<your-box-primary-key>"
```

### Trigger settings (`[extra]`)

| key | default | description |
| --- | --- | --- |
| `primary_key_env` | `BOX_WEBHOOK_PRIMARY_KEY` | Name of the ADI secret holding your Box webhook Primary Key. |
| `secondary_key_env` | `BOX_WEBHOOK_SECONDARY_KEY` | Optional ADI secret holding your Box webhook Secondary Key during key rotation. |
| `agent` | `""` | Optional ADI agent id to launch when a matching webhook arrives. |
| `events` | `file.uploaded,comment.created,task_assignment.created` | Comma-separated lowercased Box triggers or prefixes (`file`, `comment`, `task_assignment`) that launch `agent` (`*` matches all). |
| `emit_events` | `true` | Emit `box.<trigger>` events onto the ADI event bus. |

## Authentication (MCP)

- **Transport**: Streamable HTTP (`https://mcp.box.com`)
- **Auth**: OAuth 2.1 — sign in with your Box account when prompted (enterprise admins may need to enable Box MCP in the Admin Console).

## Verify

Once connected and authenticated, try asking your agent:

> "Search my Box folders for the latest Q4 contract documents."

## Links

- Official MCP documentation: https://developer.box.com/guides/box-mcp/
- Box Webhooks v2 documentation: https://developer.box.com/guides/webhooks/
