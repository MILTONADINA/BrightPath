# b1231 bulk notice: check at sending, counts to the approver (J064 J074)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1231-dispatch-consent-finish` (d776b8acc3). Deliver ONE new branch `feature/cloud-b1231-consent-at-sending`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-consent-at-sending-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

## RULING (CTO, PROVISIONAL). Spec rows in feature 09 and failing tests first, on the real chain.
1. The check AT SENDING, for every recipient and every retry, against the state at that moment: somebody who opts out, is blocked or withdraws consent between approval and sending gets nothing; the message to them ends as "not sent, consent", not as a retry.
2. The approver sees BEFORE approving how many are left out, as a number per kind of reason, never a name with its reason; if the group is under 5, only the total. The screen shows it.
Safeguarding and legally required notices follow the existing feature 09 rule for messages that need no consent; invent no new exception.
Also fix the findings of docs/evidence/cloud-reports/b1231-verify-consent-finish-report.json on origin/feature/cloud-verify-b1231-consent-finish (all HIGH and MEDIUM).
No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register, enabled-screens list or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

## CTO (added 04:55)
Refused or withdrawn Communication consent for a child means that guardian gets no class notice about that child, at approval AND at sending; with several children in the class only the refused child's link drops out.
