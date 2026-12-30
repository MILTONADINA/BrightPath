# b1229 cloud build (HELD): portal screen for J118 to J120 (routes-admissions)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> HELD until the CTO says "routes-admissions is on dev <sha>". Base `dev`, holding that commit (otherwise stop and report). Deliver ONE new branch
> `feature/cloud-b1229-routes-admissions-screen`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

Build the portal screen for roadmap items J118, J119 and J120 (the operations of the routes-admissions piece; its builder report is
`docs/evidence/cloud-reports/b1229-fix-routes-admissions-report.json`).

- Spec first: the screen's rows and acceptance criteria in its feature file, then the failing tests, then code.
- The menu entry and the screen show ONLY when the server emits the capability for the operation. The id is a new pending id in BM-242 form; no
  requirement register edit; no hand-typed id in the portal: take it from the generated capability list after the OpenAPI export (generators only).
- A way in from the menu; a proof over the real route with the real guard chain and `access_grants` rows only. The items are not entered before the
  screen and that proof exist.

Report `docs/evidence/cloud-reports/b1229-build-routes-admissions-screen-report.json`. Your final message is one line starting with DONE or PARTIAL.
