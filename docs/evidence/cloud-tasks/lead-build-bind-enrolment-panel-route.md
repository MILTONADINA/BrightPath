# b86 cloud build: enrolment-panel-route

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `AFTER-PREREQUISITE`. Held until these paths are on origin/dev: backend/src/enrolment-read/membership-store.ts
> Deliver ONE new branch `feature/cloud-bind-enrolment-panel-route-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-enrolment-panel-route-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/enrolment-read/membership-store.ts -->

## Task

Route the portal enrolment panel and screen over the merged read helper and prove the journey.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.23: n77 J003 Wire governed enrolment prerequisite authorization
  state at 02:09: feature/cloud-enrolment-prerequisite-reads-wiring-20261222@56ef4fc599 (branch moved past it); missing: NO: backend only; the portal panel (55957cf48b) is not routed
  steps: join with pins 176 to 178 and regeneration; route the panel; proof
- 2.24: n75 J001 Decide and reconcile the enabled enrolment store; n76 J002 Wire the single-learner enrolment membership action
  state at 02:09: portal enrolment 55957cf48b; feature/enrolment-read-helper-s1-20261222@5be6aefcd2; missing: NO: read helper not merged and the screen is not routed
  steps: repair read helper, verify, verify portal branch, route screen, join, proof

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
