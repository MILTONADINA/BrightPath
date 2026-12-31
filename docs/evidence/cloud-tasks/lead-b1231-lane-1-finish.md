# b1231 lane 1 finish: the verdict's two HIGH

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-lane-1-academic-20261231` (244ee5910b). Deliver ONE new branch `feature/q-lane-1-finish-20261231`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-lane-1-finish-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

Read docs/evidence/cloud-reports/b1231-verify-lane-1-report.json on origin/feature/cloud-verify-b1231-lane-1. Only:
H1. backend/src/release-catalogue/release-list-cites-registered-rows.repo-contract.test.ts does not compile (stray braces about lines 343 and 615, from merge 4c46dcec90): remove them and the duplicated pair of pending rows; run the suite; fix what it then reports without weakening it.
H2. Qualification records ignore the school that owns a programme (backend/src/university/qualifications/qualification-lookups.service.ts about 44, qualification-scope.helper.ts about 53): add the school predicate (academic_departments: departmentInSchool(scope)) to both reads, with a sibling-school refusal test.
Fix any MEDIUM of the report too.
TOUCH NO thesis file and NOT feature 77 (J101 is being built on the Mac on 244ee5910b).
NOT yours (built on the Mac): the rest of J101 (DVC dashboard, dvc/thesis, dvc/stats, dvc/pending/thesis) and the record screens J087 J095 J096 J098 J099 J107 J117.
No migration unless unavoidable (report it). No edit to gates, workflows, baselines (except shrinking), release profile, requirement register or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
