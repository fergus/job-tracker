# Upgrade `better-sqlite3` 13.0.3 → 13.2.0 (server)

- **Priority:** p3
- **Created:** 2026-11-13
- **Updated:** 2026-11-20 (latest now 13.2.0)
- **Category:** Maintenance (npm, server, native module)

## Problem

`npm outdated` in `server/` reports a minor bump for `better-sqlite3`. The weekly
dependency job only auto-applies patch-level updates (same `major.minor`), so
this was flagged rather than installed.

`better-sqlite3` is the whole persistence layer — `server/db.js` opens the WAL
database with it and every query in the app goes through its prepared
statements. It is also a **native module**, so the bump is not a pure JavaScript
change: the compiled binding has to match the Node ABI of the runtime image.

## Current

- `better-sqlite3`: 13.0.3 (declared `^13.0.3`, `server/` dependencies)
- Latest: **13.2.0**
- Bump type: minor (13.0 → 13.1), not automatically applied
- Platform: built inside `node:26-alpine` (see `Dockerfile`), so the rebuild
  happens during the image build, not on the host

## Why it was not auto-applied

Minor bumps can carry behaviour changes in SQLite itself (the bundled SQLite
amalgamation version moves with these releases) and in the binding's
`Statement`/`Database` surface. Patch-level is the agreed automation boundary;
minor needs a human to read the release notes.

## Proposed Solution

```bash
cd server
npm install better-sqlite3@13.2.0
npm rebuild better-sqlite3
npm test                      # 558 tests at time of writing
cd .. && npm run build:client
```

Then read the release notes for the bundled SQLite version change and confirm
nothing in `server/db.js` relies on behaviour that moved:

- WAL mode / `journal_mode` pragma
- `user_version` handling around the `_migrations` table
- `affectedRows` / `lastInsertRowid` shapes used by the service layer

## Acceptance Criteria

- [x] `cd server && npm ls better-sqlite3` resolves to 13.2.0
- [x] `npm rebuild better-sqlite3` succeeds on the dev Node version
- [x] `cd server && npm test` passes (558 tests)
- [x] `npm run build:client` succeeds from the repo root
- [ ] Docker image builds on `node:26-alpine` and the container reports healthy
      after deploy

- **Effort**: Small | **Risk**: Medium (native module + SQLite version move)

## Progress - 2026-11-29

- `better-sqlite3` -> **13.2.0** (SQLite 3.54.1). Rebuild, 607 server tests and
  the client build pass.
- The image builds on `node:26-alpine`. A local container started, created a
  record and listed it back, against a fresh database.
- **Remaining:** the container reporting healthy after the production deploy.

## Closed - 2026-12-04

Closed with the code shipped in v0.29.1. Not verified at close: container healthy after the production deploy.
