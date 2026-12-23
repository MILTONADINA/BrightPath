# b86 cloud build: bind duty-and-audience

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/approver-grants/approver-grants-http.module.ts, backend/src/wiring/wave-d.wiring.module.ts
> Deliver ONE new branch `feature/cloud-bind-duty-and-audience-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-duty-and-audience-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/approver-grants/approver-grants-http.module.ts backend/src/wiring/wave-d.wiring.module.ts -->

## Task

Bind the drafting grant source and the lifecycle, drafter and producer authorities the rows name.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.10: n83 J009 Create purpose-bound communication audiences and members; n84 J010 Add signed school quiet-hours policy authoring
  state at 02:09: wave d: feature/b86-wave-d-20261222@4a9815aab7; repair feature/cloud-wave-d-r2-fix1-20261222@51f32657339; missing: NO: capability grant unbound (nobody can draft), families and catalogue owed
  steps: repair, verify, bind the drafting grant, naming routes, join, proof
- 2.11: n198 J124 profile_cells; n199 J125 cohort_members; n242 J168 access_duty_conflicts; n274 J200 release_evidence
  state at 02:09: wave d (above); missing: NO: lifecycle, drafter and producer authorities unbound, so every write refuses
  steps: repair, verify, bind the authority, join, proof

## Rules of the build

Spec first, failing test first. Every query carries the tenant predicate and the school or resource predicate; a role name
grants nothing; an unbound or failing source refuses. Catalogue entries DISABLED. Sections [36], [43], [44] of
`scripts/ci-local-gates.sh` whenever you add or change a file under `backend/src`; no baseline or allow entry.
The report: `verdict`, `items` (each id: connected, or what is missing with file and line), `spec_map`, `lane`, `waits_on`,
`commits`, `not_done`.

## Done means registered (CTO 12-23, binding; supersedes any line leaving generated files to the joiner)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it: every controller is
registered in a module, and where routes changed the operation catalogue is regenerated with that script (the OpenAPI file
with `pnpm --filter backend swagger:export`), in their own commit. Put the last line of the check in your report.

If you add a migration, name it after 20261223210000, one minute apart, and say the version in your report.

PROTECTED PATHS (CTO 08:2x): commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` and nothing in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`. The one exception is the generated `docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY.md`, written only by `scripts/profile-r2-per-id-traceability.mjs --write`.
