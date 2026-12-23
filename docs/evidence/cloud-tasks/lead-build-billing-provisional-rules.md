# b86 cloud build: billing periods, five provisional money rules (J108 J111 J112 J113 J114)

> CLOUD FORM (CTO, supervisor order of 2026-12-23 01:50). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-billing-periods-r2-fix2-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `d366ff9af35dee758c8ccda38d7aa4c1d64f6ad9`; otherwise stop and
> report. Deliver ONE new branch `feature/cloud-billing-periods-r2-provisional-20261222` cut from that head; push only that branch; open no pull request; merge
> nothing. Commit `docs/evidence/cloud-billing-provisional-rules-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

The supervisor ruled these five rules as PROVISIONAL defaults. Write EACH into the owning feature spec
(`features/feature-93-workflow-account-release-recovery.md`, or the file that owns the clause) with the exact words
`PROVISIONAL: awaiting the owner (supervisor ruling 2026-12-23)`, then build it: spec, failing test, code, test.

1. A term-billed school whose trial ends inside a term is billed for the rest of that term, pro rata by days.
2. Preparing an early payment locks the learner count and price only when it is paid.
3. Each school of a tenant is billed on its own period.
4. The paid-until date never moves back.
5. A lapsed trial school that pays the current period regains access at once.

The open findings these close: `git show origin/feature/cloud-verify-auto-billing-periods-r2-fix2-20261222:docs/evidence/cloud-verify-auto-billing-periods-r2-fix2-report.json`.
Money is exact decimal or integer minor units, never float; state the rounding rule you use for pro rata and write it in the
spec as part of rule 1. Every query carries tenant and school predicates. An existing migration file is never edited.
If a rule needs a change to stored rows beyond an additive migration, stop that rule and say so.
`backend/src/subscriptions/lifecycle/saas-collection.service.ts` is in your lane for rule 4.

## Lane

- `backend/src/platform-billing/**`
- `backend/src/subscriptions/lifecycle/saas-collection*`

`backend/src/platform-billing/**`, `backend/src/subscriptions/lifecycle/saas-collection*`, the owning feature file, new
migrations, your report. List under `owner_decisions` the five rules as open for the owner.

## Report

Commit the report: verdict, `spec_map`, `rounding_rule`, `owner_decisions`, `migrations`, `changed_assertions`, `commits`,
`not_done`.

## Update (CTO 2026-12-23 02:11)

The five rules are NOT provisional any more. Mark each in the spec "decided by the CTO under the owner's delegation of 2026-12-23" instead of the PROVISIONAL words.
