# Backend lint step 3: split over-long files (staff, admissions), 2026-11-27

Branch `feature/split2-a-staff-20261127`, based on dev tip `61c70175b1`.
Gate: backend `lint:ci` [15a]. Caps: `*.service.ts` <= 200 lines; a file with
`@Controller(` <= 150; this job's target is cap minus 10 lines of headroom.

Commits (split then format, per module):

- `7aa6d377a0` refactor(staff): move code out of over-long files; no behaviour change
- `0a5ed5818b` style(staff): format the split files
- `4502938b0b` refactor(admissions): move code out of over-long files; no behaviour change
- `434faa2f83` style(admissions): format the split files

## Per file (lines: before -> after split -> after prettier)

| File | Before | After split | After format | New sibling (lines after format) | What moved |
|---|---|---|---|---|---|
| staff/employment-appeal.service.ts | 200 | 149 | 149 | employment-appeal-resolve.helper.ts (76) | `resolve` transaction body -> `resolveAppealInTransaction` |
| staff/employment-case-workspace.service.ts | 179 | 140 | 154 | employment-case-evidence-access.helper.ts (60) | private `evidenceAccess` |
| staff/employment-decision.service.ts | 197 | 93 | 100 | employment-decision-commit.helper.ts (123) | private `commitInTransaction` -> `commitDecisionInTransaction` |
| staff/employment-relationships-duplicates.service.ts | 199 | 112 | 137 | employment-relationships-duplicates.helper.ts (134) | scan bounds, `ScannedStaff`, `matchKeys`, `duplicatePairs`, private `scanLeafStaff`; the service re-exports `DUPLICATE_SCAN_MAX`, `DUPLICATE_PAIR_MAX`, `duplicatePairs`, `ScannedStaff` from its own path |
| staff/employment-relationships-exit.service.ts | 180 | 110 | 135 | employment-relationships-exit.helper.ts (96) | private `scheduleIn` -> `scheduleExitIn`, private `notSchedulable` |
| staff/employment-relationships-terms.service.ts | 196 | 144 | 159 | employment-relationships-version.helper.ts (80) | private `versionIn` -> `appendVersionIn` |
| staff/employment-safeguarding.service.ts | 184 | 102 | 134 | employment-safeguarding.helper.ts (167) | `submit` and `escalate` transaction bodies, private `reporterStaff` (`custodyColumns(dto)` stays in `escalate`, before the transaction) |
| staff/staff-core.service.ts | 191 | 172 | 183 | staff-core-create-error.helper.ts (32) | the post-compensation error mapping of `create` -> `rethrowStaffCreateFailure(error): never` |
| admissions/admissions-application-query.service.ts | 199 | 162 | 179 | admissions-application-list.helper.ts (62) | `list` keyset page read after its `scope.assert` -> `listApplicationPage` |

The moved code is character-identical apart from indentation, the `this.`
receiver becoming a parameter (`this.prisma` -> `prisma`) or a module function
(`this.notSchedulable()`, `this.reporterStaff(`) and the function signature
line. Tenant/school/resource `where` clauses, `await` order, error codes,
transaction boundaries and audit writes are unchanged. No spec was edited; no
spec reads the moved text by path.

## Left untouched (cannot meet cap - 10 without breaking a rule)

| Controller | Now | If formatted | Why |
|---|---|---|---|
| staff/employment-relationships-boundary.controller.ts | 141 | 175 | Moving all four route bodies into a helper (one-line delegations) still formats to 149 |
| staff/employment-relationships.controller.ts | 124 | 164 | Same experiment formats to 141 (headroom 9, not 10) |
| staff/leave/leave.controller.ts | 128 | 160 | Every route body is already a one-line delegation |
| staff/work-leave/work-leave-terms.controller.ts | 136 | 168 | Every route body is already a one-line delegation |
| staff/work-leave/work-leave-time.controller.ts | 121 | 180 | Every route body is already a one-line delegation |

In these files the remaining lines are route and Swagger decorators, method
signatures and imports. Getting them under the cap would mean moving decorator
arguments out of the file or changing the class/route layout. The task forbids
both ("routes ... decorators, Swagger decorators and their order stay exactly as
they are"), so these files need a separate decision, for example a
documented controller-cap exception or splitting the routes across
controllers with an OpenAPI change. Remaining eslint findings (all
`prettier/prettier` unless noted): boundary 12, relationships 14 + 2
`@typescript-eslint/no-unnecessary-type-assertion`, leave 12, work-leave-terms
11, work-leave-time 21.

## Proof (run in this session)

- Untouched tree: `npx jest src/staff --maxWorkers=3` -> 219 suites, 1764 tests passed;
  `npx jest src/admissions --maxWorkers=3` -> 63 suites, 422 tests passed.
- After the split, and again after formatting: the same counts, all passed.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit` -> exit 0.
- `node scripts/check-openapi-freshness.mjs` -> `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
- `npx jest src/common/validation --maxWorkers=3` -> 15 suites, 346 tests passed.
- `python3 scripts/code-quality-subgates.py god-files` -> PASS.
- `npx prettier --check` on all 18 touched/created files -> clean.
- `npx eslint --max-warnings=0` on all 18 touched/created files -> 0 findings.
- `node scripts/check-cross-surface-source-proofs.mjs` exits 1 with the same
  output on this branch and on an `origin/dev` export (`git archive`). Both
  report the same two pre-existing debt increases, in files this job did not touch
  (`backend/src/common/guards/release-enforce-answers.e2e.spec.ts`,
  `apps/flutter/test/core/session_replay/us_42_8_replay_off_by_default_test.dart`).
  This job adds no new debt.
- `node scripts/check-behavioural-proofs.mjs` -> PASS, output identical to `origin/dev`.
