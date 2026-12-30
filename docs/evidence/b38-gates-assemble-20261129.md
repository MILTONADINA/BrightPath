# Batch 38 gates assembly (2026-11-29)

## What came in
Gate [56] package (pkg/g56), cherry-picked oldest first, no conflicts:
7bbef3d42b, 2b16b22567, e16fba2708, 0f23fb5450, 427f1a60cb, plus
2631dbca7c, 63e9b28d1b, a3714ba5ab and a73ce30d16.
The list held three commits beyond the expected six (2631dbca7c F-1, 63e9b28d1b F-2/F-3,
a3714ba5ab F-4). a73ce30d16 conflicts (transcript-issuance.service.ts, modify/delete of
transcript-issuance-replay-scope.spec.ts, response-shape specs) unless those three land first,
so all three were picked, in the original order.
Gates [28]/[32] (pkg/g2832): b554568c4c, f5f24df16b, no conflicts.
Gate [41]: one test fixture fix (below).

## Conflicts
First attempt picked a73ce30d16 right after 427f1a60cb and conflicted in four files; the
sequence was aborted and redone in full with the three follow-ups. No generated file was
merged or regenerated.

## Gate [56] baseline
Before: scripts/.openapi-response-schema-baseline.json measured against the committed
backend/openapi.json reports 9 operations as description-only that are not in the baseline
(`OpenAPI response-schema debt grew by 9`). The baseline was NOT updated: the checker reads
backend/openapi.json, which is generated and stays stale until the CTO regenerates contracts,
so `--update` here would only measure the old document. After regeneration run
`node scripts/check-openapi-response-schemas.mjs` (expect 0 grew), then `--update` if entries close.
The 9 operations whose documented response changed in source (wire shape/documentation):
- GET /api/v1/lms/quizzes/{quizId}/offline-package 200
- POST /api/v1/activities/results/{resultId}/corrections 201
- POST /api/v1/assets/receipts 201
- POST /api/v1/disciplinary/conduct/retention-runs 201
- POST /api/v1/exchange/imports 201
- POST /api/v1/grades/transcript-requests/{id}/issue 201 (signed bytes no longer in JSON)
- POST /api/v1/maintenance/faults 201
- POST /api/v1/mentorship/relationships/{id}/complaints 201
- POST /api/v1/university/exams/invigilators/{id}/replacement 201

## Gates [28] and [32]
r122-verification-wiring.test.mjs: 48/48; verify-portal-security-report.test.mjs: 20/20.
supabase/migrations/tests holds 171 *.test.mjs = the MINIMUM_MIGRATION_FILES floor of 171, so no
new suite needs pinning. The E2E skip allocation is only measured by the Playwright run in the gate
(needs a build and browser), not run here.

## Gate [41]
`git log -S"state.ledger must be an array" --oneline -- scripts/masterpiece | tail -3`:
  4c1353211f refactor(masterpiece): retire consecutive-zero streak; add ledger-integrity derivation
`git log --oneline -3 -- scripts/masterpiece/test_control_plane.py`:
  33375d622a fix(masterpiece): module convergence is the INV-VERIFY-053 decision, not two repeats
  4c1353211f refactor(masterpiece): retire consecutive-zero streak; add ledger-integrity derivation
  5ecaa6d051 fix(pr-a): close gate-239ca4630 findings
Decision: ledger integrity is the intended behaviour; the fixture state never had
ledger/cycles/redesigns. The test now writes empty ones and republishes before the unchanged
assertion. control_plane.py untouched. Single test ran in 408s: OK.

## Left
- Regenerate backend/openapi.json and Dart SDK, then seal gate [56] baseline downward.
- Gate [32] full Playwright run and gate [28] canonical receipt not run here.
