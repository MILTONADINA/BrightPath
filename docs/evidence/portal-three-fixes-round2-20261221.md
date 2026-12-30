# Portal three fixes — round 2

verdict: DONE for the bounded round-2 task; the original attendance journey remains a follow-up, not a release-ready claim.

## Parts

- Restore behavior already built by c4bc6128b3; no product implementation changed here. BackupRestoreConsole.tsx:111 prepares a candidate and :119-124 waits for confirmed input. BackupRestoreDialog.tsx:35 starts blank, :54 has the truthful recovery warning, and :70-71 requires the exact phrase.
- Stale tests confirmed at launch: tests/pages/platform/BackupRestoreConsole.test.tsx:193-205 and :220-228 expected upload-triggered restore; BackupRestoreDialog.test.tsx:48 promised automatic recovery backup, :65 and :70 expected the old unguarded button. Updated both console flows to type the phrase and click Restore data; updated warning and button expectations and typed input before the dialog callback assertion. No test or assertion removed.
- Dead communication capability request already removed by c4bc6128b3; lib/api/comm-safety.ts:116-126 returns empty domain grants without a speculative request. No change in this round.
- Attendance reload wiring intentionally untouched under round-2 instruction 2.

## Assertion and test counts

Command: node docs/evidence/portal-three-fixes-round2-review.mjs
The script counts TypeScript AST calls to expect and it on c4bc6128b3 versus the working files, asserting equality:

    ASSERTIONS BackupRestoreConsole.test.tsx before=45 after=45; tests before=12 after=12
    ASSERTIONS BackupRestoreDialog.test.tsx before=14 after=14; tests before=6 after=6

## First twenty source-to-handler reviews

Read-only reproduction: node docs/evidence/portal-three-fixes-round2-review.mjs
This scans controller classes in all non-test backend TypeScript sources, including array paths and parameter handlers, rather than trusting only .controller.ts filenames. Each output row includes the original callsite, resolved path, method and matching handler source. Manual source review additionally checked route-bearing composites in the six affected domains: no hidden Get/Post/Patch/All route binding supplies the absent routes. App setup uses the api/v1 prefix (backend/src/app-setup.ts:158); this is not an alternate domain mount. No runtime server, database, browser or live availability proof is claimed.

Positive matches:
1. GET /analytics/advanced/class-performance: useAdvancedAnalytics.ts:286 only interpolates an optional query string, not a path suffix. Handler advanced-analytics.controller.ts:122; AnalyticsModule controllers at analytics.module.ts:108, imported by AppModule at app.module.ts:263.
2. GET /communication/announcements: useAnnouncements.ts:113 likewise interpolates only an optional query string. Handler communication-announcements.controller.ts:52; CommunicationModule controllers at communication.module.ts:177, imported by AppModule at app.module.ts:246.

Absent method/path bindings (the script prints exact portal source locations):
3. GET /platform/performance — platform metrics/health routes are not this path.
4. GET /tvet/competency-rule-versions/:id — competency unit version reads do not provide a rule-version read.
5. GET /tvet/students/:id/units/:unit/attempts — tvet-competency-attempts.controller.ts:65 provides POST only.
6. GET /tvet/accommodations — tvet-competency-attempts.controller.ts:124 provides POST only.
7. GET /tvet/students/:id/awards/decisions — tvet-competency-awards.controller.ts:106 provides POST only.
8. GET /analytics/risk/scores — analytics-risk.controller.ts:51 provides alerts; :75 and :94 are calculation POSTs, not score reads.
9. GET /analytics/risk/scores/:id — same distinction.
10. GET /analytics/risk/dashboard-stats — analytics dashboard/stats is a different projection/path.
11. POST /communication/notifications/bulk — communication-broadcasts.controller.ts:47 and :64 provide notification listing/mark-read, not bulk creation. The notifications controller family is under /notifications, not /communication/notifications.
12. GET /grades/transcripts/requests — transcript request subresources are mounted under grades/transcript-requests, not this path.
13. POST /grades/transcripts/requests — same distinction; do not infer payload compatibility.
14. PATCH /grades/transcripts/requests/:id — same distinction.
15. GET /grades/mean-scores — no mean-score read handler.
16. POST /grades/mean-scores/compute — no compute handler.
17. GET /grades/list — grades-read.controller.ts:45 lists at GET /grades, not /grades/list; no parameter route rescues /grades/list.
18. GET /hod/department/:id/analytics/mean-scores — hod-analytics.controller.ts:66 offers coverage, not mean scores.
19. POST /platform/custom-reports — platform-insights.controller.ts:63 provides GET only.
20. POST /platform/custom-reports/:id/run — no run handler.

Source module registration checked in analytics.module.ts, communication.module.ts, tvet.module.ts (TVET_CONTROLLERS spread), grades.module.ts, hod.module.ts and platform.module.ts; these modules are imported by AppModule. No missing candidate above has even a matching source method/path binding, so registering further controllers with the same inspected bindings would not supply it. Route absence is a source finding, not an authorization bypass or release-admission assertion.

    REVIEW first=20 mounted=2 missing=18; source review only, not a live availability claim

## Tests and checks executed this session

Dependency prerequisite:
CI=true timeout 300 pnpm install --frozen-lockfile --prefer-offline
Output: Already up to date; last line: Done in 32s.

Memory guard before tests:
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600
Output: OK level=1 swap_rate=0p/s available=70.5GB swap_used=0.0GB

One run per selected test file, in a single invocation (including the additional transport regression for completeness):
nice -n 10 pnpm --filter @brightpath/portal exec vitest run --no-coverage --reporter=verbose src/tests/pages/platform/BackupRestoreConsole.test.tsx src/tests/pages/platform/BackupRestoreDialog.test.tsx src/pages/platform/BackupRestoreConfirmation.test.tsx src/lib/api/comm-safety-capabilities.test.ts src/pages/platform/BackupRestoreTransport.test.tsx --maxWorkers=2
Output: Test Files  5 passed (5); Tests  22 passed (22).
Wrapper last line: ROUND2_TEST_EXIT=0
Console: 12 tests; dialog: 6; confirmation: 1; capability: 1; transport: 2.
No repeat passing test run. No new product guard was built: failing-first and mutation proofs belong to c4bc6128b3 and its historical evidence, not this session; they are not re-claimed as current executed proofs.

From apps/portal:
pnpm exec eslint src/tests/pages/platform/BackupRestoreConsole.test.tsx src/tests/pages/platform/BackupRestoreDialog.test.tsx --no-warn-ignored --max-warnings=0
Last wrapper line: ROUND2_ESLINT_PASS

node scripts/check-backend-jest-mount-scope.mjs
Last line: PASS: 7056 backend jest specs read only inside backend/ (INV-VERIFY-097)

nice -n 10 node --test scripts/script-tests-registered.test.mjs
Output: ℹ pass 15; ℹ fail 0; last line: ℹ duration_ms 81.810084

Final portal typecheck (one invocation):
python3 "$HOME/Library/Application Support/BrightPath/tools/workers/mem-guard.py" --wait 600 && nice -n 10 pnpm --filter @brightpath/portal typecheck
Output: portal typecheck: 0 errors (baseline 0, syntax-class 0); PASS
Wrapper last line: ROUND2_TYPECHECK_EXIT=0

## Handoff

catalogue_entries_needed: [] — no new endpoint or operation introduced.
regen_needed: [] — no contract source changed.
baseline_changes_needed: [] — no baseline edited.
follow_ups:
- Attendance committed-register reload wiring remains assigned to the other attendance-client job; no corrections files changed here.
- The eighteen proven missing method/path candidates above need owner-directed removal or contract-compatible real-handler integration in their respective caller lanes. Do not invent backend routes or substitute mismatched DTOs.
- Continue the census review after candidate twenty and resolve dynamic wrapper calls; this is not an exhaustive portal-wide closure claim.
unrun:
- pnpm --filter @brightpath/portal exec playwright test e2e/list-a-attendance.spec.ts --workers=2 (browser/local seed; attendance not in this round).

## LESSONS

Stale restore tests asserted automatic destructive action and a recovery promise | type the phrase in both successful/refused console flows and the dialog callback flow; correct the warning/button expectations | test fixtures encoded the old contract at the launch locations above | retain all expect/it calls and rerun mounted confirmation/transport regressions | AST counts unchanged and all 22 selected tests pass.

The initial route census treated query-string interpolation as a path suffix | resolve the two exact source expressions before matching | portal-three-fixes-route-census.mjs:18 represents all template spans identically | source-to-module review and read-only reproduction distinguish positive mounted handlers from absent method/path bindings | first 20: two mounted matches and eighteen absent bindings.
