# b1229 cloud build: the single-learner enrolment screen (J001, J002)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. Deliver ONE new branch `feature/cloud-b1229-enrolment-screen`; push only that branch; open no pull request. Call no MCP tool.
> No migration without a number from the CTO (ask with QUESTION).

The server side has `POST /api/v1/enrolment-memberships` (backend/src/enrolment-create/enrolment-create.controller.ts, BP-ENROLMENT-CREATE-001, school
administrator); no portal source calls it. Build the screen and its way in (MUI only). FIRST list in your report every read and write the screen
calls (learner, class or cohort and level choices, the create) and prove each is admitted for a chain-written school administrator grant over the
real route; a read that is admitted by role label only is a gap this piece closes by the stored grant. Every id from a server answer, none typed.
J001 also carries a canonical-store question (attendance, grade cohort and invoicing still read student_enrollments): do NOT move those readers;
report it under `QUESTION:`.

Spec first (rows and acceptance criteria in the feature file, then failing tests, then code). Server changes: school-scoped with tenant and school
predicates, DTO and Swagger, lists paginated (max 100); a NEW operation cites its own pending requirement id (BM-242), on no release list; no
requirement register edit; a money, grade or stored-row rule you would have to change: write `QUESTION:` and do not. Run the whole test folder of
every folder you touch, the type checks and `[36]` `[43]` `[44]`. Report `docs/evidence/cloud-reports/b1229-enrolment-screen-report.json`. Your final message
is one line starting with DONE or PARTIAL.
