# b1229 cloud repair: onboarding-state-adoption dev red (ledger BM-239-note3)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. Deliver ONE new branch `fix/bm239-onboarding-standin-20261229`; push only that branch; open no pull request. Call no MCP tool.

On dev, `onboarding/onboarding-state-adoption.http.spec` fails 2 tests (403 "platform account"): the INV-AUTHZ-356 join lock (4f854beac7) meets
the test stand-in of BM-154 (8044e4dd7d), whose `$queryRaw` answers [] to the profile FOR UPDATE read. Reproduce on dev FIRST (if it does not
reproduce or the cause differs, stop and report). Then the test-only cure in `onboarding-state-adoption.spec-helper.ts`: the stand-in answers
that read with the profile row it holds. No assertion changes, no product code. Run the whole onboarding folder and the type check.
Report `docs/evidence/cloud-reports/b1229-devred-onboarding-standin-report.json`; check both commit ids in git history before you write a cause.
Your final message is one line starting with DONE or PARTIAL.
