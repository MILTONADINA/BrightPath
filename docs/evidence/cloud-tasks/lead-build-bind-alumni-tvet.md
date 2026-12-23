# b86 cloud build: bind alumni-tvet

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/approver-grants/approver-grants-http.module.ts, backend/src/wiring/wave-c1.wiring.module.ts
> Deliver ONE new branch `feature/cloud-bind-alumni-tvet-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-alumni-tvet-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/approver-grants/approver-grants-http.module.ts backend/src/wiring/wave-c1.wiring.module.ts -->

## Task

Bind the preparer and receipt-reader ports and add the missing HTTP routes.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.19: n211 J137 alumni_directory_disclosure_policies; n234 J160 competency_rule_versions; n236 J162 competency_outcome_invalidations; n247 J173 alumni_quiet_hours_policies; n248 J174 alumni_cost_owner_approvals; n250 J176 alumni_event_feedback_grants; n251 J177 alumni_metric_values; n252 J178 alumni_geography_projection; n253 J179 alumni_journey_evidence; n254 J180 alumni_wire_prerequisites
  state at 02:09: wave c1: feature/b86-wave-c1-20261222@e20de5678e; missing: NO: preparer/receipt-reader ports unbound (J137, J174, J177-J179) or no HTTP route (J160, J162, J173, J176). J180: UNKNOWN, routes refused while its register row is not activatable (needs PRODUCT_REQUIREMENT_REGISTER row)
  steps: join; bind ports or add routes; verifier; proof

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
