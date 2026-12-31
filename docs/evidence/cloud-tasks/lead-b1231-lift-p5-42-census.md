# b1231 P5-42 lift: the two censuses green

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS. Defaults: `...:docs/evidence/cloud-tasks/defaults-cloud-1231.md`. NEVER stop to ask.
> Base `origin/feature/cloud-b1231-lift-p5-42` (7759704e60); merge newest `origin/dev`. Deliver ONE new branch `feature/cloud-b1231-lift-p5-42-census`; if it is on origin, continue it. Lift onto newest dev only your own files. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-lift-p5-42-census-report.json` (verdict DONE or PARTIAL, head, `hand_written_lines`, done or missing with file:line, tests with last lines, PROVISIONAL points).
> Never merge a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## Apply default(s) general (c) and 7
> School = the record's own school, derived by the server.
1. FR-003 bounds census: @Max on LmsAccessDecisionDto.baseVersion, LmsGuardianTargetDto.publicationVersion, LmsEvidenceWriteDto.baseVersion, LmsGovernancePublishDto.baseVersion, GovernedDraftDto.baseVersion (take dev's usual bound for versions).
2. FR-004 authority-field census: LmsGuardianReadQueryDto.schoolId, LmsGovernancePublishDto.schoolId, LmsSchoolQueryDto.schoolId: derive the school from the record or from the caller's stored grants and drop the field. Where neither can give it, keep refusing without a grant at that school, leave the census red for that field and report it.
Report every line you write by hand in `hand_written_lines` (a delta check covers them). Do nothing else.
If the code already does this, say so with file:line and add only the missing test. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts. No migration unless unavoidable (report it).

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
WHO WRITES THE LIST: for every list and picker, name in the report who writes the table it reads and by which screen or signed act. No writer means not finished.
