# Upgrade dev-tooling minors — client and server lint stack

- **Priority:** p3
- **Created:** 2026-12-04
- **Category:** Maintenance (npm, dev tooling)

## Problem

`npm outdated` reports minor bumps across the ESLint/Vite toolchain in both
workspaces. None of it ships; it is grouped into one todo because the packages
move together and are verified by the same gate (`npm run lint` plus a client
build).

## Current

**client/**

| Package | Current | Latest |
|---------|---------|--------|
| `@vitejs/plugin-vue` | 6.0.11 | **6.1.1** |
| `eslint-plugin-vue` | 10.12.1 | **10.13.0** |
| `vue-eslint-parser` | 10.4.2 | **10.5.1** |
| `globals` | 17.14.0 | **17.15.0** |

**server/**

| Package | Current | Latest |
|---------|---------|--------|
| `globals` | 17.14.0 | **17.15.0** |

`vuedraggable` also appears in `npm outdated` (`current: 4.1.0`,
`latest: 2.24.3`). That is **not** an update — the registry's `latest` tag points
at the old Vue 2 line while 4.x is the Vue 3 track. Skip it; do not "downgrade to
latest".

## Proposed Solution

```bash
cd client && npm install -D @vitejs/plugin-vue@6.1.1 eslint-plugin-vue@10.13.0 vue-eslint-parser@10.5.1 globals@17.15.0
cd ../server && npm install -D globals@17.15.0
cd .. && npm run build:client
cd client && npm run lint
cd server && npm run lint
```

Watch for new lint rules landing as errors under `eslint-plugin-vue` /
`vue-eslint-parser` — this repo lints clean today, and the E2E specs import from
`client/e2e/fixtures.js` under an enforced rule, so a new rule can fail the
build without being a real defect. Fix the code if the rule is right; add a
narrow disable if it is noise.

## Acceptance Criteria

- [ ] `cd client && npm ls @vitejs/plugin-vue eslint-plugin-vue vue-eslint-parser globals` shows the new versions
- [ ] `cd server && npm ls globals` shows 17.15.0
- [ ] `npm run build:client` succeeds from the project root
- [ ] `cd client && npm run lint` passes
- [ ] `cd server && npm run lint` passes
- [ ] `vuedraggable` left untouched at 4.1.0

- **Effort**: Small | **Risk**: Low (dev-only; lint and build are the gate)
