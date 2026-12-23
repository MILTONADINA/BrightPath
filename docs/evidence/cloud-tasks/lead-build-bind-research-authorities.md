# b86 cloud build: bind research-authorities

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. `git rev-parse HEAD` must print `897a851405dde1ed51924da2549cdcd9dc429136` (if dev has moved, run `git switch --detach 897a851405dde1ed51924da2549cdcd9dc429136` first and cut there).
> Deliver ONE new branch `feature/cloud-bind-research-authorities-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-research-authorities-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

<!-- AFTER: backend/src/approver-grants/approver-grants-http.module.ts -->

## Task

Bind the school nomination source for J011 to J015 and the operator roster source; J033 and J035 to J043 wait on sign-up: list them.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.27: n79 J005 Authorize commercial offer drafting and independent approval; n85 J011 Provide approved authority for research.ethics.approve; n86 J012 Provide approved authority for research.supervisor.assign; n87 J013 Provide approved authority for research.result.issue; n88 J014 Provide approved authority for research.examiner.appoint; n89 J015 Provide approved authority for research.grant.issue; n97 J023 Provide approved authority for profile.claims.read; n98 J024 Provide approved authority for profile.claims.check; n99 J025 Provide approved authority for profile.budget.record; n100 J026 Provide approved authority for profile.locale.admit; n101 J027 Provide approved authority for ops.signal_inventory.approve; n102 J028 Provide approved authority for release.manifest.admit; n103 J029 Provide approved authority for release.manifest.transition; n104 J030 Provide approved authority for release.manifest.read; n105 J031 Provide approved authority for release.cohort.read; n106 J032 Provide approved authority for saas.trial.start; n107 J033 Provide approved authority for school.rename; n108 J034 Provide approved authority for saas.suspend; n109 J035 Provide approved authority for tenant.cancel; n110 J036 Provide approved authority for tenant.lifecycle.read; n111 J037 Provide approved authority for school.move; n112 J038 Provide approved authority for staff.school.transfer; n113 J039 Provide approved authority for school.create; n114 J040 Provide approved authority for school.archive; n115 J041 Provide approved authority for tenant.slug.claim; n116 J042 Provide approved authority for tenant.domain.claim; n117 J043 Provide approved authority for tenant.delete
  state at 02:09: authority sources: feature/auth-authority-sources-20261222@471aea9ca7; missing: NO: school nomination, tenant owner record and operator roster sources are bound to refusing classes, so every capability refuses everyone
  steps: apply N2 patch, re-check, join; then bind: school nominations (J011-J015), tenant owner record (J033, J035-J043), operator roster (J005, J023-J032, J034; UNKNOWN whether every one needs the roster: needs authority-source.operator.helper.ts); proof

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
