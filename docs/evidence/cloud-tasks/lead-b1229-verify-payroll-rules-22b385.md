# b1229 cloud re-check: payroll-rules

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-b1229-join-payroll`, NOT the base the rules file names. `git rev-parse HEAD` must print `22b385301a`; otherwise stop and report. Deliver ONE new
> branch `feature/cloud-verify-b1229-payroll-rules-22b385` cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-payroll-rules-22b385-report.json`; push only that branch; open no pull request;
> merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. You did not build or repair this work: try to
prove the repair wrong. The repair brief is `docs/evidence/cloud-tasks/lead-b1229-repair-payroll-period-rules.md` on the briefs branch (it names the verdict it repairs); the repair
report is `docs/evidence/cloud-reports/b1229-join-payroll-report.json` on the base branch. MONEY verifier, whole piece. BM-200: a payroll request names period and scope only; every figure comes from stored approved records; payroll stays OFF until you ACCEPT. Read the earlier verdict origin/feature/cloud-verify-b1229-payroll-period-0e3949. Do not merge dev.

One line each in `criteria`, with file and line: every finding of the repaired verdict is closed; every claim of the repair report; no tenant or
school boundary can be crossed and no permission or sign-in check is weaker than on dev; admitting cases go over the real route with
`access_grants` only. Run the spec tests and the type check of each changed package.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (HIGH and MEDIUM, each with severity and title), `follow_ups`, `not_done`. A HIGH
finding: commit and push the report at once, then go on. Your final message is one line starting with the verdict.
