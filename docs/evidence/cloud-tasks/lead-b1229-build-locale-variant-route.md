# b1229 cloud build: the route that creates the locale-policy variant (J049, J050)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. Deliver ONE new branch `feature/cloud-b1229-locale-variant-route`; push only that branch; open no pull request. Call no MCP tool.
> No migration without a number from the CTO (ask with QUESTION).

J049 (level structure supersede) and J050 (subject version supersede) need an admitted schema variant, and no route on dev creates one
(backend/src/locale-policy/locale-policy-lifecycle.module.ts: "No route mounts any of them"). Build that route on the existing lifecycle services,
school-scoped, DTO-validated, paginated where it lists, its own pending id (BM-242). Tests first through the real route with the real guard chain
and a chain-written grant (school administrator; roles in first-school-role.catalogue.ts). Then the screens can reach a variant: say what they call.
An approval or policy rule that is not specified: `QUESTION:`, do not invent it.

Spec first (rows and acceptance criteria in the feature file, then failing tests, then code). Server changes: school-scoped with tenant and school
predicates, DTO and Swagger, lists paginated (max 100); a NEW operation cites its own pending requirement id (BM-242), on no release list; no
requirement register edit; a money, grade or stored-row rule you would have to change: write `QUESTION:` and do not. Run the whole test folder of
every folder you touch, the type checks and `[36]` `[43]` `[44]`. Report `docs/evidence/cloud-reports/b1229-locale-variant-route-report.json`. Your final message
is one line starting with DONE or PARTIAL.
