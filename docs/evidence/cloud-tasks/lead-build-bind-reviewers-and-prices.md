# b86 cloud build: bind reviewers-and-prices

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/approver-grants/approver-grants-http.module.ts, backend/src/wiring/wave-l.wiring.module.ts
> Deliver ONE new branch `feature/cloud-bind-reviewers-and-prices-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-reviewers-and-prices-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/approver-grants/approver-grants-http.module.ts backend/src/wiring/wave-l.wiring.module.ts -->

## Task

Bind the platform reviewer sources and the price-list port; the J195 route.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.20: n157 J083 Resolve external ownership of audit_log_entries; n165 J091 plan_entitlements; n209 J135 entitlement_operation_maps; n212 J138 provider_operation_contracts; n266 J192 lms_video_provider_profiles; n267 J193 exchange_connections; n268 J194 exchange_schema_versions; n269 J195 identifier_mappings; n271 J197 webhook_event_types
  state at 02:09: wave l: feature/cloud-wave-l-fix1-20261222@3f17770338; missing: NO: J083 route denied to everyone; J091/J135 price-list port unbound; J138, J192-J194, J197 no platform reviewer source; J195 no route
  steps: approver grants, join, bind reviewer and price sources, proof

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
