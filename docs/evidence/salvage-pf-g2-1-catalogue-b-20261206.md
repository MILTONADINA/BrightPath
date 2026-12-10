# PF-G2.1 catalogue slice B salvage — 2026-12-06

> Historical pre-verifier report. The replay, distinct-principal proof and census
> claims below are superseded by
> [verifier corrections R1](salvage-pf-g2-1-catalogue-b-r1-20261206.md).
> Original command output is retained, not asserted as current verification.

## Scope and provenance

Roadmap item: PF-G2.1 / G2.1 total stable operation mappings, catalogue slice B
(versioned timetable). This is bounded catalogue implementation evidence, not
feature completion, graph admission, code convergence, release approval or live
activation.

Destination base: `f6c382cbaa858222b436611c415dac76c41bf364` on
`salvage/pf-g2-1-catalogue-b-20261206`. Read-only source:
`w-pf-g2-1-catalogue-b-1202`, fetched HEAD
`3807509eab0703a42e0d47addee1665c73bc1a4e`.

The required source `log origin/dev..HEAD` was empty. After local fetch,
`git rev-list --count origin/dev..FETCH_HEAD` also returned zero:
`source commits ahead of dev: 0`. No source commits needed cherry-picking.
Imported the seven tracked-file edits using
`git diff HEAD --binary | git apply --3way` and copied the sole untracked source
test. The source clone was not edited.

Recovered files:

- `backend/src/release-catalogue/release-catalogue.entries.ts`: fourteen exact
  timetable bindings, including effect/idempotency, scope, authorization,
  requirement/acceptance, recovery and revalidation metadata.
- `backend/src/release-catalogue/release-catalogue-timetable-versions.spec.ts`:
  controller-derived route/capability coverage. Added explicit scope/effect
  pins, exact-id admission/non-inheritance checks and revoked-authority checks.
- `backend/src/release-catalogue/release-catalogue-fr-007.spec.ts`: immutable
  operation-id-to-binding pins.
- `backend/src/common/separation-of-duty.census.spec.ts`: classifications and
  references to the existing independent-capability proofs.
- `backend/src/common/tenancy/G3.3.catalogue-scope-census.spec.ts`: fourteen
  timetable capability-guard decisions, with existing assertions preserved.
- `backend/src/common/guards/release-operation-disabled.census.G5.5.spec.ts`:
  typed-catalogue census increased by fourteen.
- `backend/release-catalogue-unmapped.baseline`: remove only the fourteen
  bindings now registered; add no debt. The exact-set ratchet tests pass.
- `scripts/release-artifact-http-census.test.mjs`: built HTTP-census pins.

## Reconciliation with newer dev

Only the HTTP-census hunk conflicted. Kept dev's SEC-006 / INV-SEC-102 exclusion
of AuthDevController and its explanatory comment. Dropped the source hunk's
outdated `NON_CATALOGUED_BINDINGS = 2789`; the current production census is 2788
(2802 minus fourteen), with 113 typed bindings. No safeguard, assertion or
threshold was weakened. No existing test assertion was replaced or deleted.
Prettier used the backend configuration for the existing backend-style HTTP
census file to avoid unrelated formatting changes.

## Requirement-to-proof trace

Catalogue authority: feature 39 FR-007, FR-008 and FR-009,
`BP-RELEASE-OPERATIONS-001`; operation metadata is non-activating. Timetable
authority: feature 89 FR-001 through FR-013, FR-015 through FR-017 and FR-019 as
applicable to the registered bindings. This slice does not establish all of
those domain requirements; it binds their existing controller operations.

| Requirement row           | Acceptance ids carried by entries                                                        | Catalogue projection                                 |
| ------------------------- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| BP-TIMETABLE-DRAFT-001    | BP-TIMETABLE-DRAFT-AC-001; BP-BLUEPRINT-0173-R02-AC-001; BP-BLUEPRINT-0513-R01-AC-001    | create/read/save draft, version list, exception list |
| BP-TIMETABLE-PUBLISH-001  | BP-TIMETABLE-PUBLISH-AC-001; BP-BLUEPRINT-0173-R03-AC-001; BP-BLUEPRINT-0513-R02-AC-001  | publish, delivery states                             |
| BP-TIMETABLE-VIEW-001     | BP-TIMETABLE-VIEW-AC-001; BP-BLUEPRINT-0322-R01-AC-001; BP-BLUEPRINT-0513-R03-AC-001     | current publication, student projection              |
| BP-TIMETABLE-WITHDRAW-001 | BP-TIMETABLE-WITHDRAW-AC-001; BP-BLUEPRINT-0173-R04-AC-001; BP-BLUEPRINT-0513-R04-AC-001 | withdraw                                             |
| BP-BLUEPRINT-0514-001     | BP-BLUEPRINT-0514-AC-001                                                                 | create/current policy                                |
| BP-BLUEPRINT-0515-001     | BP-BLUEPRINT-0515-AC-001                                                                 | record exception                                     |
| BP-BLUEPRINT-0516-001     | BP-BLUEPRINT-0516-AC-001                                                                 | utilization                                          |

The catalogue spec reads actual controller decorators; FR-007 pins immutable
identities. The executed timetable capability/controller/scope suites prove the
existing guard boundary. G3.3 and G5.5 resolve the AppModule graph. The HTTP
census boots the built serverless artifact on loopback using placeholders and a
closed localhost database port, not a provider or real database.

Detection/containment: exact-set unmapped ratchet, startup/build catalogue
checks, `operation_gate_denied_total`, manifest admission, deny-all shipped
timetable grants and the unchanged emergency-disable boundary. Recovery for a
bad catalogue change is removal of its exact registration and corresponding
census/debt reconciliation through review; this report authorizes no deployment
or activation.

## Executed verification

Commands are from repository root unless prefixed with `cd backend`. Backend
Jest used `NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"` and
at most three workers. The typecheck and Nest build ran as tracked background
commands with 900-second configured command timeouts and retained logs.

| Command                                                                                                                                                                                                                                                                                                                                                                                                                     | Exit | Verbatim result line(s)                                                                                                                                                                                                 |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx tsc -p tsconfig.build.json --noEmit`                                                                                                                                                                                                                                                                                                                              | 0    | `backend typecheck rc=0` (wrapper records compiler exit)                                                                                                                                                                |
| `cd backend && npx jest --runTestsByPath src/release-catalogue/*.spec.ts src/common/guards/release-operation-disabled.census.G5.5.spec.ts src/common/separation-of-duty.census.spec.ts src/common/tenancy/G3.3.catalogue-scope-census.spec.ts src/timetable/timetable-version.capabilities.spec.ts src/timetable/timetable-version.controllers.spec.ts src/timetable/timetable-version-scope.helper.spec.ts --maxWorkers=3` | 0    | `Test Suites: 30 passed, 30 total`; `Tests:       360 passed, 360 total`                                                                                                                                                |
| `node scripts/check-release-catalogue.mjs --selftest`                                                                                                                                                                                                                                                                                                                                                                       | 0    | `release-catalogue selftest: PASS (10 cases)`                                                                                                                                                                           |
| `node scripts/check-release-catalogue.mjs`                                                                                                                                                                                                                                                                                                                                                                                  | 0    | `release-catalogue: entries=124 failures=0 catalogue_unmapped_binding_total=3109 unmapped_new=0 (unmapped routes are denied in release-restricted runtimes; baseline backend/release-catalogue-unmapped.baseline)`      |
| `node scripts/check-spec-traceability.mjs`                                                                                                                                                                                                                                                                                                                                                                                  | 0    | `spec traceability: 405 clauses, 104 gates, 390 mechanical, 13 PROCESS, 0 UNENFORCED, 403 falsifiable / 0 not, 403 justified`; `PASS`                                                                                   |
| `node scripts/check-tenancy-invariants.mjs`                                                                                                                                                                                                                                                                                                                                                                                 | 0    | `tenancy invariants: 537 findings (TENANCY-001=530, TENANCY-002=7); 210 current / 210 recorded identities; 11 sanctioned IDENTITY_LIFECYCLE decisions; 316 triaged BASELINE; 9236 tenant-scoped calls scanned`          |
| `node --test --test-concurrency=3 scripts/operation-catalogue.test.mjs scripts/check-release-catalogue-unmapped.test.mjs`                                                                                                                                                                                                                                                                                                   | 0    | `ℹ tests 31`; `ℹ pass 31`; `ℹ fail 0`                                                                                                                                                                                   |
| `cd backend && NODE_OPTIONS=--max-old-space-size=12288 npx nest build` followed by `node scripts/verify-build-artifact.js` and `node scripts/verify-build-catalogue.js`                                                                                                                                                                                                                                                     | 0    | `backend build and artifact checks rc=0`; `PASS: backend build artifact is complete (7800 source modules, 7800 emitted modules, 28467 local edges)`                                                                     |
| `cd backend && node scripts/verify-build-catalogue.js`                                                                                                                                                                                                                                                                                                                                                                      | 0    | `PASS: operation catalogue matches the built artifact (sha256:7e0632feee290fc1a19e87fe41cea4e9c0b52c4c2c677ce2690bc6e7a31987a2 count=3317 built_routes=2908 withheld=325); receipt dist/operation-catalogue.build.json` |
| `node --test --test-concurrency=2 scripts/release-artifact-http-census.test.mjs`                                                                                                                                                                                                                                                                                                                                            | 0    | `G5.5 HTTP census: non-catalogued=2788 refused-404-disabled=2788`; `G5.5 typed answers: 503 RELEASE_AUTHORITY_UNAVAILABLE x113`; `ℹ pass 5`; `ℹ fail 0`                                                                 |
| Changed backend TypeScript: `npx prettier --write`, `npx prettier --config .prettierrc --check`, then `npx eslint <six changed .ts files> --max-warnings=0` from backend                                                                                                                                                                                                                                                    | 0    | `All matched files use Prettier code style!`; `final changed-file backend lint rc=0`                                                                                                                                    |
| HTTP-census ESLint API using installed `@eslint/js` recommended config and Node globals, no rule suppressions                                                                                                                                                                                                                                                                                                               | 0    | `changed HTTP-census ESLint recommended: PASS (0 problems)`                                                                                                                                                             |
| `git diff HEAD --check`                                                                                                                                                                                                                                                                                                                                                                                                     | 0    | `final whitespace/conflict diff check: PASS` (wrapper)                                                                                                                                                                  |

Retained local ignored logs are
`backend/salvage-pf-g2-1-{tsc,build,jest,jest-final,http,http-final,mutation,restored}.log`.
The first focused Jest run emitted a worker-teardown warning. The final fresh
process repeat passed the same 30 suites / 360 tests without that warning; its
24.136-second run is in `salvage-pf-g2-1-jest-final.log`. No teardown fix is
claimed. G1.6 still prints its two existing findings (release manifest
signer/admitter comparison and the missing collection-policy approval
operation); neither was removed or reclassified. Tenancy findings above are
baseline debt, not zero findings. HTTP throttler-unavailable warnings accompany
the intentionally closed localhost database and the asserted fail-closed 503
responses.

## Mutation proof

Removed the entire `timetableVersionEntry` registration of
`timetable.draft.create` from the real entries file, leaving tests and the
unmapped baseline unchanged. Ran:

`cd backend && npx jest --runTestsByPath src/release-catalogue/release-catalogue-timetable-versions.spec.ts --maxWorkers=3`

Expected failing exit 1:

- `Test Suites: 1 failed, 1 total`
- `Tests:       3 failed, 5 passed, 8 total`
- `removed timetable draft registration mutation rc=1`

The route-discovery assertion, exact deferred-binding assertion and
fourteen-entry scope/effect assertion all failed. The independent static
catalogue command also exited 1 with
`release-catalogue: UNMAPPED_ROUTE POST /api/v1/timetables/drafts`.

Restored the exact registration and repeated the same focused Jest command: exit
0, `Tests:       8 passed, 8 total`,
`restored timetable draft registration jest rc=0`. The real catalogue check
returned to `entries=124 failures=0`; `git diff --exit-code` against the staged
entries confirmed exact restoration. An independent comparison of the loaded
source entries with the built entries printed
`built catalogue matches restored source: PASS`. The final 30-suite repeat and
built HTTP census both ran on the restored source/artifact.

## Remaining gaps and non-claims

- `POST /api/v1/timetables/drafts/:id/validate` remains explicitly unmapped and
  refused. Feature 89 FR-008/FR-009 require deliberate validation, but the
  current controller accepts no intent and its helper updates validation
  state/report. Classifying that effect safely requires the
  controller/DTO/service boundary, outside this recovered file set; it was not
  relabelled read-only or admitted.
- Feature 89 FR-014 native custody/offline proof and FR-018
  applicability/profile approval are not delivered or certified by this
  catalogue slice. Shipped grants remain deny-all, and registration does not
  activate any journey.
- No controller, DTO, migration, portal or generated client changed. OpenAPI/SDK
  regeneration, migration RLS checks and portal Vitest are not applicable to
  this diff.
- Docker/Postgres-dependent checks and the canonical whole-backend verification
  runner were NOT RUN: the bounded task prohibits the whole backend suite and
  does not authorize shared-stack changes. The loopback placeholder HTTP census
  is not database integration or coverage evidence.
- No deployment, provider action, migration apply, push or canonical lifecycle
  state change is part of this work.
