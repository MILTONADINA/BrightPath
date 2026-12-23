# b86 cloud re-check: the cursor helper after the truncation repair (BM-062)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/keyset-cursor-scope-r2-20261223`, NOT the base the rules file names. Use its current head and report it. Deliver ONE new
> branch `feature/cloud-verify-keyset-cursor-scope-r2-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-keyset-cursor-scope-r2-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Judge `git diff 1f956f0bbb..HEAD` against F1 of
`origin/feature/cloud-verify-keyset-cursor-scope-20261222:docs/evidence/cloud-verify-keyset-cursor-scope-report.json`: (1) no shape of `where`
(state filters at any depth, `NOT`, `OR`, relation filters) turns a next page into an empty complete page; try callers, not only the helper;
(2) what the lookup drops never drops an ownership term: a foreign or sibling-school cursor still behaves like an unknown one; (3) run the
piece's tests; one mutation, restore; (4) the CTO requires the test to carry the three exclusions on the real messages list and each of
the seven reachable routes by name (`GET /assessments`, `GET /enrollments/batches/options`, `GET /finance/students/list-for-statements`, `GET /messages/conversations`, `GET /notifications`, `GET /onboarding/state`, `GET /onboarding/status`): check each and say which the helper does not close. Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or
school boundary, a sign-in or permission bypass, or a list cut short and presented as complete), `follow_ups`, `not_done`. Your final message
starts with the verdict line.
