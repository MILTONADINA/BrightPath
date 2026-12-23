HELD until wave g is delivered (it shares `role-grants.module.ts`). Do not work on this brief while this line is here.

> CLOUD FORM (CTO batch planner, 2026-12-22). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `feature/cloud-wave-g-20261222`, NOT the base the rules file names. Check: the tip wave g delivered. If the branch is missing or the check fails, stop and report.
> (3) Deliver ONE new branch `feature/cloud-wave-h-20261222`, cut from that base; push only that branch; open no pull request; merge nothing into any other branch.
> (4) Commit the report file named at the end. In-process PostgreSQL tests run without Docker; anything needing Docker, staging or a device is listed as not done. (5) Nothing is admitted, enabled or activated.

# Task: Wiring wave h: platform-operator authorities read from the signed roster: connect J005, J023, J024, J025, J026, J027, J028, J029, J030, J031, J032, J034 to the application

Class: build.
Earlier work: wave g (held-wave-g.md) binds the school-named source in the same module; this wave adds the operator-roster binding beside it.
PREDECESSOR-ANSWERED: the r3 report names the binder of OPERATOR_ROSTER_SOURCE as the release authority owner: this wave builds that binder inside the wave's modules. These twelve items share one holder class and one binding, so they are one wave although that is more than eight.
LIST-C-AUTHORIZED: none. Nothing here enables, admits or activates a disabled row; every route stays refused in a release runtime.
MERGE-AUTHORIZED: your first commits are merge commits (`--no-ff`) into YOUR branch of `origin/chore/b85-cloud-base-20261222` (so you build on the current code). Keep both sides' behaviour in a conflict and list every conflicted file. `backend/openapi.json` and `packages/**` take the base's content and are listed as stale.

## The items this job closes

- J005: Authorize commercial offer drafting and independent approval
- J023: Provide approved authority for profile.claims.read
- J024: Provide approved authority for profile.claims.check
- J025: Provide approved authority for profile.budget.record
- J026: Provide approved authority for profile.locale.admit
- J027: Provide approved authority for ops.signal_inventory.approve
- J028: Provide approved authority for release.manifest.admit
- J029: Provide approved authority for release.manifest.transition
- J030: Provide approved authority for release.manifest.read
- J031: Provide approved authority for release.cohort.read
- J032: Provide approved authority for saas.trial.start
- J034: Provide approved authority for saas.suspend

An item is connected when its code is on your branch, registered, its approver or consumer is bound, its operations have their disposition and the criteria map names its tests. Anything left is named per item; nothing is rounded up.

## Work, in this order

1. Run the tests your base branch brings for these items before any change of yours; keep the last line.
2. Aggregate module `backend/src/wiring/wave-h.wiring.module.ts`: it imports the modules of this wave (and `ApproverGrantsModule` where a port needs it). It compiles with its real providers (a spec beside it).
3. Approver bindings and consumers, inside this wave's own modules. PREMISE NOT VERIFIED BY THE PLANNER: whether an installed operator roster record exists anywhere. Bind `OPERATOR_ROSTER_SOURCE` to a reader of the installed operator roster record (find where the release boot policy and its trust anchors are installed and cite it). With no installed roster the source keeps refusing. Invent no roster, key or operator; nothing is signed by an agent.
4. Release catalogue, everything unadmitted: put literal typed entries (a type-only import, no `boot_rule`) in `backend/src/release-catalogue/fragments/wave-h.entries.ts`, one for each operation of the wave that a requirement register row (`docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`) describes; cite the row. A route no row describes gets no entry and is listed as "no row". This is listing, not enabling, and this brief authorises that one file although the rules file forbids catalogue changes.  `scripts/check-release-catalogue.mjs` refuses any runtime import in `release-catalogue.entries.ts`: do not add one and do not touch the checker; report the loader change needed and the routes the check will call unmapped.
5. Criteria-to-test map `docs/evidence/b86-wave-h-criteria-map.json`: one entry per item above with `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing` where something has no test or is not built.
6. Last, ONE commit of its own that only adds the aggregate module to `backend/src/app.module.ts`. No other shared file is touched.

Move no pin, baseline, floor or count and regenerate no OpenAPI, operation catalogue or generated client. This wave becomes its own pull request: its freshness and unmapped-route checks stay red until somebody regenerates on the merge path, which is not your job. List every such check under `owner_must_add`, with its command and last line.

## Evidence (read by the batch planner on 2026-12-22; check each line again before you rely on it)

- CTO checked: `backend/src/auth/role-grants/role-grants.module.ts:41` (authority branch at c08ac5e688): the roster source is bound to `NoOperatorRoster`.
- CTO checked: `backend/src/common/capabilities/authority-sources.capabilities.ts` (same head): the holder class of every capability.
- CTO checked: `scripts/check-release-catalogue.mjs:107-108` throws on any runtime import in the entries file.

## Spec and acceptance criteria for this round

Spec first: spec, then acceptance criteria and tests, then code, then test. For behaviour already in the tree the failing line comes from a mutation.

SPEC: features/feature-30-principal-capabilities.md | existing: FR-040, FR-043, FR-044, FR-047, FR-053, FR-056, FR-057, FR-063

AC1. The module code of these items is on your branch and every test file it brings passes (command and last line); a test that no longer passes on the merged base is explained and repaired without loosening an expectation. The test fails before the code (or from a mutation) and passes after.
AC2. The aggregate module compiles with its real providers and `AppModule` imports it; the spec that asserts the import fails before the module exists. The test fails before the code (or from a mutation) and passes after.
AC3. With a test roster signed by a throwaway key that the test generates, a rostered operator is admitted for the named capability and refused for every other one; with no roster, an expired, altered or older-sequence roster it is refused; the drafter is refused their own approval. The test fails before the code (or from a mutation) and passes after.
AC4. No key, roster or signature is committed, and the production binding refuses when nothing is installed (test). The test fails before the code (or from a mutation) and passes after.
AC5. Every HTTP route of this wave is refused in a release-restricted runtime (one test per route through the release guard decision), before and after the fragment exists; a planted admitted entry makes the test fail. A wave with no route says so. The test fails before the code (or from a mutation) and passes after.
AC6. A spec loads the fragment and proves each entry names a route the built module serves and a register row, carries no `boot_rule`, and is absent from the admitted set; it fails before the fragment exists. The test fails before the code (or from a mutation) and passes after.
AC7. The criteria map names every item above; a test reads it and fails when an item is missing or names a test file that does not exist. The test fails before the code (or from a mutation) and passes after.

## Lane (the only files you may change)

- `backend/src/auth/role-grants/**`
- `backend/src/cohort-profiles/**`
- `features/feature-30-principal-capabilities.md`
- `backend/src/wiring/wave-h*`
- `backend/src/release-catalogue/fragments/wave-h*`
- `docs/evidence/b86-wave-h-*`
- `docs/evidence/cloud-wave-h-*`
- `backend/prisma/schema.prisma`
- `supabase/migrations/202612230601*`
- `backend/src/app.module.ts`

The files your two merge commits bring are in the lane for conflict resolution only. `app.module.ts` is for the one connecting commit only. A new migration, only if needed, takes a timestamp in the block starting `20261223060100` (ten seconds), additive, with row security and a forward-recovery note; if it must run after a migration with a later timestamp, correct this branch's own unmerged migration instead. Forbidden: `scripts/**`, `.github/**`, `.claude/**`, `backend/operation-catalogue.json`, `backend/openapi.json`, `packages/**`, `backend/src/release-catalogue/release-catalogue.entries.ts`, every pin and baseline. No cast, suppression or cast funnel in added lines.

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id above: CONNECTED, or what is still missing with file and line), `spec_map` (every entry has `criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-wave-h-report.json`. This is authorization work: an independent read-only verifier follows before any merge. Run only the tests for what you changed, one file per command, `--maxWorkers=2`; the backend type check once at the end.

