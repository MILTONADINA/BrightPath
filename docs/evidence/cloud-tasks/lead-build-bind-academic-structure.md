# b86 cloud build: bind academic-structure

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/approver-grants/approver-grants-http.module.ts, backend/src/wiring/wave-a2.wiring.module.ts
> Deliver ONE new branch `feature/cloud-bind-academic-structure-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-academic-structure-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/approver-grants/approver-grants-http.module.ts backend/src/wiring/wave-a2.wiring.module.ts -->

## Task

Programme identity grant source and the portal field (J084); the J126/J127 control-plane authority source; the J094 second-person publish.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.15: n158 J084 academic_programs
  state at 02:09: programme identity writer feature/cloud-programme-identity-writer-20261222@0f7c0dbd80 on wave a2; missing: NO: drafting needs a capability grant source nobody holds
  steps: wave a2 joined, then writer with portal academic_program_id, grant source, proof
- 2.16: n168 J094 semesters; n200 J126 institution_schema_variants; n201 J127 jurisdiction_profiles
  state at 02:09: wave a2; missing: NO: J126/J127 have no control-plane authority grant source (refuses every caller); J094 has no second-person publish
  steps: join a2; bind the grant source (J126/J127); build second-person publish (J094); verifier; proof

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
