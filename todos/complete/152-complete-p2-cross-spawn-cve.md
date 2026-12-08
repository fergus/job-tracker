# Fix `cross-spawn` 7.0.6 CVEs (critical + high) — server and client

- **Priority:** p2
- **Created:** 2026-12-04
- **Category:** Security (npm, transitive, dev-only)

## Problem

`npm audit` reports the same vulnerability in **both** `server/` and `client/`.
It is one package reached by two paths, not two findings:

| Advisory | Severity | Issue | Range |
|----------|----------|-------|-------|
| GHSA-ghv9-86vm-4v8m | critical | Command injection on Windows when spawning batch files | `>=7.0.0 <7.1.0` |
| GHSA-m6qr-m48x-3xhh | high | Argument injection on Windows via backslashes before a double quote | `>=7.0.4 <7.1.0` |
| GHSA-w3gc-668g-rf8f | high | Command injection on Windows when the command is not a plain program name or path | reported through 7.1.0 (new 2026-12-06) |

Dependency paths (all dev):

- `server/`: `eslint@10.16.0` → `cross-spawn@7.0.6`;
  `@modelcontextprotocol/client@2.4.0` → `cross-spawn@7.0.6`
- `client/`: `eslint@10.16.0` → `cross-spawn@7.0.6`

## Current

- `cross-spawn`: **7.0.6** (transitive, lockfile-pinned)
- Fixed in: **7.1.0** for the first two; the third advisory (added 2026-12-06) still matches 7.1.0, so target **7.1.2** (latest 7.x, published 2026-11-29)
- `npm audit` also reports `fixAvailable: true`

## Why this was not auto-applied

The weekly dependency job auto-applies only direct patch bumps. This is a
transitive resolution change driven by a CVE, which needs a human to confirm the
lockfile churn and that lint still behaves.

## Impact assessment (read before doing anything)

Both paths are **dev-only tooling** — ESLint and the MCP test client. Neither is
in the shipped runtime image, and the vulnerable code path is Windows-only
`spawn` argument handling. On this Linux-only deployment the practical risk is
close to nil, which is why p2 rather than p1.

## Proposed Solution

1. Refresh the lockfile rather than editing it by hand, in each workspace:

```bash
cd server && npm audit fix
cd ../client && npm audit fix
```

`npm audit fix` (no `--force`) should lift `cross-spawn` to 7.1.2 inside
ESLint's existing `^7.x` range. If it does not, take the fix through the parent
packages instead (`eslint`, `@modelcontextprotocol/client`) — do not pin
`cross-spawn` as a new direct dependency.

2. Verify both audits are clean and nothing else moved:

```bash
cd server && npm audit && npm test
cd ../client && npm audit && npm run lint
cd .. && npm run build:client
```

3. Confirm the lockfile diff touches only `cross-spawn` (and its parents if they
   were bumped) — `git diff --stat server/package-lock.json client/package-lock.json`.

4. Ship as a normal patch release so the CI audit gate is exercised on the tag.

## Acceptance Criteria

- [x] `cd server && npm audit` → 0 vulnerabilities
- [x] `cd client && npm audit` → 0 vulnerabilities
- [x] `server/package-lock.json` and `client/package-lock.json` resolve `cross-spawn` to `7.1.2` or later
- [x] `cd server && npm test` passes (607 tests at time of writing)
- [x] `cd client && npm run lint` passes and `npm run build:client` succeeds
- [ ] CI test job (which runs `npm audit --omit=dev --audit-level=moderate`) passes on the release

- **Effort**: Small | **Risk**: Low (dev-only dependencies; gated by existing tests and lint)

- **Updated 2026-12-06:** third advisory found; 7.1.0 is no longer a sufficient target. Open 2 days. `npm audit --omit=dev` stays clean (dev-only), so the CI gate does not trip.

## Closed - 2026-12-07

`npm audit fix` in server/ and client/ lifted `cross-spawn` to 7.1.2 and, as a side effect, `minimatch` 11.0.9 to 11.0.11. Both audits report 0 vulnerabilities; 607 server tests, client lint and the client build pass. Not verified: the CI audit gate on a release tag.
