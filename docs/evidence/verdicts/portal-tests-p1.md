VERDICT: FIX - the rewrites are real (25 of 25 mutations killed, scope is clean), but the branch adds 2 portal typecheck errors that make the ratchet fail, has no report file, and leaves about 860 vacuous blocks unreported.
Branch origin/feature/b80-cloud8-pt-p1-20261218 @ fd1e9d8ec vs BASE 3cb2ce2e9d; worktree /home/user/wt/pt1; verified 2026-12-18 08:09-08:35 UTC.

Scope: partition 1 = {components, i18n, pages, tests} (the dirs of src plus `.`, sorted with LC_ALL=C; `.`=0). All 455 changed files are existing `*.test.ts(x)` under apps/portal/src/{tests 445, components 5, pages 5}; all are modified (M), none added or deleted. No product, config, snapshot or out-of-partition file is changed. i18n has no tests.

Findings
1. apps/portal/src/tests/components/security/AuditLogViewer.test.tsx:63,66 - BLOCKER. `hook.calls.at(-1)` needs lib es2022, so the portal typecheck ratchet goes from 0 to 2 errors (TS2550 "Property 'at' does not exist on type 'Filters[]'"). The lines come from commit 0f2b523ff (`git log -L63,63:...`). Evidence: `pnpm --filter @brightpath/portal run typecheck` -> "FAIL: error count rose 0 -> 2." exit 1. Fix: use `hook.calls[hook.calls.length - 1]`.
2. Missing report file - SHOULD-FIX. RULES.md requires `docs/evidence/cloud-reports/b80-cloud8-pt-p1-20261218.md` with the first line `PORTAL REAL TESTS p1: ...`. `git ls-tree -r HEAD --name-only docs/evidence/cloud-reports | grep pt` gives nothing. Commit 0f2b523ff's message says "defects found are recorded in the cloud report", but no such report exists.
3. Coverage incomplete and unreported - SHOULD-FIX. I counted with a heuristic (`python3 -I vac.py`, it-blocks whose only expects are `expect(container|container.firstChild|true).toBeTruthy/toBeDefined`): base 1310 blocks in 985 files, head 863 blocks in 622 files. `grep -rhoE 'expect\((container|container\.firstChild)\)\.toBe(Truthy|Defined)\(\)'` over components/pages/tests: base 1320, head 872. Files that are entirely vacuous are still untouched, for example tests/pages/Privacy.test.tsx:48 and tests/pages/attendance/AttendanceStatsDashboard.test.tsx:47 (1 it, 1 expect each). The brief allows `<k> left (why)`, but only through the report, which is missing (finding 2). Either finish the work or report the k count and the reason.
4. Product defects that the tests document but nobody reports (the branch has no report) - NOTE, to be recorded in the report, not fixed:
   a. components/exams/ExamSchedulingTab.tsx:25 - the schedule, stats and conflicts are a hard-coded `scheduledExams` sample array. The test header at tests/components/exams/ExamSchedulingTab.test.tsx:4-6 admits it.
   b. components/owner/billing/DunningScheduler.tsx:56 - "Save Schedule" only toasts success and never persists. Test title: "local only: no persistence call exists".
   c. components/owner/billing/WebhookTestingPanel.tsx:70 - the webhook test is simulated with `setTimeout(1500)` and makes no backend call. The test asserts a "simulated pass".
5. Hygiene - OK. Added lines contain no .skip/.only/.todo/xit/xdescribe/`as any`/`as unknown as`/eslint-disable/ts-ignore/ts-expect-error/ts-nocheck, no added `expect.anything`, and no added `toBeDefined()`. Of the 507 removed expect lines, 460 are `toBeTruthy()` (render-without-crash or getBy(...)). I inspected the other 47 removed expects: each moved into an unconditional form (if-guards became `expect(form).not.toBeNull()` / `toHaveBeenCalledTimes(1)`, try/catch became `rejects.toThrow`) or into a stronger assertion (the useFees arithmetic tautologies became real `useRecordPayment` calls). Test-count drops are deletions of `renders without crashing` + `expect(container).toBeTruthy()` blocks, which is acceptable. The new `getByText(...).toBeTruthy()` style (about 240 added lines) is not vacuous because getBy throws, but `toBeInTheDocument` is preferable - NOTE.

Commands (last lines)
- vitest run 1, all 455 files (`npx vitest run --maxWorkers=2 <files>` in apps/portal): "Test Files 455 passed (455) / Tests 4021 passed (4021)" EXIT 0
- vitest run 2, same: "Test Files 455 passed (455) / Tests 4021 passed (4021)" EXIT 0
- `pnpm --filter @brightpath/portal run typecheck`: "FAIL: error count rose 0 -> 2." exit 1 (finding 1)
- `npx eslint <455 files>` (apps/portal): no output, EXIT 0

Mutation sample: 25/25 killed. Each mutation was applied with perl to the product file and the original restored by `cp` from /tmp/claude-0/pt1/save. `git status --porcelain` showed no tracked changes after each run (the only untracked entries are the pre-existing node_modules symlinks).
| # | test (file:line) | mutation (product file:line) | result |
|1|tests/components/auth/PermissionGate.test.tsx:71 requireAll denies|components/auth/PermissionGate.tsx:71 hasAll->hasAny|1 failed / 7 passed|
|2|tests/components/guards/StepUpVerification.test.tsx:128 invalid code refused|components/guards/StepUpVerification.tsx:109 `result.success`->true|1 failed / 8|
|3|StepUpVerification.test.tsx:115 sends to profile phone|StepUpVerification.tsx:78 sendOTP(other number)|1 failed / 8|
|4|tests/components/auth/FeatureGuard.test.tsx:72 fails closed on throw|components/auth/FeatureGuard.tsx:51 catch sets canAccess(true), no error|1 failed / 5|
|5|tests/components/auth/EmailVerificationGate.test.tsx:34 60s cooldown|components/auth/EmailVerificationGate.tsx:33 countdown 60->0|1 failed / 3|
|6|tests/components/platform/PrincipalTransferRequests.test.tsx:78 sends owning tenant|components/platform/PrincipalTransferRequests.tsx:47 drop tenant_id|2 failed / 5|
|7|tests/components/owner/RequestPrincipalTransfer.test.tsx:83 trimmed reason|components/owner/RequestPrincipalTransfer.tsx:63 no trim|1 failed / 6|
|8|tests/pages/finance/PaymentGatewaysPage.test.tsx:129 coming-soon never toggled|pages/finance/PaymentGatewaysPage.tsx:124 drop !isComingSoon guard|1 failed / 7|
|9|tests/components/security/ActiveSessionsList.test.tsx:55 revokes exactly that session|components/security/ActiveSessionsList.tsx:80 revoke sessions[0]|1 failed / 4|
|10|tests/pages/settings/SessionManagementPage.test.tsx:107 keeps current|pages/settings/SessionManagementPage.tsx:90 keepCurrent false|1 failed / 6|
|11|tests/pages/platform/BackupRestoreConsole.test.tsx:174 release-disabled refusal|pages/platform/BackupRestoreConsole.tsx:89 disabled check->false|1 failed / 11|
|12|tests/pages/settings/AccessibilitySettingsPage.test.tsx:134 403 shown as denied|pages/settings/AccessibilitySettingsPage.tsx:68 `else if (error)`->false|1 failed / 9|
|13|tests/components/fees/MpesaPaymentStatus.test.tsx:19 masked phone|components/fees/MpesaPaymentStatus.tsx:59 slice(0,4)->(0,6)|1 failed / 5|
|14|tests/components/fees/BankTransferDialog.test.tsx:151 amount in invoice currency|components/fees/BankTransferDialog.tsx:48 currency->"USD"|3 failed / 7|
|15|tests/components/mobile/PullToRefresh.test.tsx:63 no refresh below threshold|components/mobile/PullToRefresh.tsx:14 threshold 80->40|1 failed / 6|
|16|tests/components/shared/SecureForm.test.tsx:97 sanitizes by default|components/shared/SecureForm.tsx:73 skip sanitizeObject|1 failed / 10|
|17|tests/components/entitlements/UpgradeCTA.test.tsx:38 navigates to billing|components/entitlements/UpgradeCTA.tsx:88 /settings/billing->/settings|1 failed / 3|
|18|tests/hooks/useFees.test.tsx:314 exact decimal-string audit|hooks/useFees/invoices-payments.ts:233 amount->String(Number())|1 failed / 12|
|19|tests/hooks/useStripe.test.ts:131 refuses without tenant|hooks/useStripe.ts:25 drop tenant_id check|1 failed / 11|
|20|tests/components/gdpr/CookieConsent.test.tsx:77 Reject All necessary only|components/gdpr/CookieConsent.tsx:72 functional true|1 failed / 6|
|21|tests/pages/platform/TenantDirectory.test.tsx:143 Restrict vs Lift|pages/platform/TenantDirectory.tsx:121 flip active check|2 failed / 7|
|22|tests/components/staff/AssignmentDialog.test.tsx:164 exact DTO payload|components/staff/AssignmentDialog.tsx:108 isClassTeacher false|1 failed / 16|
|23|tests/components/settings/PaymentGatewaySettings.test.tsx:67 read failure hides Save|components/settings/PaymentGatewaySettings.tsx:59 drop loadError|1 failed / 6|
|24|tests/components/security/AuditLogViewer.test.tsx:58 forwards filters|components/security/AuditLogViewer.tsx:13 entity_type undefined|1 failed / 3|
|25|tests/components/owner/billing/WebhookTestingPanel.test.tsx:60 invalid JSON error toast|components/owner/billing/WebhookTestingPanel.tsx:91 drop toast.error|1 failed / 4|
Logs: /tmp/claude-0/pt1/save/M*.log. Mutation script: /tmp/claude-0/pt1/mut.sh.

Not run or not covered: no mutation in the 10 changed files outside src/tests (they only add non-empty guards before loops, which I read and accept). The vacuous-block count is a regex heuristic, not an AST census. The canonical backend battery and ci-local-gates were not run (this branch is portal tests only).
