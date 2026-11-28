# Backend lint gate [15a], split3-e: four controllers, five specs, 9 non-prettier errors

Base: `43129a58fa` (lint batch 22 integration). Lanes: `backend/**`, `docs/**`.
Caps: backend service at most 200 lines, controller (a file with `@Controller(`)
at most 150 (`wc -l`, `.claude/hooks/god-files-guard.mjs`,
`scripts/code-quality-subgates.py god-files`). Specs have no cap.

## Method for the four controllers

`docs/evidence/lint-split2-k-controllers-20261127.md` ("Left untouched") showed
that Swagger option constants, DTO namespace imports and body moves could not
reach the cap. Following the CTO decision (constants and composed decorators
first), every Swagger-only decorator of a route (and of the class) moves into
one composed decorator in a sibling `<controller>.docs.ts`:

- `applyDecorators(a, b, c)` applies `a` first; stacked `@a @b @c` applies `c`
  first. Each composed list is therefore the former stack **reversed**, so the
  Swagger metadata (response maps and header arrays) is built in the same order
  and `backend/openapi.json` is byte-identical (checked, see below).
- Route composites are named `Api<Route>Ok` / `Api<Route>Created` so the
  route scanner `src/common/testing/controller-route-scan.ts` (pattern
  `^Api\w*(Ok|Created|...)\w*$`) still sees a success schema on every route;
  each composite does contain an `ApiOkResponse`/`ApiCreatedResponse`/
  `ApiIncidentMutationCreated`. Class-level composites are named
  `*ControllerDocs` and claim no success schema (none did before).
- Routes, HTTP methods, guards, `@Roles`, capability/admission operation
  decorators, `@Throttle`, `@HttpCode`, `@SkipRoles`, `@RecordBoundaryTransferGate`,
  DTOs and handler bodies stay on the controller unchanged. No class was split,
  so no `operationId` can change.

## Files

| File | Lines before (raw) | Formatted only | Final | Step | New files |
|---|---|---|---|---|---|
| tertiary-attendance/tertiary-attendance-evidence.controller.ts | 131 | 193 | 141 | composed Swagger decorators | `tertiary-attendance-evidence.controller.docs.ts` |
| learner-membership/transfers.controller.ts | 131 | 236 | 149 | composed Swagger decorators (162), DTO namespace import (157), `ApiLearnerMembershipController` folded into the class composite and `tenant`/`actor` moved verbatim to a helper (149) | `transfers.controller.docs.ts`, `transfers-request.helper.ts` |
| security-ops/security-operations-incidents.controller.ts | 149 | 166 | 135 | composed Swagger decorators | `security-operations-incidents.controller.docs.ts` |
| settings/country-profiles.controller.ts | 139 | 263 | 150 | composed Swagger decorators with `ORG_HEADER`/`RELEASE_UNAVAILABLE`/`IDEMPOTENCY_HEADER` (166), response-only DTO imports dropped (159), `VALIDATE_LIMIT`/`WRITE_LIMIT`/`countryCode()` moved verbatim to a helper (150) | `country-profiles.controller.docs.ts`, `country-profiles-route.helper.ts` |
| grades/grade-upsert-one.helper.spec.ts | 306 | 305 | 305 | format only | none |
| grades/grades-upsert-audit.spec.ts | 345 | 344 | 344 | format only | none |
| onboarding/onboarding.controller.spec.ts | 322 | 319 | 319 | format only | none |
| students/students-mutations-import.service.spec.ts | 272 | 274 | 274 | format only | none |
| students/students-school-import.spec.ts | 315 | 317 | 317 | format only | none |

## The 9 non-prettier errors

| File | Rule | Fix | Lines before / after |
|---|---|---|---|
| academic-versions/academic-resource-version.service.ts:51 | require-await | `async () => ({...})` becomes `() => Promise.resolve({...})` | 178 / 177 |
| academic-versions/academic-resource-version.service.ts:143 | no-unnecessary-type-assertion | `availability` loses its `as unknown as Prisma.InputJsonValue` (the receiver accepts the mapped array) | |
| attendance/tertiary-excuses.service.ts:84 | no-unnecessary-type-assertion | `view.outcome` without the union cast | 97 / 97 |
| files/usage/files-cleanup.service.ts:122 | no-unnecessary-type-assertion | `this.supabase.getClient()` without `as unknown as StorageRemoveListClient`; unused import removed | 164 / 161 |
| security-ops/security-incident-evidence.service.ts:46, 118 | no-unnecessary-type-assertion (2) | `incidentSummary(prior)` / `incidentSummary(row)`; unused `IncidentRow` import removed | 183 / 182 |
| staff/employment-relationships.controller.routes.ts:47, 60 | no-unnecessary-type-assertion (2) | `req.authorizedRoles ?? []` without `as string[]` | 62 / 62 |
| queues/job-drain.service.ts:130 | unbound-method | see below | 187 / 140 |

`unbound-method`: `refuseUnmodelledExecution(JobDrainService.prototype.runJob, job)`
passed an unbound prototype method as the execution-boundary identity. The
rule has no exemption for an identity reference except `this: void`, which a
method using `this` cannot declare. The `runJob` body moved verbatim (only
`this.x` became `deps.x`) into `runDrainJob(deps, job)` in the new
`queues/job-drain-run.helper.ts`, which calls
`refuseUnmodelledExecution(runDrainJob, job)` first, the same free-function
pattern `job-external-effect.helper.ts` uses for `dispatchExternalDeliveryOnce`.
`JobDrainService.runJob` stays as a private method delegating to it, so
`adr007-worker-wiring.spec.ts` (`Reflect.get(drain, 'runJob')`) still calls it
and the refusal still precedes tenant admission, gates and dispatch. Behaviour
note for the release-authority owner: the identity object handed to the
boundary is now `runDrainJob` instead of `JobDrainService.prototype.runJob`. No
registry registers either today (`refuseUnmodelledExecution` passes an
`undefined` registry, so a restricted runtime always refuses), so runtime
behaviour is unchanged; a future registry entry for the drain must use
`runDrainJob`. The `job_queue.count` query pinned in
`scripts/tenancy-invariants-baseline.json` stays in `job-drain.service.ts`.

## Acceptance results

- `npx prettier --check` (all 22 changed/new backend files): `All matched files use Prettier code style!`
- `npx eslint --max-warnings=0` (same files): exit 0, no output (`eslint_exit=0`).
- `wc -l` controllers: 141, 149, 135, 150; services: job-drain 140,
  academic-resource-version 177, tertiary-excuses 97, files-cleanup 161,
  security-incident-evidence 182.
- `python3 scripts/code-quality-subgates.py god-files`: `PASS: 8117 source files scanned with four per-tree floors`
- `node scripts/check-openapi-freshness.mjs`: `PASS: backend/openapi.json exactly matches a fresh deterministic export`
- `shasum -a 256 backend/openapi.json`, before and after:
  `4bc7a1444cb292de6242b300acf601736d3d14d60f2c8dc88a2e55f9f794ca29`;
  `git diff --quiet origin/dev -- backend/openapi.json`: exit 0.
- Mutation: `'The saga in state requested'` changed in
  `transfers.controller.docs.ts` made the freshness check report
  `FAIL: backend/openapi.json is stale. Run: cd backend && npm run swagger:export`;
  the file was restored from a byte copy (`cmp` identical) and the check passed
  again. So the export reads the composed decorators.
- `node --test scripts/operation-catalogue.test.mjs`: `ℹ pass 23`, `ℹ fail 0`.
- `NODE_OPTIONS=--max-old-space-size=8192 npx tsc --noEmit -p tsconfig.build.json`
  (backend): `tsc_exit=0`. The default heap ran out of memory on this host
  (`JavaScript heap out of memory`), as the freshness script also notes.
- Jest, `--maxWorkers=3`, modules academic-versions, attendance, files, grades,
  learner-membership, onboarding, queues, security-ops, settings, staff,
  students, tertiary-attendance, release-authority, plus the specs outside
  them that name a touched file (`common/validation/controller-response-schema-invariant`,
  `common/graph-{tertiary-attendance-decisions,security-operations,workflow-files-offline-jobs}-acceptance`,
  `locale-policy/locale-policy.FR-016`, `domain-persistence/US-14.4.archive-effect-wiring`):
  - before (a `git archive HEAD` copy of `43129a58fa`): `Tests:       9439 passed, 9439 total`, `Test Suites: 1019 passed, 1019 total`
  - after: `Tests:       9439 passed, 9439 total`, `Test Suites: 1019 passed, 1019 total`
- Scanners (on the committed tree):
  - `node scripts/check-tenancy-invariants.mjs`: exit 0, `tenancy invariants: 543 findings (TENANCY-001=536, TENANCY-002=7); 214 current / 214 recorded identities; ...`
  - `node scripts/scan-capped-result-completeness.mjs`: exit 0, `capped-result completeness ratchet: PASS (0 frozen finding(s), 0 resolved fingerprint(s))`
  - `node scripts/check-cross-surface-source-proofs.mjs`: exit 0, `PASS`
  - `node scripts/check-behavioural-proofs.mjs`: exit 0, `PASS`
  - `bash scripts/semgrep-invariants-ratchet.sh`: **not evaluated, Semgrep
    timed out on files this job did not touch**, twice. Run 1:
    `Timeout fingerprint=79b031440b00` (`backend/src/common/errors/error-codes.ts`)
    and `Timeout fingerprint=65ff1e665a4d` (`backend/src/financial/financial.service.spec.ts`).
    Run 2: `Semgrep scan errors: 2 (baseline 0)`, then
    `FAIL: Semgrep reported new or changed scan errors; refusing a partial-scan baseline comparison:`
    for `system-email-issuance.store.spec.ts` (`Timeout fingerprint=99423cd1bd27`)
    and `financial.service.spec.ts` (`Timeout fingerprint=65ff1e665a4d`). The
    host was running many jobs. As a partial substitute,
    `semgrep scan --metrics=off --config .claude/semgrep/brightpath-invariants.yml --error <the 22 files>`
    reported `Ran 15 rules on 22 files: 0 findings.` The full ratchet must be
    rerun on a quieter host or by the canonical runner.
- Pins: `grep -rn <basename> scripts/ backend/src --include=*.mjs --include=*.json --include=*.spec.ts -l`
  found only the specs above, `scripts/masterpiece/{state,reachable_files,coverage_chunks,unaudited_files}.json`
  (graph inventories outside these lanes, not edited),
  `backend/src/common/validation/controller-contract-baseline.json` (unchanged;
  its invariant spec passes) and `scripts/tenancy-invariants-baseline.json` (the
  pinned query did not move).
- Suppressions: `git diff 43129a58fa..HEAD | grep -cE "^\+.*(eslint-disable|prettier-ignore|@ts-ignore|@ts-expect-error|as any\b|as unknown as)"`: `0`.
  Against `origin/dev...HEAD` the count is 6, all from the batch 22 integration
  commits before this job (recorded in `lint-batch22-integration-20261128.md`).

## Not done here

- `release-authority/release-authority-execution-boundary.helper.ts` (3
  `no-unsafe-function-type`) and the 4 warnings in
  `release-authority-fence.interceptor.ts` belong to the release-authority owner.
- The other backend prettier files of batch 22 belong to the other split jobs.
