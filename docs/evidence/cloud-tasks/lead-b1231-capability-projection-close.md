# b1231 close the capability projection piece (communication screens by named grant)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> CONTINUE the branch `feature/cloud-b1229-b3-capability-projection-read` (head e60de5f4d4 or later; the report to read is still the b1229 one) with new commits only. No push to dev or main, no pull request,
> no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC. Report `docs/evidence/cloud-reports/b1231-capability-projection-close-report.json`
> (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).

One small round:
1. Read the branch's report (docs/evidence/cloud-reports/b1229-capability-projection-read-report.json).
2. Merge commit f52c2315db (head of origin/feature/build-menu-named-ids-20261230, MENU-READY); the red tests of the report end with it. Regenerate generated files with their generators only.
3. CTO rulings (PROVISIONAL, record in features/feature-09-communication-moderation.md): the moderation screen and its menu entry are admitted by the operation that opens
   the case list, communication.moderation.triage; a holder of moderation.view only opens a single case he is sent to (no list, no menu entry). The emergency menu entry shows
   for a holder of ANY emergency grant. communication.outbox.read stays closed: do not open the dispatch status screen.
Test first for the changed admission, then code; rerun only the tests the report names and those of FR-024a. No new holder, role or route beyond the rulings.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
