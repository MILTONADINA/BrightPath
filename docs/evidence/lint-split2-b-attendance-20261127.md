# Backend lint step 3: split over-long files (attendance, tertiary-attendance)

Branch `feature/split2-b-attendance-20261127`, base `origin/dev` at
`61c70175b1`. Local evidence only; this is not canonical backend
verification and does not close gate [15a].

## Commits

| Commit | Content |
| --- | --- |
| `cdc8e511ee` | refactor(attendance): split only; no formatting |
| `5d3045f93a` | style(attendance): prettier on the split files only |
| `2c51252b2b` | refactor(tertiary-attendance): split only; no formatting |
| `318a1bcb75` | style(tertiary-attendance): prettier on the split files only |

In each split, method bodies and module constants moved verbatim apart from
indentation and the `this.x` receiver becoming a typed parameter. Calls between
moved methods use the helper's name, e.g. `this.view(actor, id)` becomes
`viewNotice(prisma, actor, id)`. Each public method keeps its signature and
is now a one-line delegation. Class names, constructors, DI tokens, exported
symbols and import paths do not change: `effectiveLatePolicy` is re-exported
from `tertiary-late-policy.service.ts`.

## Services (cap 200; target at most 190 after format)

Line counts: on dev, after the split commit, after the format commit.

| File | dev | split | formatted | New sibling(s) (formatted lines) |
| --- | --- | --- | --- | --- |
| attendance/tertiary-activation-evidence.service.ts | 195 | 120 | 143 | tertiary-activation-evidence-write.helper.ts (144) |
| attendance/tertiary-appeals.service.ts | 180 | 79 | 109 | tertiary-appeals-decide.helper.ts (157) |
| attendance/tertiary-eligibility.service.ts | 174 | 82 | 114 | tertiary-eligibility-decide.helper.ts (143) |
| attendance/tertiary-exceptions.service.ts | 176 | 102 | 145 | tertiary-exception-decide.helper.ts (145) |
| attendance/tertiary-excuses.service.ts | 186 | 65 | 97 | tertiary-excuse-write.helper.ts (214) |
| attendance/tertiary-late-policy.service.ts | 176 | 125 | 177 | tertiary-late-policy.helper.ts (54) |
| attendance/tertiary-notice-dispatch.service.ts | 173 | 113 | 154 | tertiary-notice-dispatch-send.helper.ts (101) |
| attendance/tertiary-notices.service.ts | 199 | 85 | 135 | tertiary-notices-issue.helper.ts (193) |
| tertiary-attendance/tertiary-attendance-capture.service.ts | 149 | 75 | 160 | tertiary-attendance-capture-record.helper.ts (220) |
| tertiary-attendance/tertiary-attendance-evidence.service.ts | 179 | 103 | 163 | tertiary-attendance-evidence-write.helper.ts (164), tertiary-attendance-evidence-biometric.helper.ts (65) |

Before this change, prettier would have taken these files to 252, 231, 241,
263, 284, 226, 240, 299, 295 and 270 lines.

Spec change: `feature-86-row-proofs.spec.ts` (US-86.4) scans source files for
late-policy defaults. It now also reads `tertiary-late-policy.helper.ts`, the
new home of `effectiveLatePolicy` and `toView`. The assertion did not change.

## Controllers left untouched (cap 150; target at most 140)

| File | dev | if formatted as-is | best case after a pure move |
| --- | --- | --- | --- |
| attendance/tertiary-attendance-decisions.controller.ts | 121 | 152 | 140, plus at least one import line |
| attendance/tertiary-attendance-notices.controller.ts | 140 | 202 | 176 |
| tertiary-attendance/tertiary-attendance-capture.controller.ts | 119 | 192 | 157 |
| tertiary-attendance/tertiary-attendance-evidence.controller.ts | 131 | 193 | 169 |
| tertiary-attendance/tertiary-attendance-sessions.controller.ts | 150 | 201 | 163 |

How the best case was measured: remove every module constant and replace
every decorator summary or description string with a one-letter identifier,
then run prettier. The import line those identifiers need is not counted. The
rest of each controller is imports, decorators that must stay on the route
method, and one-line delegations that prettier wraps at 80 columns.

Other approaches would break a rule:

- Composed decorators are forbidden.
- Splitting a controller class changes class names and Swagger operationIds.
- A private `actor(req)` method would break the `*.controller.cov.spec.ts`
  delegation specs. They run every method on the prototype
  (`Object.getOwnPropertyNames`) and require exactly one service call from
  each.

These five files therefore stay unformatted, inside their current cap.

## Proof (run locally in this session)

| Check | Result |
| --- | --- |
| `npx jest src/attendance --maxWorkers=3` | dev: 144 suites, 1189 tests passed. After split and after format: 1189 passed |
| `npx jest src/tertiary-attendance --maxWorkers=3` | dev: 34 suites, 345 tests passed. After split and after format: 345 passed |
| `npx tsc -p tsconfig.build.json --noEmit` | exit 0, 0 errors |
| `node scripts/check-openapi-freshness.mjs` | PASS: openapi.json matches a fresh export byte for byte, without regenerating |
| `npx jest src/common/validation --maxWorkers=3` | 15 suites, 346 tests passed |
| `npx prettier --check` (21 touched or new source files + spec) | clean |
| `python3 scripts/code-quality-subgates.py god-files` | PASS; none of these files listed |
| `node scripts/check-cross-surface-source-proofs.mjs` | output identical to `origin/dev`. It fails on dev too, on two pre-existing debts outside these modules |
| `node scripts/check-behavioural-proofs.mjs` | PASS; output identical to `origin/dev` |
| `npx eslint --max-warnings=0` (same 22 files) | 0 prettier errors. Remaining: 2 `require-await` and 1 `no-unnecessary-type-assertion`. All three existed before this change; the 2 `require-await` moved into the biometric helper with their code |
