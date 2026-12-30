# Backend lint step 3b: Swagger option objects become named constants (2026-11-27)

Branch `feature/split2-h-controllers-20261127`, base `origin/dev` 586fbe8da6.

Gate [15a] (backend `lint:ci`) cannot format a controller whose formatted
length passes the 150-line `@Controller` cap (`scripts/code-quality-subgates.py
god-files`). The CTO decision: move the option objects of Swagger decorators
into a sibling `<controller>.swagger.ts` as constants typed with the
decorator's own options type (step 1), then move pure non-route helpers (step
2), until the controller is at most 140 lines after `npx prettier --write`.

## Result

4 of the 13 controllers are done. The other 9 cannot get under the 150-line cap
with steps 1 and 2, so they are left untouched (see "Not done").

| Controller | before | after move | after prettier | constants file (formatted lines) |
| --- | --- | --- | --- | --- |
| `attendance/tertiary-attendance-decisions.controller.ts` | 121 | 109 | 129 | `tertiary-attendance-decisions.controller.swagger.ts` (73) |
| `staff/leave/leave.controller.ts` | 128 | 123 | 132 | `leave.controller.swagger.ts` (72) |
| `staff/work-leave/work-leave-terms.controller.ts` | 136 | 137 | 143 * | `work-leave-terms.controller.swagger.ts` (75) |
| `staff/work-leave/work-leave-time.controller.ts` | 121 | 122 | 144 * | `work-leave-time.controller.swagger.ts` (79) |

\* Under the 150 cap but over the 140 headroom target. No movable Swagger
object or helper is left in either file.

The controller imports the constants as one namespace import
(`import * as Docs from './x.controller.swagger'`) and passes
`@ApiOperation(Docs.X_OPERATION)`. A named import list would add one line per
constant after formatting. Every constant is typed `ApiOperationOptions`,
`ApiResponseOptions`, `ApiResponseNoStatusOptions` (the `Api*Response`
shorthands), or `ApiParamOptions`.

## Not done (left untouched)

Line counts after prettier with every Swagger option object moved (measured in
a scratch copy):

| Controller | formatted today | after step 1 |
| --- | --- | --- |
| `assessments/lms-quiz-journey.controller.ts` | 185 | 166 |
| `assignments/assignment-submissions.controller.ts` | 216 | 178 |
| `assignments/lms-assignment-journey.controller.ts` | 207 | 168 |
| `attendance/tertiary-attendance-notices.controller.ts` | 202 | 173 |
| `staff/employment-relationships-boundary.controller.ts` | 175 | 162 |
| `staff/employment-relationships.controller.ts` | 164 | 151 |
| `tertiary-attendance/tertiary-attendance-capture.controller.ts` | 192 | 161 (154 with `KEY_HEADER` moved too) |
| `tertiary-attendance/tertiary-attendance-evidence.controller.ts` | 193 | 174 |
| `tertiary-attendance/tertiary-attendance-sessions.controller.ts` | 201 | 173 (163 with `STAFF`/`READERS` moved to a helper) |

In these files the extra length comes from prettier wrapping imports, method
signatures and the multi-argument service calls in method bodies, not from
Swagger objects. No gate blocks them (none has an `@ApiQuery`). Getting them
under the cap needs a decision beyond steps 1 and 2, for example compacting
method bodies or rewriting the signatures. The task forbids that without a new
decision.

## Gates that read controller source

Found with the prescribed grep plus a wider search of `scripts/`,
`.claude/hooks`, `.claude/semgrep` and source-reading specs:

- `scripts/scan-query-contract-drift.mjs` (INV-CONTRACT-009): needs every
  `@ApiQuery` argument to be an object literal with a compile-time `name`.
  None of the 13 controllers has an `@ApiQuery`, so nothing had to stay a
  literal. The scan exits 2 on this tree with `@ApiQuery names 86 < 90`
  (VACUOUS). That was already true on `origin/dev`: non-spec `@ApiQuery(`
  occurrences are 84 on both `origin/dev` and HEAD, and the four changed
  controllers had 0 on `origin/dev`. `--selftest` passes.
- `backend/src/common/controller-contract-invariants.spec.ts`: reads only the
  `@ApiTags` literal, which was not moved.
- `backend/src/common/guards/FR-004.attendance-journey-denied.spec.ts`: reads
  the `@ReleaseJourney` text of `attendance/*.controller.ts`, which was not
  touched.
- `backend/src/common/validation/api-dto-errors-contract.controller.ts`: this
  is a controller matched by the grep, not a gate.
- `scripts/code-quality-subgates.py god-files` and
  `.claude/hooks/god-files-guard.mjs`: the line caps.

## Commits

1. `refactor(attendance)`: move only (b7a8b033c4)
2. `style(attendance)`: prettier only (af8531c246)
3. `refactor(staff)`: move only (a420293f83)
4. `style(staff)`: prettier only (4732d5b00b)

## Checks run in this session

- `node scripts/check-openapi-freshness.mjs`: PASS on the untouched tree, after
  each module's move commit, and at the end.
- Mutation: changing the summary in `HISTORY_OPERATION`
  (`tertiary-attendance-decisions.controller.swagger.ts`) made the freshness
  check FAIL at openapi.json line 51248. The file was then restored with
  `git show HEAD:path > path`. Changing a description in
  `leave.controller.swagger.ts` did not fail the check: every LeaveController
  route has `@HrPrototypeContained`, which applies `ApiExcludeEndpoint()`, so
  none of its metadata reaches the document.
- `npx jest src/attendance --maxWorkers=3`: 1189/1189 before and after.
- `npx jest src/staff --maxWorkers=3`: 1764/1764 before and after.
- `npx jest src/common/validation --maxWorkers=3`: 346/346 before and after.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`: exit 0, 0 errors.
- `npx prettier --check` on all 8 touched files: clean.
- `python3 scripts/code-quality-subgates.py god-files`: PASS.
- `node scripts/operation-catalogue.test.mjs`: 23/23 pass. `backend/operation-catalogue.json`
  and `backend/openapi.json` have no diff against `origin/dev`.
- `node scripts/check-behavioural-proofs.mjs`: PASS, output identical to the
  `origin/dev` baseline.
- `node scripts/check-cross-surface-source-proofs.mjs`: exits 1 with output
  identical to the `origin/dev` baseline (existing Flutter debt). No new debt.
