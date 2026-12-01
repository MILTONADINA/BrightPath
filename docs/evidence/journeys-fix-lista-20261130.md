# List A journey repairs — partial, 2026-11-30

This is local diagnostic evidence, not journey closure, code convergence or release approval.

## Provisioning: confirmed journey defect

Failure: `run-195931.log:23-53` compares the wire envelope itself to the provisioning result, despite the result being under `data`.
Cause: `apps/portal/e2e/list-a-platform.spec.ts:217` read the top-level object. `backend/src/common/interceptors/response.interceptor.ts:149-155` wraps results; `packages/shared/src/api/client.ts:79-90` unwraps that envelope for the portal, not for Playwright.
Fix: `apps/portal/e2e/list-a-platform.spec.ts:217-223` checks success and reads `envelope.data`, retaining the state, owner-state, UUID and exact six-key assertions.
Authority: `features/feature-14-domain-persistence.md:95` FR-013 and `:215` provisioning status; the response-envelope mechanism is the interceptor above, not an altered product contract.
Portal: read `apps/portal/src/pages/platform/tenant-lifecycle/ProvisioningStatusPanel.tsx:75-89,108-122`; no product change warranted by this evidence.
New test: `apps/portal/src/tests/domain-persistence/list-a-provisioning-envelope.test.tsx:33` exercises the real shared transport with a test-only Axios adapter and the real screen on send and status read. The adapter is a fixture, not a staging response or a service-boundary reproduction.
Result: `npx --no-install vitest run --maxWorkers=3 src/tests/domain-persistence/list-a-provisioning-envelope.test.tsx src/pages/finance/collection/FeeDraftsPage.fr-007.test.tsx src/tests/domain-persistence/US-14.4.provisioning-status.test.tsx src/tests/pages/grades/fr-010.grade-correction.test.tsx` returned `Test Files  4 passed (4)` and `Tests  26 passed (26)`.
Would mutate (not executed): remove shared envelope unwrapping; the screen assertion `findByText(/^Setup is confirmed\./)` fails. Reverting the journey to the top-level body recreates the recorded staging mismatch.

## Fee publication: original failure remains open

Failure: `run-192220.log:34-41` cannot find the dialog alert. No publish HTTP response was captured in that log. Its error-context snapshot at lines 73-76 shows no selected draft, not a recorded server refusal. A server-side cause is not established.
Route: `backend/src/finance/finance-fee-policy.controller.ts:120-140`; capability guard wiring `fee-policy-controller.helper.ts:47-55,84-90`; separation-of-duties check `fee-policy-publish.helper.ts:15-24`.
Fixture shape: `deploy/selfhost/seed/e2e-principals.mjs:141-148` assigns distinct school-scoped finance preparer and approver grants; `synthetic-seed.sql:331-349` supplies the fee policy. No seed change made.
Authority: `features/feature-19-finance-collection.md:33,129,138` requires refusal of draft-only authority and visible denied states.
Portal: read `FeeDraftsPage.tsx`, `FeePublishDialog.tsx`, `use-collection-action.ts`, `collection-errors.ts` under `apps/portal/src/pages/finance/collection/`. The new component test at `FeeDraftsPage.fr-007.test.tsx:134` supplies a 403 and verifies Not permitted remains inside the dialog. It passes without a product change, so it does not reproduce the original staging failure.
Diagnostic change: `apps/portal/e2e/list-a-finance.spec.ts:140-153` captures the publish POST, annotates only status and top-level key names and asserts 403 before asserting the original alert.
Additional independently observed journey defect: the negative `/published and frozen/` selector also matches the explanatory empty-history text. The first new component-test run failed with `AssertionError: expected <p …(1)></p> to be null` and displayed `A version appears here after it is published and frozen.` The negative selector now targets only the actual `Version N published and frozen.` success notice in both tests. This is not claimed to fix the earlier missing-alert assertion.
Existing backend boundary checks: from backend, `npx --no-install jest --runInBand --testPathPatterns 'fee-policy-publish.service.spec.ts|finance-fee-policy.controller.spec.ts'` returned `Test Suites: 2 passed, 2 total` and `Tests:       35 passed, 35 total`. No new failing server reproduction is claimed.
Would mutate (not executed): map 403 to server instead of denied; the new `expect(alert).toHaveTextContent('Not permitted')` assertion fails.
Open: capture the actual failed journey response and determine why the selected draft/dialog disappears. Candidates include an intervening navigation/remount or response-handling path; neither is established.

## Grade correction: remains open

Failure: `run-192717.log:26` says `Test timeout of 30000ms exceeded.` No failing wait or correction response appears in the log.
Read the journey `apps/portal/e2e/list-a-grades.spec.ts:216-270`, and portal `apps/portal/src/components/grades/lifecycle-publication/CorrectGradeDialog.tsx` and `GradeHistoryPanel.tsx`.
The error-context snapshot at lines 249-270 contains v7 Published, v6 Approved and v5 Submitted with the correction reason. This is evidence of progression through correction, not proof that the whole journey completed or that increasing a timeout fixes it.
Existing portal correction tests passed in the four-file run above. No new service-boundary reproduction, cause, product fix, timeout relaxation or closure is claimed.
Open: identify the timed-out step and capture correction/publication responses without credentials before deciding whether to change the journey budget or product behavior.

## Checks executed here

- From backend, `DOTENV_CONFIG_PATH=/dev/null NODE_OPTIONS=--max-old-space-size=8192 npx --no-install prisma generate`: `prisma_generate_exit=0`. dotenv was directed to /dev/null to avoid reading secrets.
- From backend, `NODE_OPTIONS=--max-old-space-size=8192 npx --no-install tsc -p tsconfig.build.json --noEmit`: `backend_typecheck_exit=0`.
- Portal tests above: `portal_tests_exit=0`.
- From portal, `npx --no-install eslint --no-ignore --max-warnings=0 e2e/list-a-finance.spec.ts e2e/list-a-platform.spec.ts src/pages/finance/collection/FeeDraftsPage.fr-007.test.tsx src/tests/domain-persistence/list-a-provisioning-envelope.test.tsx`: `portal_eslint_exit=0`. Initial invocation without --no-ignore failed because the existing config ignores e2e; no rule was suppressed.
- Root `node scripts/check-release-catalogue.mjs`: `release_catalogue_exit=0`.
- Root `node scripts/check-tenancy-invariants.mjs`: `tenancy_invariants_exit=0`.
- Root requested backend vacuous-test ratchet pipeline: `PASS`, `vacuous_ratchet_exit=0` (pipefail enabled).
- Root requested ledger-integrity pipeline: `PASS: ledger integrity derivation holds (INV-VERIFY-066..075 ledger rules)`, `ledger_integrity_exit=0`.
- Root requested cross-surface source-proof pipeline: `PASS`, `cross_surface_proofs_exit=0`.
- `git diff --check`: `diff_check_exit=0`.

Blocking command from backend:
`npx --no-install jest --runInBand --testPathPatterns '(census|openapi|contract|ratchet|invariant|projection|conformance|catalogue|scope-matrix|inventory)[^/]*\.spec\.ts$'`
Tool returned exactly `Error executing tool 'terminal': timed out after 420.0s`. No real exit code or complete test result was returned; this required gate is NOT verified. Per worker instructions, stopped implementation rather than inventing a result. No backend files changed, no full backend suite, Docker, staging mutation, migration application or mutation proof was run. Staging journeys were not rerun. This partial change does not close the three-failure task.
