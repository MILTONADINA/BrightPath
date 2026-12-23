# b86 cloud verdict, re-issued: school membership for nomination, against the RULED rule (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/approver-school-member-by-grant-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print
> `27179aa635` (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-approver-school-member-r2-20261222`
> cut from that head, holding ONLY `docs/evidence/cloud-verify-approver-school-member-r2-report.json`; push only that branch; open no pull
> request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of permission code. An earlier verdict on this head is
`origin/feature/cloud-verify-approver-school-member-20261222:docs/evidence/cloud-verify-approver-school-member-report.json`: FIX, 0 findings; its
only failing criterion was that a revoked staff grant still counts while a label row remains. THE CTO RULED that label path stays for now (it is
noted for removal and ledgered). The rule to judge against: **a person is a school member for nomination when they hold a live staff role grant
at the school OR an existing label row; nothing else changes.**

Each with its own line in `criteria`, with file and line:
1. That rule holds, everywhere membership is decided for nomination; nothing else changed. The other criteria of the earlier report that HELD
   need only a line saying they still do (same head).
2. ONE MORE LOOK: after a staff grant is revoked (and also ended by date) and NO label row exists, EVERY nomination reader refuses that person:
   name each reader and how you showed it (run the piece's tests; add a throwaway case in the working tree if a reader has none, then restore).
Record the label-path residue under `ledger_notes`, NOT as a failing criterion.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `ledger_notes`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a
sign-in or permission bypass), `follow_ups`, `not_done`. Your final message starts with the verdict line.
