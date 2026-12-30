# Backend lint step 3: split 16 over-long files (university, platform, record-boundaries, tenancy-lifecycle)

Date: 2026-11-27. Branch: `feature/split2-j-mixed-20261127`, based on dev tip `115999edb9`.
Gate: [15a] backend `lint:ci`. These files were skipped by the PR #804 prettier sweep
because formatting them as-is would push them over their line caps (`*.service.ts` 200
lines; files with an `@Controller(` decorator 150).

## Commits (two per module, split then format)

| Module | Split commit (no formatting) | Format commit |
|---|---|---|
| university | `5cab4ea035` refactor(university) | `86a8f0b60d` style(university) |
| platform | `3b6f0d383e` refactor(platform) | `dd17a1f955` style(platform) |
| record-boundaries | `15857d1fb6` refactor(record-boundaries) | `2dd96f8370` style(record-boundaries) |
| tenancy-lifecycle | `81bbbf2944` refactor(tenancy-lifecycle) | `0ce3c3adcd` style(tenancy-lifecycle) |

## Per file

Lines are `wc -l` on dev tip, at the split commit, and at the format commit. "Formatted
as-is" is what `npx prettier <file> | wc -l` gave on the untouched dev tip.

| File (backend/src/...) | Cap | Before | Formatted as-is | After split | After format | New sibling files |
|---|---|---|---|---|---|---|
| university/university-appointments.service.ts | 200 | 194 | 298 | 111 | 187 | university-appointments-write.helper.ts |
| university/university-department-versions.service.ts | 200 | 196 | 277 | 120 | 166 | university-department-versions-write.helper.ts |
| university/university-departments-mutations.service.ts | 200 | 192 | 207 | 156 | 174 | university-departments-view.helper.ts |
| university/university-faculty-versions.service.ts | 200 | 181 | 257 | 116 | 152 | university-faculty-versions-write.helper.ts |
| university/university-professional-registration.service.ts | 200 | 192 | 409 | 95 | 179 | university-professional-registration-write.helper.ts |
| platform/platform-admin.controller.ts | 150 | 143 | 152 | 143 | 143 (untouched) | none (see below) |
| platform/platform.controller.ts | 150 | 146 | 151 | 139 | 144 | platform.controller.swagger.ts |
| platform/tenant-lifecycle/deletion-plan.service.ts | 200 | 170 | 243 | 105 | 164 | deletion-plan-write.helper.ts |
| platform/tenant-lifecycle/domain-claim.service.ts | 200 | 199 | 289 | 115 | 180 | domain-claim-write.helper.ts |
| platform/tenant-lifecycle/slug-claim.service.ts | 200 | 179 | 203 | 147 | 175 | slug-claim-transition.helper.ts |
| record-boundaries/finance/statement-receipt.controller.ts | 150 | 141 | 162 | 136 | 145 | statement-receipt.controller.swagger.ts |
| record-boundaries/messages/record-boundaries-message-dispatch.service.ts | 200 | 177 | 204 | 148 | 170 | record-boundaries-message-dispatch.helper.ts |
| record-boundaries/messages/record-boundaries-messages-send.controller.ts | 150 | 136 | 153 | 128 | 128 | record-boundaries-messages-send.controller.swagger.ts |
| record-boundaries/report-cards/report-card-issues.controller.ts | 150 | 133 | 156 | 124 | 124 | report-card-issues.controller.swagger.ts |
| tenancy-lifecycle/entitlement-suspension.service.ts | 200 | 175 | 209 | 139 | 175 | entitlement-suspension-lift.helper.ts |
| tenancy-lifecycle/lifecycle-timeline.service.ts | 200 | 134 | 201 | 105 | 153 | lifecycle-timeline-merge.helper.ts |

What moved:

- Services: transaction or lock callback bodies, intent replays, scope reads, the
  domain-claim intent lock, response mappers, the dispatch scope predicate and
  `closeIfDrained`, and the timeline merge. Each moved verbatim (apart from indentation
  and `this.x` becoming a parameter `x`) into a sibling `-helper.ts` with its dependencies
  passed as typed parameters. Public method names and signatures, constructors,
  injected tokens and exported symbols did not change. Where a public method's body
  moved (`SlugClaimService.transitionInTx`), the method stays and delegates in one line.
  Where-clauses, `await` order, error codes, transaction boundaries and audit writes were
  not touched.
- Controllers (the CTO decision on decorator-only overages): only the argument objects of
  Swagger decorators moved into `<controller>.swagger.ts`, one constant per decorator use,
  imported as a namespace. Every decorator stays on the same method with the same name and
  in the same order. Route, guard, role, capability, throttle and pipe decorators kept their
  literal arguments. In `statement-receipt.controller.ts` the `CONFLICTS` description
  string moved with the two `@ApiConflictResponse` arguments that use it. Besides
  `@ApiOperation`/`@ApiResponse`, the class-level and per-route `@ApiForbiddenResponse`,
  `@ApiNotFoundResponse`, `@ApiCreatedResponse`, `@ApiConflictResponse` and
  `@ApiUnprocessableEntityResponse` argument objects also moved. These are Swagger
  response decorators in the same family, and `report-card-issues.controller.ts` could not
  reach the cap by moving the `@ApiOperation` arguments alone (that would give about 146
  lines).

## Shortfalls (read these)

- `platform/platform-admin.controller.ts` is left untouched. It goes over the cap when
  formatted (152) because of 3 import lines and the two
  `@AuditDisclosureRoute({ route, scope })` decorators wrapping (6 lines). Those are route
  decorators, which must keep their literal arguments. Its `@ApiOperation` arguments are
  all one-liners, so moving them saves no lines. Shrinking it further would mean moving
  delegation bodies that contain existing `as unknown as` casts, or composing decorators.
  Both are forbidden, so the file stays at 143 lines, unformatted, with 3
  `prettier/prettier` errors.
- `platform/platform.controller.ts` (144) and
  `record-boundaries/finance/statement-receipt.controller.ts` (145) are under the 150 cap
  but short of the requested 10-line headroom (6 and 5 lines). Once every multi-line
  Swagger argument has moved, what is left wraps because of imports, a constructor, a
  handler signature and a delegation call, not decorators. Nothing further can move
  under the controller rules.
- No spec needed changing. No test reads the moved text by path. The route scanner
  (`src/common/testing/controller-route-scan.ts`) keys on decorator names, and the new
  `*.controller.swagger.ts` files do not contain `@Controller`.
- New helper files are not listed in `scripts/masterpiece/reachable_files.json`. That file
  is outside this job's lanes and is regenerated by the masterpiece tooling after
  integration merges.

## Proof

Jest test counts (from `backend/`, `--maxWorkers=3`). Untouched tree = dev tip
`115999edb9` before any edit; after = HEAD after both commits of the module.

| Module | Untouched tree | Before split commit | After format commit |
|---|---|---|---|
| `npx jest src/university` | 221 suites / 2185 tests pass | 221 / 2185 pass | 221 / 2185 pass |
| `npx jest src/platform` | 80 / 758 pass | 80 / 758 pass | 80 / 758 pass |
| `npx jest src/record-boundaries` | 70 / 445 pass | 70 / 445 pass | 70 / 445 pass |
| `npx jest src/tenancy-lifecycle` | 50 / 385 pass | 50 / 385 pass | 50 / 385 pass |

End-of-job gates at HEAD `0ce3c3adcd`:

1. `NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`:
   exit 0 with no diagnostics (`tsc exit=0`).
2. `node scripts/check-openapi-freshness.mjs` (no regeneration):
   `PASS: backend/openapi.json exactly matches a fresh deterministic export`.
3. `npx jest src/common/validation --maxWorkers=3`: 15 suites, 346 tests pass. In addition,
   `src/common/controller-dto-swagger-coverage.spec.ts` and
   `src/common/request-identity-swagger.spec.ts`: 2 suites, 18 tests pass.
4. `npx prettier --check` on all 30 touched or created files: "All matched files use
   Prettier code style!". `python3 scripts/code-quality-subgates.py god-files`:
   `PASS: 7953 source files scanned with four per-tree floors` (none of these files listed).
5. `node scripts/check-cross-surface-source-proofs.mjs` and
   `node scripts/check-behavioural-proofs.mjs` give output byte-identical to the same
   scripts run on a `git archive origin/dev` extract, so there is no new debt. The
   cross-surface script exits 1 on both trees. That is pre-existing Flutter debt
   (`us_42_8_replay_off_by_default_test.dart`, `android_native_configuration_test.dart`,
   `ios_native_configuration_test.dart`) and none of it comes from this change.
   Behavioural proofs: PASS on both.
6. `NODE_OPTIONS=--max-old-space-size=8192 npx eslint --max-warnings=0` on the 30 files:
   exit 0, 0 messages, so 0 errors for every rule, formatting included. The untouched
   `platform-admin.controller.ts` keeps `prettier/prettier: 3`.
