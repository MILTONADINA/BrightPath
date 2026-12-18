REPAIR admission-remaining-rulings: 0 blockers fixed, 2 should-fix fixed, 5 notes left (3: needs a detection design; 4-7: informational, 7 now pinned by a test); decisions needed: none

DELIVER `feature/b80-cloud7-repair-admission-remaining-rulings-20261218`. BASE = BRANCH tip b116d53a9. Head SHA: the commit that adds this file (its parent is listed in the coordinator's `git log`).

## What changed
1. Finding 1 (should-fix): the INV-AUTHZ-357 spec trusted the hand-typed `catalogue` field. The routes are now derived from the sources.
   - New file `backend/src/release-authority/static-set-debt-routes.spec-helper.ts`. It builds each set's debt symbols from three sources: the set itself, the DI token a reader module provides from it, and the closure of `*Guard` classes, decorators, helpers and constants that reference those. It then scans every controller class and handler decorator for those symbols and computes the compiled binding `VERB /api/v1/<ctrl>/<path>`.
   - `static-set-debt-coverage.inv-authz-357.spec.ts` gains 4 tests:
     - every route gate derives at least one route, and each route has a literal binding;
     - no derived route's catalogue operation serves a list A row;
     - the declared `catalogue` equals the derived set;
     - the global `LEGACY_PROGRESSION_ROUTES` table holds no list A operation. This test also pins `POST enrollments/:id/transfer` and `:id/complete` as covered only through that table (verdict note 7).
   - Derived today: 15 route gates, 0 list A hits, derived catalogue = declared (`asset.alert.list`, `communication.dispatch.accept`).
   - INV-AUTHZ-357 Normative and Falsified by now include "a debt guard on a list A route".
2. Finding 2 (should-fix): `runtime-operation-admission.helper.spec.ts` contained two `as unknown as` casts. It now uses a real `ExecutionContextHost` whose request reads (`getArgByIndex` and `getArgs`) are spied, and a real `Reflector` with `getAllAndOverride` spied. The file has 0 `as unknown as`.
   - Sweep: the `+` lines of c3de3d9e8..HEAD were searched for as unknown as, as any, eslint-disable, ts-ignore, ts-expect-error, skip/only/todo, `|| true` and continue-on-error. The only hits are prose in earlier reports.

## Commands (last line)
- `CI=true timeout 600 pnpm install --frozen-lockfile --prefer-offline` -> `install-exit 0`; `npx prisma generate` -> exit 0
- `npx jest purpose-operation-admission static-set-debt-coverage production-mode-admission-census runtime-operation-admission manifest-admission staging-boot-policy` -> `Tests: 163 passed, 163 total` (jest-exit 0)
- `npx jest src/release-authority/static-set-debt-coverage` -> `Tests: 18 passed, 18 total`; `npx jest src/release-authority/runtime-operation-admission` -> `Tests: 18 passed, 18 total`
- `npx eslint` on the 3 changed TS files -> eslint-exit 0; prettier was run on the same files.
- `NODE_OPTIONS=--max-old-space-size=12000 tsc --noEmit -p tsconfig.json` -> tsc-exit=0. At 6656 MB, run alone, it aborted with exit 134 (out of memory).
- `node scripts/check-spec-traceability.mjs` -> `PASS` (trace-exit 0); `bash -n scripts/ci-local-gates.sh` -> exit 0. No gate, floor, baseline or script changed.

## Mutation proofs (each restored with `cp`, then `cmp` exit 0 and tests green again)
- M4 (the verdict's): `LibraryReleaseGuard` added first in `@UseGuards` of `EnrolmentCreateController` (POST /enrolment-memberships) -> `Tests: 2 failed, 16 passed` (the hit names enrolment.membership.create, BP-ENROLMENT-CREATE-001); restored -> 18 passed.
- Declared `catalogue: ['asset.alert.list']` emptied -> `2 failed, 16 passed`; restored -> 18 passed.
- `releaseTermAdmits` reads the request before the restricted-runtime check -> `Tests: 3 failed, 15 passed` (the three "request is not read" assertions now use spies, not casts); restored -> 18 passed.

## Left (notes)
- 3: INV-AUTHZ-355 completeness covers only listed `PURPOSE_MULTIPLEXED_ROUTES`. Detecting an unlisted route that reads a purpose needs a DTO-to-route scan design. Not small; left. The failure mode is over-admission of a whole route, and only after the manifest names that route.
- 4: the ADR-007 decision names the route, and the server maps purpose to operation. Sound while only staff is listed.
- 5 and 6: informational. Production admission of BP-INVITATION-ISSUE-001 and ACCEPT-001 still waits on the OWNER-ONLY cell-005 step. Not touched.
- 7: the worker report's "dev/test-only gap" was inaccurate. The new legacy-table test pins the global-guard coverage.
- Residual: the 32 list A rows with no catalogue entry cannot be mapped by binding. The derived scan proves only catalogue-bound list A routes.

## Not run in the cloud environment
Docker canonical backend verification, Postgres integration specs, full `scripts/ci-local-gates.sh`, and backend `npm ci --workspaces=false`. I used the pnpm-installed backend, as the verdict did.

## Decisions needed from the CTO
None blocking. Optional: should note 3 get a reserved clause id for a purpose-reading route census?

## LESSONS
- anomaly: my first derived scan found 0 routes for the activities and library gates | instance fix: `identifiers()` callback no longer returns a value | tool cause: TS `forEachChild` stops at the first truthy callback return (static-set-debt-routes.spec-helper.ts `identifiers`) | class check: the test "every route gate derives its routes" fails on any silently empty derivation | proof: debug run before the fix printed 0 routes for both; after the fix 13 and 49, and the test passes.
- anomaly: tsc at the RULES heap (6656 MB) aborted with exit 134 when run alone in a 15 GB container | instance fix: ran at 12000 MB, exit 0 | tool cause: the RULES.md typecheck line fixes 6656 | class check: none added (the brief is not code); for the CTO: raise the brief's heap or split tsconfig | proof: exit 134 at 6656, exit 0 at 12000, same tree.
- anomaly: the global-guard route table is invisible to a decorator scan | instance fix: a direct table test pins the two global-only routes | tool cause: `LegacyMembershipTransitionGuard` is matched by route table, not decorator | class check: the same test fails if a table route ever maps to a list A operation | proof: before pinning, the assertion listed exactly those two routes.
