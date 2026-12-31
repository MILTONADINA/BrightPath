# b1231 recruitment, whole for a real user (P5-40)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/q-lane-2-finish-20261231` (0b29a222b1). Merge `origin/dev` (d66c5ee934 or later) into it first: keep dev's rows, no route or operation id twice; dev already has the two comm migrations as 20261230013000 and 20261230013100, so the branch's own copies (20261229232400 and 232500) are DELETED in the merge and references follow dev's names. Deliver ONE new branch `feature/cloud-b1231-recruitment`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-recruitment-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## The piece (CTO). Spec rows of P5-40 and failing tests first.
Read docs/evidence/cloud-reports/b1231-verify-lane-2-finish-report.json on origin/feature/cloud-verify-b1231-lane-2-finish: today no requisition can be published and no application created through the product.
1. Recruitment policy drafted and published by TWO people, from a screen.
2. Requisition with department, position, staff and approvers chosen by NAME (no typed ids: RequisitionEditorForm.tsx about 60).
3. Publishing the requisition.
4. Application intake ENTERED BY HR for the applicant. A public application form is NOT in this piece (a new public door with personal data needs its own spec, rate limit and consent text).
5. Shortlist, decision, offer, as far as the P5-40 feature rows go.
Applicant data only for the named recruitment grant of that school, with the retention rule the spec gives. Every list names its writer. Real-chain tests admit and refuse, including a holder at one school against another school's requisition, application and offer by id.
No further migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.
WHO WRITES THE LIST: for every list and picker, name in the report who writes the table it reads and by which screen or signed act. No writer means not finished.
