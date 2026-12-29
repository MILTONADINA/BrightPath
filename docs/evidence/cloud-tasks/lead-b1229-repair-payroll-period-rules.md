# b1229 cloud repair: payroll period and bank return rules (ledger BM-200), money

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> CONTINUE the existing branch `feature/cloud-b1229-join-payroll` (at its current head, which holds an earlier repair of the verdict
> `origin/feature/cloud-verify-b1229-payroll-period-0e3949`): no new branch; push only that branch; no amend, rebase or force; open no pull request.
> Call no MCP tool. Merge current `origin/dev` as a plain merge first and again right before your final line.
>
> ORDER OF WORK: spec rows first, the failing test over the real routes, then code; only the tests the spec names.

CTO rules; where the branch already satisfies one, show the test that proves it, else repair:
a) A stored pay amount belongs to ONE pay period as the pay rule defines it (its frequency). Adjacent or overlapping runs can never each instruct
   the whole amount: a run pays only the share of the periods it covers that no earlier run has paid, and the sum over any set of runs never exceeds
   what the rule owes for the covered time. Test: one month paid through four adjacent weekly runs and through one monthly run gives the same total.
b) A bank return binds to exactly ONE instruction: its signed reference must match that instruction's id, employee and amount. A return already
   applied, or one whose reference names another instruction, is refused with a stable error and changes nothing. Bank files are netted per
   instruction.
Payroll stays OFF (no release list entry, no screen way-in, no profile edit). A change that would alter stored rows or a gate, baseline, workflow
or protected file: say `QUESTION:` and do the rest. Append to the builder report. Your final message is one line starting with DONE or PARTIAL.
