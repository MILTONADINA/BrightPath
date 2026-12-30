# b1229 cloud re-check: devred-checkers

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/bm239-checker-reds-20261229`, NOT the base the rules file names. `git rev-parse HEAD` must print `d7212bee72`; otherwise stop and report. Deliver ONE new
> branch `feature/cloud-verify-b1229-devred-checkers-d7212b` cut from that head, holding ONLY `docs/evidence/cloud-verify-b1229-devred-checkers-d7212b-report.json`; push only that branch; open no pull request;
> merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of money, sign-in, permission and tenant-scope behaviour. You did not build or repair this work: try to
prove the repair wrong. The repair brief is `docs/evidence/cloud-tasks/lead-b1229-devred-bm239-checker-reds.md` on the briefs branch (it names the verdict it repairs); the repair
report is `docs/evidence/cloud-reports/b1229-devred-bm239-checker-reds-report.json` on the base branch. This repairs checker reds dev carries (ledger BM-239b), built on the pull request 1092 branch. No allowlist, baseline or gate may be weakened; judge the gate-pin edit in commit 155cd7afe5 explicitly.

One line each in `criteria`, with file and line: every finding of the repaired verdict is closed; every claim of the repair report; no tenant or
school boundary can be crossed and no permission or sign-in check is weaker than on dev; admitting cases go over the real route with
`access_grants` only. Run the spec tests and the type check of each changed package.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (HIGH and MEDIUM, each with severity and title), `follow_ups`, `not_done`. A HIGH
finding: commit and push the report at once, then go on. Your final message is one line starting with the verdict.

## CTO ruling on commit 155cd7afe5 (a gate script's pin): ALLOWED as its own commit, if each condition holds

State each one separately in `criteria`; any that fails means FIX.
1. The triage file keeps the same identities, classes and rationales and the same number of rows; only the line numbers inside the three
   citations change.
2. Each of the three new line numbers is the line that holds the SAME query with the SAME predicate on this head (open each file at that line);
   no predicate changed, no row added, removed or reclassified.
3. The digest is the output of the check's own parser (`parseBlindspotTriage`), not typed by hand: recompute it.
4. The comment beside the pin names ledger BM-239, your report file, and the words "supervisor ruling 2026-12-23, owner confirms before main"
   (rule 1 form, as the BM-217 comment does on dev). If any of the three is missing, say so: it is fixed by one small commit and a re-check.
