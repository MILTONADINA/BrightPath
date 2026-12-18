VERDICT: ACCEPT - all four findings of the portal-tests-p1 verdict are repaired, and each of the 17 product fixes has a test that fails when its file goes back to fd1e9d8ec (14 of 14 reverts killed); typecheck, vacuous ratchet, eslint and all 654 changed test files pass.

Reviewed: feature/b80-cloud7-repair-portal-tests-p1-20261218 @ 7786e0ed0. BASE 3cb2ce2e9d is its merge-base with origin/dev and an ancestor. The old verdict covered up to fd1e9d8ec; the 15 commits after it change 675 files.
Files outside apps/portal/src: the vacuous baseline and three cloud-report files only. No spec, gate, script, config or backend change.

## Old findings
1. BLOCKER (AuditLogViewer.test.tsx `.at(-1)`): REPAIRED. Lines now use `calls[calls.length - 1]`.
   `pnpm --filter @brightpath/portal run typecheck` -> "PASS" ("portal typecheck: 0 errors (baseline 0 ...)"), exit 0.
2. Missing report: REPAIRED. `docs/evidence/cloud-reports/b80-cloud8-pt-p1-20261218.md` exists, and line 1 starts `PORTAL REAL TESTS p1: 19 assertion-free and 1418 vacuous found, 1075 rewritten, 361 removed ... 1 left (locale-parity:178 ...)`.
   The repair report b80-cloud7-repair-portal-tests-p1-20261218.md is also present.
3. Coverage: REPAIRED. The baseline went 1443 -> 7 (`git diff BASE..HEAD -- apps/portal/.vacuous-test-baseline`: only lowered).
   `sh scripts/portal-vacuous-test-ratchet.sh` -> "portal vacuous tests: 7 (baseline 7) over 27193 tests in 3315 files" / "PASS", exit 0. The leftover count and its reason are reported.
4. Defects a/b/c: RECORDED in b80-cloud8-pt-p1-20261218-defects.md.
   - ExamSchedulingTab.tsx:24-60 (line 56).
   - DunningScheduler.tsx and WebhookTestingPanel.tsx (line 34).
   They are not fixed; they need product decisions.

## New findings (repair range fd1e9d8ec..HEAD)
5. note: I read every product hunk. Each fix is narrow, and each one fails closed or only adds visibility:
   - ErrorState replaces a fake empty state in ActiveSessionsList, AuditLogViewer, TenantDirectory, SecuritySettingsPage and ConsentManager. In SecuritySettingsPage all hooks run before the early returns.
   - The TenantDirectory "Active" count uses the same `active !== false` predicate as the row badge and the Restrict/Lift button.
   - AISettingsUsageSection: `limit ?? inf` (limit is typed `number | null`), and the progress bar shows only when `limit > 0`.
   - MobileCard: role, tabIndex and onKeyDown are set only when onClick is given.
   - UsernameLoginForm: the `name=` override of register() is removed.
   - TextField and PhoneField: aria-required only (no native required, so submit behaviour is unchanged).
   - Menu keys use url or title:url.
   No regression found.
6. note (open, as the report says): SecurityEventsList maps 'high' to Warning, but 'medium' still shows Info. That severity scale needs a CTO decision.
7. note: the repair report says "8 commits" for 9 fix-commit messages (c679dfd91..c6a8e062b). The count is cosmetic; every listed fix is present.
8. Hygiene - OK.
   - Added lines in apps/portal/src (fd1e9d8ec..HEAD) contain no .skip/.only/.todo/xit/xdescribe, `as any`, `as unknown as`, eslint-disable, ts-ignore/expect-error/nocheck or `|| true` (grep count 0).
   - Expect lines: 841 removed, 2929 added. 828 of the removed are toBeTruthy/toBeDefined. I checked the other 13 by sample. chart useChart toThrow is re-homed at chart.test.tsx:138. Summarisation/OCR is re-homed at AISettingsLanguageCard.test.tsx:37. The GradeWorkflowStatusConfig length check became an exact key-set equality. The AuditLogViewer `.at` lines are re-homed as calls[length-1].
   - No test file was added or deleted. Changed product files are all <=300 lines.

## Commands (last lines)
- `npx vitest run --maxWorkers=2 <654 changed test files, 4 chunks>` -> 170/170 files, 1013 tests; 170/170, 1153; 170/170, 651; 144/144, 810 - all EXIT=0 (3627 tests)
- `npx vitest run <17 product-fix test files>` -> "Test Files 17 passed (17) / Tests 91 passed (91)" EXIT=0
- `pnpm --filter @brightpath/portal run typecheck` -> "PASS" EXIT=0
- `sh scripts/portal-vacuous-test-ratchet.sh` -> "PASS" EXIT=0
- `npx eslint <17 changed product files>` -> no output, EXIT=0
- `bash -n scripts/ci-local-gates.sh` EXIT=0; `node scripts/check-spec-traceability.mjs` -> "PASS" EXIT=0

## Own mutation proofs
Method: replace the product file with its fd1e9d8ec version, run its test, then `cp` the saved file back. `cmp` was identical every time, and `git status` was clean afterwards.
| product file reverted | result |
|---|---|
| MobileCard | 1 failed / 3 |
| TenantDirectory | 2 failed / 11 |
| AISettingsUsageSection | 1 failed / 5 |
| UsernameLoginForm | 1 failed / 2 |
| SecurityEventsList | 1 failed / 7 |
| UpcomingEventsCard | 1 failed / 5 |
| AuditLogViewer | 2 failed / 6 |
| TextField | 1 failed / 4 |
| ConsentManager | 2 failed / 6 |
| ActiveSessionsList | 2 failed / 7 |
| AppHeader | 1 failed / 3 |
| IconSidebar | 1 failed / 3 |
| PhoneField | 1 failed / 6 |
| PaymentGatewayCard | 1 failed / 10 |
Not individually mutated: SecuritySettingsPage, AppSidebar and FloatingMenu. Their tests pass in the 17-file run.

## Collisions
No clause ids or gate numbers were added, so there is nothing to collide on.

## Environment artifacts (not branch defects)
- The first vitest run had 2 files fail with "Cannot read properties of undefined (reading 'BffMfaChallengeController_factors')". The cause was the symlinked @brightpath/shared resolving to another checkout; once that was fixed, they passed (8/8).
- Two typecheck runs were SIGKILLed by OOM while sibling verifiers ran. The third, run alone, gave PASS.

## Not run here
- Full portal suite.
- ci-local-gates.sh.
- Playwright e2e.
- The canonical backend battery (no backend change).
