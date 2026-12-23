# b86 cloud build: bind security-ops

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/approver-grants/approver-grants-http.module.ts, backend/src/wiring/wave-b.wiring.module.ts
> Deliver ONE new branch `feature/cloud-bind-security-ops-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-security-ops-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/approver-grants/approver-grants-http.module.ts backend/src/wiring/wave-b.wiring.module.ts -->

## Task

Bind the security capability, lifecycle authority, J140 collector and platform operator port.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.17: n203 J129 security_entry_procedures; n205 J131 security_retention_policies; n206 J132 facility_work_order_types; n207 J133 facility_work_order_safety_decisions; n214 J140 operation_evidence_links
  state at 02:09: wave b + feature/cloud-security-ops-fix1-20261222@c083abc606; missing: NO: security capability grant and lifecycle authority unbound; J140 has no collector binding
  steps: join, bind authorities, proof
- 2.18: n208 J134 security_profile_versions; n273 J199 redirect_allowlist
  state at 02:09: wave b / security ops; missing: NO: platform operator port unbound, module import owed
  steps: bind port, join, proof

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
