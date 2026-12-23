# b86 cloud build: bind staff-records

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/approver-grants/approver-grants-http.module.ts, backend/src/wiring/wave-a1.wiring.module.ts
> Deliver ONE new branch `feature/cloud-bind-staff-records-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-staff-records-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/approver-grants/approver-grants-http.module.ts backend/src/wiring/wave-a1.wiring.module.ts -->

## Task

Bind the drafting, leave and activity grant sources; J089 portal state and institution readers.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.14: n161 J087 developmental_milestones; n169 J095 sports_team_members; n170 J096 staff_departments; n171 J097 staff_leave_requests; n172 J098 student_achievements; n173 J099 student_certificates; n181 J107 staff_subject_assignments; n163 J089 kcpe_prep_modules
  state at 02:09: wave a1: feature/cloud-wave-a1-r2-fix1-20261222@4e56c392a0; approval counts feature/cloud-approval-counts-per-section-fix2-20261222@6f3103a0aa (J097); missing: NO: drafting/leave/activity grant sources unbound; J089 lacks portal state and institution readers
  steps: verify, bind grant sources, join (approval counts patch for J097), proof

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
