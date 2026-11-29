# Production mode, gap 3: what a build-absent route answers (2026-11-28)

Input: finding 5.3 of `docs/evidence/p2-production-mode-practice-run-20261127.md` (build-absent routes answered
`404 NOT_FOUND`, not `404 RELEASE.OPERATION.DISABLED`), its verification
`docs/evidence/p2-practice-stack-verification-20261128.md` (item 7: "build-absent handlers have their route metadata
deleted, so Nest's own 404 maps to `NOT_FOUND`") and `docs/evidence/release-enforce-answers-20261127.md`.

Evidence only. Nothing here signs, approves, installs or changes the status of ADR-007; RELEASE-AUTH-AC-012 is
untouched; no receipt, profile, key or digest file is edited.

This section was written before any code. The results are in section 6.

## 1. What the documents say

### 1.1 The decided answer (O-53-4, DC-5)

- `features/feature-53-api-dto-errors.md:252` (O-53-4, DECIDED; repeated word for word in every feature file, for
  example `features/feature-29-payroll.md:344` and `features/feature-41-ux-journeys.md:320`): "An operation not in the
  release is absent (router 404). A compiled-but-unadmitted operation answers a byte-identical `404` with the
  registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes). While the
  release authority itself is unavailable, product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE`
  (retryable=true) [...] Clients discriminate by code only. Entity-level not-found codes inside an admitted operation
  are unchanged. [...] Every denial is audited without payload."
- `features/feature-53-api-dto-errors.md:253` (DC-5): "`RELEASE.OPERATION.DISABLED` is the final registered name
  (status 404 per O-53-4)".
- `features/feature-53-api-dto-errors.md:243`, item (4), recommended default that O-53-4 adopted: "404-class
  non-disclosing `RELEASE.OPERATION.DISABLED` for an operation the signed profile does not admit (knowing a URL
  reveals nothing, BP-RELEASE-AC-001)". The same words are in `features/feature-41-ux-journeys.md:311` (e).
- `features/README.md:31` (cross-spec convention 5) and `:75` (DC-5): one registered code; `503
  RELEASE.AUTHORITY.UNAVAILABLE` only for an authority outage; "Clients discriminate by `code`, never by HTTP
  status".
- `features/feature-29-payroll.md:215` and `features/feature-53-api-dto-errors.md:130` (API preamble): "An operation
  the active profile does not admit answers the single registered disabled-operation response before any domain
  read [...] target `404 RELEASE.OPERATION.DISABLED`".
- `features/feature-61-full-platform-coverage.md:45` (FR-003): "its routes, navigation entries and jobs are absent or
  answer a denial at the server, and knowing a URL does not bypass that (`BP-RELEASE-AC-001`)".
- `features/feature-21-identity-relationships.md:457` (O-21-2, DECIDED): legacy routes are "Absent from the release
  build (router 404) from the first artifact".

### 1.2 ADR-007

- `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:490-496`: "A globally unreleased candidate is absent
  from deployable controllers, OpenAPI/generated SDK discovery and the executable catalogue. In the deployed
  production artifact the registered route set and the OpenAPI path set equal the release allowlist exactly
  (LB-06-F15): the build removes every operation no enabled profile declares, so a route, job, callback or provider
  adapter that exists only for another supported profile is not compiled, not registered, not published and not in
  the executable catalogue."
- `:497-503`: runtime denial of a compiled-but-not-enabled operation "is permitted only as defence in depth after that
  build-time absence, never as its substitute"; "Staging uses the identical build-time absence mechanism".
- `:736-738`: "For V1 no positive authorization decision is cached across protected boundaries"; `:746`: "Negative
  cache entries may reduce load but cannot widen authority."
- ADR-007 names no HTTP status or error code for an absent route. It defines the vocabulary: an absent operation is
  "not registered" (`:496`), and the "registered route set" (`:492`) is the router's set.

### 1.3 The error-code registry

- `backend/src/common/errors/error-codes.ts:40-44` registers `RELEASE_AUTHORITY_UNAVAILABLE =
  'RELEASE.AUTHORITY.UNAVAILABLE'` and `RELEASE_OPERATION_DISABLED = 'RELEASE.OPERATION.DISABLED'`; `:1684-1685` bind
  them to 503 and 404.
- `backend/src/common/errors/error-contract.registry.ts:187-197`: `RELEASE.OPERATION.DISABLED`, meaning "The active
  release profile does not admit this operation", `message_key: 'error.release.not_available_for_school'`,
  `details: []`, `retryability: 'never'`, `client_transition: 'not_available_for_school'`, `disclosure:
  'non_disclosing'`.
- `backend/src/common/errors/error-contract-v1-rows.ts:23-24`: the `not_found` class is "every 404 (missing and
  out-of-scope are indistinguishable, US-25.1); no details". `NOT_FOUND` itself is only a legacy alias of
  `RESOURCE.NOT_FOUND` (`error-contract.registry.ts:267`).
- `docs/architecture/specs/API_DESIGN_SPEC.md` has no sentence on the disabled or absent answer (searched for `404`,
  `disabled`, `unregistered`, `NOT_FOUND`).

### 1.4 What the code does today

- `backend/src/release-catalogue/adr007-release-exclusion.helper.ts:68-71` deletes `PATH_METADATA` and
  `METHOD_METADATA` of every handler the build allowlist does not admit, so Nest never mounts it.
- An unmatched request then reaches Nest's own not-found handler
  (`@nestjs/core/router/routes-resolver.js`, `registerNotFoundHandler`: `throw new NotFoundException(\`Cannot
  ${method} ${url}\`)`), and `HttpExceptionFilter` falls back to the code `NOT_FOUND`
  (`backend/src/common/filters/side-state-code.helper.ts:27`). That is finding 5.3.
- `backend/src/common/guards/release-operation.guard.ts:100-109`: in a release-restricted runtime a compiled handler
  that is not a typed catalogue entry already answers `404 RELEASE.OPERATION.DISABLED`, message `'This operation is
  not available.'`.

## 2. The operations involved

The thirteen journeys of finding 5.3 (`p2-production-mode-practice-run-20261127.md` section 4.3:
BP-REPORT-CARD-ISSUE-001, BP-BLUEPRINT-0734/0735/0741/0743-001, BP-BLUEPRINT-0743-FINDING-001,
BP-TRANSPORT-ROUTE-001, BP-TRANSPORT-ASSIGN-001, BP-ICT-SUPPORT-TICKET-001) are outside list A, so the practice
allowlist leaves their routes out of the build. No feature row names a per-operation answer for them; each names
the shared O-53-4 response. The fix is not per operation: it is the router's answer for a path that no mounted
handler matches. The proof uses the academic-publication reads (row 33 `publication.grade.published.read`, the
operation that served in the practice run; `publication.grade.history.read`, the practice generator's `--omit` op)
and the finance ledger reports (row 42 `finance.report.view`).

## 3. What the documents decide

1. **A build-absent route and a path that never existed are the same thing and must answer the same.** ADR-007
   `:494-496` says a build-absent operation is "not compiled, not registered". The router therefore holds nothing
   that could tell it apart from a path that matches no route in any build, and it must not hold anything: an answer
   that told them apart would say that the route exists in another build. O-53-4 says the absent operation answers
   the router's 404. So the two cases cannot be told apart, both before and after this change.
2. **That shared answer carries `RELEASE.OPERATION.DISABLED`.** O-53-4 says the code is "also emitted for
   unregistered routes". In ADR-007's vocabulary (`:492`, `:496`) an unregistered route is one outside the router's
   registered set, which covers both cases of point 1. The other possible reading, "a compiled route with no
   catalogue registration", has no effect in a release-restricted runtime: such a binding stops startup
   (ADR-007 `:489-490`; `ReleaseCatalogueStartupService.check` throws `RELEASE.CATALOGUE.REFUSED`), and
   `ReleaseOperationGuard` already answers the disabled code for it. The registry row is `non_disclosing` with no
   details, and BP-RELEASE-AC-001 says "knowing a URL reveals nothing". Feature 41 FR-006 and README convention 5 make
   clients discriminate by code, and the portal and journeys expect this code (`apps/portal/e2e/not-proven-refusal.ts`
   `RELEASE_DISABLED_CODES`).
3. **"Exists but disabled" versus "does not exist".** The documents require one byte-identical response for an
   operation the profile does not admit (O-53-4 "byte-identical", registry `non_disclosing`, "knowing a URL reveals
   nothing"). After this change a build-absent route, a never-existing path and a compiled handler that the
   feature-39 guard denies give the same `error` member. One distinction stays, and this gap does not own it: a
   compiled, catalogued operation that the active profile does not enable still answers the Stage A containment
   `503 RELEASE_AUTHORITY_UNAVAILABLE` from `ReleaseAuthorityGate`. O-53-4 keeps that "until per-operation admission
   ships (LB-35)". That is the separate LB-35 change named in `release-enforce-answers-20261127.md`, and it is not
   made here.
4. **Entity-level not-found is unchanged.** O-53-4: "Entity-level not-found codes inside an admitted operation are
   unchanged." A `NotFoundException` thrown by a mounted handler must keep its own code. Only the router's not-found
   path changes.

## 4. The smallest change

- One new helper (`backend/src/release-catalogue/adr007-unregistered-route.helper.ts`) wraps the HTTP adapter's
  `setNotFoundHandler` before `init()`. When the router finds no handler and the runtime is release-restricted
  (`isReleaseRestrictedRuntime(process.env)`, the predicate every release guard uses), it passes the one registered
  refusal, `DomainException(RELEASE.OPERATION.DISABLED, 'This operation is not available.')` (the
  `ReleaseOperationGuard` text), to Nest's own exception layer. The global `HttpExceptionFilter` then writes the
  standard envelope with no details and `Cache-Control: no-store`. Outside a restricted runtime Nest's handler runs
  unchanged.
- `configureApp` (`backend/src/app-setup.ts`, shared by `main.ts` and `serverless.ts`) installs it once.
- Nothing is read from the request: no header, cookie, query, body or principal can reach the decision. No guard,
  pipe, interceptor or handler runs, because no route matched. The refusal admits nothing and does not change which
  routes are mounted.

## 5. Points the documents do not decide (open, not filled here)

1. **Development and test runtimes.** O-53-4 names no runtime. The change leaves development/test with Nest's
   `NOT_FOUND`, which is today's behaviour. This follows the existing split (feature-39 Rollout, quoted in
   `release-operation.guard.ts:37-39`: "compared report-only ... then blocking in the release artifact only"). No
   sentence says what a development router 404 must answer. Question for the feature-53 owner: must development and
   test also emit `RELEASE.OPERATION.DISABLED` for an unmatched path? Closest sentences: O-53-4 above, README
   convention 5.
2. **An unmatched path during an authority outage.** O-53-4: "While the release authority itself is unavailable,
   product routes answer `503 RELEASE.AUTHORITY.UNAVAILABLE`". An unmatched path is not a product route, so it keeps
   the 404 disabled answer during an outage. A caller can therefore still tell the mounted set (503) from everything
   else (404) during an outage, as it can today. No sentence says whether an unregistered path must follow the
   outage answer. Question for the feature-53 / ADR-007 owners. Closest sentences: O-53-4, ADR-007 `:887-888`
   ("Missing, corrupt, stale or ambiguous authority denies the dependent operation").
3. **Audit.** O-53-4: "Every denial is audited without payload." The router refusal writes no audit row; today's
   router 404 writes none either, and an unmatched path has no operation to attribute. Whether an unmatched path is
   a "denial" that needs an audit row is not decided.

## 6. Results

Commits on `feature/p2-gap3-absent-route-code-20261128`: `97e98c117c` (merge of `origin/dev`, which had moved),
`82fac5e7e9` (this record, sections 1-5, before any code) and `493efdb171` (the behaviour). This results section is
a separate docs commit, because the mutation proofs restore files from that HEAD.

### 6.1 Changed functions, and why none can admit more than before

- `unregisteredRouteRefusal()` (new, `backend/src/release-catalogue/adr007-unregistered-route.helper.ts`): builds
  a `DomainException` with the registered disabled code. It is a refusal value, nothing more. It reads nothing,
  and the filter strips any details it might carry (`details: []` in the registry row).
- `answerUnregisteredRoutesAsDisabled(app)` (new, same file): it changes only the response to a request that Nest's
  router has already failed to match. The original path also ends in a 404 with no handler run, so it cannot turn
  a refusal into a pass. It does not change which routes are mounted (the build exclusion runs earlier and is
  untouched). It reads only `process.env` through `isReleaseRestrictedRuntime`, never the request, and outside a
  restricted runtime it calls Nest's own handler unchanged.
- `configureApp(app, opts)` (`backend/src/app-setup.ts`): one added call of the function above, after
  `setGlobalPrefix` and before `init()`. No other line changed.

No guard, gate, loader, catalogue, profile, receipt, key or digest file changed. No portal file changed.

### 6.2 Portal

`apps/portal/src/lib/errors/error-envelope-mapping.ts:58-62` maps the server-stamped `client_transition`
`not_available_for_school` to "Not available for your school" / "This is not available for your school right now."
with the action "Go back". `apps/portal/src/components/states/view-state/outcomeFromCode.ts` maps
`RELEASE.OPERATION.DISABLED` to the `disabled` outcome. Both read correctly for a user. Nothing in the portal changed.

### 6.3 Tests

- `backend/src/release-catalogue/adr007-unregistered-route.helper.spec.ts` (canonical, 11 tests). It uses the real
  Nest router, exception layer, `HttpExceptionFilter`, `configureApp` and the real build exclusion
  (`excludeNonAdmittedHandlers` over `RELEASE_CATALOGUE_ENTRIES`, which leaves readiness `GET /health/detailed`
  build-absent). It shows that before the change the same build-absent route answered `NOT_FOUND`. It also checks:
  standard envelope, no details, no route name in the error member, `no-store`; the same error member for a
  never-existing path and for a path outside the prefix; signed in or out with client tenant/school/principal
  headers and query, no global guard, pipe or handler runs; entity-level `NotFoundException` inside a mounted handler
  keeps `NOT_FOUND`; development/test unchanged; `VERCEL=1` is restricted; `configureApp` installs it.
- `backend/src/release-catalogue/adr007-unregistered-route.practice.repo-contract.test.ts` (repo-contract, 16 tests,
  gate 84 config). It uses the generator's practice root in a `mkdtemp` directory, together with the real production
  boot provider, loader and practice-stack check, the execution registry, `ReleaseAdmissionGuard`,
  `ReleaseOperationGuard`, `ReleaseAuthorityGate` and fence, the catalogue with build exclusion and startup totality,
  and `configureApp`. Results:
  - The good profile serves `publication.grade.published.read` (200).
  - The unsigned, tampered, expired and wrong-key profiles answer 503 `RELEASE_AUTHORITY_UNAVAILABLE`.
  - The compiled operation outside the profile (`publication.grade.history.read`) answers 503
    `RELEASE_AUTHORITY_UNAVAILABLE`.
  - A non-member answers 503 even with the cohort tenant/school supplied in query and headers. For a member,
    header scope is ignored (200) and query scope is refused 400 `VALIDATION.*` before any read. A signed-out caller
    gets 401 on the mounted route.
  - An emergency-disable row answers 503 `RELEASE.AUTHORITY.UNAVAILABLE`.
  - Unmarked, `staging`-named and tampered-policy boots install nothing and serve nothing.
  - In every one of those boots and variants, the build-absent finance read (in the signed profile, absent from this
    build), the build-absent review-queue sibling and a never-existing path give one identical error member,
    signed in or out. Neither release guard nor any domain service runs for them.
  - The refusal equals the `ReleaseOperationGuard` denial of a compiled uncatalogued handler (same status and
    response).

  Stand-ins (as in `release-auth-p2-serve.e2e.spec.ts`): authentication (SupabaseGuard, BFF intake marker), Prisma
  (clock, boot-installation row, emergency-disable row, one grant row), the domain services, and the authority store,
  whose rows are built from the generated profile bytes as the generated `standin-<variant>.sql` writes them.

| Check | Result line |
| --- | --- |
| jest `src/release-authority src/release-control src/release-activation src/release-catalogue src/app-setup src/serverless.spec.ts src/common/filters` (`--maxWorkers=3`) | `Tests:       1361 passed, 1361 total` |
| jest repo-contract config, same four release directories | `Tests:       29 passed, 29 total` |
| jest, the specs that call `configureApp` plus the new spec (13 suites) | `Tests:       192 passed, 192 total` |
| `npx tsc --noEmit -p backend/tsconfig.build.json` | `tsc_exit=0` |
| `npx eslint --max-warnings=0` on the four changed backend files | `eslint_exit=0` |
| `node scripts/check-tenancy-invariants.mjs` | `214 current / 214 recorded identities` |
| `node --test scripts/operation-catalogue.test.mjs` | `ℹ pass 23`, `ℹ fail 0` |
| `node scripts/check-release-catalogue.mjs` | `release-catalogue: entries=96 failures=0` |
| `node scripts/check-spec-traceability.mjs` | `PASS` |
| `node scripts/check-release-authority-readiness.mjs` | `PASS: release security verdict BLOCKED (fail-closed, no profile approved or named)` |
| `node scripts/check-backend-jest-mount-scope.mjs` | `PASS: 6268 backend jest specs read only inside backend/ (INV-VERIFY-097)` |
| semgrep invariants config on the four changed files | `semgrep_exit=0` |

### 6.4 Mutation proofs (each file restored with `git show HEAD:path > path`; `git diff` empty afterwards)

| Mutation | Canonical spec | Practice test |
| --- | --- | --- |
| M1: the restricted branch calls Nest's handler instead of passing the refusal | `5 failed, 6 passed` (for example "a build-absent route answers 404 RELEASE.OPERATION.DISABLED with the standard envelope and no detail") | `9 failed, 7 passed` (for example "build-absent routes and a never-existing path answer one 404 RELEASE.OPERATION.DISABLED; nothing runs") |
| M2: the restricted-runtime check replaced by `true` | `1 failed` ("outside a release-restricted runtime Nest's own not-found answer is unchanged") | `16 passed` (the practice runtime is restricted, so it cannot see this mutation) |
| M3: the call in `configureApp` removed | `1 failed` ("configureApp installs it on the real application") | `9 failed, 7 passed` |
| M4: the build exclusion's `Reflect.deleteMetadata` lines removed | `4 failed` (for example "the readiness handler is build-absent and liveness stays mounted") | `16 failed` |

### 6.5 Not done here

- The Docker practice run is not repeated here (the CTO repeats it on a quiet machine). Every HTTP result above
  is in-process.
- Gate 84's floor (`jest_repo_contract_floor 111`, `scripts/ci-local-gates.sh`) is outside this job's paths and was
  not raised. The new test adds 16 to the count.
- Open points 5.1-5.3 above remain open, and so does the LB-35 per-operation 404 (section 3, point 3).
