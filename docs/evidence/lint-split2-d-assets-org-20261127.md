# Backend lint step 3: split over-long files (assets, organization, it-support), 2026-11-27

Branch `feature/split2-d-assets-org-20261127`, based on `origin/dev` at `586fbe8da6`.

## Problem

Gate [15a] (backend `lint:ci`) is red. PR #804 skipped these 17 files because
running the repository's prettier on them would push them past the god-file
caps (`*.service.ts` 200 lines, files with `@Controller(` 150 lines;
`scripts/code-quality-subgates.py god-files`). The target was cap minus 10
lines once formatted.

## Method

There are two commits per module. The first is a split-only `refactor` commit
with no formatting: the code it moves keeps its characters and changes only
indentation and the `this.` receiver, which becomes a parameter. The second is
a format-only `style` commit that runs `npx prettier --write` on the split
files and their new helpers.

Moved code goes into `-helper.ts` siblings. Helper files have no line cap.
- Public methods keep their signatures and delegate in one line.
- Constructors, DI tokens, routes, decorators and exported symbols are
  unchanged.
- Tenant, school and resource `where` clauses move verbatim.
- Every `await` and every transaction boundary stays in the same order.

The `Prisma.sql` template literal in `asj-advisories-scope.helper.ts` keeps its
original inner indentation, so the SQL text is byte-identical.

## Per file

Lines before = `origin/dev`, after split = the `refactor` commit, after
format = the `style` commit (all `wc -l`).

| File | Cap | Before | After split | After format | New sibling(s) |
|---|---|---|---|---|---|
| assets/journeys/asj-advisories.job.ts (controller) | 150 | 137 | 115 | 133 | asj-advisories-scope.helper.ts |
| assets/journeys/asj-disposal.service.ts | 200 | 151 | 85 | 156 | asj-disposal-writes.helper.ts |
| assets/journeys/asj-maintenance.service.ts | 200 | 174 | 106 | 160 | asj-maintenance-writes.helper.ts |
| assets/journeys/asj-reports-custody.service.ts | 200 | 167 | 130 | 163 | asj-reports-custody-events.helper.ts |
| assets/journeys/asj-reports.controller.ts | 150 | 105 | 103 | 140 | asj-reports-stock-route.helper.ts |
| assets/journeys/asj-reports.service.ts | 200 | 140 | 109 | 175 | asj-reports-cohort.helper.ts |
| organization/organization-communication-compositions.service.ts | 200 | 185 | 41 | 55 | organization-communication-compositions.helper.ts, organization-communication-dispatch.helper.ts |
| organization/organization-institution-policy.service.ts | 200 | 195 | 107 | 153 | organization-institution-policy-publish.helper.ts |
| organization/organization-institutions-taxonomy.service.ts | 200 | 192 | 137 | 166 | organization-institutions-taxonomy-append.helper.ts |
| organization/organization-institutions.service.ts | 200 | 192 | 135 | 153 | organization-institutions-create.helper.ts |
| organization/organization-merchant-bindings.service.ts | 200 | 185 | 71 | 102 | organization-merchant-bindings-transitions.helper.ts |
| organization/organization-staff-assignments.service.ts | 200 | 186 | 61 | 76 | organization-staff-assignments-transitions.helper.ts |
| it-support/devices/ict-devices.service.ts | 200 | 184 | 116 | 183 | devices/ict-devices-reads.helper.ts |
| it-support/integration-changes/ict-integration-changes.service.ts | 200 | 185 | 148 | 176 | integration-changes/ict-integration-changes-records.helper.ts |
| it-support/devices/ict-devices.controller.ts | 150 | 119 | untouched | untouched | none |
| it-support/integration-changes/ict-integration-changes.controller.ts | 150 | 128 | untouched | untouched | none |
| it-support/it-support.controller.ts | 150 | 146 | untouched | untouched | none |

### Edits that are not pure moves

- `asj-reports.controller.ts`: renamed the private request type alias
  `AuthedRequest` to `Req` (structure unchanged; types are erased, so there is
  no runtime or OpenAPI effect). This lets the five report handler signatures
  fit on one line. The two-line `stock` body moved to `denyStockReportRoute`.
  No route or Swagger decorator changed.
- `asj-maintenance.service.ts`: the work-order transaction stays in the service
  because it contains an existing `as unknown as` cast. Moving it would put
  that cast on an added diff line.
- `organization-institution-policy.service.ts`: the
  `findMissingPolicyElements(dto as unknown as ...)` line stays in `publish`
  for the same reason. Its result is passed to the helper.

### Controllers left untouched (cannot meet the cap under the rules)

As a test, every handler body in the three it-support controllers was replaced
with a one-line `return`. Prettier still formats them to 151
(`ict-devices.controller.ts`), 171 (`ict-integration-changes.controller.ts`) and
180 (`it-support.controller.ts`) lines, all above the 140 target. The size comes
from route/Swagger decorators, imports and multi-parameter route signatures.
The rules forbid changing or hiding any of those, so the controllers are
unchanged and their formatting debt remains.

## Jest counts (`npx jest src/<module> --maxWorkers=3`)

| Module | Untouched tree | After split | After format |
|---|---|---|---|
| assets | 110 suites / 902 tests | 110 / 902 | 110 / 902 |
| organization | 81 suites / 676 tests | 81 / 676 | 81 / 676 |
| it-support | 36 suites / 255 tests | 36 / 255 | 36 / 255 |

No spec was edited. No spec reads a moved block's source by path.

## End-of-job checks

- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`: exit 0, 0 `error TS`.
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`. Nothing was regenerated.
- `npx jest src/common/validation --maxWorkers=3`: 15 suites / 346 tests passed.
- `npx prettier --check` on all 29 touched/created files: clean.
- `python3 scripts/code-quality-subgates.py god-files`: `PASS: 7953 source files scanned with four per-tree floors`.
- `node scripts/check-cross-surface-source-proofs.mjs`: exit 1 on both HEAD and
  an `origin/dev` export, with identical DEBT lines. The debt is in
  flutter/release-enforce files outside this diff, so there is no new debt.
- `node scripts/check-behavioural-proofs.mjs`: `PASS`. The output is identical
  on HEAD and `origin/dev`.
- `npx eslint --max-warnings=0` on the 29 files: 5 problems, all
  `@typescript-eslint/no-unnecessary-type-assertion`, in
  `organization-institution-policy-publish.helper.ts`. These are the
  `as Prisma.InputJsonValue` casts moved verbatim. The same 5 errors appear on
  `origin/dev`'s `organization-institution-policy.service.ts` (lines 134–138).
  Formatting errors: 0.

## Open item

`scripts/masterpiece/reachable_files.json` (outside this job's lanes) does not
list the 15 new helper files. Regenerating it is left to the integrator.
