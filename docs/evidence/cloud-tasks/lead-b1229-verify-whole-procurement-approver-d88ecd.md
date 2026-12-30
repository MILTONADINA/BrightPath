# b1229 cloud verdict: whole-procurement-approver

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-bind-procurement-approver-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `d88ecd0b52`; otherwise stop and report. Deliver ONE new
> branch `feature/cloud-verify-b1229-whole-procurement-approver-d88ecd` cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-whole-procurement-approver-d88ecd-report.json`; push only that branch; open no pull request;
> merge nothing into the base. Call no MCP tool. Give every long command a timeout.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. You did not build this work: try to prove it
wrong. Judge the WHOLE piece, the diff `origin/dev...HEAD` including the product code this branch is built on that no verifier has judged (the earlier verdict read only the last repair). The builder's and earlier verdicts' reports are under `docs/evidence/` on the branch.

One line each in `criteria`, with file and line: no tenant or school boundary can be crossed and no permission or sign-in check is weaker than on
dev; money exact and never charged or recorded twice; admitting cases go over the real route with `access_grants` only (a grant-only admitting case
that waits for staff admission on dev is a follow-up, not a finding); per roadmap item, which of the six points hold. Run the spec tests, the whole
test folders the diff touches, the type check of each changed package and `[36]` `[43]` `[44]`; say for every red whether dev has it.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (HIGH and MEDIUM, each with severity and title), `follow_ups`, `not_done`. A HIGH
finding: commit and push the report at once, then go on. Your final message is one line starting with the verdict.
