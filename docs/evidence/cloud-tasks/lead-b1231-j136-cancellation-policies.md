# b1231 J136 cancellation policies: two-person publication

> CLOUD FORM. Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`; THIS BRIEF WINS.
> Base branch `feature/q-integration-8ac3-20261231` (newest head). Deliver ONE new branch `feature/cloud-b1231-j136-cancellation-policies`; if it is on origin, continue it. No push to dev or main, no pull request,
> no amend, rebase, force-push, stash, restore or reset. The repository is PUBLIC. Report `docs/evidence/cloud-reports/b1231-j136-cancellation-policies-report.json`
> (verdict DONE or PARTIAL, head, per item done or missing with file:line, tests with last lines, questions, owner_decisions_row, ledger_line).

Item: J136 (text in roadmap/roadmap.json if present, else the feature file). Existing code: backend/src/commercial-policies/ (unmounted, binds RefusingCommercialPolicyAuthority).

CTO ruling (PROVISIONAL; mark it so in the spec, and give the owner-decisions row and the ledger line as text in your report, main enters them):
- Holders are two different platform operators: saas.catalog.manage drafts, saas.catalog.approve (another person) publishes. The same person is refused.
  The plan-entitlement functions of the wave l publication mechanism (backend/src/platform/catalogue-publication-write.helper.ts) are the two-person pattern.
- Typed columns for every term that a rule or a screen reads. No JSON column that holds a state, an amount, a currency or an id.
- Tenant scope is derived on the server, never chosen by the caller.
- The controller is mounted once the operator admission replaces RefusingCommercialPolicyAuthority, not before.
- Legal wording is typed by the operator and is a launch check: write none yourself.

DONE: an operator reaches draft and publication from the portal menu, chooses from lists (no typed or pasted id), the real guard chain admits the holder and refuses
a person without it, the drafter as approver, a school user and a support session; reads and writes have release catalogue rows (own operation id, PENDING_REGISTRATION
with a reason, on no release list, line added to PINNED; unmapped baseline lines only removed); tests on the real route cover admit and refuse.
Spec row first, then failing test, then code. Only the tests the spec names.
Migration numbers, if you need them: 20261230000200 20261230000300 (use in order, unused ones are left). The persistence contract and migration RLS checks must show no new finding of yours
(nullable tenant_id and jsonb terms on the two commercial_policy tables are not on dev: fix them). No edit to gates, workflows, baselines (except shrinking), release profile, register or receipts.
