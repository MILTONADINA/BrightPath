# b86 cloud verification: direct message sender admission, one verdict

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-direct-message-proof-fix4-20261222`, NOT the base the rules file names. Use its current head and report it.
> Deliver ONE new branch `feature/cloud-verify-direct-message-sender-recheck-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-direct-message-sender-recheck-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of who may send and receive a direct message. Judge: a sender with no live, recognised role
row in the tenant is refused before any recipient check (no row, unknown labels only, ended role; against a guardian of another school
and a staff recipient), and the earlier refusals still hold (third member, other tenant, guardian and student rules, revoked
recipient). Run the piece's tests only.

`findings`: only HIGH or CRITICAL, or what crosses a tenant or school boundary or bypasses sign-in or permissions. REQUIRED field
`untested_combinations`: every sender-role and recipient-role combination (including no role, unknown label, ended role, another
school, another tenant, several roles) that no test of the piece covers, as a complete list.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings`, `untested_combinations`, `follow_ups`, `not_done`. Your final
message starts with the verdict line.
