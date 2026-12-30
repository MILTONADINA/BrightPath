# Gap 3 verification: what an absent route answers in a release-restricted runtime (2026-11-28)

Under review: `493efdb171` (behaviour), `82fac5e7e9` and `3e0069cfc0` (the builder's record
`docs/evidence/p2-gap3-absent-route-code-20261128.md`). ADR-007 was read, not edited. Evidence only: nothing
here signs, approves or changes the status of ADR-007 or any receipt.

Verdict: ACCEPT. No claim of the builder was found false. The differences listed in section 1 are either
uniform across all three route classes (so they disclose nothing) or belong to the separate LB-35 per-operation
404, which the builder's record already names as not done (section 3, point 3).

New test: `backend/src/release-catalogue/adr007-unregistered-route.indistinguishable.spec.ts` (33 tests).

## 1. Indistinguishability

The new spec runs the full `configureApp` in both entry shapes (main.ts: Nest CORS on; serverless.ts:
`skipCors`), the real router and exception layer, `HttpExceptionFilter`, the real `ReleaseOperationGuard` and the
real build exclusion over `RELEASE_CATALOGUE_ENTRIES` (readiness `GET /health/detailed` build-absent), with
`NODE_ENV=production`. For each probe it compares, for three targets, status, every response header except
`date`, `x-request-id`, `content-length`, `etag`, `connection`, `keep-alive`, the whole `error` member except
`correlation_id`/`request_id`, `meta` except `timestamp`/`path`, and `success`:

- compiled and mounted but denied (`ReleaseOperationGuard`, not a typed catalogue entry),
- excluded from the build,
- never existed.

Probes: GET; GET with an allowed `Origin` (CORS headers); HEAD; wrong method DELETE; trailing slash; upper
case; URL-encoded segment (`%65`); invalid percent-encoding (`/%FF`); an 8000-character path; well-formed JSON
POST; malformed JSON POST; a body over the 1 MB cap; OPTIONS preflight; signed-in with bearer, cookie, query and
header scope. All 28 comparisons are equal (`Tests: 33 passed, 33 total`).

Also checked: a wrong method on a mounted admitted route (`DELETE /api/v1/health`) answers the same registered
404 as a never-existing path (Express/Nest have no 405); a build-absent pre-auth ceremony path
(`POST /api/v1/auth/web-session/login`) keeps the registered 404 and is not folded into the sign-in 401
(`RELEASE.OPERATION.DISABLED` is not in `EXISTENCE_REVEALING`); `/api/docs` and `/api/docs-json` answer the
registered 404 because Swagger is off in a restricted runtime.

Differences found (none distinguishes "build-absent" from "never existed"):

1. Gate-disabled operation (compiled, catalogued, outside the active profile) answers
   `503 RELEASE_AUTHORITY_UNAVAILABLE`, not the 404. The builder's practice test asserts this itself
   (`adr007-unregistered-route.practice.repo-contract.test.ts:542-543`). O-53-4 keeps that "until per-operation
   admission ships (LB-35)". So "disabled by the gate" is still distinguishable from "absent"; this gap does not
   own it.
2. Malformed JSON answers `400 BAD_REQUEST` and an over-cap body `413 SECURITY.PAYLOAD.TOO_LARGE` before
   routing, so they differ from a well-formed body's 404. The answer is identical for all three classes (and for
   admitted routes), so it reveals nothing about the route table. Literal reading of "a malformed body on an
   absent route must not answer differently from a well-formed one" is not met; the purpose is. Open question
   below.
3. The raw-body prefixes in `configureApp` (`/api/v1/integrations/callbacks`, `/api/v1/payments/providers`,
   `/api/v1/integrations/video/webhooks`) skip JSON parsing, so a malformed body there gives the 404, not the 400.
   This is fixed by prefix in every build; a never-existing path under the same prefix answers the same. It
   reveals that those prefixes exist in the code base, not whether a route is in this build.
4. Work done: a mounted route runs `ReleasePreGateThrottlerGuard` (a throttler-storage increment, a possible 429)
   and `ReleaseOperationGuard`'s uncached emergency-disable read before it is denied. An unmatched path does none
   of that. Timing and rate limiting can therefore tell mounted from unmounted, which is the same split as point 1
   (LB-35). Unmatched paths are also never throttled; they do no I/O.
5. `meta.path` echoes the caller's own path; the error member names nothing.

## 2. Order

Express order in `configureApp`: helmet, the no-store header middleware, CORS, the raw parsers, the body cap,
`express.json`, `express.urlencoded`; then at `init()` module middleware, routes, the (wrapped) not-found
handler, the error handler (`@nestjs/core/router/nest-application.js` `registerRouterHooks`). Nothing before the
not-found answer logs the path or query: `LoggingInterceptor` is an interceptor and runs only on a matched route;
Sentry is initialised with `beforeBreadcrumb: () => null` and the filter reports only status >= 500. The body
parser runs before routing (difference 2 above). `forRoutes(<controllers>)` module middleware
(`FamilyRouteAdmissionMiddleware`, `InstitutionLevelAdmissionMiddleware`) is mapped from method metadata
(`routes-mapper.js` `scanForPaths`), and the exclusion runs in `ReleaseCatalogueModule`'s constructor, so it is
not mounted on a build-absent handler's path.

## 3. What it must not swallow

- Liveness `GET /api/v1/health` still answers 200 under `configureApp` in a restricted runtime (new spec).
- Entity-level `NotFoundException` inside a mounted handler keeps `NOT_FOUND` (builder's spec, re-run here).
  The wrapper replaces only the function passed to `setNotFoundHandler`, which Nest calls only when no route
  matched, so it cannot turn a handler's own 404 into the registered one, nor the reverse.
- OpenAPI is not served in a restricted runtime (`maybeSetupSwagger`), so its paths take the registered 404.
- Provider callbacks and pre-principal routes are ordinary mounted routes; if admitted they match before the
  not-found handler and are unaffected.

## 4. Mode detection

`isReleaseRestrictedRuntime(process.env)` (`release-admission.guard.ts:181`): restricted unless `NODE_ENV` is
exactly `development` or `test` and neither `VERCEL=1` nor `VERCEL_ENV` is set. It is the same predicate every
release guard uses. It is read per request, not once at boot; no production source assigns `NODE_ENV`,
`VERCEL` or `VERCEL_ENV` (grep, exit 1), so the two are equivalent today. An unset, empty or mis-cased
`NODE_ENV` is restricted (new spec). A container started with `NODE_ENV=development`/`test` and no Vercel marker
is unrestricted and gets Nest's `Cannot <METHOD> <path>` 404, which echoes the caller's path but not the route
table; the same mistake also makes every release guard report-only, so it is not specific to this change. The
practice-stack marker `BRIGHTPATH_RELEASE_PRACTICE_STACK` does not change the predicate (new spec).

## 5. The proof: what is faked

Builder's `adr007-unregistered-route.helper.spec.ts`: real router, exception layer, `HttpExceptionFilter`, build
exclusion. Faked: the global guard is a spy (`SpyGuard`, not the app.module guard stack), the pipe is a spy,
Prisma and the cache are stubs. Only one test uses `configureApp`, with `skipCors: true`; the rest install the
wrapper by hand with `setGlobalPrefix`. "The refusal is the feature-39 guard denial" compares against a literal,
not against the guard's output.

Builder's practice repo-contract test: stand-ins for authentication, Prisma rows, domain services and the
authority store (as its record says); the loader, gate, fence and catalogue are real.

New spec: real `configureApp` in both shapes, real `ReleaseOperationGuard`; faked: the emergency-disable read,
the catalogue lookup, Prisma and the cache. The rest of the app.module guard stack is not mounted. Docker and the
real serverless function wrapper (which answers OPTIONS itself before Nest) were not run.

## 6. Results

| Check | Result line |
| --- | --- |
| `npx tsc --noEmit -p tsconfig.build.json` | `tsc_exit=0` |
| jest `src/release-authority src/release-control src/release-activation src/common src/release-catalogue/adr007-unregistered-route` (`--maxWorkers=3`) | `Tests:       8838 passed, 8838 total` |
| jest repo-contract config, practice test | `Tests:       16 passed, 16 total` |
| jest builder spec + new spec, after every mutation was restored | `Tests:       44 passed, 44 total` |
| eslint `--max-warnings=0` on the five changed backend files | `eslint_exit=0` |

## 7. Mutation proofs (each restored with `git show HEAD:path > path`; `git diff --stat` empty)

| Mutation | Spec | Result |
| --- | --- | --- |
| M1 (builder's): restricted branch calls Nest's handler | builder's spec | `Tests:       5 failed, 6 passed, 11 total` (matches the record) |
| M3 (builder's): the call in `configureApp` removed | builder's spec | `Tests:       1 failed, 10 passed, 11 total` (matches the record) |
| M5 (own): refusal only when `req.method === 'GET'` | new spec | `Tests:       7 failed, 26 passed, 33 total` |
| M6 (own): router refusal message drifts from the guard's (`'This route is not available.'`) | new spec | `Tests:       12 failed, 21 passed, 33 total` |

## 8. Open questions (not decided here)

1. Must a malformed or over-cap body on an unmatched path answer the registered 404 rather than the uniform
   transport 400/413? This needs routing before body parsing; no document decides it.
2. The builder's open points 5.1-5.3 (development runtime answer, outage answer for unmatched paths, audit of an
   unmatched path) and LB-35 remain open.
