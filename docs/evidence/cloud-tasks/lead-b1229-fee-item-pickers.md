# b1229 cloud build: items 5 and 6 fee item screen offers lists

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `dev` at `663dc5a435`, NOT the base the rules file names. Deliver ONE new branch `feature/cloud-b1229-fee-item-pickers` cut from it; push only that
> branch; open no pull request; merge nothing into any other branch. Commit `docs/evidence/cloud-reports/b1229-fee-item-pickers-report.json` on it.
> If that branch already exists on origin, fetch it, read its report and continue it. Call no MCP tool.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with
> `access_grants` only.

ROADMAP ITEMS this finishes by the six-point bar (rules file): item 5, item 6. In the report say, per item, which of the six points hold.
Fetch first: if `origin/dev` is past `663dc5a435`, use the current head and say which.

Audit 12-29: `FeeItemEditor.tsx:64-73` asks typed School, Academic year, Term and Grade level ids. Offer lists. No reachable screen creates
the academic year for a grant-only administrator: add that way in if the route exists. Fee PUBLISH and the payer fields are held by Mac
agents: leave them.

Do not build what a Mac agent holds: integration 2, 3 and 4, staff admission/authoring/owner routes, second enrolment, class list
(pull request 1008), teacher assignment, platform operator, cohort-derives-class, wave a1, wave c1, wave c2, learner routes school
scope and portal levels, projection follow-ups and approvers panel, fee publish, academic derived rows, portal payer and J046-J048.
If your piece needs a file of theirs, name the line and the change in the report under `join_steps`.
The repository is public: report a weakness by id and file, never with exploit steps.

Report: `verdict` (DONE or PARTIAL), `items`, `spec_map`, `migrations`, `changed_assertions`, `join_steps`, `owner_questions`,
`commits`, `not_done`. Your final message is one line starting with the verdict.
