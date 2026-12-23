# b86 cloud: the payer is text, so a payment can be recorded on the operator chain (counting money piece; ledger BM-084, PROVISIONAL)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `bda4527579` (if dev moved, use its current head and say which), NOT the base the rules file names. Deliver ONE new
> branch `feature/payer-as-text-20261223`; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/payer-as-text-report.json` on it. Call no MCP tool.

## Why

Recording a payment is impossible on the operator chain: `POST /finance/settlements/manual` requires `payer_ref`, a linked guardian UUID with a
`student_guardians` row (`backend/src/finance/finance-settlements.service.ts:77`; `finance-adjustments-scope.helper.ts:49-57`), and nothing a
stored grant admits can create a guardian or a link. THE OWNER'S RECORDED DECISION is the opposite of the code: `OWNER_DECISIONS_2026-10-07.md:410`:
"the payer is text as written on the settlement ... BrightPath generates no receipts and has no payer links in V1" (also `:470`;
`features/feature-19` about line 174; `feature-18` about line 515: "payer text is data, not identity"). RULING: follow the decision.

## Build, in this order

1. SPEC ROWS first in feature 19: the payer is free text recorded on the settlement, correction and plan agreement; it identifies nobody and
   decides nothing.
2. ADDITIVE migration only, no stored row changes: a nullable payer TEXT column on `ledger_settlements`, `ledger_corrections` and
   `finance_plan_agreements` (migration `20261110124439` about lines 54, 87, 173 define `payer_ref uuid NOT NULL`; those tables are
   append-only): relax NOT NULL on `payer_ref`; a CHECK that exactly one of the two is present; length-bounded text; a restore note; a version
   later than dev's newest migration.
3. THE APPROVAL LIMIT: `finance-approval-policy-gate.helper.ts:56-62` sums corrections by `payer_ref`: free text would let a different spelling
   split the sum: the key becomes the LEARNER the settlement or correction is recorded against (spec row; failing test: two corrections for one
   learner under two payer spellings count as one sum). The report payer filter is UUID-typed: make it accept a text match on the new column,
   tenant AND school predicates unchanged.
4. DTOs: the manual settlement and correction requests accept payer text (validated, trimmed, bounded) in place of the UUID. Keep accepting the
   old UUID form only if a caller on dev sends it: say which you chose.
5. PORTAL (MUI only): `RecordSettlementPage`: payer is a text field; the learner is PICKED from `GET /finance/students/list-for-statements`
   (`BP-STATEMENT-VIEW-001`, which the preparer holds), never typed; the custody holder id is filled in from the session, not typed.

## Proof and rules

Failing REAL-ROUTE tests first, with the REAL guard chain (override no guard, seed no `user_roles` row): a grant-only finance preparer
(`access_grants` rows only) records a payment with payer text and a picked learner, then allocates it; a sibling school, another tenant and an
impersonated session are refused. Money: minor units or exact decimals, no float, Decimal as a string on the wire. No shrink-only list grows.
`node scripts/check-domain-persistence-contract.mjs` must exit 0. The DTO change means `openapi.json` and the clients must be regenerated: LIST
that under `to_regenerate`, do not regenerate (an integration does). Run the type check, your tests and the two check scripts.

The report says the head and, under `verifier_reads_first`, what the verifier should read first, with a bar line per item (six points).
