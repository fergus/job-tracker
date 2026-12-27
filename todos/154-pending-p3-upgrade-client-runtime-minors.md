# Upgrade client runtime — `marked` 18.3.0 → 18.4.4

- **Priority:** p3
- **Created:** 2026-12-04 (versions refreshed 2026-12-27)
- **Category:** Maintenance (npm, client runtime)

## Problem

`npm outdated` in `client/` reports minor bumps for two shipped dependencies.
Both ship inside the SPA bundle, so neither is auto-applied.

- `axios` is the single HTTP client for the whole app (`client/src/api.js`) —
  a minor can change interceptor, timeout or error-object behaviour.
- `marked` renders stage-note and job-description markdown. Its output is passed
  through `dompurify`, so a renderer change is a sanitisation-surface change.

## Current

| Package | Current | Latest |
|---------|---------|--------|
| `marked` | 18.3.0 | **18.4.4** |

`dompurify` is tracked separately in todo 159.

`axios` is resolved: main is on 1.23.0, past the earlier 1.22.0 target (noted 2026-12-27).

## Proposed Solution

```bash
cd client && npm install marked@18.4.4
cd .. && npm run build:client
cd client && npm run lint && npm run test:e2e
```

Read both changelogs first. Points to check by hand after the bump:

1. **axios** — confirm a 4xx/5xx still surfaces the app's expected error shape.
   `api.js` and the toast composable read `error.response.data.error`; a change in
   error construction would silently break every user-facing error message.
2. **marked** — open a record with markdown in a stage note and confirm tables,
   links and code blocks render, and that a `<script>` payload in a note is still
   stripped by DOMPurify. The E2E suite covers rendering, not sanitisation, so
   check the payload manually.
3. Confirm no CSP violation appears in the browser console (the E2E fixtures fail
   on console errors, so a green suite is evidence here).

## Acceptance Criteria

- [ ] `cd client && npm ls marked` resolves to 18.4.4
- [ ] `npm run build:client` succeeds from the project root
- [ ] `cd client && npm run lint` and `npm run test:e2e` pass (79 tests at time of writing)
- [ ] API error toasts still show the server's message on a 400
- [ ] Markdown renders in a stage note and an injected `<script>` is stripped
- [ ] Only `client/package.json` and `client/package-lock.json` change for these packages

- **Effort**: Small | **Risk**: Medium (both are shipped code paths; markdown rendering touches the sanitisation surface)
