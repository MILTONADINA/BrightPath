# b1231 bulk notice finish: approval honours consent

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1229-b3-unavailable-dispatch-consent` (5fec9ddcc5). Deliver ONE new branch `feature/cloud-b1231-dispatch-consent-finish`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-dispatch-consent-finish-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

Read docs/evidence/cloud-reports/b1231-verify-dispatch-consent-report.json on origin/feature/cloud-verify-b1231-dispatch-consent. HIGH: approving a bulk notice ignores consent, opt-out, preference and block (backend/src/communication/bulk-notice/bulk-notice-decide.helper.ts about 51-80, bulk-notice-audience.helper.ts about 44-61). At approval, in the same transaction, drop opted-out, blocked and consent-withdrawn guardians per learner and school by REUSING the dispatch audience rules (communication/outbox/comm-dispatch-audience.helper.ts), record the excluded count, and add a route test with an opted-out guardian. Fix any MEDIUM of the report too. PROVISIONAL: an owner ruling that a notice type ignores opt-out would be named in the spec; if the spec says so, the spec wins.
No migration unless unavoidable: report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

## CTO rule (PROVISIONAL, added 04:25)
Bulk approval checks consent, opt-out, preference and block per recipient AT APPROVAL and AGAIN AT SENDING. The approver sees how many are left out and why (counts per reason), never the reason of a single person.
