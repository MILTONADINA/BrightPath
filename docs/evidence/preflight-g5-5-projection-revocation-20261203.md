# PREFLIGHT G5.5 — signed projection and revoked-scope rejection against the built artifact (2026-12-03)

Row: "Navigation/deep links are current-capability/profile/resource scoped and cannot publish a candidate feature."
Closing list (preflight-v1-rows-20261130.json, G5.5 `to_close`): "Prove the signed projection end to end and
server-side/old-client rejection for revoked scope against a running artifact."
Branch `feature/pf-g5-5-projection-revocation-20261203`, from dev `f418dc75ce`.

## What was done

1. Rebuilt the backend as the release does (`cd backend && npm run build`; `dist/` was from 2026-11-29).
2. Re-ran the row's own checks and the existing HTTP census against the fresh build.
3. Added `scripts/release-artifact-http-revocation.test.mjs` (5 tests) and registered it in `scripts/ci-local-gates.sh`
   (`node_test_floor ... 5`). It boots `backend/dist/serverless.js` exactly as the census does (NODE_ENV=production,
   placeholder env, 127.0.0.1, empty cwd, no database), but with a build allowlist that is the widest typed allowlist
   MINUS the attendance journey (`attendance.*`, 5 operations), closed under dependencies. Over HTTP it asserts:
   - every revoked operation answers 404 `RELEASE.OPERATION.DISABLED`, byte-identical (apart from `meta`) to a path no
     build ever had;
   - the same for an old client (X-Client-Platform/Channel/Build = stale, stale bearer) on GET/POST/PUT/PATCH/DELETE;
   - every retained first-school typed operation (84) is mounted and answers 503 `RELEASE_AUTHORITY_UNAVAILABLE`
     (never the disabled refusal), with and without the old-client identity (168 calls, one answer);
   - `GET /api/v1/me/capabilities` (the navigation projection) answers the same 404 disabled refusal.
4. No product code, controller, DTO or migration changed. openapi.json and SDKs untouched (nothing to regenerate).
   No new INV clause: the test only exercises existing clauses (O-53-4, ADR-007 exclusion); no new rule is introduced.

## Commands and result lines (this session)

| Command | Result line |
|---|---|
| `cd backend && npm run build` | `PASS: backend build artifact is complete (7788 source modules, 7788 emitted modules, 28416 local edges)` |
| `node --test scripts/release-artifact-http-census.test.mjs` (baseline, fresh build) | `ℹ pass 5` / `ℹ fail 0`; `G5.5 typed answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x99` |
| `cd backend && npx jest --runInBand --testPathPatterns 'release-operation-disabled.census'` | `Tests:       6 passed, 6 total` |
| `cd apps/portal && npx vitest run --maxWorkers=3 <3 release-*.G5.5 files>` | `Tests  11 passed (11)` |
| `node --test scripts/release-artifact-http-revocation.test.mjs` | `G5.5 revoked scope: operations=5 refused-404-disabled=5`; `G5.5 retained answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x168`; `ℹ pass 5`; `ℹ fail 0` |
| `node scripts/check-backend-jest-mount-scope.mjs \| tail -1` | `PASS: 6636 backend jest specs read only inside backend/ (INV-VERIFY-097)` |
| `node scripts/check-portal-orphan-tests.mjs apps/portal/src \| tail -3` | `PASS: 612 Flutter test files — 0 orphans` |
| `node --test scripts/r122-verification-wiring.test.mjs` | `ℹ pass 48` / `ℹ fail 0` |
| `node --test scripts/script-tests-registered.test.mjs scripts/backend-build-artifact.test.mjs` | `ℹ pass 17` / `ℹ fail 0` |

Mutation (new test group): in the built artifact, `dist/release-catalogue/adr007-release-exclusion.helper.js`
`for (const handler of excluded)` was changed to `for (const handler of [])` (revoked handlers stay mounted). Result:
`ℹ pass 1` / `ℹ fail 4`; the boot itself is refused (`release catalogue refused: MISSING_MAPPING=2813`, every request
`599`). The file was restored from a byte copy (`cmp` identical) and the suite re-run green (above). `dist/` is
git-ignored, so `git show HEAD:` restore did not apply.

## Findings

F1. `GET /api/v1/me/capabilities`, the route that publishes the navigation projection, is NOT a release-catalogue
entry (`backend/release-catalogue-unmapped.baseline:931`). In a release-restricted artifact it answers 404
`RELEASE.OPERATION.DISABLED` for every caller, so a signed projection cannot be read from a release artifact at all
today. This is pinned by the new test (it will fail the day the route is catalogued, which is the intended review point).

F2. A stale `X-Client-*` identity changes nothing on a retained operation: no verified client-support policy is
installed, so the `ClientVersionInterceptor` is report-only ("No policy ... nobody is refused", interceptor header
comment) and, in any case, it runs after the guards that already answered 503. A 426 `CLIENT.VERSION.UNSUPPORTED` is
unreachable on this artifact without an installed boot policy.

## Decided from the documents

- Non-catalogued / revoked operation answers 404 `RELEASE.OPERATION.DISABLED`: feature-29 O-53-4 (quoted in
  `docs/evidence/release-enforce-answers-20261127.md`): "A compiled-but-unadmitted operation answers a byte-identical
  `404` with the registered code `RELEASE.OPERATION.DISABLED` (retryable=false, also emitted for unregistered routes)."
- Projection is a hint, not authority: ADR-007 (line 858, fence section): "Client capability projections are UX hints only."
- Why a staging/local run cannot stand in for the signed projection: ADR-007 amendment 2026-11-23: "the verified
  projection is reachable only through the production AC-012 path"; PLATFORM_INVARIANTS_SPEC: "Every release-restricted
  runtime MUST refuse a staging boot policy" and "with no signed projection the projection stays Unsigned/DenyAll."

## NOT_PROVEN (and why)

N1. The signed projection end to end (verified boot installation -> ENABLED profile manifest + cohort in the durable
store -> authenticated `GET /me/capabilities` returning the first-school operations intersected with live school
grants). It needs, all at once: a boot policy and AC-012 boot-installation receipt for the deployment target (owner's
material; practice material is accepted only on a `practice-` SELF_HOSTED target and "never satisfies AC-012"), a
PostgreSQL holding the release-authority tables plus tenant/school grant tables (the artifact here has no database),
a valid session for a principal, and, per F1, a catalogue entry for the route. Existing in-process proofs
(`verified-release-catalogue.adapter.spec.ts`, `release-auth-p2-serve.e2e.spec.ts`, `practice-path-to-enabled`)
cover the pieces but none runs the built artifact. No document decides whether `GET /me/capabilities` is to be a
catalogued operation of the first-school release.
Proposed clause (for the owner; not added): "INV-AUTHZ-NNN — The navigation projection route (`GET /me/capabilities`)
MUST be either a typed release-catalogue entry of the first-school profile, class BUSINESS_HTTP, scope TENANT, or
explicitly recorded as refused in every release artifact; a release artifact that serves a projection route with no
catalogue entry, or refuses it while the signed profile publishes navigation from it, MUST fail the artifact HTTP
census. Falsified by: a published projection that no release artifact can serve."

N2. Revocation of an ENABLED profile/cohort/grant on a running artifact (the signed manifest moving to a revoked
state while the process runs; the fence at `release-authority-fence`). Needs the same installed stack as N1.
What is proven here is the build-time half only: an operation absent from the build allowlist is unmounted and
refused identically for any caller.

N3. `426 CLIENT.VERSION.UNSUPPORTED` for an out-of-window web build against the artifact: needs a verified
`CLIENT_SUPPORT_POLICY_*` file set and an admitted route to reach the interceptor (F2).

N4. A hosted artifact (staging Vercel/portal): not touched.

## For the CTO (needs the staging stack)

Staging: deploy the artifact with the production boot policy installed and a profile ENABLED for the test tenant, then
run the signed-projection journey (portal against staging backend): sign in as the school administrator, read
`GET /api/v1/me/capabilities?surface=portal`, revoke the profile/grant, repeat and expect the Unsigned/DenyAll
projection and `404 RELEASE.OPERATION.DISABLED` / 503 on operations. Local part, rerun any time after a build:
`cd backend && npm run build && cd .. && node --test scripts/release-artifact-http-revocation.test.mjs`.
Decision needed first: F1 (is `GET /me/capabilities` catalogued for the first school?).

## Row verdict: what of the closing list is met

- "server-side/old-client rejection for revoked scope against a running artifact": MET locally for the build-time
  revoked scope (a locally booted built artifact, release-restricted; not a hosted artifact).
- "signed projection end to end": NOT_PROVEN (N1) and blocked by F1.
- Row stays PARTIAL.
