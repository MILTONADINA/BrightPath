# b1229 cloud build: J053 / J054, first publication without a typed learner id (roadmap items 127, 128)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. Deliver ONE new branch `feature/cloud-b1229-grade-first-publish`; push only that branch; open no pull request. Call no MCP tool.
> No migration without a number from the CTO (ask with QUESTION).

Today the grade lifecycle screen makes a first publication only from a typed "Learner id" (GradeLifecycleWorkspace.tsx, about lines 86 to 100), and
the published list never shows unpublished versions. Build, spec first (the screen's rows in its feature file, then failing tests, then code): the
screen lists approved, not yet published grade versions from the server and publishes the chosen one; no id is typed anywhere on the path.
Portal: MUI only; ids from the server's answers; the read and the entry are gated by the capability the server emits. If the server has no read for
"approved and unpublished", that read is part of this piece: school-scoped with tenant and school predicates, paginated (max 100), DTO and Swagger,
its own pending requirement id (BM-242 paragraph in the rules file), on no release list, no requirement register edit. A publish or money or grade
rule does not change: if one would have to, write `QUESTION:` and do not make it.
Run the whole test folder of every folder you touch, the portal tests and type check, the backend type check, `[36]` `[43]` `[44]`.
Report `docs/evidence/cloud-reports/b1229-grade-first-publish-report.json`. Your final message is one line starting with DONE or PARTIAL.
