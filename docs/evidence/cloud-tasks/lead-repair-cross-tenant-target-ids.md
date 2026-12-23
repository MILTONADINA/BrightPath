# b86 cloud repair: a target id from the request body is looked up inside the caller's tenant (assets, library; ledger BM-059)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `db162397a7` (if dev moved, use its current head and say which), NOT the base the rules file names. Deliver ONE new
> branch `fix/cross-tenant-target-ids-20261223`; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/cross-tenant-target-ids-report.json` on it. Call no MCP tool.

## The findings (read the rows)

`git show origin/docs/p5-39-predicates-assets-20261223:docs/evidence/p5-39-predicates-assets-20261223.tsv` and
`git show origin/docs/p5-39-predicates-library-20261223:docs/evidence/p5-39-predicates-library-20261223.tsv` (rows whose `tenant` is MISSING).

1. `POST /assets/custody-handovers`: a tenant-A administrator names a tenant-B school as destination; A's asset, handover and RECEIVED event are
   written pointing at B's school (`assets/asset-custody.service.ts:40`, `common/organization-scope.helper.ts:179`,
   `assets/asset-custody-handover.helper.ts:96,112,128`).
2. `POST /assets/ownership-transfers`: a request naming a school of tenant B is written (`assets/asset-ownership-transfer.helper.ts:71`).
3. `POST /assets/ownership-transfers/:id/approval`: approval makes tenant B's school the legal owner of tenant A's asset (same file `:119-127`).
4. `POST /library/licences/:id/seats` and `POST /library/resources/permissions`: a tenant-B user id is stored in a tenant-A row.

## Do, in this order

1. SPEC ROW FIRST: the tenancy clause, stating the general shape: an id taken from a request body that names a school, a person or any other
   tenant-owned row is looked up with the caller's tenant predicate BEFORE anything is written.
2. FAILING TESTS FIRST through the real routes, one per route: a tenant-A administrator names a tenant-B id: refused, nothing written, and the
   refusal does not reveal whether the foreign id exists (same answer as an unknown id).
3. Fix at the lookup. Then, for a destination inside the same tenant, the school rule the feature spec gives (cite the line).
4. SWEEP: every route in the assets and library modules that takes a target id from the body, listed in the report with its predicate
   (file:line) and fixed if missing.

Touch no gate, baseline or exemption. Run your tests, the type check and `python3 scripts/code-quality-subgates.py unbounded-queries` and
`god-files`. If the branch touches a migration or the schema, also run the gate `[72]` section of `scripts/ci-local-gates.sh`.
The report has, per route: red line, green line, predicate. Your final message starts with `FOR VERDICT <head>`.
