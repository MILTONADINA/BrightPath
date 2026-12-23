# b86 cloud: bind tertiary accommodation to the shared grant reader (J088, J104)

> CLOUD FORM (CTO, 2026-12-23, supervisor order 08:44). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/cloud-item-j088-j104-fix1-20261222`, NOT the base the rules file names. `git rev-parse HEAD` must print `3228a92707` (short form); if it moved, use `git switch --detach 3228a92707`.
> Deliver ONE new branch `feature/cloud-bind-accommodation-reader-20261222`; push only that branch; open no pull request; merge nothing into dev.
> Commit `docs/evidence/cloud-bind-accommodation-reader-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

Then `git merge --no-edit origin/feature/shared-capability-grant-reader-20261223`; on a conflict stop and report the files.

## Task (J088, J104)

`TertiaryAccommodationGrants` is bound to a source that refuses everyone (`tertiary-accommodation.module.ts` about line 40). Bind it to the
shared reader. The PROVISIONAL table says its capability ids are not declared on dev, so they have no holder until listed: do not list
them yourself; report exactly which ids must be listed and prove the adapter with a capability the table does mark grantable only if
the module already asks one.

## THE BAR (all four, or the item is not done)

a. A test through the REAL route or the routed screen.
b. The backend binding admits a STORED holder in real wiring. A source that refuses everyone, a faked port or a stubbed guard fails it.
c. Every capability id a screen asks for is a `BP-*` id the real `GET /me/capabilities` emits.
d. The stored record that admits the caller is written by a designed chain through product routes: the grant store for an
   operator-provisioned school. Role label rows exist only where a self-signed-up founder writes them, and self sign-up is off on dev,
   so a label-gated route or screen is closed to everyone. A test that seeds a label or a grant no product route writes proves nothing.

Grant sources bind to the shared reader (`origin/feature/shared-capability-grant-reader-20261223`), only for capabilities the PROVISIONAL table marks grantable
(`git show origin/docs/owner-grant-001-provisional-20261223:docs/product/owner-decisions/OWNER-GRANT-001-PROVISIONAL-20261223.md`), never to a role default and never to your own store. If your item is blocked by a source that refuses everyone
or a capability with no holder, STOP that item, name the binding (module, token, file and line) under `missing_bindings`, and go on.

PROTECTED PATHS: commit nothing under `docs/product/release-profiles/` or `docs/product/receipts/` (except the generated PROFILE-R2
traceability file, by its script) and nothing in the requirement register. New migrations: after 20261223210000, one minute apart.
Run the tests of your items, the type check of what you touched and the two check scripts. Report, per item: CONNECTED or what is
missing (file and line), `spec_map`, `missing_bindings`, `commits`, `not_done`.
