# P3 guardian, student and payer journeys on dev 62479e1f99 (2026-11-30)

Status: BLOCKED on staging configuration. No product, seed or spec change was made.

## Failures (run-212026.log, list-p3-guardian.spec.ts)

| Spec line | Assertion | Server answer |
|---|---|---|
| :248 | guardian reads its own live learner set, expect 200 | 404 |
| :424 | payer reads the delegated fee summary, expect 200 | 403 |
| :199, :283 | "Learner 5e1f0007" heading visible on the guardian home | not on screen |

Verbatim run lines (run-212026.log):
- "    Received: 404" (line 87)
- "    Received: 403" (line 166)
- "  2 did not run" and "  2 passed (1.4m)" (lines 196-197)

:244 (expectLegacyLink) passed before :248 failed, so the legacy guardian link exists in that run.

## Cause

The journey answers match the server's flag-off branch, not a product defect.

- Flag: `BP_FLAG_IDENTITY_RELATIONSHIPS` must equal `on`
  (`backend/src/identity/learner-relationship-live-set.helper.ts:29` name, `:38` check `=== 'on'`).
  The compose file sets it value-less, taken from the stack `.env` (`deploy/selfhost/docker-compose.yml:301`;
  `deploy/selfhost/.env.example:125-126` says anything other than `on` is off).
- Guardian live set, flag off: `backend/src/identity/learner-relationship-self-view.helper.ts:99` throws
  `operationDisabled()` before any read. That is the uniform 404 at :248.
- Payer summary, flag off: `backend/src/common/guards/relationship-read-decision.helper.ts:87-90` returns DENIED
  for any purpose except guardian when the legacy link is absent; `backend/src/finance/finance-student-record.guard.ts:106`
  then denies with 403. That is the 403 at :424. With the flag on, the same payer is checked against the live
  payer row (`learnerPathAllowed`, `learner-relationship-path-narrowing.helper.ts:274`), and the seed does write
  that row (`E2E_PAYER_LEARNER_ID` was set, so no NOT VERIFIED line for it).
- ParentHome: the rejected live-set read sets `criticalError` (`apps/portal/src/pages/parent/ParentHome.tsx:175-176`),
  so the learner heading is never rendered (:199, :283).

The stack's `.env` could not be read (rules forbid it), so the flag value on the running stack is inferred from
the answers, not read. The inference is strong: a payer 403 with a live payer row cannot come from the flag-on path.

Secondary, unverified: with the flag on, the live set also needs the signed staging manifest to admit
`BP-GUARDIAN-LINK-001` (`learner-relationships-release.guard.ts:37-42`; matrix Q-13,
`docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md:189-191`). The manifest lives outside the repo,
so this cannot be checked here.

Why it is not a product defect:
- The P3 matrix step 1 says the staging stack runs with `BP_FLAG_IDENTITY_RELATIONSHIPS=on`
  (`docs/product/release-profiles/P3_GUARDIAN_STUDENT_PAYER_MATRIX.md:211-212`). Flag off is the documented default
  (`:36`).
- Both flag states are covered by passing specs (below).
- The same journey passed 8 of 8 on c3097c1efd (`docs/evidence/staging-journeys-20261127-run3.md:55`). The gate
  files differ from c3097c1efd by one line (a removed `as RelationshipPurpose` cast in
  `learner-relationship-live-set.helper.ts`, no behaviour change). The stack's configuration changed, not the gate code.

## Fix

None made in this repository. Required on the staging stack (owner action, outside this task):
1. Set `BP_FLAG_IDENTITY_RELATIONSHIPS=on` in the staging stack environment, then rebuild or restart the backend.
   Matrix step 1 names this. Q-14 (matrix :192-194) says the flip's timing and sign-off are not specified, so the
   decision belongs to the CTO. A hard-coded `on` in `deploy/selfhost/docker-compose.staging.yml` would flip it for
   every journey on that stack, so it was not done here.
2. Confirm the staging manifest admits `BP-GUARDIAN-LINK-001` and `BP-PAYER-LINK-001`.
3. Re-run `e2e/list-p3-guardian.spec.ts` and record the result.

No seed or spec defect was found: the journey's expectations match the feature rules on the flag-on path.

## Tests (no new test added)

No new failing test was written, because no product defect reproduces. The flag-off and flag-on behaviour is
already pinned by existing passing specs:
- `backend/src/finance/finance-payer-read-purpose.spec.ts:318` "flag OFF: the legacy guardian link still admits a guardian and never a payer".
- `backend/src/identity/identity-FR-018-FR-009-guardian-self-view.spec.ts:318` "flag OFF: the operation is disabled before any read".
- Flag on, guardian and payer self-view, finance read purpose and release loader: `jest --runInBand` over
  `identity-FR-018-FR-009-guardian-self-view`, `identity-FR-021-P-02-payer-self-obligations`,
  `identity-P3-G05-G09-R6-live-disclosure` gave "Tests:       77 passed, 77 total".
- `finance-payer-read-purpose`, `finance-student-record.guard`, `finance-student-finance.controller`,
  `staging-boot-policy.loader`, `release-admission-set.provider`, `identity-FR-005-FR-008` gave "Tests:       83 passed, 83 total".

## Checks (this session)

- `NODE_OPTIONS=--max-old-space-size=8192 npx prisma generate` in backend/: exit 0.
- `tsc -p tsconfig.build.json --noEmit` in backend/ with the heap setting: exit 0. Without it the run aborted
  with exit 134 (heap exhaustion).
- `node scripts/check-release-catalogue.mjs`: "release-catalogue: entries=102 failures=0 catalogue_unmapped_binding_total=3124 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)", exit 0.
- `node scripts/check-tenancy-invariants.mjs`: exit 0.
- `SCAN_ROOT=backend/src ... sh scripts/portal-vacuous-test-ratchet.sh`: "PASS", exit 0.
- `python3 -B scripts/masterpiece/ledger_integrity.py ...`: "PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)", exit 0.
- `node scripts/check-cross-surface-source-proofs.mjs`: "PASS", exit 0.
- Backend regex jest run (census, openapi, contract, ratchet, invariant, projection, conformance, catalogue, scope-matrix, inventory): "Test Suites: 183 passed, 183 total" / "Tests:       1998 passed, 1998 total", exit 0.
- eslint and vitest: not run, because no source file changed.

Not done: mutation proofs (CTO), push, merge, Docker, the staging `.env`, and any staging change.
