# Journey defects from the staging record of 2026-11-29 (stack A, dev eedea50da1)

Local record, written from code, specs and the run logs only. No stack, no docker, no live system touched. The staging
record read is `/Users/milto/Projects/BrightPath-runtime/evidence/listA-20261123/REBUILD-20261129.md` (F1 to F24).
This is not release evidence and enables nothing.

Order: Part A (facts, committed before any fix), then one section per fix row, then the stack-setup list (B6).

## Part A. Facts

### A1. The guard's mode

Source: `backend/src/common/guards/release-operation.guard.ts` and what it calls.

The mode is decided once per request by `isReleaseRestrictedRuntime(process.env)` (guard :76, defined at
`backend/src/common/guards/release-admission.guard.ts:181-195`):

    return (
      !isExplicitDevelopmentOrTest(environment.NODE_ENV) ||
      environment.VERCEL === '1' ||
      environment.VERCEL_ENV !== undefined
    );

with `isExplicitDevelopmentOrTest` true only for `NODE_ENV` exactly `development` or `test`
(`backend/src/common/runtime-environment.ts`, INV-SEC-057). An absent or unknown `NODE_ENV` is production, so it is
restricted. Keys that decide the mode: `NODE_ENV`, `VERCEL`, `VERCEL_ENV`. Nothing else (no feature flag, no
`RELEASE_*` variable) switches the guard between report-only and enforcing.

An unlisted binding (an exact compiled binding with no catalogue entry) is:

- DENIED when the runtime is restricted (guard :100-110). If `catalogue.isCompiledTypedOperation(context)` is false
  (no entry, or only a `GENERIC_SYNC` entry; `release-catalogue-gate.service.ts:isCompiledTypedOperation`) the guard logs
  `operation_gate_denied_total{class=UNMAPPED,reason=NOT_COMPILED_TYPED_ENTRY}` and throws
  `ErrorCode.RELEASE_OPERATION_DISABLED` (404 `RELEASE.OPERATION.DISABLED`). It never reads a manifest for this.
  A typed entry is then deferred to `ReleaseAdmissionGuard` (ADR-007 admission and fence).
- ONLY COUNTED when the runtime is not restricted (guard :111-114): `catalogue.evaluate(context)` returns
  `UNLISTED_BINDING` (`release-catalogue-gate.helper.ts`, `decideCatalogueGate`: `if (!entry) ... reason:
  'UNLISTED_BINDING', operation_class: 'UNMAPPED'`), `CatalogueDenialReporter.report(binding, verdict, restricted)`
  logs it once per binding (`release-catalogue-denial.helper.ts`), and the guard does `return true; // report-only
  outside the release artifact`. The class comment says the same (guard :37-39: "Development and test runtimes are
  REPORT-ONLY for 2 and 3").

Two other conditions are independent of the mode: an emergency-disable row answers 503 `RELEASE.AUTHORITY.UNAVAILABLE`
for every non-exempt route (guard :77-85); a legacy generic-sync handler is logged in a non-restricted runtime and
denied 404 in a restricted one (guard :86-99).

The log line in the record is the proof of the mode. The five paths were logged as
`operation_gate_denied_total{class=UNMAPPED,reason=UNLISTED_BINDING}`. That reason string is produced only by the
report-only branch (:111-114). The restricted branch writes `reason=NOT_COMPILED_TYPED_ENTRY` (guard :103-105). So
stack A ran the guard report-only, which is `NODE_ENV=development` (or `test`) and not Vercel.

Committed compose files (key names and non-secret mode values only):

| File | Key | Value | Mode |
|---|---|---|---|
| `deploy/selfhost/docker-compose.yml:254` | `NODE_ENV` | `production` | restricted (enforcing) |
| `deploy/selfhost/docker-compose.staging.yml:61` | `NODE_ENV` | `development` | report-only |
| `deploy/selfhost/docker-compose.practice-release.yml:32` | `NODE_ENV` | `production` | restricted (enforcing) |

`docker-compose.staging.yml:12-15`: "Runtime mode: NODE_ENV=development. ReleaseAdmissionGuard ... refuses every product
route unless NODE_ENV is exactly development or test, and there is no bypass flag. Development is therefore the only
existing mode that serves BFF/product routes here." The staging overlay also sets `RELEASE_BOOT_POLICY_FILE`,
`RELEASE_BOOT_POLICY_SHA256`, `RELEASE_PROFILE_MANIFEST_FILE`, `RELEASE_ENVIRONMENT_ID` (staging.yml:72-75), `MAIL_SINK_ENABLED`
and `INVITATION_CAPTURE_ENABLED`; none of those changes the guard's mode. The practice overlay
(`docker-compose.practice-release.yml:1-3, 9-10`) is "PRODUCTION MODE (NODE_ENV=production, a release-restricted
runtime)", is used on top of the base file only, "never with docker-compose.staging.yml", and takes its authority from
`PRACTICE_*` variables, `BRIGHTPATH_RELEASE_PRACTICE_STACK` (value-less), `BRIGHTPATH_PRODUCTION_BOOT_*` and
`RELEASE_BUILD_ALLOWLIST_JSON` (no secret value is read here). The third file stack A used,
`docker-compose.release-local.yml`, is untracked (`deploy/selfhost/.gitignore`) and is not in this tree, so its keys are
not stated here; the record says stack A's backend ran with the staging overlay's `NODE_ENV: development`.

The 2026-11-27 record, `docs/evidence/staging-journeys-20261127-run5b.md`:

- line 3-4: "Local Docker staging only (stack B, compose project `bp-v1b-20261127`, origin
  `https://bp-staging-b.localhost:19443`), synthetic seed only."
- line 317-320: "`ReleaseOperationGuard` is report-only by design when `NODE_ENV` is development or test
  (`backend/src/common/guards/release-operation.guard.ts:37-39`, `:114`), and the staging compose file sets
  `NODE_ENV: development` (`deploy/selfhost/docker-compose.staging.yml:61`); in a release runtime
  `ReleaseAdmissionGuard` refuses every unadmitted product route."
- line 322: "this stack cannot prove the server half of those NOT_PROVEN titles at all."
- line 257: "Backend boot log: `catalogue_unmapped_binding_total=3122 (report-only outside the release artifact)`."
- Profile: FIRST_SCHOOL_PORTAL_V1 (the portal builds name it in `release-profile-routes.ts:PORTAL_RELEASE_PROFILE_ID`);
  enforcement: none (report-only gate, signed local profile manifest mounted but the guard does not enforce in
  development).

Plain statement. The expectation "disabled in the profile is refused" (school-ops-b F8 to F19 and the report-card
refusal F3) is the product's real behaviour ONLY on a release-restricted backend, that is `NODE_ENV` not exactly
`development`/`test` (or `VERCEL=1` or `VERCEL_ENV` set), with the ADR-007 authority loaded: in this repository that is
the practice overlay (`docker-compose.practice-release.yml`, production mode, signed practice root) on the base file. On
the staging overlay (`NODE_ENV=development`), which is stack A, stack B and every stack a portal journey can sign in to
today, the answer `200 (no code)` is the product's designed report-only behaviour (INV-AUTHZ-028: the denial path is
subordinate to ADR-007 and the report-only runtime is a deliberate rollout step). F8 to F19 and F3 are therefore
not product defects of the release artifact; they are journeys run on a stack that cannot show the refusal. A restricted
runtime refuses every product route that no admitted manifest enables, so a portal journey cannot sign in to it until
a signed profile admits the sign-in operations; that is the P2 work, not a test or compose change here.
Clauses: INV-AUTHZ-028 (fail closed until total operation authority is proven), INV-AUTHZ-043 (one manifest and the
current fence), INV-SEC-057 (development behaviour only for an explicit development or test environment).

### A2. The five routes

Release catalogue means `backend/src/release-catalogue/release-catalogue.entries.ts` (the typed list the guard indexes;
`RELEASE_CATALOGUE_ENTRIES`). `backend/operation-catalogue.json` is the generated static controller scan of every route
(`schema`, `operations[]`), it is not the release list.

| Route | `operation-catalogue.json` | typed release catalogue entry | Requirement | List A of FIRST_SCHOOL_PORTAL_V1 |
|---|---|---|---|---|
| GET /api/v1/audit/search | yes, `backend:GET /api/v1/audit/search` (json :5007, source `backend/src/audit/audit-search-snapshot.controller.ts`) | none | BP-AUDIT-SEARCH-001 (row 45) | yes (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:131`) |
| GET /api/v1/reports/:projection | yes (json :16593, `backend/src/reports/report-projection.controller.ts`) | none | BP-REPORT-VIEW-001 (row 43) | yes (`FIRST_SCHOOL_PORTAL_V1.md:129`) |
| GET /api/v1/disciplinary/conduct/cases | yes (json :6854) | none | no list A row | no |
| GET /api/v1/transport/routes | yes (json :19824) | none | no list A row | no |
| GET /api/v1/it-support/tickets | yes (json :12460) | none | no list A row | no |

Why the binding is unlisted, per route:

- Rows 43 and 45 are unlisted on purpose, not by omission, and not because of a binder mismatch. The binder
  (`release-catalogue-binding.helper.ts`, `requestBinding`) resolves exactly one binding `GET /api/v1/reports/:projection`
  and `GET /api/v1/audit/search`, identical to the json ids. The entries file records the decision at
  `release-catalogue.entries.ts:2829-2836`: "row 43 BP-REPORT-VIEW-001: GET /reports/:projection is role-grant gated
  (SchoolCapabilityGuard, OWNER-GRANT-001; no user_roles label), but it projects across every granted school rather
  than one." and "row 45 BP-AUDIT-SEARCH-001: GET /audit/search and POST /audit/search/snapshots serve a tenantless
  platform-operator lane (PLATFORM_CONTROL_PLANE facts) on the same binding as the school lane, so one entry cannot
  declare TENANT_SCHOOL_RESOURCE." The rule is the P2 CTO decisions OPEN-1/OPEN-2 as corrected 2026-11-25
  (`docs/audit/P2_PROFILE_ROW_OPERATION_MAP_20261125.md:445-462`): "a route is mapped only when its handler predicates
  the session tenant AND one school ... No row qualifies, so no entry was added." The rows are pinned by
  `backend/src/release-catalogue/release-catalogue-rows-views.spec.ts` ("every row here is NOT_MAPPED: no typed entry
  names it, no entry binds any of its candidate routes").
- Conduct cases, transport routes and ICT tickets have no entry because no list A row names them
  (none appears in the list A table of FIRST_SCHOOL_PORTAL_V1.md; I did not classify them further); the catalogue is closed and an unlisted route is UNMAPPED by design.

Consequence, stated plainly. On an enforcing stack (restricted runtime) the guard answers 404
`RELEASE.OPERATION.DISABLED` for GET /audit/search and GET /reports/:projection today (guard :100-110), so an enforcing
stack WOULD refuse two list A operations. That is a real gap between list A and the typed catalogue. It is already
recorded by the CTO decision above, and the route handlers do not satisfy the mapping rule the decision gives. See B1.

### Clause mapping used below (grep of `docs/architecture/specs/PLATFORM_INVARIANTS_SPEC.md`)

- Guard mode, F3, F8 to F19: INV-AUTHZ-028, INV-AUTHZ-043, INV-SEC-057.
- Others are named in their sections.
