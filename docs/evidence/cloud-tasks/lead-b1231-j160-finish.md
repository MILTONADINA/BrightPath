# b1231 J160 finish: competency rule versions

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1231-tertiary-routes-j160` (8119e08e08). Deliver ONE new branch `feature/cloud-b1231-j160-finish`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-j160-finish-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

Read docs/evidence/cloud-reports/b1231-verify-j160-report.json on origin/feature/cloud-verify-b1231-j160 and fix all its findings. The two HIGH:
H1. The second person approves an outcome invalidation without seeing what it invalidates (apps/portal/src/pages/tvet/rule-publication/RequestList.tsx about 50).
H2. No real user can draft a competency rule version: the certification rule version list cannot be filled through the product (backend/src/auth/role-grants/school-capability-schools.helper.ts about 31). Name who writes that list and by which screen or signed act, and make it so.
CTO: the paged shape {items, pagination} stays; every reader of GET tertiary/academic-periods/drafts changes with it. A school with only one named approver gets a plain sentence, not a dead button.
No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
WHO WRITES THE LIST: for every list and picker, name in the report who writes the table it reads and by which screen or signed act. No writer means not finished.

## CTO (05:25)
The approver sees BEFORE deciding which results an invalidation voids: the number and the list by name, paged. The certification rule versions get their writer screen in THIS piece (draft, second named approver), otherwise J160 stays open.
