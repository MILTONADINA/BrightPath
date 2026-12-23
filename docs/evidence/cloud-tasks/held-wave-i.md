HELD until wave h is delivered AND sign-up (the tenant owner record writer) is on a pushed branch. Do not work on this brief while this line is here.

> CLOUD FORM (CTO batch planner, 2026-12-22). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `feature/cloud-wave-h-20261222`, NOT the base the rules file names. Check: the tip wave h delivered. If the branch is missing or the check fails, stop and report.
> (3) Deliver ONE new branch `feature/cloud-wave-i-20261222`, cut from that base; push only that branch; open no pull request; merge nothing into any other branch.
> (4) Commit the report file named at the end. In-process PostgreSQL tests run without Docker; anything needing Docker, staging or a device is listed as not done. (5) Nothing is admitted, enabled or activated.

# Task: Wiring wave i: tenant-owner authorities for the school and tenant lifecycle: connect J033, J035, J036, J037, J038, J039, J040, J041, J042, J043 to the application

Class: build.
Earlier work: waves g and h bind the other sources in the same module. The tenant owner record is written by sign-up (`feature/signup-integration-20261222`), which this wave only reads: merge that branch into yours first (the CTO pushes it).
PREDECESSOR-ANSWERED: the r3 report names the binder of TENANT_OWNER_RECORD_SOURCE as the sign-up owner: this wave binds it after sign-up is on the batch line. These ten items share one holder class and one binding.
LIST-C-AUTHORIZED: none. Nothing here enables, admits or activates a disabled row; every route stays refused in a release runtime.
MERGE-AUTHORIZED: your first commits are merge commits (`--no-ff`) into YOUR branch of `origin/chore/b85-cloud-base-20261222` (so you build on the current code). Keep both sides' behaviour in a conflict and list every conflicted file. `backend/openapi.json` and `packages/**` take the base's content and are listed as stale.

## The items this job closes

- J033: Provide approved authority for school.rename
- J035: Provide approved authority for tenant.cancel
- J036: Provide approved authority for tenant.lifecycle.read
- J037: Provide approved authority for school.move
- J038: Provide approved authority for staff.school.transfer
- J039: Provide approved authority for school.create
- J040: Provide approved authority for school.archive
- J041: Provide approved authority for tenant.slug.claim
- J042: Provide approved authority for tenant.domain.claim
- J043: Provide approved authority for tenant.delete

An item is connected when its code is on your branch, registered, its approver or consumer is bound, its operations have their disposition and the criteria map names its tests. Anything left is named per item; nothing is rounded up.

## Work, in this order

1. Run the tests your base branch brings for these items before any change of yours; keep the last line.
2. Aggregate module `backend/src/wiring/wave-i.wiring.module.ts`: it imports the modules of this wave (and `ApproverGrantsModule` where a port needs it). It compiles with its real providers (a spec beside it).
3. Approver bindings and consumers, inside this wave's own modules. PREMISE NOT VERIFIED BY THE PLANNER: which table sign-up writes the tenant owner to (its schema has `school_signup_founder_authorizations`; whether that is the owner record is for you to establish, and if there is none you report it and leave the source refusing). Bind `TENANT_OWNER_RECORD_SOURCE` to a tenant-scoped reader of the owner record that sign-up writes (cite the table and writer). The step-up source stays bound to the existing tenant-owner step-up. An administrator or a platform operator gains nothing.
4. Release catalogue, everything unadmitted: put literal typed entries (a type-only import, no `boot_rule`) in `backend/src/release-catalogue/fragments/wave-i.entries.ts`, one for each operation of the wave that a requirement register row (`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`) describes; cite the row. A route no row describes gets no entry and is listed as "no row". This is listing, not enabling, and this brief authorises that one file although the rules file forbids catalogue changes. Catalogue rows exist for several of these (BP-SCHOOL-RENAME-001, BP-SCHOOL-MOVE-001, BP-STAFF-SCHOOL-TRANSFER-001, BP-SCHOOL-CREATE-001, BP-SCHOOL-ARCHIVE-001, BP-TENANT-CANCEL-001, BP-TENANT-SLUG-CLAIM-001, BP-TENANT-DOMAIN-VERIFY-001, BP-TENANT-DELETE-001); `tenant.delete` keeps its effect refused (FR-048). `scripts/check-release-catalogue.mjs` refuses any runtime import in `release-catalogue.entries.ts`: do not add one and do not touch the checker; report the loader change needed and the routes the check will call unmapped.
5. Criteria-to-test map `docs/evidence/b86-wave-i-criteria-map.json`: one entry per item above with `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing` where something has no test or is not built.
6. Last, ONE commit of its own that only adds the aggregate module to `backend/src/app.module.ts`. No other shared file is touched.

Move no pin, baseline, floor or count and regenerate no OpenAPI, operation catalogue or generated client. This wave becomes its own pull request: its freshness and unmapped-route checks stay red until somebody regenerates on the merge path, which is not your job. List every such check under `owner_must_add`, with its command and last line.

## Evidence (read by the batch planner on 2026-12-22; check each line again before you rely on it)

- CTO checked: `backend/src/auth/role-grants/role-grants.module.ts:34` (authority branch at c08ac5e688): the owner record source is bound to `NoTenantOwnerRecords`.
- CTO checked: `backend/src/auth/role-grants/authority-source.ports.ts:12`: the port to implement.
- CTO checked: `scripts/check-release-catalogue.mjs:107-108` throws on any runtime import in the entries file.

## Spec and acceptance criteria for this round

Spec first: spec, then acceptance criteria and tests, then code, then test. For behaviour already in the tree the failing line comes from a mutation.

SPEC: features/feature-30-principal-capabilities.md | existing: FR-040, FR-042, FR-045, FR-047, FR-049, FR-050, FR-055

AC1. The module code of these items is on your branch and every test file it brings passes (command and last line); a test that no longer passes on the merged base is explained and repaired without loosening an expectation. The test fails before the code (or from a mutation) and passes after.
AC2. The aggregate module compiles with its real providers and `AppModule` imports it; the spec that asserts the import fails before the module exists. The test fails before the code (or from a mutation) and passes after.
AC3. The recorded owner with a fresh step-up is admitted for each of the ten capabilities; an ended owner record, another tenant's owner, an administrator and an owner without step-up are refused (through the DI container, on the replayed chain). The test fails before the code (or from a mutation) and passes after.
AC4. Every HTTP route of this wave is refused in a release-restricted runtime (one test per route through the release guard decision), before and after the fragment exists; a planted admitted entry makes the test fail. A wave with no route says so. The test fails before the code (or from a mutation) and passes after.
AC5. A spec loads the fragment and proves each entry names a route the built module serves and a register row, carries no `boot_rule`, and is absent from the admitted set; it fails before the fragment exists. The test fails before the code (or from a mutation) and passes after.
AC6. The criteria map names every item above; a test reads it and fails when an item is missing or names a test file that does not exist. The test fails before the code (or from a mutation) and passes after.

## Lane (the only files you may change)

- `backend/src/auth/role-grants/**`
- `backend/src/tenancy-lifecycle/*.module.ts`
- `backend/src/platform/tenant-lifecycle/platform-tenant-lifecycle.module.ts`
- `features/feature-30-principal-capabilities.md`
- `backend/src/wiring/wave-i*`
- `backend/src/release-catalogue/fragments/wave-i*`
- `docs/evidence/b86-wave-i-*`
- `docs/evidence/cloud-wave-i-*`
- `backend/prisma/schema.prisma`
- `supabase/migrations/202612230602*`
- `backend/src/app.module.ts`

The files your two merge commits bring are in the lane for conflict resolution only. `app.module.ts` is for the one connecting commit only. A new migration, only if needed, takes a timestamp in the block starting `20261223060200` (ten seconds), additive, with row security and a forward-recovery note; if it must run after a migration with a later timestamp, correct this branch's own unmerged migration instead. Forbidden: `scripts/**`, `.github/**`, `.claude/**`, `backend/operation-catalogue.json`, `backend/openapi.json`, `packages/**`, `backend/src/release-catalogue/release-catalogue.entries.ts`, every pin and baseline. No cast, suppression or cast funnel in added lines.

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id above: CONNECTED, or what is still missing with file and line), `spec_map` (every entry has `criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-wave-i-report.json`. This is authorization work: an independent read-only verifier follows before any merge. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

