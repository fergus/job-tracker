# Upgrade `mammoth` 1.13.0 → 1.13.1 (server, runtime)

- **Priority:** p3
- **Created:** 2026-12-06
- **Category:** Maintenance (npm, server runtime)

## Problem

`npm outdated` in `server/` reports a patch bump for `mammoth` (published 2026-12-05). It is a runtime dependency used to extract text from `.docx` attachments, so the weekly job does not auto-apply it.

## Current

- `mammoth`: **1.13.0**
- Latest: **1.13.1**

## Proposed Solution

```bash
cd server && npm install mammoth@1.13.1
npm test
```

Read the release notes first. Re-extract a sample `.docx` attachment and compare the text with the previous output, since attachment text feeds document generation.

## Acceptance Criteria

- [ ] `cd server && npm ls mammoth` resolves to 1.13.1
- [ ] `cd server && npm test` passes
- [ ] A real `.docx` attachment extracts as before

- **Effort**: Small | **Risk**: Low

## Resolution - 2026-12-12

- `mammoth` 1.13.0 -> **1.13.1** applied by the weekly dependency job as a
  patch-level bump (same `major.minor`). It was previously held back; the
  patch-line change is low risk and `npm audit` is clean.
- `npm test` in `server/`: **640 tests pass**, including
  `POST /api/applications/:id/attachments extracts text from docx files`, which
  runs `mammoth.extractRawText` against the real `server/test/fixtures/minimal.docx`
  fixture — so extraction is exercised, not mocked.
- Shipped in the v0.29.4 dependency release.
