# b1229 cloud re-check: sync-conflict-answers

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-b1229-sync-conflict-answers`, NOT the base the rules file names. `git rev-parse HEAD` must print `cc4e342b21`; otherwise stop and report. Deliver ONE new
> branch `feature/cloud-verify-b1229-sync-conflict-answers-cc4e34` cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-sync-conflict-answers-cc4e34-report.json`; push only that branch; open no pull request;
> merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. You did not build or repair this work: try to
prove the repair wrong. The repair brief is `docs/evidence/cloud-tasks/lead-b1229-repair-sync-conflict-answers.md` on the briefs branch (it names the verdict it repairs); the repair
report is `docs/evidence/cloud-reports/b1229-repair-sync-conflict-answers-report.json` on the base branch. This ONE repair replaces two that failed: read BOTH earlier verdicts (origin/feature/cloud-verify-b1229-sync-base-version-df32cc and origin/feature/cloud-verify-b1229-sync-conflict-id-2-79c9d8) and check every finding of both. CTO design: a conflict answer carries a server row only through that table's own normal read path (same authorizer and projection); a caller the normal read does not admit gets ids and version numbers only; one helper, a census test. Check EVERY syncable table and all four places (conflict read, resolution, POST /sync/intents, POST|PATCH /sync/record/:table) and the table/id conflict read. Judge the reported gaps (security_rounds, students, classes give nobody content; GET /sync/conflicts/grades/:id admits nobody): is each no worse for an entitled caller than dev, or a finding? Admit nobody new.

One line each in `criteria`, with file and line: every finding of the repaired verdict is closed; every claim of the repair report; no tenant or
school boundary can be crossed and no permission or sign-in check is weaker than on dev; admitting cases go over the real route with
`access_grants` only. Run the spec tests and the type check of each changed package.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (HIGH and MEDIUM, each with severity and title), `follow_ups`, `not_done`. A HIGH
finding: commit and push the report at once, then go on. Your final message is one line starting with the verdict.
