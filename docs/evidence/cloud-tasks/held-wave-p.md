HELD until wave E round 2 has returned and is pushed. Do not work on this brief while this line is here.

> CLOUD FORM (CTO batch planner, 2026-12-22). (1) Your rules are `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief's Lane and acceptance criteria are binding.
> (2) Base branch: `feature/b86-base-version-actions-20261222`, NOT the base the rules file names. Check: the wave E head with the two version-action commits on it; `apps/portal/src/pages/academic/versions/AcademicTransitionActions.tsx` exists. If the branch is missing or the check fails, stop and report.
> (3) Deliver ONE new branch `feature/cloud-wave-p-20261222`, cut from that base; push only that branch; open no pull request; merge nothing into any other branch.
> (4) Commit the report file named at the end. In-process PostgreSQL tests run without Docker; anything needing Docker, staging or a device is listed as not done. (5) Nothing is admitted, enabled or activated.

# Task: Wiring wave p: portal version actions (supersede and end): connect J046, J047, J048, J049, J050 to the application

Class: build.
Earlier work: two builder rounds, accepted: five actions wired, each shown only when its operation is admitted. Wave E round 2 names J046 to J048 but its first head did not hold these components.
PREDECESSOR-ANSWERED: wave E round 2 names J046 to J048 among the items it carries, but its head 5e08f5f155 does not hold the three action components: this wave brings them. It starts on the wave E head.
LIST-C-AUTHORIZED: none. Nothing here enables, admits or activates a disabled row; every route stays refused in a release runtime.

## The items this job closes

- J046: Trace portal reachability for AcademicCohortVersionController_supersede
- J047: Trace portal reachability for AcademicAssignmentVersionController_supersede
- J048: Trace portal reachability for AcademicAssignmentVersionController_end
- J049: Trace portal reachability for LocalePolicyLevelStructureController_supersede
- J050: Trace portal reachability for LocalePolicySubjectController_supersede

An item is connected when its code is on your branch, registered, its approver or consumer is bound, its operations have their disposition and the criteria map names its tests. Anything left is named per item; nothing is rounded up.

## Work, in this order

1. Run the tests your base branch brings for these items before any change of yours; keep the last line.
2. Keep each action shown only when its operation is admitted. Add no screen to the release enabled list. Do not regenerate inventories: report the portal release-call inventory as stale.
3. Criteria-to-test map `docs/evidence/b86-wave-p-criteria-map.json`: one entry per item above with `item`, `clause`, `criterion`, `test` (file and name), `code`, and `missing` where something has no test or is not built.

Move no pin, baseline, floor or count and regenerate no OpenAPI, operation catalogue or generated client. This wave becomes its own pull request: its freshness and unmapped-route checks stay red until somebody regenerates on the merge path, which is not your job. List every such check under `owner_must_add`, with its command and last line.

## Evidence (read by the batch planner on 2026-12-22; check each line again before you rely on it)

- CTO checked: `apps/portal/src/pages/academic/versions/AcademicTransitionActions.tsx` exists on the version-actions branch and not on c15cdd9c82 nor on wave E at 5e08f5f155.
- CTO checked: `apps/portal/src/pages/settings/locale-policy/LocaleTransitionActions.tsx`: the same.
- CTO checked: `scripts/check-release-catalogue.mjs:107-108` throws on any runtime import in the entries file.

## Spec and acceptance criteria for this round

Spec first: spec, then acceptance criteria and tests, then code, then test. For behaviour already in the tree the failing line comes from a mutation.

SPEC: features/feature-31-record-boundaries.md | existing: BP-ACADEMIC-COHORT-001, BP-ACADEMIC-ASSIGNMENT-001

AC1. The module code of these items is on your branch and every test file it brings passes (command and last line); a test that no longer passes on the merged base is explained and repaired without loosening an expectation. The test fails before the code (or from a mutation) and passes after.
AC2. Each of the five actions (supersede a cohort, supersede an assignment, end an assignment, supersede a level structure, supersede a subject version) is shown only when its operation is admitted, sends the exact published request and keeps the draft on a stale-version refusal (one test each). The test fails before the code (or from a mutation) and passes after.
AC3. Loading, empty, refused and failed reads on the screens are each shown as such, never as an empty success (one test each). The test fails before the code (or from a mutation) and passes after.
AC4. The portal type check adds no diagnostic. The test fails before the code (or from a mutation) and passes after.
AC5. The criteria map names every item above with its test file and name. The test fails before the code (or from a mutation) and passes after.

## Lane (the only files you may change)

- `apps/portal/src/lib/api/academic-versions.ts`
- `apps/portal/src/lib/api/locale-policy.ts`
- `apps/portal/src/pages/academic/versions/**`
- `apps/portal/src/pages/settings/locale-policy/**`
- `apps/portal/src/tests/version-actions/**`
- `docs/evidence/b86-wave-p-*`
- `docs/evidence/cloud-wave-p-*`

The files your two merge commits bring are in the lane for conflict resolution only. Forbidden: `scripts/**`, `.github/**`, `.claude/**`, `backend/operation-catalogue.json`, `backend/openapi.json`, `packages/**`, `backend/src/release-catalogue/release-catalogue.entries.ts`, every pin and baseline. No cast, suppression or cast funnel in added lines.

## Report

Final message: one verdict line (DONE or PARTIAL), then JSON with `verdict`, `items` (each id above: CONNECTED, or what is still missing with file and line), `spec_map` (every entry has `criterion`, `clause`, `test`, `red`, `green`, `code`), `changed_assertions`, `commits`, `owner_must_add`, `picks_for_the_owner`, `not_done`. Commit the same JSON as `docs/evidence/cloud-wave-p-report.json`. Run only the tests for what you changed, one file per command, `--maxWorkers=2`.

