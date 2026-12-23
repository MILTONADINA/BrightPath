# b86 cloud: connect J118, J119, J120 (admissions)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` (`8dfddb4aa0`; if dev moved, use its current head and say which), NOT the base the rules file names.
> Then `git merge --no-edit origin/feature/cloud-routes-admissions-20261222` (head `4de4d05d8f`). Resolve a conflict keeping both sides' intent; a generated file is rebuilt by
> its generator, never hand-edited. If a conflict in permission code cannot be resolved mechanically, stop and report the files.
> Deliver ONE new branch `feature/cloud-connect-admissions-20261222`; push only that branch; open no pull request; merge nothing into dev.
> Commit `docs/evidence/cloud-connect-admissions-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Items

J118, J119, J120: the admissions decision routes (wave j) built by the earlier piece.
They stopped ONLY because the earlier base had no route that writes a school approver nomination. Dev has it now
(`ApproverGrantsHttpModule`, `backend/src/approver-grants/`). Read the earlier report:
`git show origin/feature/cloud-routes-admissions-20261222:docs/evidence/cloud-routes-admissions-report.json`.

## The three specifics that decide whether an item counts

1. The admitting record is a stored NOMINATION written by the approver naming route that is on dev. Show how a school administrator
   provisioned on the operator chain reaches the NAMING act through what the portal shows: which screen, which entry. If there is no
   naming screen or no entry for it, building that is PART of this piece (portal, MUI only, gated on the `BP-*` capability id the real
   `GET /me/capabilities` emits), because without it no approver can ever exist (point six).
2. Every screen of an item ships with its ENTRY (menu or sidebar, a link from a mounted screen, or a command palette command) and asks the
   projection only for ids the real projection emits. A named approver is NOT a capability the projection emits today: say how the screen
   learns the person is a named approver (a backend read of their own nominations is acceptable; a role label is not).
3. One journey-style test per item through the real routes and guards with grant-only people: name, then act; a sibling school and an
   ended nomination are refused; the issuer cannot act on their own work.

## THE BAR: SIX POINTS (all six, or the item is not finished)

1. A test through the REAL route or the routed screen. 2. The backend binding admits a STORED holder in real wiring (no faked port or
stubbed guard). 3. Every capability id a screen asks for is a `BP-*` id the real `GET /me/capabilities` emits. 4. The admitting record is
written by a designed chain through product routes; role labels are written only for a self-signed-up founder and self sign-up is off on
dev; a test that seeds a label or grant no product route writes proves nothing. 5. The screen has a way in that the product shows the
person. 6. The record the act needs can be produced through the product by someone on the same chain.

## Delivery

Spec and failing test first. Run the tests of your items, the type check of what you touched and the two check scripts. PROTECTED PATHS:
commit nothing under `docs/product/release-profiles/`, `docs/product/receipts/` (except the generated traceability file by its script) or
the requirement register; new migrations after 20261223210000, one minute apart. If the piece adds routes it ends with the verdict line
`FOR VERDICT <head>` (it goes to an integration). The report has, per item, a `bar` line: `Finished-by-this`, or the ONE thing it lacks;
plus `missing_bindings`, `spec_map`, `commits`, `not_done`. Your final message is those per-item lines and the head.
