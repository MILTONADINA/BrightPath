# b1229 cloud verdict: recheck-finance-route-tests

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-finance-route-tests-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `824bcf42e1`; otherwise stop and report. Deliver ONE new
> branch `feature/cloud-verify-b1229-recheck-finance-route-tests-824bcf` cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-recheck-finance-route-tests-824bcf-report.json`; push only that branch; open no pull request;
> merge nothing into the base. Call no MCP tool. Give every long command a timeout.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. You did not build this work: try to prove it
wrong. The branch was repaired or joined after its last verdict and nobody has judged this head. Find that verdict (branches `origin/feature/cloud-verify-*`) and the repair brief and report; judge the change since the judged head, check every finding of that verdict is closed, and check the diff `origin/dev...HEAD` for a boundary or permission fault.

One line each in `criteria`, with file and line: no tenant or school boundary can be crossed and no permission or sign-in check is weaker than on
dev; money exact and never charged or recorded twice; admitting cases go over the real route with `access_grants` only (a grant-only admitting case
that waits for staff admission on dev is a follow-up, not a finding); per roadmap item, which of the six points hold. Run the spec tests, the whole
test folders the diff touches, the type check of each changed package and `[36]` `[43]` `[44]`; say for every red whether dev has it.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (HIGH and MEDIUM, each with severity and title), `follow_ups`, `not_done`. A HIGH
finding: commit and push the report at once, then go on. Your final message is one line starting with the verdict.
