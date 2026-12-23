# b86 cloud: two-minute look, comment-only commit on the catalogue addendum (RULE 1 on three list entries; wanted first)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-catalogue-addendum-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print
> `b5d1c2e136` (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-catalogue-addendum-comments-20261222` cut from
> that head, holding ONLY `docs/evidence/cloud-verify-catalogue-addendum-comments-report.json`; push only that branch; open no pull request; merge
> nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Judge ONLY `git diff da5f9caf5b..b5d1c2e136` (another session judges `da5f9caf5b`): ONE commit, said to
be comment lines only, in two files (`school-capability.catalogue.ts`, `school-capability.sole-writer.spec.ts`): it gives the retired-id list and the
two new expected-writer entries their reason, ledger row, review file (`merge-receipts/verifier-catalogue-addendum-da5f9caf5b.json`) and the words
"supervisor ruling 2026-12-23, owner confirms before main".
1. The diff is comments only: prove it (for example compare the files with comments stripped).
2. RULE 1, `SAFE` or `NOT SAFE` for each of the three list entries (`rule1_review`): is each entry's stated reason true of the code it covers
   (read the retired-id list and the two writers), and is the list closed (a new writer still fails the sole-writer spec)? Run that spec.

Report `verdict` (ACCEPT or FIX), `head`, `rule1_review`, `criteria`, `findings`, `follow_ups`, `not_done`. Your final message is one line: the
verdict and SAFE or NOT SAFE per entry.
