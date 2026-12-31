# b1231 finish: the founder gets named set-up grants; grade levels by named grant

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1231-signup-delta` (the founding sign-up code lives there). Merge `origin/feature/cloud-b1229-b3-year-grade-grant-answer` (e92d088e3d) into it first. Deliver ONE new branch `feature/cloud-b1231-founder-setup-grants`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-founder-setup-grants-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, the exact list of acts granted and their ids, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## RULING (CTO, PROVISIONAL). Write it into the sign-up feature spec first, then failing tests, then code.
The founding sign-up issues the founder, in the SAME transaction that creates the school, stored named grants for a CLOSED list of set-up acts at exactly that school: grade levels, calendar years and terms, cohorts and sections, staff invitation, reading the set-up lists. Issuer = the platform's sign-up service, recorded as such, with the sign-up as evidence; it is not a self-grant. NOT in the list: anything where the spec asks for two people, publishing, approving, money, permissions of other people, records of learners.
Existing schools: a school whose only administrator holds the role grant but no named set-up grant gets the same list through a one-time, replay-safe back-fill in the migration, only for a live school_administrator grant at that school. No school may be locked out in between.
Tests on the real chain: a new one-person school creates its first grade level from the menu; a second administrator without the grant is refused; the founder cannot publish or approve anything through it; the back-fill run twice grants once and touches no other school.

Also fix the HIGH and MEDIUM findings of docs/evidence/cloud-reports/b1231-verify-year-grade-report.json on origin/feature/cloud-verify-b1231-year-grade, if it is there.
Migration number: 20261230012400 (yours alone). Never change a migration that is on origin/dev; compare names with origin/dev and open lanes before adding.
No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
