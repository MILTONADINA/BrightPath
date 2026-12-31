# b1231 screens: research family activations (J022) and access duty conflicts (J168)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `dev`. Deliver ONE new branch `feature/cloud-b1231-screens-research-duty`; if on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-screens-research-duty-report.json` (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions).

1. J022: the server is on dev (backend/src/university/research-catalogue/, activations routes); no portal screen calls it. Build the screen and menu entry for the approver (feature file FR-028 names who reads the history), with catalogue rows.
2. J168: routes are in backend/src/auth/duty-conflicts/ on origin/feature/cloud-b1229-b3-academic-onto-8g2 (a690f27f42; not on dev). Do not merge that whole branch: bring only what the duty-conflict routes need, keeping file contents identical so lane 1 joins cleanly. Build the screen. If the part cannot be taken alone, report it and finish J022.
Spec row first, then failing test, then code. Only the tests the spec names. Never widen who is admitted beyond the spec: safest default, marked PROVISIONAL, listed in questions. No migration unless unavoidable: then report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts. Before the report: whole-project backend tsc and the portal type check pass. First search origin heads for work on your items and reuse it.

## BEFORE YOU REPORT DONE (CTO): check each yourself, per item, and write the answer in the report
1. Menu entry. 2. Things picked from lists, no typed or pasted id. 3. Route mounted. 4. Admitted by a stored grant. 5. A release catalogue row for EVERY route the screen calls, reads too (own id, pending, on no release list, PINNED line added, unmapped baseline only shrinks). 6. A test through the real guard chain: admit, and refuse without the grant, for another school and for a support session.
