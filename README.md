# Box MCP

Connect ADI agents and assistants to [Box](https://developer.box.com/guides/box-mcp/) through Box's official remote Model Context Protocol (MCP) server. Search enterprise files and folders, extract structured data from documents, and answer questions across your Box content.

| kind | name | what it is |
| --- | --- | --- |
| mcp | `box` | Box's official Streamable HTTP MCP server (`https://mcp.box.com`) |

## What it does

- **Enterprise search** — Locate files, folders, and metadata across Box.
- **Document Q&A** — Summarize contracts, specs, and reports stored in Box.
- **Governance-first** — Honors your organization’s Box permissions and audit controls.

## Install it

```sh
adi-mono marketplace install adi/box
```

This registers the `box` MCP server definition (`https://mcp.box.com`, Streamable HTTP transport) in your ADI MCP store.

Attach it to any ADI agent in **Settings → Agents** or via CLI:

```sh
adi-mono agents save <your-agent> --mcp box
```

Verify the server definition:

```sh
adi-mono mcp show box
```

## Authentication

- **Transport**: Streamable HTTP (`https://mcp.box.com`)
- **Auth**: OAuth 2.1 — sign in with your Box account when prompted (enterprise admins may need to enable Box MCP in the Admin Console).

## Verify

Once connected and authenticated, try asking your agent:

> "Search my Box folders for the latest Q4 contract documents."

## Links

- Official MCP documentation: https://developer.box.com/guides/box-mcp/
