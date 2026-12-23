# b86 cloud build: bind platform-operator

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/approver-grants/approver-grants-http.module.ts, backend/src/wiring/wave-f.wiring.module.ts
> Deliver ONE new branch `feature/cloud-bind-platform-operator-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-platform-operator-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/approver-grants/approver-grants-http.module.ts backend/src/wiring/wave-f.wiring.module.ts -->

## Task

Bind the platform operator authority and the drafting capability the rows name.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.12: n237 J163 evidence_holds; n190 J116 kcse_results; n213 J139 provider_callback_accounts; n244 J170 release_operation_catalogue; n272 J198 webhook_retention_policies; n276 J202 job_retention_policies
  state at 02:09: platform operations in wave f (repair feature/cloud-wave-f-fix1-20261222); missing: NO: platform operator authority unbound and no drafting capability; nobody can write
  steps: repair, bind authority, join, proof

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
