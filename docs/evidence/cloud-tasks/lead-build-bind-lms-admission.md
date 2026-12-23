# b86 cloud build: bind lms-admission

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/approver-grants/approver-grants-http.module.ts, backend/src/wiring/wave-f.wiring.module.ts
> Deliver ONE new branch `feature/cloud-bind-lms-admission-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-lms-admission-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/approver-grants/approver-grants-http.module.ts backend/src/wiring/wave-f.wiring.module.ts -->

## Task

Bind the LMS admission the rows name.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.13: n217 J143 lms_capability_profile; n218 J144 lms_external_resource_registry; n219 J145 lms_material_guardian_grants; n220 J146 lms_accommodation_partitions; n257 J183 lms_discussion_policy_versions; n260 J186 lms_completion_evidence; n262 J188 lms_measurement_evidence; n263 J189 lms_media_representations; n264 J190 lms_transfer_limits; n265 J191 lms_channel_authorizations
  state at 02:09: wave f; missing: NO: LMS admission ports refuse every operation; J188 has no route
  steps: repair, bind LMS admission (release authority owner), join, proof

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
