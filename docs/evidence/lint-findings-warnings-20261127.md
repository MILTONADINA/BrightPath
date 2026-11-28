# Backend lint step 4b: ESLint warnings (2026-11-27)

Branch `feature/lint4-b-warnings-20261127`. Scope: every ESLint warning in
`backend/{src,apps,libs,test}/**/*.ts` outside the over-long files other jobs
are splitting, `backend/src/release-authority/` and generated files.

## Counts (full `lint:ci` JSON reports)

| Report | Warnings | Files with warnings |
| --- | --- | --- |
| Baseline, dev `61c70175b1` (`backend-lint-61c70175b1.json`) | 923 | 106 |
| This branch before merging dev (pre-merge HEAD `9beec317af`) | 4 | 1 |
| This branch after merging dev `ece696d166` (merge `3610952e4f`) | 4 | 1 |

Baseline by rule: no-unsafe-member-access 350, no-unsafe-assignment 244,
no-unsafe-argument 149, no-unsafe-return 70, unused eslint-disable directive
(no rule id) 67, no-unsafe-call 42, no-floating-promises 1.

After: no-unsafe-argument 2, no-unsafe-assignment 1, no-unsafe-member-access 1.

## Remaining findings and why they remain

All 4 are in `backend/src/release-authority/release-authority-fence.interceptor.ts`
(lines 46, 54, 62, 65: `getRequest()` returns `any`). That directory is out of
scope for this task. The fix is to type the request at line 46 (for example
`getRequest<Request & Record<symbol, unknown>>()`), and the release-authority
owner should make it.

## Real bugs found (each has a test that fails before the fix)

1. `backend/src/lms/lms-forum-topic-read.helper.ts`: a cursor with `t: null`
   decoded to the epoch (`new Date(null)`) and was accepted as a keyset
   position. It is now refused. Test: `lms-forum-topic-read.helper.cov.spec.ts`
   (failed against the old helper: 1 failed, 4 passed).
2. `backend/src/analytics/recognition-audience-cursor.helper.ts`: a base64url
   JSON `null` cursor threw a TypeError (a 500) instead of the coded 400. Test:
   `recognition-audience-cursor.helper.spec.ts` (failed against the old helper:
   1 failed, 6 passed).

## Commits

- `00a4fcc7fa` removed 65 unused eslint-disable directives; typed the lms-quiz acceptance world
- `1d65c812fa` lms assignment-model fake world and forum cursor readers (bug 1)
- `b28840ef46` tvet placement and competency prisma doubles
- `aba6a0ea1d` payroll rows through Prisma types; staff fakes
- `298575f9c8` tenancy-lifecycle two-tenant, quota and offer doubles
- `9beec317af` remaining any flows: fakes, cursors, route templates, readonly arrays (bug 2)
- `3610952e4f` merge of `origin/dev` (no conflicts)

The first six commits came from the earlier worker. The continuation found the
tree clean, measured, merged dev, re-ran the checks and wrote this file.

## Checks after the merge

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`: exit 0
- `npx jest src/common/validation --maxWorkers=3`: 15 suites, 346 tests passed
- `node scripts/check-openapi-freshness.mjs`: PASS (no regeneration)
- `node scripts/check-cross-surface-source-proofs.mjs`: PASS
- `node scripts/check-behavioural-proofs.mjs`: PASS
- `bash scripts/semgrep-invariants-ratchet.sh`: see the final report
- `npx jest --findRelatedTests <files changed vs dev>`: see the final report
