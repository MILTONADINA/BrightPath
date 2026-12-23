# b86 cloud re-check: platform operator authority, pull request 976 (the widest change in flight; wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-platform-operator-authority-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print
> `52c5d52da6` (short form); otherwise stop and report. The head judged before is `5af8566447`: judge the three commits after it.
> Deliver ONE new branch `feature/cloud-verify-operator-authority-recheck-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-operator-authority-recheck-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. The rule: **a platform label counts only as a GLOBAL row (no tenant, no
school); a tenant-side `platform_admin` row gives nothing.** Each with its own line in `criteria`, with file and line:

1. `e7640776fb`, the only product change: adds `auth/platform-operator-authority.helper` and `auth/app-roles` to `TCB_MODULES`: confirm the
   closure check, and that no committed TCB digest pin goes stale.
2. `63a415c5aa`: fixtures only: confirm no assertion changed.
3. `52c5d52da6`, CHANGED EXPECTATIONS, seven named in the builder's note (`roles-guard-registered-code` "tenant platform_admin row is not
   admin"; `roles-permissions` two cases; `credit-note-apply`; finance "DENIES tenant-side roles"; HOD "true when the user carries a
   platform_admin role": the asserted lookup now names `tenant_id` null and `organization_id` null; `queue-status` with a new case "a platform
   label on a school account gives no queue view"). For EACH: does the new expectation express the rule; is any refusal weaker than before?
4. Finance "stamps the payment with the tenant BILLED on the invoice": its fixture now needs a tenant-less caller for the authority read: is
   the behaviour under test unchanged?
5. One passing test the builder left alone claims the opposite of the rule (`roles-permissions` "still allows platform_admin when it is a
   tenant-global row in scope": its double ignores the query): must it be rewritten before merge? Answer in `stale_test_ruling`.
6. Rerun the seven changed files and ten others of your choice in auth, finance and communication; type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `stale_test_ruling`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on.
Your final message starts with the verdict line.
