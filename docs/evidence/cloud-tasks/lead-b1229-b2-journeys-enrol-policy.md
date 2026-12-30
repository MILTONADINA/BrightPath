# b1229 cloud feature build: journeys-enrol-policy

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-journeys-enrol-policy`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **J003** (Half-coded): Wire governed enrolment prerequisite authorization
  What is missing: a round is running now; then wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The prerequisite authorization handler has no portal binding found by route/name search (backend/src/enrolment-create/enrolment-prerequisite.controller.ts:33).
- **J004** (Half-coded): Connect school academic policy draft and sign to the grade journey
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): Draft/sign handlers exist with school capability, but the portal has no academic-publication/policy binding; the catalogue explicitly defers admission pending the two-store decision (backend/src/academic-publication/academic-publication-policy.controller.ts:67, :83; backend/src/release-catalogue/release-catalogue.entries.ts:3566).
- **J008** (Half-coded): Resolve deferred mean-score and transcript-request product scope
  What is missing: wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): Mean-score/transcript wrappers call absent paths and deliberately render empty/coming-soon states (apps/portal/src/lib/api/grades/reports.ts:24, :154).
- **J045** (Half-coded): Trace portal reachability for AttendanceCommitReadController_committed
  What is missing: a round is running now; then wiring, catalogue entry, generated clients and the criteria-to-test map
  Audit note (unreviewed): The generated name has zero portal references but wrappers can call GET /api/v1/attendance/configured-sessions/{id}/commit; absence of a screen is not established (backend/src/release-catalogue/release-catalogue.entries.ts:4630).

HOW. For each item: read origin/dev and the pushed branches first; if a branch already builds it, do not build a second one: record branch and
head and go on. Continue from a partial branch by a plain merge. Write the code, make the type check pass (backend `tsc --noEmit`; the portal or
package you touched too), commit and push after EACH item, take the next one. An item's feature-spec line may be added where none exists; decide
open product points by the specification and BLUEPRINT.md and mark them PROVISIONAL.

THE CODE STILL HAS ITS PROTECTIONS: real guards on every route; admission by a stored grant (a role name grants nothing; an unbound source
refuses); every query carries the tenant predicate and the school or resource predicate; validated DTOs; lists paginated; a NEW operation cites
its own pending requirement id (BM-242 paragraph of the rules file), catalogue entry disabled, on no release list. No requirement register,
release profile, enabled-screens or receipt edit; no gate, baseline, workflow or protected file edit; no `as any`. A change to a money rule or to
existing stored rows: do not make it, write `QUESTION:`. The repository is public: no secret or personal data; never read .env or settings files.
An item that cannot be built (signature, device, hosted service, legal answer): record it with the reason.

Report `docs/evidence/cloud-reports/b1229-b2-journeys-enrol-policy-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.
