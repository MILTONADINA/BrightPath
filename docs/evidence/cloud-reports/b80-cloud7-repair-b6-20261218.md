REPAIR b6: 0 blockers fixed, 4 should-fix fixed, 1 left (note 6 needs a product decision); decisions needed: INV-VERIFY-191 408 MAY->MUST; role-grant RELEASE carve-out; widen census beyond named debt

DELIVER feature/b80-cloud7-repair-b6-20261218, BASE 959ca92a8 (tip of feature/b80-cloud6-b6-20261218). Head: the commit that adds this file (code head 6e481190a).

Changed (apps/portal/src and INV-VERIFY-217 text only; no gate, floor, baseline or script changed):
- F2 census gate: receipt-census-scan.ts reads suites as executable code only. Comments are removed, status numbers inside strings are blanked, and a helper counts only when used. Suites must now drive a 5xx, a 408, a lost answer and a coded 4xx refusal. 16 suites from before this branch lack the 408 or coded-4xx cases. They are an exact, shrink-only LEGACY_CASE_GAPS list in g52-receipt-census.test.ts, so no suite can join and a fixed suite must leave. The new check found learner-onboard naming its lost answer only in a comment; that row is added. message-retract now states its 409.
- F3 research-examination: examination-errors.ts treats a 408 as indeterminate (examination-errors.g52.test.ts). The census reason no longer says "compliant".
- Class sweep for F3, the same 408 defect: progression-errors.ts, transfers.ts, useTimetablePublication/errors.ts and finance-adjustments/errors.ts are fixed (tests/lib/save-outcome/g52-408-classifiers.test.ts). The corrections and settlement suites now drive a coded 408. New census test: no residue reason may say "compliant" (residue is unproven); 7 reasons were reworded.
- F4 scope: 376 portal files send POST/PUT/PATCH/DELETE without minting an intent. They are now named debt in tests/receipts/intentless-writers.json, which must equal the scan exactly. INV-VERIFY-217 now says this, with no verification claimed.
- F5: emergency-action suite uses vi.mocked (no double cast). Two comments that read "as unknown as" were reworded.

Commands (last lines, exit 0):
- vitest, the 29 branch test files -> Tests 258 passed (258)
- vitest learner-membership, tests/lib, hooks, receipts, clinical, timetable -> Test Files 462 passed, Tests 8229 passed (8229)
- vitest research-examination, communication/versions, tests/pages/alumni, alumni/jobs -> Tests 386 passed (386)
- vitest receipts + finance corrections/settlement -> Tests 21 passed (21); g52-408-classifiers -> Tests 16 passed (16)
- npx eslint <every changed portal file> -> exit 0
- bash scripts/portal-typecheck-ratchet.sh at 6e481190a -> PASS. An earlier run caught TS2532 from vi.mocked, which is now fixed.
- node scripts/check-spec-traceability.mjs -> PASS; bash -n scripts/ci-local-gates.sh -> 0

Mutation proofs (break -> fail -> restore -> pass):
- c7 (reviewer's survivor): custody network/abort rows replaced by comments -> census 1 failed "drives no lost answer"; restored 8 passed.
- custody 408 row deleted -> census fails "drives no 408 answer".
- planted src/pages/ZzPlantedWriter.ts -> intent-less list test fails; removed -> 10 passed.
- recruitment reason set back to "compliant by reading" -> 1 failed; restored -> passed.
- examination-errors 408 removed -> 2 failed / 7. progression, transfers, timetable 408 removed (each) -> 2 failed / 12. finance-adjustments 408 removed -> classifier 2 failed / 16; corrections+settlement suites 2 failed / 10.
- Planted-source cases in the census test prove the scanner both ways: comment, label and unused helper do not count; a used helper does.

Not run in the cloud: full portal vitest, Playwright e2e and scripts/ci-local-gates.sh as a whole (time). Backend untouched.

Decisions for the CTO:
1. INV-VERIFY-191 says a 408 "MAY" be unknown, but the brief, the verdict and every new suite treat it as MUST. Should 191 say MUST? Until then, the census requires 408 rows and the 5 fixed classifiers take the stricter path.
2. Note 6: role grants show "outcome could not be confirmed" for a RELEASE.* 503. I kept the safe default (intent kept). Should RELEASE codes become a refusal, like in admissions?
3. F4: should the census widen to intent-less writers (376 named, unverified) or stay as named debt?
4. 19 non-test files still check status>=500 with no 408 mention and were not swept. Some are read or auth paths. List: fees/record-payment-outcome.ts, grades lifecycle use-grade-submission/use-grade-draft-cells/ReviewErrorView, useTimetableDraft/errors.ts, academic-publication grade-publication/grade-reviews, attendance-configured.ts, finance collection-errors.ts, alumni events alumniEventProblem/operation-state, security-ops-shared.ts, TranscriptLabelDialog.tsx, identity-error-map, owner/management, validationFailure, passkey-browser.helper, web-session-helpers, bff-session-client.
Notes 1, 7, 8 and 9 need no action.

LESSONS:
- census counted a comment as a driven case | executable-only scan | receipt-census-scan.ts:79-80 grepped raw text | planted cases "never counts a case named only in a comment, a test label or an unused helper" | c7 mutation now fails
- a receipt suite named its lost answer only in a comment (learner-onboard) | row added | same scanner cause | same check | the check flagged it before the fix
- a residue reason called a known-violating unit "compliant" | 7 reworded, 5 classifiers fixed | free-text reasons were unchecked | "never lets a residue reason claim compliant" test | recruitment revert -> fails
- vi.mocked added TS2532 that vitest missed (transpile-only) | keyOf helper | vitest does not typecheck | portal-typecheck-ratchet.sh (existing gate) | it reported the 4 errors; now PASS
- the typecheck ratchet failed on membership when a file was created mid-run | reran after edits | the run is a snapshot of the tree | run it last on a settled tree | rerun PASS
