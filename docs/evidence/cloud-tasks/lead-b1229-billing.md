# b1229 cloud build: billing periods and the five provisional money rules, finished onto dev

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `feature/cloud-billing-periods-r2-provisional-fix1-20261222` at `6362bb13da`, NOT the base the rules file names. Deliver ONE new branch `feature/cloud-b1229-billing` cut from it; push only that
> branch; open no pull request; merge nothing into any other branch. Commit `docs/evidence/cloud-reports/b1229-billing-report.json` on it.
> If that branch already exists on origin, fetch it, read its report and continue it. Call no MCP tool.
>
> ORDER OF WORK: spec rows first, the failing test, then code; only the tests the spec names; admitting cases over the real route with
> `access_grants` only.

ROADMAP ITEMS this finishes by the six-point bar (rules file): P8 67, P8 68, J108, J111, J112, J113, J114. In the report say, per item, which of the six points hold.
Fetch first: if `origin/dev` is past `663dc5a435`, use the current head and say which.

This work was already built on 12-22/23 and is NOT on dev. Your job is to finish it onto current dev, not to rebuild it.
1. Merge `origin/dev` into your branch as a plain merge (never rebase). Resolve conflicts keeping both sides' behaviour.
2. Read the branch's reports under `docs/evidence/`, and any verifier report on `origin/feature/cloud-verify-*` for this piece
   (`git ls-remote origin 'refs/heads/feature/cloud-verify-*'`). Repair every finding they leave open that needs no owner act and no Docker.
3. Run the spec tests of the piece and the type check of each package you changed; `[36]` `[43]` `[44]` and both required-check scripts.
4. Where an item still lacks one of the six points after that and the step is product code, build it (spec, failing test, code).

Also merge `origin/feature/cloud-routes-billing-periods-20261222` (the routes) and read its report's `not_done`, and the report
`cloud-verify-auto-billing-periods-r2-provisional` (FIX) on its verifier branch; check which findings fix1 closed. Money is integer minor
units or exact decimal. Then, as far as the rules allow: the legacy table lifecycles for J108 and J111 to J114 and the billing writes.

Do not build what a Mac agent holds: integration 2, 3 and 4, staff admission/authoring/owner routes, second enrolment, class list
(pull request 1008), teacher assignment, platform operator, cohort-derives-class, wave a1, wave c1, wave c2, learner routes school
scope and portal levels, projection follow-ups and approvers panel, fee publish, academic derived rows, portal payer, J046-J048, and the calendar, cohort and staff-assignment pickers and the
academic year create route (inside the reads integration).
If your piece needs a file of theirs, name the line and the change in the report under `join_steps`.
The repository is public: report a weakness by id and file, never with exploit steps.

Report: `verdict` (DONE or PARTIAL), `items`, `spec_map`, `migrations`, `changed_assertions`, `join_steps`, `owner_questions`,
`commits`, `not_done`. Your final message is one line starting with the verdict.
