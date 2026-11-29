# Upgrade `sharp` 0.35.5 → 0.35.6 (client, dev)

- **Priority:** p3
- **Created:** 2026-11-29
- **Category:** Maintenance (npm, client devDependency)
- **Bump type:** patch

## Problem

`npm outdated` in `client/` reports `sharp` 0.35.5 → 0.35.6. Not applied: the
unattended weekly run records findings only. `sharp` is used only by
`client/generate-icons.js` (PNG favicons from `logo.svg`), so it is not in the
shipped image. `npm audit` reports 0 vulnerabilities.

## Proposed Solution

```bash
cd client && npm install -D sharp@0.35.6
node generate-icons.js && git status   # icons should be unchanged or trivially different
```

## Acceptance Criteria

- [ ] `cd client && npm ls sharp` resolves to 0.35.6
- [ ] `node generate-icons.js` still runs
- [ ] Only `client/package.json` / lockfile change for the package itself

- **Effort**: Small | **Risk**: Low
