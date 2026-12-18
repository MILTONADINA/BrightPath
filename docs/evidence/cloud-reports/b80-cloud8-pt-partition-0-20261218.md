PORTAL REAL TESTS p0: 0 assertion-free and 0 vacuous found, 0 rewritten, 0 left (none found), product defects exposed 0
Beyond the census: 4 surviving mutants and 7 tests with unasserted API-client calls found by mutation probing; 11 test files strengthened, each new assertion mutation-proven. No new clause ids (none needed); no OWNER-ONLY item touched.
DELIVER feature/b80-cloud8-pt-partition-0-20261218, base 3cb2ce2e9d (branch head had moved 3 commits + 3 reverts past it; created at the named commit as instructed). Last test commit 42b1a711b; this report is committed on top of it.

Partition 0 (LC_ALL=C sorted top-level of apps/portal/src, index mod 4 = 0): `.` (no tests), hooks, lib, styles (no tests), types (no tests) -> 88 test files, 434 it/test blocks (578 tests with .each).
Measure (scratch script, not in repo): per it/test block, scan the call's balanced-paren body for expect(/assert/rejects/resolves/expectTypeOf, crediting same-file helpers that assert; also scan for expect(true).toBe(true), self-equal expect(x).toBe(x), literal-subject expects, blocks whose only matchers are toBeDefined/toBeTruthy/not.toThrow/toBeInstanceOf. Result: 0 assertion-free (also 0 with no helper credit), 0 vacuous, 0 skip/only/todo.
Then mutation probing of high-risk subjects (web-session, csv, idempotency) and a scan for tests that mock an API client without asserting its call arguments.

What changed (tests only, no product code):
- lib/web-session/session-purge.test.ts (new): purge serialization, failed purge does not block, wait() covers all queued.
- lib/web-session/stale-sign-in.ordering.test.ts (new): stale sign-in probe waits for the sign-out in flight, also when it rejected.
- lib/web-session/bounded-fetch-body.test.ts: +1 case, re-bounding a bounded fetch returns it unchanged (one timer).
- lib/web-session/navigation-refresh.test.ts: +2 cases; the existing '9999999999999999' hint is not a safe integer, so it never reached the 30 s cap; +30001 ms and MAX_SAFE_INTEGER now do.
- hooks/useParentStudentLinks.test.tsx: rewritten to assert requirePermission args, delete(id, tenant), refusal, unloaded/tenantless profile, failed delete, toasts.
- hooks/useAttendanceSummary.observability.test.tsx: exact GET path; INV-TENANCY-020 no request without school-wide role.
- hooks/useStaff.observability.test.tsx: stats read with the profile school id.
- hooks/useAdvancedAnalytics.observability.test.tsx: exact endpoints on success paths.
- lib/api/enrollments/core.test.ts: exact POST path and four-id body.
- lib/database/transactions.test.ts: exact check/record wire (matches FinanceIdempotencyController DTO) and verdict passthrough.
- lib/web-session/inv-authz-044-...test.ts: exact PATCH path/body wrapped by the PLATFORM_TENANT_LIFECYCLE step-up.

Commands (last lines):
- pnpm --filter @brightpath/portal exec vitest run <90 partition files> x2 -> "Tests  593 passed (593)" both runs, exit 0
- pnpm --filter @brightpath/portal run typecheck -> "PASS", exit 0
- npx eslint <11 changed files> (apps/portal) -> exit 0, no output
- CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline -> "Done in 38.4s", exit 0

Mutation proofs (subject edited by a harness that copies the saved file back and checks git diff is clean; rc=1 = killed):
- session-purge.ts drop chain -> before: 193/193 pass (survived); after: 1 failed. Drop .catch -> 1 failed.
- stale-sign-in.ts drop `await run.ending` -> before: 193/193 + 5/5 pass (survived); after: 1 failed. Unguarded await -> 1 failed.
- bounded-fetch.ts drop already-bounded guard -> before: 4/4 pass (survived); after: 1 failed.
- navigation-refresh.ts drop 30 s cap -> before: 16/16 pass (survived); after: 2 failed. Cap 60000 -> 1 failed.
- useParentStudentLinks.ts wrong tenant -> 1 failed; drop permission check -> 2 failed; guard `!profile` only -> 1 failed (after adding tenantless case; equivalent for null before).
- useAttendanceSummary.ts drop role gate -> 1 failed; wrong path -> 1 failed. useStaff.ts drop school id -> 1 failed.
- enrollments/core.ts drop academicYearId -> 1 failed. transactions.ts drop result / wrong path -> 1 failed each.
- directory-and-reports.ts activate sends 'suspended' -> 1 failed. useAdvancedAnalytics.ts swapped path -> 1 failed.
- Probes killed by existing tests (no change): csrf-proof safe-method set and shape regex, serializeCsv neutralization, stale-sign-in handle check, status-throttle-retry floor and bound, mfa-requirement clear, provisioning binding legal_ack, navigation 401-only/clear, parseCsvLine escape.

Could not run in the cloud: nothing required was skipped. Playwright e2e not in scope.
Decisions for the CTO: none. Note: lib/web-session test files (pre-existing and mine) do not match the portal prettier config; I kept the directory's style and ran prettier on nothing.

LESSONS
- Base branch head moved past the named BASE (3 commits then their 3 reverts) | branched at the named commit 3cb2ce2e9d | RULES.md "git switch -c <DELIVER> FETCH_HEAD" vs D-more.md "create your branch at exactly that commit" disagree when the head moves | no repo check added (coordination docs, not code): brief should say `git switch -c <DELIVER> <BASE-SHA>` after verifying ancestry | `git merge-base --is-ancestor 3cb2ce2e9d FETCH_HEAD` exit 0.
- A boundary test value was refused by an earlier guard, so the boundary it was named for was untested (navigation hint) | added safe-integer cap cases | navigation-refresh.test.ts:21 it.each mixes non-safe-integer with cap intent | class check: mutation probe of each guard clause separately (remove one conjunct, expect a failure) | cap mutant survived 16/16 before, killed after.
- A census of "has an expect" finds nothing while behaviour is unproven (4 surviving mutants, 7 unasserted API calls in a 0-finding partition) | strengthened 11 files | census heuristics count assertions, not killing power | class check: for API-mocking tests, require a call-argument assertion (scan used here: vi.mock of an API module without toHaveBeenCalledWith/mock.calls -> 7 hits before, 0 after) | rerun of the scan returns 1 (hooks/InvoiceDetail.observability, whose hook mock is a page-render test asserting visible states; left as is).
- My mutation harness ran the whole suite when no test imported the subject (vitest with no file args) and timed out | added explicit TESTS/MOD override and an empty-selection exit | scratch harness, not repo | n/a | rerun selected 1 and 29 files.
