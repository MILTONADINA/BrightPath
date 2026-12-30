# b1229 cloud feature build: first-school-money

> CLOUD FORM (CTO, 2026-12-29, order O97: build now; testing, verification and repairs come later). Rules:
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. THIS BRIEF WINS where the rules file, a planner
> note or CLAUDE.md asks for more: no "failing test first", no test suites, no proofs, no gate or section runs, no verdict.
> Base `dev` (current `origin/dev`). Deliver ONE new branch `feature/cloud-b1229-b2-first-school-money`; push only that branch; open no pull request; merge nothing into dev.
> Call no MCP tool. No migration version number of your own: write `QUESTION:` naming how many you need.

BUILD these items:

- **P1-4** (Half-coded): Attendance-commit idempotency
  What is missing: roadmap says 80%: 2026-12-23 08:42 CST ENTRY TAKEN BACK by the independent audit: attendance-commit idempote
- **P1-5** (Half-coded): Invoices from a published fee version + manual settlement, allocation, correction
  What is missing: roadmap says 80%: 2026-12-23 08:47 CST ENTRY TAKEN BACK by the independent audit: a finance approver provisi
- **P1-9** (Half-coded): Payment reversal (F04) and fee-policy draft/publish (F06)
  What is missing: roadmap says 80%: 2026-12-23 08:47 CST ENTRY TAKEN BACK by the independent audit: same fault as item 5: the 
- **P1-7** (Half-coded): Grade publication: draft, submit, approve, publish, correct, withdraw
  What is missing: roadmap says 80%: 2026-12-23 08:49 CST ENTRY TAKEN BACK by the independent audit: grade publication lifecycl

NOTE: These entries were taken back by an audit: read the audit note and build the missing product part; write no proof test.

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

Report `docs/evidence/cloud-reports/b1229-b2-first-school-money-report.json`: `verdict` (DONE or PARTIAL), `built` (item ids), `already_on_branch`
(item, branch, head), `missing` (per item), `not_buildable` (item, reason), `questions`, `owner_questions`.
Your final message is one line starting with DONE or PARTIAL.
