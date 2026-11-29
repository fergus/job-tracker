# Upgrade `marked` 18.1.3 → 18.3.0 (client)

- **Priority:** p3
- **Created:** 2026-11-13
- **Updated:** 2026-11-28 (latest now 18.3.0)
- **Category:** Maintenance (npm, client)

## Problem

`npm outdated` in `client/` reports a minor bump for `marked`. The weekly
dependency job only auto-applies patch-level updates (same `major.minor`), so
this was flagged rather than installed.

`marked` renders the markdown in stage notes, contact interaction notes and
generated documents. It is always paired with `dompurify` on the render path, so
a parser minor cannot by itself open an injection hole — but it can change which
HTML the sanitizer is handed, which is exactly the surface worth eyeballing.

## Current

- `marked`: 18.1.3 (declared in `client/` dependencies)
- Latest: **18.3.0**
- Bump type: minor (18.1 → 18.3), not automatically applied

## Proposed Solution

```bash
cd client
npm install marked@18.3.0
cd .. && npm run build:client
cd client && npm run test:e2e
```

Then skim the 18.3.0 release notes for tokenizer/renderer changes and spot-check
the three markdown surfaces by hand:

1. An application's stage notes (including a table, a fenced code block and a
   nested list)
2. A contact's interaction log
3. A generated document preview, which renders heavier markdown

Confirm DOMPurify is still applied to every `v-html` that carries marked output —
grep for `v-html` in `client/src/components/`.

## Acceptance Criteria

- [x] `cd client && npm ls marked` resolves to 18.3.0
- [x] `npm run build:client` succeeds from the repo root
- [x] `cd client && npm run test:e2e` passes
- [x] The three markdown surfaces render as before (tables, code fences, lists
      intact, no raw HTML leaking through)
- [x] Every marked → `v-html` path still passes through DOMPurify

- **Effort**: Small | **Risk**: Low (minor, sanitizer stays in the path)

## Resolution - 2026-11-29

- `marked` 18.1.3 -> **18.3.0**; lint, 203 client unit tests, `npm run build:client` and all 79 E2E tests pass; `npm audit` in `client/` reports 0 vulnerabilities.
- Tables, code fences and nested lists on every surface are checked by
  `client/e2e/markdown-sanitize.spec.js`. This is a structural check; there
  was no visual before/after comparison.
- All four `v-html` uses go through `renderMarkdown()`, which sanitises.
