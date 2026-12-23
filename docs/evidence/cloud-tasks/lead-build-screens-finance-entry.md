# b86 cloud: the way in for J076 and J080 (payment status and invoice report)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-screens-finance-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `169511c74d`
> (short form); otherwise stop and report. Then `git merge --no-edit origin/dev` (keep both sides on a conflict; regenerate a generated file
> by its generator). Deliver ONE new branch `feature/cloud-screens-finance-entry-20261222`; push only that branch; open no pull request;
> merge nothing into dev. Commit `docs/evidence/cloud-screens-finance-entry-report.json` on it. Call no MCP tool.

## Task

The earlier piece connected J076 (`/finance/payments/:paymentId`) and J080 (`/finance/invoices/:invoiceId/report`) but no screen links a
grant-only person to either: they need a hand-typed address, so bar point 5 fails. Read its report:
`docs/evidence/cloud-screens-finance-report.json`.

Give them a way in that the product shows the person: a menu or sidebar entry, gated on the `BP-*` id the real `GET /me/capabilities`
emits (`BP-STATEMENT-VIEW-001`), to a list that a grant-only holder can really read (a school-scoped, keyset-paged read admitted by
`SchoolCapabilityGuard` from the role-grant store; reuse an existing read if one already admits a grant holder), whose rows link to the
payment status and the invoice report. MUI only. Money read: tenant AND school predicates on every query, exact amounts as strings, no
new write. Failing tests first: the route refuses a sibling school, another tenant, no grant and a label-only person; the entry shows only
with the capability; a failed read is shown as a failure, never as an empty list.

## THE BAR: SIX POINTS (all six, or the item is not finished)

1. A test through the REAL route or the routed screen. 2. The backend binding admits a STORED holder in real wiring. 3. Every id a screen
asks for is a `BP-*` id the real projection emits. 4. The admitting record is written by a designed chain through product routes. 5. A way
in that the product shows. 6. The record the screen needs can be produced through the product by someone on the same chain: say plainly
whether an invoice and a payment can be produced that way today.

## Delivery

Run your tests, the type checks of what you touched and the two check scripts. No release profile, receipt or register file. If you add a
route, end with `FOR VERDICT <head>`. The report has per item a `bar` line: `Finished-by-this` or the ONE thing it lacks.
