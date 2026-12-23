# b86 cloud build: comm-capability-portal

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/communication/safety-capabilities
> Deliver ONE new branch `feature/cloud-bind-comm-capability-portal-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-comm-capability-portal-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/communication/safety-capabilities -->

## Task

Bind the capability grant source and make the portal read the projection through the generated client.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.25: n137 J063 binding GET /api/v1/communication/capabilities
  state at 02:09: projection feature/j063-comm-capability-projection-20261222@65c83bb07c (ACCEPT); missing: NO: grant source and portal call still open; screens still refuse everyone
  steps: join projection; bind the grant source; portal reads it through the generated client; verifier; proof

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
