# Upgrade `helmet` 8.3.1 → 9.0.0 (server, security middleware)

- **Priority:** p3
- **Created:** 2026-12-12
- **Last checked:** 2026-12-17 (unchanged)
- **Category:** Maintenance (npm, server runtime — security headers)
- **Bump type:** major (8 → 9)

## Problem

`npm outdated` in `server/` shows `helmet` with a patch wanted (`8.3.1`, applied
by this week's check) and a **major** latest: `9.0.0`. Major bumps are never
auto-applied.

`helmet` is not incidental here — it sets the app's security headers, and the CSP
is hand-written and strict in `server/app.js`:

- no external scripts; fonts from Google;
- the SPA is served by the same Express process, so a CSP change is a
  white-screen-whole-app change;
- the Playwright E2E fixtures **fail any test that logs a browser console error
  or uncaught page error, CSP violations included**. That gives a real signal —
  but only for the paths the suite exercises.

A helmet major can change default headers, restructure the options object (the
v7→v8 step already regrouped `contentSecurityPolicy` under a different options
shape once before), or drop Node version support.

## Current

- `helmet`: **8.3.1** (`server/package.json` dependencies, `^8.3.1`)
- Latest: **9.0.0**
- `npm audit` in `server/`: 0 vulnerabilities — this is a keep-current item, not
  an advisory.

## Proposed Solution

1. Read the helmet v9 migration notes **before** touching the version. Look for:
   - renamed or removed middleware (the app uses `helmet()` with a custom CSP
     options object — check the option keys survived);
   - headers that are now default-on or default-off (COOP/COEP/CORP defaults
     have moved between majors before);
   - the Node version floor (server runs Node 20+, image is `node:26-alpine`).
2. Bump and re-read the emitted headers rather than trusting the diff:

```bash
cd server && npm install helmet@9.0.0 && npm test
cd .. && npm run build:client
curl -si http://localhost:3000/ | grep -i -E 'content-security-policy|strict-transport|x-frame|x-content-type'
```

3. Load the app in a browser and confirm the SPA renders with **no CSP violation
   in the console** — the strict `default-src`/`script-src` in `server/app.js` is
   where a v9 default change would bite.
4. Run the E2E suite from the built client, which turns console errors into
   failures:

```bash
cd .. && npm run build:client && cd client && npm run test:e2e
```

5. If v9 changes a default that the app depends on, prefer pinning the option
   explicitly in `server/app.js` over loosening the CSP.

## Acceptance Criteria

- [ ] `cd server && npm ls helmet` resolves to 9.0.0
- [ ] `cd server && npm test` passes (640 tests at time of writing)
- [ ] Response headers still carry the app's strict CSP; `grep` output captured
      before/after and identical, or the difference explained
- [ ] The SPA loads and renders with no CSP violation in the browser console
- [ ] `cd client && npm run test:e2e` passes (79 tests at time of writing)
- [ ] A record opens, a note saves and an attachment uploads — the upload path
      touches the most middleware
- [ ] Only `server/package.json` and `server/package-lock.json` change for helmet

- **Effort**: Small–Medium | **Risk**: Medium (a header regression blanks the SPA; partially, not fully, caught by E2E)
