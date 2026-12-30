# Mount-scope checker sweep and coverage margin, 2026-12-01

Branch: fix/mount-scope-checker-20261201 (from dev 0bfa145a72).
Commits: 08586b8dd4 (checker, part A), bbb2f0fa3b (merge of receipt fix 9359b75019), and the coverage commit (part B).

## Part A: INV-VERIFY-097 checker

The checker scanned only jest-collected spec files. The canonical receipt mounts only backend/, so it missed escapes reached through (1) support modules a spec imports, (2) spawned `.cjs`/`.mjs` runners, and (3) path constants that resolve above backend/ and are used in a child process.

Change (scripts/check-backend-jest-mount-scope.mjs):
- Relative imports/requires of support modules (`testing/`, `*.fixtures.ts`, `*.spec-helper.ts`, `*.helper.ts`, `-runner.cjs/mjs/js`) are followed transitively, and findings are attributed to the spec that reaches them.
- Every backend/ `.cjs`/`.mjs`/`.js` named in a spawn/execFile/fork call is followed.
- An import or spawned script that resolves above backend/ is an escape.
- An unanchored path built by join/resolve is an escape when used (passed to a call or interpolated).

Selftest: 13 cases (5 existing, 8 new clean/violating closure shapes).

Mutation proof (throwaway copies, not committed):
- Spawn-follow removed: `FAIL: selftest "a spawned runner reads supabase/ above backend/" expected 1 finding(s), got 0` (rc=1).
- Used-constant rule removed: `FAIL: selftest "an unanchored path constant used inside a spawned child escapes" expected 1 finding(s), got 0` (rc=1).

Results on the real tree:
- dev 0bfa145a72 before the fix: 13 suites named. Ten are the receipt suites: principal-exit-fence.count.pglite, fr-016-recovery-revocation.pglite, fr-016-recovery-followups.pglite, and seven release-authority specs using testing/*.fixtures.ts. The other three are invariant specs (below).
- After merging 9359b75019: 3 suites named, the invariant specs. Rule not weakened.

Three remaining escapes (real, not fixed here; reported as open):
- common/invariants/money-statutory-rate-config.spec.ts, sec-log-response-redaction.spec.ts, time-tenant-calendar-day.spec.ts reach `REPO_ROOT = resolve(__dirname, '..', '..', '..', '..')` through invariant-source-scan.helper.ts. `walkSourceFiles` wraps `readdirSync` in `try { } catch { continue; }`, so inside the mount the walk returns no files instead of failing. These suites were not in the receipt's failing list, which fits a silent pass. This is a reading of the code; the canonical receipt was not run here to confirm the silent pass.

Deliberately not followed: production modules (for example full-platform-coverage-claims.scan.ts). Following them flagged 17 more specs whose default root parameter is never invoked by the suite.

## Part B: coverage margin

Measurement: jest over every spec that names each target module (48 specs, then 51 after the new specs), with coverage limited to the 12 target files. This is not the canonical run. Uncovered statements are counted from coverage-final.json.

Before (statements uncovered / total): attendance-mark-authorization.helper.ts 3/40; calendar-events.service.ts 1/68; payment-recredit.ts 1/168; guardians-links-concurrency.helper.ts 16/67; parents-access-scope.helper.ts 5/82. The other seven targets were already at 0 uncovered in this set: owner-school-provisioning.helper, misc-event-subresource-authz.helper, communication-permission-projection.helper, import.processor, principal-approvals.service, settings-system.service, users-locale-preferences.service. Total: 26.

After: attendance-mark-authorization.helper.ts 1/40 (line 82); parents-access-scope.helper.ts 1/82 (line 70). Total: 2. Both are unreachable through the public API:
- attendance line 82: `consumeAttendanceMarkAuthorization` re-derives the scope from frozen rows that were already validated at mint time, so the mismatch branch cannot fire.
- parents line 70: `scopeFromRoleRows` never returns an empty scope for a non-empty admin row list, and line 67 already denies empty lists.

New tests (all behaviour assertions, no casts in the new code):
- guardians/guardians-links-concurrency.helper.cov.spec.ts (new): unlink, delete and update, including the absent-link and concurrently-removed paths.
- parents/parents-access-scope.helper.cov.spec.ts (new): incomplete request refused before any lookup, self access, principal class-info access, and other-school refusal.
- finance/payment-recredit.cov.spec.ts (new): expected-status conflict refuses before any update.
- attendance/attendance-mark-authorization.helper.cov.spec.ts (appended): organization scope mismatch, incomplete guard context.
- calendar/calendar-events.service.cov.spec.ts (appended): all-day flag written.

The brief's per-file counts (10, 8, 7, 7, 6, 6, 6, 5, 4, 4, 4, 4; 71 total, 60 required) do not reproduce. Under the measurement above, at most 26 statements are uncovered in these files, and the global uncovered set is a subset of that, so 60 statements cannot come from these files. The margin gain here is at most 24 statements. The canonical run is needed for the true global figure.

## Checks

- Selftest: `PASS: 13 mount-scope selftest cases` (rc=0).
- Checker on the real tree after the merge: `FAIL: 3 backend jest spec(s) read outside backend/` (rc=1), listed above.
- `node --test scripts/script-tests-registered.test.mjs`: `ℹ pass 10`, `ℹ fail 0` (rc=0). No node test is registered for the checker, so no new test was added there.
- `node scripts/check-spec-traceability.mjs | tail -1`: `PASS` (rc=0).
- Vacuous ratchet: `backend vacuous tests: 27 (baseline 27) over 54306 tests in 6592 files`, `PASS`.
- Coverage subset after: `Tests: 763 passed, 763 total`, `Test Suites: 51 passed, 51 total` (before: 745 and 48).
- ESLint on the five touched spec files: rc=0.
- Prettier on the five touched spec files: `All matched files use Prettier code style!`. Prettier also reflowed some untouched lines in the checker; the task's prettier check requires it.
- Spec type check (scratch tsconfig extending backend/tsconfig.json, only the five spec files): 0 errors.
- `tsc -p tsconfig.build.json --noEmit`: rc=1, 36 errors, none in touched files. The errors are in 13 untouched files and reference fields such as `revoked_at` that exist in prisma/schema.prisma, which points to a stale generated Prisma client.

Known gaps:
- The brief's "no casts" rule is honored in new code. Two pre-existing `as never` casts in calendar/calendar-events.service.cov.spec.ts (lines 19 and 29) predate this work and were left alone.
- Prisma fakes in the new specs are built with Object.create(PrismaService.prototype) or Object.create(null), which bypasses static checking of the fake's shape.
