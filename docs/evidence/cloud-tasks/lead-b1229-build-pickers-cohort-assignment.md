# b1229 cloud build: remove the typed ids on the cohort and assignment screens (J046 to J048)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. Deliver ONE new branch `feature/cloud-b1229-pickers-cohort-assignment`; push only that branch; open no pull request. Call no MCP tool.
> No migration without a number from the CTO (ask with QUESTION).

The cohort screen asks for a typed "Published calendar version (UUID)" (CohortVersionsPage.tsx:137; the calendar page types "Academic year (UUID)"),
and the assignment screen for typed "Staff member (UUID)" and "Published cohort version (UUID)" (StaffAssignmentsPage.tsx:148-150). Each screen
offers the server's own list to choose from; every id comes from a server answer; MUI only; the read is gated by the capability the server emits and
is admitted for a chain-written grant (school administrator) over the real route. A read that does not exist is part of this piece.

Spec first (rows and acceptance criteria in the feature file, then failing tests, then code). Server changes: school-scoped with tenant and school
predicates, DTO and Swagger, lists paginated (max 100); a NEW operation cites its own pending requirement id (BM-242), on no release list; no
requirement register edit; a money, grade or stored-row rule you would have to change: write `QUESTION:` and do not. Run the whole test folder of
every folder you touch, the type checks and `[36]` `[43]` `[44]`. Report `docs/evidence/cloud-reports/b1229-pickers-cohort-assignment-report.json`. Your final message
is one line starting with DONE or PARTIAL.
