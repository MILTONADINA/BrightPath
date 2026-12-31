# b1231 learner and family entries in the portal menu

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/dev` (d66c5ee934 or later). Deliver ONE new branch `feature/cloud-b1231-own-record-menu`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-own-record-menu-report.json` (verdict DONE or PARTIAL, head, step1 list, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## The fault
In production the portal menu shows only what the server's projection names (GET /me/capabilities, feature 30 and feature 41 FR-009/FR-010, useProjectedNavigation.ts), and it names nothing for a learner or guardian: NO learner or family entry appears (seen with the student Thesis entry of J101).

## Step 1 (about 15 minutes): push this list in your report BEFORE building
Every learner, student, guardian and family screen of the portal on dev and on the open lane branches (origin/feature/q-lane-*), its item (J or P number), and whether the feature spec wants it in the PORTAL at all. Attendance, grades, messages and timetables for families belong to the native app: not built here.

## Step 2 (spec row in feature 30 first, PROVISIONAL; then failing tests; then code)
The server publishes own-record operation ids from the RELATIONSHIP, never from a role label: a live learner identity of that tenant and school for the own record; a live, not held guardian link for that child (the hold of P3-34 removes it at once). Only ids of routes that THEMSELVES check the same relationship on the real chain. The menu binds the entries to those ids.
Tests: a learner sees and opens own entries; a withdrawn learner, a held or ended guardian link, a staff member and another tenant see nothing and get 403.
No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
WHO WRITES THE LIST: for every list and picker, name in the report who writes the table it reads and by which screen or signed act. No writer means not finished.
