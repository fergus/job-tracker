# Upgrade dev-tooling minors — eslint, playwright and the client/server lint stack

- **Priority:** p3
- **Created:** 2026-12-04 (extended 2026-12-12 with `eslint` and `@playwright/test`; versions refreshed 2026-12-17, adding `vite` 8.4.2 → 8.4.4)
- **Category:** Maintenance (npm, dev tooling)

## Problem

`npm outdated` reports minor bumps across the ESLint/Vite/Playwright toolchain in
both workspaces. None of it ships; it is grouped into one todo because the
packages move together and are verified by the same gate (`npm run lint` plus a
client build). `@playwright/test` moved to 1.66.0 only in this week's check, and
`eslint` — the linter both workspaces run — was missing from the original group.

## Current

**client/**

| Package | Current | Latest |
|---------|---------|--------|
| `vite` | 8.4.2 | **8.4.4** |
| `@vitejs/plugin-vue` | 6.0.11 | **6.1.1** |
| `@playwright/test` | 1.65.2 | **1.66.0** |
| `eslint` | 10.16.0 | **10.17.0** |
| `eslint-plugin-vue` | 10.12.1 | **10.13.0** |
| `vue-eslint-parser` | 10.4.2 | **10.5.1** |
| `globals` | 17.14.0 | **17.15.0** |

**server/**

| Package | Current | Latest |
|---------|---------|--------|
| `eslint` | 10.16.0 | **10.17.0** |
| `globals` | 17.14.0 | **17.15.0** |

`vuedraggable` also appears in `npm outdated` (`current: 4.1.0`,
`latest: 2.24.3`). That is **not** an update — the registry's `latest` tag points
at the old Vue 2 line while 4.x is the Vue 3 track. Skip it; do not "downgrade to
latest".

## Proposed Solution

```bash
cd client && npm install -D vite@8.4.4 @vitejs/plugin-vue@6.1.1 @playwright/test@1.66.0 eslint@10.17.0 eslint-plugin-vue@10.13.0 vue-eslint-parser@10.5.1 globals@17.15.0
cd ../server && npm install -D eslint@10.17.0 globals@17.15.0
cd .. && npm run build:client
cd client && npm run lint
cd server && npm run lint
```

A `@playwright/test` bump can invalidate the installed browser builds — after the
bump, re-install them (`cd client && npx playwright install --with-deps chromium`)
before running the E2E suite, or the suite fails with a "browser was not found"
error that looks like a code break.

Watch for new lint rules landing as errors under `eslint`, `eslint-plugin-vue`
or `vue-eslint-parser` — this repo lints clean today, and the E2E specs import
from `client/e2e/fixtures.js` under an enforced rule, so a new rule can fail the
build without being a real defect. Fix the code if the rule is right; add a
narrow disable if it is noise.

## Acceptance Criteria

- [ ] `cd client && npm ls vite @vitejs/plugin-vue @playwright/test eslint eslint-plugin-vue vue-eslint-parser globals` shows the new versions (`vite` 8.4.4)
- [ ] `cd server && npm ls eslint globals` shows 10.17.0 / 17.15.0
- [ ] `npm run build:client` succeeds from the project root
- [ ] `cd client && npm run lint` passes
- [ ] `cd server && npm run lint` passes
- [ ] `cd client && npm run test:e2e` passes (79 tests at time of writing) after reinstalling Playwright browsers
- [ ] `vuedraggable` left untouched at 4.1.0

- **Effort**: Small | **Risk**: Low (dev-only; lint and build are the gate)
