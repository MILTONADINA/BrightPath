> CLOUD FORM (CTO batch planner, 2026-12-22). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `feature/publication-policy-signer-20261222`, NOT the base the rules file names. Check: starts with `31520e0df6`. If the branch is missing or the check fails, stop and report.
> (3) Deliver ONE new branch `feature/cloud-wave-o-20261222`, cut from that base; push only that branch; open no pull request; merge nothing into any other branch.
> (4) Commit the report file named at the end. In-process PostgreSQL tests run without Docker; anything needing Docker, staging or a device is listed as not done. (5) Nothing is admitted, enabled or activated.

# Task: Wiring wave o: publication policy signer (two people): connect J004, P1#58 to the application

Class: build.
Earlier work: the backend is finished on your base (report `docs/evidence/publication-policy-signer-report.json`): J004 is fully coded in the backend; a security verifier is owed.
PREDECESSOR-ANSWERED: the report asks the wiring owner for: one new GET kept refused, two error codes, regeneration, and the staging seed script that drafts and signs as one person. This wave does the first two and the seed; regeneration is the joiner's.
LIST-C-AUTHORIZED: none. Nothing here enables, admits or activates a disabled row; every route stays refused in a release runtime.
MERGE-AUTHORIZED: your first commits are merge commits (`--no-ff`) into YOUR branch of `origin/chore/b85-cloud-base-20261222` (so you build on the current code). Keep both sides' behaviour in a conflict and list every conflicted file. `backend/openapi.json` and `packages/**` take the base's content and are listed as stale.

## The items this job closes

- J004: Connect school academic policy draft and sign to the grade journey
- P1#58: A portal screen drafts and signs the publication policy that the grade lifecycle requires (catalogue and wiring part)

An item is connected when its code is on your branch, registered, its approver or consumer is bound, its operations have their disposition and the criteria map names its tests. Anything left is named per item; nothing is rounded up.

## Work, in this order

1. Run the tests your base branch brings for these items before any change of yours; keep the last line.
2. Aggregate module `backend/src/wiring/wave-o.wiring.module.ts`: it imports the modules of this wave (and `ApproverGrantsModule` where a port needs it). It compiles with its real providers (a spec beside it).
3. Approver bindings and consumers, inside this wave's own modules. No approver port: the second signer holds the same school capability. Make the two new error codes part of the registered error list (`backend/src/common/errors/error-codes.ts`), and change `deploy/selfhost/seed/e2e-principals.mjs` so it drafts and signs as two principals with idempotency keys.
4. Release catalogue, everything unadmitted: put literal typed entries (a type-only import, no `boot_rule`) in `backend/src/release-catalogue/fragments/wave-o.entries.ts`, one for each operation of the wave that a requirement register row (`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`) describes; cite the row. A route no row describes gets no entry and is listed as "no row". This is listing, not enabling, and this brief authorises that one file although the rules file forbids catalogue changes. Entries under BP-ASSESSMENT-POLICY-001 for template, pending draft, draft and sign; `policy/current` already has one. The branch gives draft and sign the durable intent that kept them out of the catalogue (the row 20 comment). `scripts/check-release-catalogue.mjs` refuses any runtime import in `release-catalogue.entries.ts`: do not add one and do not touch the checker; report the loader change needed and the routes the check will call unmapped.
5. Criteria-to-test map `docs/evidence/b86-wave-o-criteria-map.json`: one entry per item above with `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing` where something has no test or is not built.
6. Last, ONE commit of its own that only adds the aggregate module to `backend/src/app.module.ts`. No other shared file is touched.

Move no pin, baseline, floor or count and regenerate no OpenAPI, operation catalogue or generated client. This wave becomes its own pull request: its freshness and unmapped-route checks stay red until somebody regenerates on the merge path, which is not your job. List every such check under `owner_must_add`, with its command and last line.

## Evidence (read by the batch planner on 2026-12-22; check each line again before you rely on it)

- CTO checked: `backend/src/release-catalogue/release-catalogue.entries.ts:3601` (c15cdd9c82): row 20 has no write entry because draft and sign lacked durable intent.
- CTO checked: `deploy/selfhost/seed/e2e-principals.mjs:891` (per the signer report): drafts and signs as one person.
- CTO checked: `scripts/check-release-catalogue.mjs:107-108` throws on any runtime import in the entries file.

## Spec and acceptance criteria for this round

Spec first: spec, then acceptance criteria and tests, then code, then test. For behaviour already in the tree the failing line comes from a mutation.

SPEC: features/feature-01-academic-publication.md | existing: PPS-1, PPS-2, PPS-4, PPS-5, PPS-6

AC1. The module code of these items is on your branch and every test file it brings passes (command and last line); a test that no longer passes on the merged base is explained and repaired without loosening an expectation. The test fails before the code (or from a mutation) and passes after.
AC2. The aggregate module compiles with its real providers and `AppModule` imports it; the spec that asserts the import fails before the module exists. The test fails before the code (or from a mutation) and passes after.
AC3. The seed drafts and signs as two different principals (transport-stub test of the exact requests); one principal doing both is refused. The test fails before the code (or from a mutation) and passes after.
AC4. Every HTTP route of this wave is refused in a release-restricted runtime (one test per route through the release guard decision), before and after the fragment exists; a planted admitted entry makes the test fail. A wave with no route says so. The test fails before the code (or from a mutation) and passes after.
AC5. A spec loads the fragment and proves each entry names a route the built module serves and a register row, carries no `boot_rule`, and is absent from the admitted set; it fails before the fragment exists. The test fails before the code (or from a mutation) and passes after.
AC6. The criteria map names every item above; a test reads it and fails when an item is missing or names a test file that does not exist. The test fails before the code (or from a mutation) and passes after.

## Lane (the only files you may change)

- `backend/src/academic-publication/academic-publication-policy*`
- `backend/src/academic-publication/policy-signer/**`
- `backend/src/academic-publication/academic-publication.module.ts`
- `backend/src/academic-publication/dto/academic-publication-policy*`
- `backend/src/common/errors/**`
- `deploy/selfhost/seed/e2e-principals.mjs`
- `deploy/selfhost/tests/*publication*`
- `features/feature-01-academic-publication.md`
- `supabase/migrations/20261223013000_publication_policy_drafter.sql`
- `backend/src/wiring/wave-o*`
- `backend/src/release-catalogue/fragments/wave-o*`
- `docs/evidence/b86-wave-o-*`
- `docs/evidence/cloud-wave-o-*`
- `backend/prisma/schema.prisma`
- `supabase/migrations/202612230608*`
- `backend/src/app.module.ts`

The files your two merge commits bring are in the lane for conflict resolution only. `app.module.ts` is for the one connecting commit only. A new migration, only if needed, takes a timestamp in the block starting `20261223060800` (ten seconds), additive, with row security and a forward-recovery note; if it must run after a migration with a later timestamp, correct this branch's own unmerged migration instead. Forbidden: `scripts/**`, `.github/**`, `.claude/**`, `backend/operation-catalogue.json`, `backend/openapi.json`, `packages/**`, `backend/src/release-catalogue/release-catalogue.entries.ts`, every pin and baseline. No cast, suppression or cast funnel in added lines.

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id above: CONNECTED, or what is still missing with file and line), `spec_map` (every entry has `criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-wave-o-report.json`. This is authorization work: an independent read-only verifier follows before any merge. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

