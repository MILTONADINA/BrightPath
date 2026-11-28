# Preflight section B, part 1: rows G5.5, G3.3, G2.5, G6.3 (2026-11-28)

Tree: branch `feature/batch34-preflight-a-gap2-gate56-20261128`, base
`0b8568a74a` (batch 34 tree with the section A results). Local unit-level
proofs only: no deployed build, no HTTP ingress against a running artifact, no
canonical backend receipt. Commands ran from `backend/` after
`npx prisma generate` with `NODE_PATH` set to the pnpm tslib directory, jest
capped at `--maxWorkers=2`. This file proposes evidence-cell and gap-list text;
it does not edit `docs/release/V1_PREFLIGHT_EVIDENCE.md` or
`docs/release/V1_PREFLIGHT_GAPS.md`.

Re-measure of the cited specs on this tree (before any change):

    npx jest src/common/tenancy/G6.3.two-tenant-sibling-school.spec.ts \
      src/auth/public-surface-allowlist.G25.spec.ts \
      src/auth/public-surface-effects.G25.spec.ts \
      src/common/guards/release-enforce-answers.e2e.spec.ts --maxWorkers=2
    Test Suites: 4 passed, 4 total
    Tests:       76 passed, 76 total

Shared test helper (new): `backend/src/common/testing/app-module-routes.spec-helper.ts`
walks the REAL `AppModule` graph (imports, dynamic modules, forwardRefs) by
reflection and returns every compiled HTTP route keyed by its exact catalogue
binding. `fullSurface` loads the graph the way the offline OpenAPI export does
(`SWAGGER_EXPORT=true`), which also registers the env-switched BFF web-session
and ceremony controllers, so it is the widest graph any runtime builds.

## G5.5 / 137

Before: PARTIAL. Server-side rejection was proven only for four routes
(`release-enforce-answers.e2e.spec.ts`: payroll x3 and the legacy report-card
route); "server-side/old-client rejection for every disabled operation" open.

Built: `backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts`
(6 tests). Every compiled binding of the full AppModule graph (3218) is run
through the real global `ReleaseOperationGuard`, the real
`ReleaseCatalogueGateService` and `RELEASE_CATALOGUE_ENTRIES` with
`NODE_ENV=production`:

- 3127 non-catalogued bindings each answer `404 RELEASE.OPERATION.DISABLED`
  (exact count pinned; any other outcome is listed and fails);
- the 89 compiled typed catalogue bindings only defer (to the ADR-007
  `ReleaseAdmissionGuard`, registered immediately before it, asserted), and the
  2 release probes pass;
- the 5 legacy generic-sync bindings (old clients) answer 404 although they are
  catalogued;
- `VERCEL=1` with `NODE_ENV=development` enforces the same 404;
- under an in-force emergency disable every binding except the 5 exempt ones
  (2 health probes, release-control receipts and emergency-disable,
  reconciliation read) answers `503 RELEASE.AUTHORITY.UNAVAILABLE`.

Commands and result lines:

    npx jest src/common/guards/release-operation-disabled.census.G5.5.spec.ts --maxWorkers=2
    Tests:       6 passed, 6 total

Mutation proof (deny-only check removed: `isCompiledTypedOperation(context) || true`
in `release-operation.guard.ts`, then restored; `git status` showed no diff to
the guard afterwards):

    Tests:       3 failed, 3 passed, 6 total     (guard mutated)
    Tests:       6 passed, 6 total               (restored)

Proposed evidence cell (status PARTIAL):

> 2026-11-28 (`docs/evidence/preflight-b1-authz-proofs-20261128.md`): server-side
> rejection census `backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts`
> (6 tests, mutation-proved): every compiled binding of the full AppModule graph
> (3218) through the real ReleaseOperationGuard and closed catalogue in a
> release-restricted runtime; 3127 non-catalogued bindings answer
> 404 RELEASE.OPERATION.DISABLED, the 89 typed entries only defer to
> ReleaseAdmissionGuard (which refuses every product route under the production
> uninstalled boot source, release-enforce-answers.e2e.spec.ts), legacy
> generic-sync old-client bindings answer 404, the emergency disable answers 503
> on all but 5 exempt bindings. Still open: guard-level census, not HTTP against
> a built artifact; signed projection end to end; revoked scope is proven at the
> guard layer in G3.3 only; `/departments`-style modules beyond the profile's
> ABSENT list (portal). Closer: ENG (artifact-level HTTP run), then the release
> receipt.

Gap list: replace the G5.5 "Next:" with
"Next: run the same census as HTTP requests against the built release artifact
(`dist/`) with the production boot source; then the signed projection end to end."

