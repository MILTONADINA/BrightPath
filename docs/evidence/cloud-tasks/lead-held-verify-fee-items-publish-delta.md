# b86 cloud MONEY verdict: fee publish from items, the delta (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-fee-items-publish-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `526a45680d` (short
> form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-fee-items-publish-delta-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-fee-items-publish-delta-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Judge `git diff 3383a3f235..526a45680d`. Files: `finance-collection/obligations/finance-obligation-issue.helper.ts`;
`finance/fee-policy-items.helper.ts`; `fee-items-publish.FR-015a.route.repo-contract.test.ts`; `features/feature-19-finance-collection.md` (rows
FR-015.a and FR-019.a, PROVISIONAL). THE CTO'S RULINGS (BM-132): A: `existing_obligation` matches ANY version of the policy for that learner and
term, so a learner billed from v1 is never billed again from v2; it runs under the tenant finance writer lock. Real routes: v1 billed, a late
learner enrolled, v2 published, a run over the class: 1 issued (the late learner, from v2), the billed learner refused; a replay writes nothing;
another term and another policy still bill; before the fix it issued 2. B: draft create, draft edit and publish refuse items of two different terms:
400 `FINANCE.FEE_POLICY.AMBIGUOUS`, the message names the two term labels and no ids; before: 201. Builder's mutants: restoring the exact-version
match turns A red; raising the term limit turns B red. Route file 13 of 13; FR-019 11; resume 6; proof 21; audit atomicity 30; FR-016 10.

Each with its own line in `criteria`, with file and line: is the any-version match bounded to the SAME policy, learner and term (not wider: another
policy with the same fee must still bill; not narrower); is the check inside the same transaction and lock as the write (two batches cannot both
pass); what happens to a learner billed from v1 who withdrew and re-enrolled; the refusal carries no other learner's data.
LEDGERED, not in this delta, RATE them in `ledger_ratings`: the legacy bulk invoice route keys its duplicate check on learner, term, DUE DATE and fee
set, so a second call with another due date bills again (label-gated and unmapped in the release catalogue); a batch refuses a learner the bulk
route billed but not the reverse; a year-wide charge and a term charge of one policy count as different terms, so both bill.
Mutants, one command each, restore: the any-version match, the term limit.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `ledger_ratings`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. Your final message is one line starting with the verdict.
