# Backend lint gate 15a, last debt: release authority and release control (split3-d)

Clone of the lint batch 22 integration branch (base `43129a58fa`). Caps: a
service is at most 200 lines, a controller at most 150 (`wc -l`, as
`scripts/code-quality-subgates.py god-files` counts). "Before" is the file on
the base, "Formatted" is that file after `npx prettier --write` only, "Final"
is the committed file.

## Files

| File | Before | Formatted | Final | Step | New files |
|---|---|---|---|---|---|
| release-activation/release-activation.service.ts | 187 | 203 | 175 | 2 (method body to helper) | release-activation/release-activation-profile.helper.ts (47) |
| release-authority/release-authority-admission.service.ts | 197 | 221 | 164 | 2 (method body to helper) | release-authority/release-authority-admission-run.helper.ts (82) |
| release-authority/release-authority-control.service.ts | 113 | 214 | 194 | 2 (method body to helper) | release-authority/release-authority-control-auth.helper.ts (40) |
| release-control/release-control.controller.ts | 128 | 166 | 143 | 1 (composed `applyDecorators` docs) | release-control/release-control.controller.swagger.ts (68) |
| release-control/release-control.service.ts | 195 | 302 | 184 | 2 (three method bodies to helpers) | release-control/release-control-transition.helper.ts (150), release-control/release-control-receipts.helper.ts (32) |

No class was split (step 3 not needed). No route, HTTP method, guard,
throttle, capability check, DTO, error code or `operationId` changed.

## Moved code (old location -> new location)

Each body moved unchanged except the receiver (`this.x` -> a parameter) and
one level of indentation. The service method keeps its name and signature and
delegates in one line, so no caller changed. Proof: the script
`verbatim_moves.py` (session scratch) formats each origin/dev service with
prettier, takes each helper body, re-indents it, reverses the receiver
substitution and requires an exact substring match:
`VERBATIM-MOVES PASS`.

| Method (old) | New function | Receiver substitution | Body lines |
|---|---|---|---|
| `ReleaseActivationService.getProfile` body after `assertDurableProcessCapability(CAP.RELEASE_ACTIVATION_READ, ...)` (the capability check stays in the service) | `readReleaseActivationProfile(prisma, verifier, profileId)` in `release-activation-profile.helper.ts` | `this.prisma` -> `prisma`, `this.verifier` -> `verifier` | 26 |
| `ReleaseAuthorityAdmissionStore.run` (private) | `runAdmission(prisma, ctx, bytes, intent, action, fn)` in `release-authority-admission-run.helper.ts` | `this.prisma` -> `prisma` | 56 |
| `ReleaseAuthorityControlService.authenticate` (private) | `authenticateOperator(authority, reference, digest, key)` in `release-authority-control-auth.helper.ts` | `this.authority` -> `authority` | 22 |
| `ReleaseControlService.transition` (private) | `transitionRelease(deps, action, dto, actorUserId)` in `release-control-transition.helper.ts` | `this.prisma/disableState/catalogue` -> `deps.*`, `this.replayed(` -> `releaseReplayed(` | 85 |
| `ReleaseControlService.replayed` (private) | `releaseReplayed(row)` in `release-control-transition.helper.ts` | none | 15 |
| `ReleaseControlService.listReceipts` | `listReleaseReceipts(prisma, query)` in `release-control-receipts.helper.ts` | `this.prisma` -> `prisma` | 22 |

Decorators moved (controller): for each route the `@ApiOperation`,
`@ApiOkResponse` (and for `admit`, `@ApiConflictResponse`) list became one
composed decorator in `release-control.controller.swagger.ts` with the same
arguments in the same order: `AdmitDocs`, `ActivateDocs`, `RollbackDocs`,
`EmergencyDisableDocs`, `ListReceiptsDocs`. `@Post/@Get`, `@HttpCode`,
`@ReleaseControlRoute`, `@Throttle` and `operatorId()` stay in the controller.

Unchanged by design: `ReleaseControlService.admit` keeps its existing
`dto.manifest as unknown as ReleaseManifest` line in place (not moved, so no
added line carries it); `emergencyDisable` stays in the service.
`ReleaseAuthorityAdmissionStore.run` lost `async` and
`ReleaseControlService.listReceipts`/`transition` lost `async`: each now returns
the promise of an `async` helper, so callers see the same promise.

## The 7 extra lint findings

- `release-authority-fence.interceptor.ts` (4 `no-unsafe-*` warnings, lines
  46/54/62/65): `getRequest()` is now `getRequest<Record<string, unknown>>()`,
  the type `recheckThenRethrow`, `recheck` and `release` already take.
- `release-authority-execution-boundary.helper.ts` (3 `no-unsafe-function-type`
  errors): the registry key and `resolveExecutionBoundary`'s `handler` are
  `ExecutionHandler = CallableFunction`; `refuseUnmodelledExecution`'s
  `handler` is `CompiledExecutionHandler = (...args: never[]) => unknown`, the
  shape `release-authority-execution-registry.helper.ts` (`CompiledHandler`)
  and `ReleaseAuthorityGate.admitExecution` already use. The HTTP caller
  (`release-authority-gate.service.ts:104`) passes Nest's
  `ExecutionContext.getHandler()`, which Nest types as `Function`; with
  `(...args: never[]) => unknown` there, tsc failed with
  `TS2345: Argument of type 'Function' is not assignable to parameter of type
  'ExecutionHandler'`, so the key type is `CallableFunction` (no cast, no
  caller change). The map is identity-keyed and never invokes the handler.
  Reviewer note: `CallableFunction` accepts any function value, as `Function`
  did; it satisfies the rule without a cast, but it is not a narrower call
  signature.

## Acceptance results (this session)

- `npx prettier --check` (13 files above, including both lint-fix files):
  `All matched files use Prettier code style!`
- `npx eslint --max-warnings=0` (same 13 files): `eslint exit=0`
- `wc -l`: services 175, 164, 194, 184; controller 143 (table above).
  `python3 scripts/code-quality-subgates.py god-files`:
  `PASS: 8117 source files scanned with four per-tree floors`
- `node scripts/check-openapi-freshness.mjs`:
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`;
  `shasum -a 256 backend/openapi.json` before and after:
  `4bc7a1444cb292de6242b300acf601736d3d14d60f2c8dc88a2e55f9f794ca29`;
  `git diff --quiet origin/dev -- backend/openapi.json`: exit 0.
- `node --test scripts/operation-catalogue.test.mjs`: `ℹ pass 23`, `ℹ fail 0`
- `npx tsc --noEmit -p backend/tsconfig.build.json`
  (`NODE_OPTIONS=--max-old-space-size=8192`; the default heap ran out of
  memory): `tsc exit=0`
- Jest (`--maxWorkers=3`) on `src/release-authority src/release-control
  src/release-activation` plus the production-boot spec outside them
  (`src/common/health-release-authority.readiness.spec.ts`) and the specs
  outside them that name a touched file
  (`src/communication/communication-activation.row-proof-w15-feature-09.spec.ts`,
  `src/cohort-profiles/US-08.5.release-manifest-trust.spec.ts`): before
  `Tests: 1022 passed, 1022 total` (66 suites), after
  `Tests: 1022 passed, 1022 total` (66 suites). With `src/queues` added (the
  callers of `refuseUnmodelledExecution`): `Tests: 1536 passed, 1536 total`
  (135 suites). No spec file changed.
- `node scripts/check-tenancy-invariants.mjs`: exit 0, `214 current / 214
  recorded identities`.
- `node scripts/scan-capped-result-completeness.mjs`:
  `capped-result completeness ratchet: PASS (0 frozen finding(s), 0 resolved fingerprint(s))`
- `node scripts/check-cross-surface-source-proofs.mjs`: `PASS`
- `node scripts/check-behavioural-proofs.mjs`: `PASS`
- `bash scripts/semgrep-invariants-ratchet.sh`:
  `semgrep invariants: 0 findings / 0 fingerprints (baseline 0 / 0)`, `PASS`
- Release-authority gate sections of `scripts/ci-local-gates.sh`:
  `node scripts/check-release-authority-readiness.mjs --selftest`:
  `PASS: release-authority fail-closed selftest`;
  `node scripts/check-release-authority-readiness.mjs`: exit 0 (`PASS: release
  security verdict BLOCKED (fail-closed, no profile approved or named)`);
  `node --test deploy/selfhost/tests/release-authority-preflight.test.mjs`:
  `ℹ pass 1`, `ℹ fail 0`.
- Pins naming a file (`grep -rln <basename> scripts backend/src`): only
  `scripts/masterpiece/reachable_files.json` (outside this job's lanes; the
  new helper files are not in it until the next reachability regeneration)
  and the specs above, which ran.
- Suppression count over this job's commits
  (`git diff 43129a58fa..HEAD | grep -cE ...`): `0`. The same grep over
  `origin/dev...HEAD` gives 6, all from the integration-branch commits that
  were already on the base, none from this job.

Not run here: the canonical backend runner
(`node scripts/canonical-backend-verification.mjs run`, coverage gates) and the
full backend suite.
