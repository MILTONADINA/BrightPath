VERDICT: FIX — both rulings hold on the code today (no unnamed purpose is admitted, no debt set covers a list A operation, and the journey is admitted only when named), but INV-AUTHZ-357 checks only the hand-declared coverage, so a debt guard placed on a list A route passes every test, and the range still carries two banned `as unknown as` casts.

Branch `feature/b80-cloud9-admission-remaining-rulings-20261218` @ b116d53a9. BASE: `origin/feature/first-school-integration-20261215` no longer exists on origin (`git ls-remote` finds no such ref), so BASE = merge-base with `origin/dev` = c3de3d9e8 (`git merge-base --is-ancestor` exit 0). Range: 4 commits, 58 files, +3800/-224. The last commit b116d53a9 (the rulings: 12 files) was read hunk by hunk. The earlier three commits (4ba3b7ab0, afd532332, 5d50176b9) were already verified on their own verdict branches. Here they were only re-tested and hygiene-checked.

## Findings
1. should-fix: `backend/src/release-authority/static-set-debt-coverage.inv-authz-357.spec.ts` (the whole spec) and `static-set-debt-coverage.spec-helper.ts`.
   - The `catalogue` and `rows` fields of every entry are typed in by hand, and 8 entries have `vocabulary: null` (3 of them are decorator-scanned). Nothing works out which routes each debt guard actually sits on.
   - My mutation M4 put `LibraryReleaseGuard` (a debt set) first in the `@UseGuards` of the list A route `POST /enrolment-memberships` (enrolment.membership.create, BP-ENROLMENT-CREATE-001). Every test still passed:
     - `jest static-set-debt-coverage manifest-admission-census`: `Tests: 20 passed, 20 total`
     - `jest production-mode-admission-census`: `Tests: 3 passed, 3 total` (the census doubles route guards)
   - So the ruling "none covers an operation the profile enables" is enforced only against what the coverage declares, not against where the guards are placed.
   - Today the property does hold. My independent scan matched all 39 list A catalogue bindings to their controller handlers. None of those controller files references any of the 23 debt-set guards or decorators: every file shows count 0 for the guard regex. The global guards are keyed on metadata or on the legacy suffixes only.
   - The 32 list A rows that have no catalogue entry hit no debt-set file. The only hits are the BP-AUDIT-WRITE-001 comment in alumni-dm-write.helper.ts and a denylist string.
   - Repair: derive each debt guard's route set (decorator and UseGuards scan, like `decoratorIds`), map the routes to catalogue bindings, and fail on any list A row. Add "a debt guard on a list A route" to the 357 Falsified by.
   The fail-closed direction holds: a misplaced guard refuses, it never admits. So this is an availability and enforcement gap, not a security hole.
2. should-fix (RULES ban; it came in with 4ba3b7ab0 and is still at the tip): `backend/src/release-authority/runtime-operation-admission.helper.spec.ts:69` (`} as unknown as ExecutionContext;`) and `:255` (`} as unknown as Reflector);`). Evidence: `git grep -n "as unknown as" b116d53a9 -- <file>` prints 2 lines. No other suppression was added in the range: the grep for eslint-disable, ts-ignore, skip, only, todo, `|| true` and continue-on-error over the `+` lines found nothing else.
3. note: INV-AUTHZ-355 completeness (spec test 2) covers only routes already in `PURPOSE_MULTIPLEXED_ROUTES`. A future route that reads a purpose and is not listed would be admitted whole by `manifestAdmitsRoute`, and nothing detects that.
   I searched the DTOs for `purpose` fields: identity invitation, relationships, elevation, finance referral (support/aid, one route), security keys and privacy. Among list A catalogue routes only `POST /identity/invitations` multiplexes a requirement row. The elevation ceremony has no list A catalogue entry (BP-SESSION-ELEVATE-001 has none) and is refused.
4. note: the ADR-007 decision names the compiled route id (`backend:POST /api/v1/identity/invitations`), not `identity.invitation.issue`. The purpose-to-operation mapping is a server code table (`purpose-operation-admission.helper.ts:31`). That is sound today because only staff is listed. A manifest cannot admit the route while withholding staff.
5. note: the attack "a purpose admitted without the manifest naming it" was not reproduced:
   - `manifestAdmitsPurpose` requires the purpose to resolve to an operation, the row to match, and `decided === routeId`.
   - A guardian, unknown or null purpose resolves to null and is refused.
   - A `__proto__` body key cannot smuggle a guardian purpose past the gate, because class-transformer 0.5.1 skips `__proto__` (`TransformOperationExecutor.js:155`).
   - Accept (`auth.bff.setup_complete`) refuses non-staff rows unconditionally (`first-school-invitation-setup.helper.ts:85`).
6. note: INV-AUTHZ-356 calls the real `InvitationIssueGate` and `PlatformInvitationGate.canActivate` on the admitted request, because the census doubles the guards. Named with the cells open, the gate admits. With the committed cells (005 PENDING, OWNER-ONLY) it refuses. Omitted, the request gets 503 and is not reached. Journey admission in production therefore still waits on the owner's cell-005 step for BP-INVITATION-ISSUE-001 and BP-INVITATION-ACCEPT-001.
7. note: the worker report says `POST enrollments/:id/transfer` and `:id/complete` have a "dev/test-only gap". That is inaccurate: the global `LegacyMembershipTransitionGuard` (`learner-membership-operation.guard.ts`, APP_GUARD) applies `admitLegacyProgressionRequest` to every route in `LEGACY_PROGRESSION_ROUTES`, and those two routes are included.

## Commands (last line)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `install-exit 0`; `npx prisma generate` -> exit 0
- `jest purpose-operation-admission static-set-debt-coverage production-mode-admission-census runtime-operation-admission manifest-admission staging-boot-policy` -> `Tests: 120 passed, 120 total` (exit 0)
- `jest src/identity` -> `Tests: 819 passed, 819 total` (exit 0)
- `NODE_OPTIONS=--max-old-space-size=12000 tsc --noEmit -p tsconfig.json` -> `tsc-exit=0`. At 6656 MB, while jest ran alongside, it exited 134 with an out-of-memory error. The 6656 run alone was not repeated.
- `node scripts/check-spec-traceability.mjs` -> `PASS` (exit 0); `bash -n scripts/ci-local-gates.sh` -> exit 0. No script, gate, floor or baseline file changed in the range.
- `node scripts/check-openapi-freshness.mjs` -> `PASS: backend/openapi.json exactly matches a fresh deterministic export`; `node scripts/check-openapi-breaking.mjs` -> `PASS: openapi backward compatible (1407 released paths, 1740 operations, 872 reviewed exception(s))`

## Mutation proofs (each restored with `cp` from a saved copy, then `cmp` returned 0)
- M1: `purposeOperation` returns the staff operation for any purpose -> `Tests: 3 failed, 24 passed`. The failures were census INV-AUTHZ-356, 355 test 2 and 355 test 4b.
- M2: `manifestAdmitsPurpose` ignores the decision (`decided === routeId || true`) -> `Tests: 2 failed, 25 passed`. The failures were 190 feature-21 (b) and 355 test 4b.
- M3: the runtime `ADMISSIONS_ROW_IDS` gains BP-ENROLMENT-CREATE-001 -> `Tests: 1 failed, 13 passed` (357 closed-vocabulary test).
- M4: a debt guard on a list A route -> no test fails. This is finding 1.

## Clause and gate collisions
INV-AUTHZ-355, 356 and 357 do not appear on BASE. None of them, nor 358, is on `origin/dev` or on any other `origin/feature/b80-*` branch: I fetched each ref and grepped its spec headings, and none matched. There are no duplicate headings at the tip. No gate number was added.

## Not run in this environment
- Docker canonical backend verification and Postgres integration specs.
- Full `scripts/ci-local-gates.sh`.
- Backend `npm ci --workspaces=false`: not attempted, because the worker reported a lockfile mismatch. I used the pnpm-installed backend instead.
