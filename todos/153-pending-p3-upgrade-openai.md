# Upgrade `openai` 7.65.0 → 7.77.0 (server, runtime)

- **Priority:** p3
- **Created:** 2026-12-04 (versions refreshed 2026-12-12; versions refreshed 2026-12-17)
- **Category:** Maintenance (npm, server runtime)

## Problem

`npm outdated` in `server/` reports a minor bump for the OpenAI SDK, which backs
document generation (`generate_document`) and job-description extraction. Minor
bumps are not auto-applied — the SDK is a runtime dependency and minors have
historically carried behaviour changes in request/response shapes.

The previous `openai` upgrade (todo 143) is complete, so this is a fresh gap
rather than unfinished work.

## Current

- `openai`: **7.65.0** (declared in `server/package.json` dependencies)
- Latest: **7.77.0** (twelve minor steps)

## Proposed Solution

```bash
cd server && npm install openai@7.77.0
npm test
cd .. && npm run build:client   # sanity: server changes must not disturb the SPA build
```

Read the release notes for 7.66–7.77 and check specifically for:

- changes to `chat.completions` / `responses` parameter or return shapes, since
  `server/services/documents.js` builds prompts against them
- any change to retry, timeout or streaming defaults (the app sets its own)
- Node version floor changes (server runs Node 20+, image is `node:26-alpine`)

Exercise a real `generate_document` call against a record before closing this —
the test suite mocks the SDK, so a passing suite does not prove the API contract
still holds.

## Acceptance Criteria

- [ ] `cd server && npm ls openai` resolves to 7.77.0
- [ ] `cd server && npm test` passes
- [ ] `generate_document` produces a document against a live record (not a mock)
- [ ] `extract_job_description` still returns structured data for a real posting
- [ ] Only `server/package.json` and `server/package-lock.json` change for the package itself

- **Effort**: Small | **Risk**: Low–Medium (runtime dependency; mocked in tests, so verify against the live API)
