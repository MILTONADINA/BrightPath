# Backend lint step 3c: the 16 over-cap controllers (split2-k)

Cap: a controller is at most 150 lines (target at most 145 after
`npx prettier --write`). Approved steps: (1) Swagger option objects into a
sibling `<controller>.swagger.ts`, imported as one namespace; (2) a long
single-module DTO import list used only as decorator arguments / parameter
types becomes a namespace import; (3) a multi-line handler body moves unchanged
(receiver only) into a sibling `<controller>.routes.ts`.

"Before" is the tree before this job (`0ecf1b5576^`). "After refactor" is the
file at its module's `refactor(<module>)` commit (steps 1-3 together; the
earlier worker did not commit the steps separately, so per-step counts exist
only for the controllers this continuation measured). "Formatted" is the file
after `npx prettier --write` (the `style(<module>)` commit).

## Converted (12)

| Controller | Before raw | Before formatted | After refactor (raw) | Formatted | Steps |
|---|---|---|---|---|---|
| assessments/lms-quiz-journey.controller.ts | 127 | 185 | 109 | 128 | 1, 2, 3 |
| assignments/assignment-submissions.controller.ts | 135 | 216 | 122 | 142 | 1, 2, 3 |
| assignments/lms-assignment-journey.controller.ts | 129 | 207 | 110 | 139 | 1, 2, 3 |
| attendance/tertiary-attendance-notices.controller.ts | 140 | 202 | 131 | 141 | 1, 2, 3 |
| staff/employment-relationships-boundary.controller.ts | 141 | 175 | 110 | 130 | 1, 2, 3 |
| staff/employment-relationships.controller.ts | 124 | 164 | 98 | 124 | 1, 2, 3 |
| tertiary-attendance/tertiary-attendance-capture.controller.ts | 119 | 192 | 105 | 144 | 1, 2 |
| tertiary-attendance/tertiary-attendance-sessions.controller.ts | 150 | 201 | 139 | 139 | 1, 2, 3 |
| it-support/devices/ict-devices.controller.ts | 119 | 168 | 113 | 136 | 1, 2 |
| it-support/integration-changes/ict-integration-changes.controller.ts | 128 | 174 | 122 | 140 | 1, 2 |
| it-support/it-support.controller.ts | 146 | 203 | 143 | 145 | 1, 2, 3 |
| platform/platform-admin.controller.ts | 143 | 152 | 134 | 143 | 1, 2, 3 (its two existing `as unknown as` casts are unchanged) |

Commits: assessments `0ecf1b5576` + `e55816acf3`, assignments `17317ffca4` +
`26000e2bb6`, attendance `1895171612` + `e4d7e1ee6a`, staff `42e749d11d` +
`e4a03c321f`, tertiary-attendance `b6b90e0d31` + `7f588c63ed`, it-support
`f529bbe6f8` + `c00d1a3d36`, platform `b6d6c2a936` + `fc6e06cc89` (the
platform style commit was made by the continuation worker).

## Left untouched: steps 1-3 cannot reach 145 (4)

These were measured by applying the steps in memory and formatting through
`npx prettier --stdin-filepath`; nothing was written to the controller.

| Controller | Formatted now | Steps 1+2 | Steps 1+2+3 | What takes the lines |
|---|---|---|---|---|
| tertiary-attendance/tertiary-attendance-evidence.controller.ts | 193 | 160 | 160 (no multi-line body) | six `@EvidenceMutationDocs('<summary>')` arguments that wrap to 3 lines each (a string argument of a custom decorator, not a Swagger option object), two wrapped `@TertiaryAttendanceOperation(...)` capability literals, the 9-name `@nestjs/common` import and the 8-name flow-helper import (it carries the body helper `evidenceActor`, so step 2 does not apply) |
| learner-membership/transfers.controller.ts | 236 | 180 | 169 | eight handler parameter lists (`@Param`, `@Body`, `@Req`) that wrap to 5 lines each, the 10-name `@nestjs/common` import, decorators per route (6 each) |
| security-ops/security-operations-incidents.controller.ts | 166 | 152 | 152 (no multi-line body) | five 4-header mutation parameter lists (8 lines each), the 11-name `@nestjs/common` import, the response-DTO import used in return types (not eligible for step 2) and the helper import carrying `key`/`actor` used in bodies |
| settings/country-profiles.controller.ts | 263 | 199 | about 180 (moving the getVersion/upsert bodies and `countryCode`) | eight wrapped parameter lists, up to 9 decorators per route (Swagger constants already one line each), the 12-name `@nestjs/common` and 11-name `@nestjs/swagger` imports, the `caller` method body |

These four need an owner decision (for example a decorator-composition or
route-split exception, which this task forbids); they remain unformatted.

## Verification after merging origin/dev (continuation worker)

- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`
- `node scripts/operation-catalogue.test.mjs`: `ℹ pass 23`, `ℹ fail 0`
- jest per module (`--maxWorkers=3`): assessments 623, assignments 625,
  attendance 1189, staff 1764, tertiary-attendance 345, it-support 255,
  learner-membership 344, security-ops 249, settings 673, platform 758,
  common/validation 346 tests, all passed. The branch changes no spec/test
  file relative to origin/dev (`git diff --name-only origin/dev HEAD` lists
  none), so these are the same test files as the untouched tree.
- `npx tsc -p tsconfig.build.json --noEmit`: exit 0, 0 errors.
- `npx prettier --check` on every touched backend file: clean.
- `python3 scripts/code-quality-subgates.py god-files`: PASS, none of the
  touched files reported.
- cross-surface source proofs, behavioural proofs, spec traceability: PASS.
- Mutation: `SUBMIT_404.status` 404 -> 410 in
  `assignment-submissions.controller.swagger.ts` made the OpenAPI freshness
  check fail (`FAIL: backend/openapi.json is stale.`); restored with
  `git show HEAD:path > path`.

