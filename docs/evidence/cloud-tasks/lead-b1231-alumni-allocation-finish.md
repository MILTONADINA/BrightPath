# b1231 alumni allocation finish: a user can allocate

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base `origin/feature/cloud-b1231-alumni-allocation-entry` (c9ce46aafe). Deliver ONE new branch `feature/cloud-b1231-alumni-allocation-finish`; if it is on origin, continue it. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-alumni-allocation-finish-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).
> Never merge, base on or cherry-pick a head that contains 012b1416b8, 2b1a9d22df, a432f79de9 or fd6f990fd5. `gitleaks git --log-opts=origin/dev..HEAD` exits 0 before a push.

Money code. Read docs/evidence/cloud-reports/b1231-alumni-allocation-entry-report.json.
1. Bind the stored grant in the real wiring.
2. apps/portal/src/pages/alumni/capabilities.ts (about line 26) returns an empty set: fill it from the capability answer of the server (GET /me/capabilities), never a hard-coded set. The release flag alumni.fundalloc.enabled stays off for release only.
3. Fix the HIGH and MEDIUM findings of docs/evidence/cloud-reports/b1231-verify-alumni-allocation-report.json on origin/feature/cloud-verify-b1231-alumni-allocation.
No migration unless unavoidable: then report `migration_numbers_needed`. Spec row first, then failing test, then code. Only the tests the spec names. No edit to gates, workflows, baselines (except shrinking), release profile, requirement register or receipts.

## SELF-CHECK BEFORE YOU REPORT DONE (CTO; answer every point, per item, in the report)
1. Menu entry for every screen. 2. Things are picked from lists: no typed or pasted id. 3. The route is mounted. 4. Admitted by a stored grant (or the recorded owner the spec names).
5. A release catalogue row for EVERY route the screen calls, reads too (own pending id, on no release list, PINNED line added, unmapped baseline only shrinks).
6. A test through the real guard chain: it admits, and it refuses without the grant, for another school and for a support session.
7. Whole-project `npx tsc --noEmit -p tsconfig.json` (backend) and the portal type check pass on the final commit.
8. No made-up value that looks like a key, token or secret: write `'x'.repeat(40)`.
Prefer finishing WHOLE items over touching many.

## VERDICT FIX on the entry (report on origin/feature/cloud-verify-b1231-alumni-allocation, 76e520374b): three HIGH, all yours
H1. A positive correction adds money to a CLOSED restricted fund (backend/src/finance/restricted-fund-allocation.helper.ts correctFundAllocation never reads restricted_funds). Refuse it, with a test.
H2. The FR-007 catalogue pin is red (release-catalogue-fr-007.spec.ts PINNED); 24 of the missing ids come from this diff.
H3. The restricted fund lifecycle routes (draft, edit, second-person approve, close, list, read) have no test. Add real-chain admit and refuse tests, including own-draft approval refused.

## CTO rule (PROVISIONAL, added 04:25)
A closed or restricted fund takes no positive correction at all. A needed one reopens the fund with two people first.
