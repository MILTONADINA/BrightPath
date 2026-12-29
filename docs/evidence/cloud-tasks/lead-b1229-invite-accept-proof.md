# b1229 cloud build: P1 item 2: one route test admitting invitation acceptance

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `dev` at `663dc5a435`, NOT the base the rules file names. Deliver ONE new branch `feature/cloud-b1229-invite-accept-proof` cut from it; push only that
> branch; open no pull request; merge nothing into any other branch. Commit `docs/evidence/cloud-reports/b1229-invite-accept-proof-report.json` on it.
> If that branch already exists on origin, fetch it, read its report and continue it. Call no MCP tool.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with
> `access_grants` only.

ROADMAP ITEMS this finishes by the six-point bar (rules file): P1 item 2 (it lacks only this). In the report say, per item, which of the six points hold.
Fetch first: if `origin/dev` is past `663dc5a435`, use the current head and say which.

SMALL, TEST ONLY. One HTTP route test (jest) over the real route and guard chain, admitting with `access_grants` only, for invitation
ACCEPTANCE: `setup/complete` and `invitations/accept`. Only `SupabaseGuard` is stubbed, to supply the session. No product change: if the
test shows a fault, commit the failing test and the report naming the fault, and stop.

Do not build what a Mac agent holds: integration 2, 3 and 4, staff admission/authoring/owner routes, second enrolment, class list
(pull request 1008), teacher assignment, platform operator, cohort-derives-class, wave a1, wave c1, wave c2, learner routes school
scope and portal levels, projection follow-ups and approvers panel, fee publish, academic derived rows, portal payer, J046-J048, and the calendar, cohort and staff-assignment pickers and the
academic year create route (inside the reads integration).
If your piece needs a file of theirs, name the line and the change in the report under `join_steps`.
The repository is public: report a weakness by id and file, never with exploit steps.

Report: `verdict` (DONE or PARTIAL), `items`, `spec_map`, `migrations`, `changed_assertions`, `join_steps`, `owner_questions`,
`commits`, `not_done`. Your final message is one line starting with the verdict.
