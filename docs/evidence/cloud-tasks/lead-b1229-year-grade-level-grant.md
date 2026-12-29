# b1229 cloud build: item 3, grade level and academic year by stored grant

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `dev` (current head; `76dd5762a5` or later), NOT the base the rules file names. Deliver ONE new branch
> `feature/cloud-b1229-year-grade-level-grant`; push only that branch; open no pull request; merge nothing into any other branch. Report
> `docs/evidence/cloud-reports/b1229-year-grade-level-grant-report.json`. Call no MCP tool.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with
> `access_grants` only.

ROADMAP ITEM 3 (the learner batch). Say which of the six points hold.
A grant-only school administrator needs a grade level and an academic year before a class section can be offered to the roster batch, and has no
grant path for either. Give the existing create and list routes for grade level and academic year a stored-grant admission (membership of the path
or derived school), without weakening the role-label path (its tests stay green). Read `b1229-class-section-create-report.json` on
`origin/feature/cloud-b1229-class-section-create` first. The academic year CREATE ROUTE is also being worked inside the reads integration on the
Mac, and staff admission delta 2 owns `staff-grant-routes.census.ts`: if either is already on dev, use it; if not, do not build a second route or
a second guard mechanism: name the file, line and change under `join_steps`. Screens and pickers are not yours.

Report: `verdict` (DONE or PARTIAL), `items`, `spec_map`, `join_steps`, `owner_questions`, `commits`, `not_done`. Your final message is one line
starting with the verdict.
