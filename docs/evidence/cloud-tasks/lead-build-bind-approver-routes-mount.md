# b86 cloud build: approver-routes-mount

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/approver-grants-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `de17820a54` (short form); if the
> branch has moved, run `git switch --detach de17820a54` first and cut there.
> Deliver ONE new branch `feature/cloud-bind-approver-routes-mount-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-bind-approver-routes-mount-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Task

Mount the approver naming routes (`ApproverGrantsHttpModule`) in the application and add their three catalogue entries DISABLED (literal copy plus fragment-equality test). Add the two elevation purposes its builder report lists for `ApproverNominationsController`.

From notes/count-path-1223.tsv (measurements of 02:09 CST 12-23; check each against your base):

- 2.01: Approver grants and the naming-routes mount
  state at 02:09: feature/approver-grants-20261222; repair head 43f75e86ff in w-bld-approver-grants-1222, work in progress; missing: NO (finishes no item; join first). PREREQUISITE of every wave join; with its naming routes mounted it gates up to 35 items (upper bound, family names not matched per item): J115 J117 J128 J085 J161 J130, c2 (21), J147-J149, J184 J185 J187, J141 J142
  steps: finish repair, re-verify, join, mount the naming routes, 3 catalogue entries

## Rules of the build

Spec first, failing test first. Every query carries the tenant predicate and the school or resource predicate; a role name
grants nothing; an unbound or failing source refuses. Catalogue entries DISABLED. Run only the tests the spec names (owner order 05:45); no
baseline or allow entry. Do not edit the approver-grants logic: it is being worked elsewhere; you only mount and catalogue.
The report: `verdict`, `items` (each id: connected, or what is missing with file and line), `spec_map`, `lane`, `waits_on`,
`commits`, `not_done`.

## Done means registered

Every controller is registered in a module, and the operation catalogue is regenerated with
`node scripts/generate-operation-catalogue.mjs` (the OpenAPI file with `pnpm --filter backend swagger:export`), in their own commit.
