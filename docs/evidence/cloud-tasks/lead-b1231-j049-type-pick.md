# b1231 J049: the institution owner picks the institution type

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> CONTINUE `feature/cloud-b1229-b3-schema-variant-screens` (head eb9f74e081) with new commits only. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-j049-type-pick-report.json` (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions).

Read docs/evidence/cloud-reports/b1231-schema-variant-finish-report.json on the branch. Merge current origin/dev and 813493518a. Only these steps:
1. The owner of the institution picks the type from feature 62's taxonomy (the only vocabulary), two steps (choose, then confirm) with a reason. Operator provisioning
   writes no institution_taxonomy_versions row, so this is the way one is written. The old value "school" counts as not classified; nothing is guessed or converted by a migration.
2. The level-structure screen's view query no longer depends on GET /settings/locale-policy.
The school subject list stays held. No new holder or role.

Spec row first, then failing test, then code. Only the tests the spec names. A migration only if unavoidable and only with number 20261230005100.
No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts.

## BEFORE YOU REPORT DONE (CTO): check each yourself and write the answer in the report
1. Menu entry. 2. Picked from a list. 3. Route mounted. 4. Admitted by the recorded owner or stored grant. 5. A release catalogue row for EVERY route the screen calls, reads too
(pending, on no release list, PINNED line added, unmapped baseline only shrinks). 6. Real guard chain test: admit; refuse without it, other school, support session.
7. Whole-project backend `npx tsc --noEmit -p tsconfig.json` and portal type check pass on the final commit.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
