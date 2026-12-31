# b1231 sign-up: the missing code steps (P8-60 P8-61)

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> CONTINUE `feature/cloud-b1231-signup-running` (head 5d62e913cebb39b9bce38295321fdb04bde43823) with new commits only. No push to dev or main, no pull request, no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC.
> Report `docs/evidence/cloud-reports/b1231-signup-finish-report.json` (verdict DONE or PARTIAL, head, done or missing with file:line, tests with last lines, questions).

Money and sign-up code. Read docs/evidence/cloud-reports/b1231-signup-running-report.json on the branch. Only these steps:
1. P8-60: an operator portal screen to draft and approve (two different operators) the price list and trial terms, on the mounted operator routes; no typed ids.
2. P8-60: one test that publishes over HTTP and then signs up against the published version.
3. P8-61: the signing-up person sees the published price before the school exists (rate limited; anonymous only if the spec says so).
Not yours: release mounting, real e-mail, payment provider, export grant (OWNER-EXPORT-001), bot challenge, concurrency run. Spec row first, then failing test on the real route (admit; refuse without grant, other school, support session), then code. Only the tests the spec names. New operation: own id, PENDING_REGISTRATION with a reason, on no release list, line added to PINNED. Safest default for any doubt, marked PROVISIONAL and listed in questions. No migration unless unavoidable: then report `migration_numbers_needed`. No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts. Before the report: whole-project backend tsc (`npx tsc --noEmit -p tsconfig.json` in backend) and the portal type check pass.
