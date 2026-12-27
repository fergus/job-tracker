# Upgrade `@modelcontextprotocol/server` and `@modelcontextprotocol/client` 2.4.0 → 2.6.0 (server)

- **Priority:** p3
- **Created:** 2026-12-12 (versions refreshed 2026-12-27)
- **Category:** Maintenance (npm, server runtime — MCP)
- **Bump type:** minor (2.4 → 2.6)

## Problem

`npm outdated` in `server/` reports a minor bump for both halves of the MCP SDK.
Neither is auto-applied, because the SDK is a runtime dependency of a protocol
surface: the app speaks MCP to LLM clients over Streamable HTTP, and a minor bump
can change transport behaviour, tool schemas or era negotiation without a major
version to signal it.

`AGENTS.md` records the current transport contract, and it is load-bearing:

- Streamable HTTP, **stateless**. No sessions, no `Mcp-Session-Id` header, a new
  server instance per request.
- **Both protocol eras are served**: MCP 2026-07-28 clients get everything;
  2025-era clients get every tool except `delete_attachment` (their `GET`
  returns 405). Skills are promised only to 2026-07-28 clients.
- `delete_attachment` uses an **elicitation** whose signed request state is bound
  to the user with a five-minute lifetime and a per-process key.

Any of those can move in a minor. `@modelcontextprotocol/client` is the test-side
counterpart — the API tests use it to drive the server.

## Current

| Package | Current | Latest |
|---------|---------|--------|
| `@modelcontextprotocol/server` | 2.6.0 (lockfile already resolves it; declared `^2.4.0`) | **2.6.0** |
| `@modelcontextprotocol/client` | 2.4.0 | **2.6.0** |

`npm audit` in `server/` reports 0 vulnerabilities, so this is a keep-current
item, not a security fix.

`@modelcontextprotocol/node` is on its own 2.1.x track and was patched to 2.1.3
by the 2026-12-18 check — it is not part of this bump.

## Proposed Solution

```bash
cd server && npm install @modelcontextprotocol/server@2.6.0 @modelcontextprotocol/client@2.6.0
npm rebuild better-sqlite3
npm test
```

Read the 2.5.0–2.6.0 release notes for the server package first, specifically:

1. **Transport / session semantics** — the app mounts the transport stateless at
   `/` on the MCP port (`server/index.js`, `server/mcp.js`). If 2.5.0 changes
   default session handling, an `Mcp-Session-Id` may start being issued and the
   "stateless" statement in `AGENTS.md` becomes wrong.
2. **Era negotiation** — the 2025-era carve-out for `delete_attachment` is
   asserted by tests. A negotiation change should fail them; read the failure
   rather than adjusting the test to match.
3. **Elicitation shape** — `delete_attachment` depends on returning the signed
   request state and having it echoed back. Confirm the request/response contract
   for elicitation is unchanged.
4. **Tool schema generation** — `server/mcp.js` defines ~31 tools. Confirm the
   generated input schemas still match what `server/skills/*/SKILL.md` promise.
   A test fails if a skill names a tool that does not exist, but **not** if a
   tool's arguments change, so re-read the four skills after the bump.

Then check by hand over the real transport (not just the unit tests):

```bash
# the transport is mounted at / on the MCP port, not /mcp
curl -s -X POST http://localhost:3001/ \
  -H "Authorization: Bearer $MCP_KEY" \
  -H "Accept: application/json, text/event-stream" \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' | head -c 400
```

and confirm a 2025-era request still gets a 405 on `GET`.

## Acceptance Criteria

- [ ] `cd server && npm ls @modelcontextprotocol/server @modelcontextprotocol/client` resolves to 2.6.0
- [ ] `cd server && npm test` passes (640 tests at time of writing)
- [ ] `tools/list` over the real transport returns the same tool set
- [ ] A `delete_attachment` elicitation still completes and deletes
- [ ] A 2025-era client still gets 405 on `GET` and can still call every tool except `delete_attachment`
- [ ] `AGENTS.md` MCP section re-read and corrected if transport semantics moved
- [ ] Only `server/package.json` and `server/package-lock.json` change for these packages

- **Effort**: Medium | **Risk**: Medium (protocol surface; the era carve-out and elicitation binding are asserted only partly by tests)
