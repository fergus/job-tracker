# Upgrade `dompurify` 3.5.1 → 3.5.2 (client runtime)

- **Priority:** p3
- **Created:** 2026-12-20 (versions refreshed 2026-12-27)
- **Category:** Maintenance (npm, client runtime — sanitiser)
- **Bump type:** patch (3.5.1 → 3.5.2)

## Problem

`npm outdated` in `client/` reports a patch for `dompurify`, which sanitises all
rendered markdown (stage notes, job descriptions) before it reaches the DOM. It
ships in the SPA bundle, so it is not auto-applied.

`npm audit` (including `--omit=dev`) reports 0 vulnerabilities in `client/`, so
this is a keep-current item, not a CVE. Read the 3.5.2 release notes: if it fixes
a sanitiser bypass, raise this to p2.

## Current

- `dompurify`: **3.5.1** (`client/package.json` dependencies)
- Latest: **3.5.2**

## Proposed Solution

```bash
cd client && npm install dompurify@3.5.2
cd .. && npm run build:client
cd client && npm run lint && npm run test:e2e
```

Check by hand that a `<script>` payload and an `onerror` attribute in a stage note
are still stripped, while tables, links and code blocks still render.

## Acceptance Criteria

- [ ] `cd client && npm ls dompurify` resolves to 3.5.2
- [ ] `npm run build:client` succeeds from the project root
- [ ] `cd client && npm run lint` and `npm run test:e2e` pass
- [ ] An injected `<script>` / `onerror` payload in a note is stripped
- [ ] Only `client/package.json` and `client/package-lock.json` change for the package

- **Effort**: Small | **Risk**: Low (patch release; sanitisation path verified by hand)
