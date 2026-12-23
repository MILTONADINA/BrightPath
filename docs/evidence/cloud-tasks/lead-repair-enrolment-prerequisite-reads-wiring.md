# b86 cloud repair: register the enrolment prerequisite reads module

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-enrolment-prerequisite-reads-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `3df79dacdc071727e7dcc63f14f873cd21ba411f`; otherwise stop and
> report. Deliver ONE new branch `feature/cloud-enrolment-prerequisite-reads-wiring-20261222` cut from that head; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-enrolment-prerequisite-reads-wiring-report.json` on it. Nothing is admitted, enabled or activated.

RECHECK-ONLY: `src/common/validation/openapi-projected-response.spec.ts` passes (3 of 3) and `node scripts/generate-operation-catalogue.mjs --check` says current; the module is registered, its catalogue entries are DISABLED (literal copy plus a fragment-equality test) and nothing is admitted.

## The finding (the only thing to repair)

The piece was ACCEPTed but cannot merge as delivered: `src/common/validation/openapi-projected-response.spec.ts` fails 1 of 3
(its DTOs are not in `backend/openapi.json`) and `node scripts/generate-operation-catalogue.mjs --check` says STALE (two new
GET routes), because its module is not registered.

## What to do

Register the module the way the wiring waves do (see on origin `feature/b86-wave-a2-20261222`:
`backend/src/wiring/wave-a2.wiring.module.ts`, `backend/src/release-catalogue/fragments/wave-a2.entries.ts` and its spec):

1. its own module file; 2. catalogue entries for the two routes, DISABLED, as a fragment plus a literal copy in
`release-catalogue.entries.ts` held equal by a fragment-equality test (no runtime import there); 3. the connecting lines
(`app.module.ts`, the entries file) in ONE final wiring commit; 4. then regenerate `backend/openapi.json`
(`pnpm --filter backend swagger:export`) and `backend/operation-catalogue.json`
(`node scripts/generate-operation-catalogue.mjs`) in their own commit: this brief authorises exactly these two generated
files. If regeneration changes anything unrelated to these two routes, report it and do not commit that part.
Spec first: the fragment test fails before the entries exist.

## Lane

- `backend/src/release-catalogue/**`
- `backend/src/app.module.ts`

The module's folder, one new module file, `backend/src/release-catalogue/**` (the fragment, its spec, the copied entries),
the connecting line in `backend/src/app.module.ts`, the two generated files, your report. Client projections, pins and
censuses are the joiner's: list them under `owner_must_add`.

## Report

Commit `docs/evidence/cloud-enrolment-prerequisite-reads-wiring-report.json`: verdict DONE or PARTIAL, `spec_map` (criterion, clause, test, red line, green line, code), `commits`,
`changed_assertions`, `owner_must_add`, `not_done`.
