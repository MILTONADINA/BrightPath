# SEC-050 — primitive responses at the global envelope boundary

## Outcome, authority and scope

The worker's SEC-050 fix-round instruction identifies staging B's
`Cannot use 'in' operator to search for 'items' in 0001` after
`GET /api/v1/settings/admission-numbers/next`. This report does not independently
attest staging logs or deployment. The local reproducer establishes the same
HTTP failure class on baseline `ff7bdd46c9` before the interceptor was changed.

The acceptance contract is INV-CONTRACT-044: successful JSON primitive/null
handler results retain their exact value inside the standard success envelope;
object/list/envelope behavior and genuine errors remain intact. A truthiness
check or TypeScript assertion does not make `in` safe for a primitive.

The implementation changes only the runtime object precondition for list
recognition in `backend/src/common/interceptors/response.interceptor.ts`.
No production controller, DTO, OpenAPI contract, counter model, Prisma query,
migration, authorization policy or release admission is changed. The admission
counter remains tenant-scoped. R3-admin-01 is a separate owner-tracked
school-discriminator observation, not resolved by this change.

## Executable boundary

`backend/src/common/interceptors/response-primitives.SEC-050.http.spec.ts`
creates a real Nest/Express HTTP app with APP_INTERCEPTOR registrations for the
real ResponseInterceptor and LoggingInterceptor and APP_FILTER for the real
HttpExceptionFilter. Its cases are:

- String `'0001'`, number `42`, `true`, `false`, `0`, `''` and null: HTTP 200,
  `success: true`, exact `data`, timestamp, no invented list metadata.
- The real SettingsController → SettingsService → SettingsAiService → admission
  helper path: HTTP 200, `data: '0001'`, a tenant-bound settings read, one claim
  call and authenticated no-store headers.
- Arrays: response count, not an inferred total; objects with/without `items`:
  unchanged data; existing success envelope: no double wrapping.
- A genuinely thrown error: HTTP 500, canonical failure envelope, no raw error
  text in the response. This also proves the global catch-all filter is active.

Only database effects and authentication/role admission are doubled. The
admission fixture supplies an ADMIN role with a school-only organization scope;
it does not prove the real authentication/authorization chain, database
concurrency, full AppModule activation, provider/browser behavior or deployment.

## Primitive-handler sweep

Discovery used repository searches for `Promise<(string|number|boolean)>` in
`*.controller.ts` and `*.service.ts`, followed by definition/usage tracing.
Controller matches were private tenant-resolution helpers, not HTTP handlers.
Searching declarations alone misses inferred scalar returns from Prisma counts.

A local TypeScript compiler-API inspection loaded `backend/tsconfig.build.json`,
walked `*.controller.ts` methods with Nest HTTP decorators, resolved each
signature with `getSignatureFromDeclaration`, unwrapped promises with
`getAwaitedType`, and inspected union constituents for StringLike, NumberLike
and BooleanLike. Its command-session summary was:

    PRIMITIVE_SWEEP routes=3241 primitive_handlers=8 unresolved_handlers=17

This is a source-method census, not a mounted/active release-route census.
All paths below are relative to the repository root; HTTP paths have the normal
`/api/v1` prefix. Coverage labels refer to the global HTTP spec above: S = string
case, N = number and zero cases, J = primitive cases plus object/array cases.
They prove the shared interceptor class, not each route's domain/authority path.

| Handler and HTTP route | Direct return chain / underlying value | Class coverage |
| --- | --- | --- |
| `backend/src/settings/settings.controller.ts:131`, GET `/settings/admission-numbers/next` | `settings.service.ts:47` → `settings-ai.service.ts:157`, `Promise<string>` with padded number | S plus the real admission-number HTTP case |
| `backend/src/classes/classes.controller.ts:100`, GET `/classes/:id/student-count` | `classes.service.ts:117` → `class-scoped-read.helper.ts:76`, Prisma count, inferred number | N |
| `backend/src/hod/hod.controller.ts:104`, GET `/hod/department/:id/staff/count` | `hod.service.ts:70`, Prisma staff count, inferred number | N |
| `backend/src/tvet/tvet-logbook.controller.ts:116`, GET `/tvet/instructor/pending-assessments` | `tvet-industry.facade.ts:124` → `tvet-stats.service.ts:139`, count or zero | N |
| `backend/src/tvet/tvet-logbook.controller.ts:126`, GET `/tvet/instructor/trainee-count` | `tvet-industry.facade.ts:127` → `tvet-stats.service.ts:150`, count or zero | N |
| `backend/src/tvet/tvet-logbook.controller.ts:136`, GET `/tvet/logbooks/pending-count` | `tvet-industry.facade.ts:130` → `tvet-stats.service.ts:155`, count or zero | N |
| `backend/src/analytics/analytics-metrics.controller.ts:71`, GET `/analytics/validation-rules` | `stats.service.ts:76` → `stats-dashboard.service.ts:118`, stored JSON value or `{}`; truthy scalar constituents survive the existing `|| {}` | J; service fallback semantics are unchanged |
| `backend/src/integrations/integrations-webhooks.controller.ts:82`, POST `/integrations/webhooks/:id/verify` | `integrations-webhooks.controller.routes.ts:34` → `integrations-webhooks-keys.service.ts:50` → `integrations-webhooks-verify.helper.ts:38`; inferred union includes JSON from `priorIntentResult` | J, conservative inferred-type candidate, not a demonstrated primitive workflow |

The webhook success DTO is already `WebhookVerificationView`
(`integrations-webhooks.controller.swagger.ts:31`). Its normal verification
writer records `{ verified: true, verified_at }`; the wider inferred union is
from replayed JSON. No DTO or endpoint contract is changed, and this inventory
does not assert that valid verification records should become primitives.

An additional dynamic-JSON path, not resolvable to a primitive static type, is
`backend/src/platform/platform.controller.ts:66`, GET `/platform/settings/:key`:
`platform-settings-json.service.ts:21` returns a stored JSON value or null via
`getValue<T = unknown>`. It is covered at the shared boundary by J and null.

For completeness, the compiler reported these 17 unknown-return methods rather
than silently treating them as type-proven non-primitives:

- SecurityOnpremController.getGatePasses
- EntitlementsSubscriptionController.subscribeToPlan
- BoardingExeatCustodyController.recordExeatReturn
- BoardingCateringController.listMealPlans / listInventory
- BoardingWardenController.listHouses / listAttendance
- AssetsStoresController.listTransactions / listRequisitions
- PlatformController.getSettingsValue (dynamic JSON traced above)
- PlatformAdminController.getScheduledJobs
- PlatformSystemController.getLiveActivityFeed
- AssignmentSubmissionsController.submit / saveDraft
- EnrollmentsMutationsController.update / complete
- UniversityExamsController.listRegistrations

The value-matrix test covers primitive values even when a handler's static type
is unknown. The list above is a static-analysis limitation, not a claim that
those methods all return primitives. Internal scalar helpers, booleans wrapped
in DTOs/objects and raw `@Res()` calendar exports are not bare JSON response
handlers merely because a service method returns a scalar.

## Other global interceptor/filter sweep

Registrations were traced in `app.module.ts:496`, `common/common.module.ts:41`,
`common/api-replay/api-replay.module.ts:46`,
`release-authority/release-authority.module.ts:83` and `app-setup.ts:46`.
The admitted global response paths were checked for `in`, unknown-result
property access and spreads:

- ResponseInterceptor: the existing `success in data` test already establishes
  an object; list recognition lacked that guard and is repaired. The only
  metadata spread uses the interceptor's own constructed envelope; array length
  is guarded by `Array.isArray`.
- `validation/response-projection.ts:24`: record detection rejects null and
  primitives before key membership, property projection or key enumeration.
- `ux/ux-status-semantics.helper.ts:248`: plain-object detection rejects null
  and primitives before entries/spread; arrays use their own guarded path.
- LoggingInterceptor and SentryContextInterceptor: successful result values are
  not inspected. Logging's error-code helper guards unknown error objects and
  error response bodies before property access.
- DeviceClaimStripInterceptor and ClientVersionInterceptor: operate on request
  inputs/response headers, passing handler results through without inspection.
- EnumerationSignalInterceptor and EnumerationSignalFilter: successful values
  pass untouched; error observation uses HttpException instance checks.
- IdempotencyInterceptor: captures unknown results as a value of its own
  durable envelope, not a spread/member lookup on the result. Its replay-marker
  inspection is on stored marker envelopes, not unknown handler output.
- ApiReplayDispatchInterceptor: returns the typed transaction wrapper's `body`;
  it does not inspect/spread the unknown body itself.
- ReleaseAuthorityFenceInterceptor: instance/buffer/string checks or JSON
  encoding, not unknown-result property membership/spread. No admission rules
  or response byte bounds are altered.
- HttpExceptionFilter: error-envelope construction, not success shaping; errors
  are classified by exception type and getResponse's string/object branches.
  Its spreads are constructed hints/details envelopes, not handler values.
- The additionally inspected LoginBudgetReleaseInterceptor is route-scoped and
  returns each successful value untouched.

No second unsafe `in` on a primitive handler result was found in these paths.
This is a source review plus the focused preservation tests, not a claim that
all possible malformed exception objects or serialization behavior was audited.

## Local execution evidence

Every heavy invocation was preceded by the required memory guard, and used
`nice -n 10`; Jest used `--maxWorkers=3`. Before any test:
`pnpm install --frozen-lockfile --prefer-offline` reported
`Lockfile is up to date, resolution step is skipped` and `Already up to date`.

Reproducer command (from the repository root):

    nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/common/interceptors/response-primitives.SEC-050.http.spec.ts --maxWorkers=3 --no-cache

- RED, before changing the baseline interceptor: `Tests:       4 failed, 9 passed, 13 total`.
  The string, number, true and real admission route all received 500 rather
  than 200; false/zero/empty/null and preservation cases remained green.
- Initial guard fix: `Tests:       13 passed, 13 total`.
- Mutation, restoring only the original truthiness-only list expression:
  `Tests:       4 failed, 9 passed, 13 total`, the same four HTTP failures.
- Restored fix, focused preservation command below:
  `Test Suites: 10 passed, 10 total` and `Tests:       290 passed, 290 total`.

Focused preservation command:

    nice -n 10 pnpm --filter backend exec jest --runTestsByPath src/common/interceptors/response-primitives.SEC-050.http.spec.ts src/common/interceptors/response.interceptor.spec.ts src/common/filters/http-exception.filter.spec.ts src/common/response-format.spec.ts src/common/validation/response-projection-wiring.spec.ts src/common/ux/ux-status-semantics.cov.spec.ts src/settings/admission-number.helper.spec.ts src/settings/settings.service.spec.ts src/settings/settings.controller.spec.ts src/common/interceptors/logging.interceptor.spec.ts --maxWorkers=3 --no-cache

`NODE_OPTIONS=--max-old-space-size=16384 nice -n 10 pnpm --filter backend exec tsc --noEmit -p tsconfig.build.json`
exited 0 (`SEC-050 backend typecheck PASS`). Changed-TypeScript ESLint exited
0 with zero warnings after correcting the new spec's formatting. The
preservation run includes deliberate error-path fixtures whose Nest logs emit
errors/warnings; Jest reported zero failed tests.

The regression spec was also checked with the TypeScript compiler API as an
extra root alongside the build inputs (because normal build typechecking
excludes specs): `SEC-050 regression spec TypeScript diagnostics PASS (0 errors)`.
This caught and removed an unsupported type argument on Nest's getHttpServer
call; no type assertion or suppression was added. A final fresh-process
regression rerun reported `Tests:       13 passed, 13 total`.

`nice -n 10 node scripts/check-spec-traceability.mjs` ended with `PASS` after
the report was created and its descriptive reference was moved out of the
clause's mechanical-enforcement field. Only the executable HTTP spec is
declared as the new clause's enforcer; no ratchet or gate was changed.

## Operational boundary and recovery

This is a local verified repair, not canonical full-backend/coverage closure,
code convergence, release readiness or live remediation. The canonical/full CI
runners, deployment and shared live systems are outside this worker's scope.
No regeneration is required because production routes and DTOs are unchanged.

On the eventual owner-approved deployment, use the existing structured HTTP
logs and HttpExceptionFilter unexpected-error signal to check the admission
route returns 200 with `data: '0001'` (or its configured padded value), and that
primitive-response TypeErrors disappear. No live claim is made here. Recovery
is an ordinary reviewed revert/forward fix of this interceptor-only repair;
it needs no schema rollback, counter rewrite or data migration.
