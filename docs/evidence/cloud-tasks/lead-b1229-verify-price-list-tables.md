# b1229 cloud verdict: the price list platform tables (ledger BM-228)

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: current `origin/dev`. Deliver ONE new branch `feature/cloud-verify-b1229-price-list-tables` holding ONLY
> `docs/evidence/cloud-verify-b1229-price-list-tables-report.json`; push only that branch; open no pull request. Call no MCP tool.

You are an independent, READ-ONLY verifier. Exactly the `platform_*` pricing and school-offer tables that pull request 1058 added to dev and that
`node scripts/check-migration-rls.mjs` reports as unclassified. For EACH table, with file and line: row security on; no browser role (anon,
authenticated) has any grant or policy; only server code reads and writes it; it holds no tenant data (if it does, say which columns); no request
value chooses the scope. End each table with `SAFE` or `NOT SAFE`. Report `verdict` (ACCEPT only if every table is SAFE, else FIX), `head`,
`tables`, `findings`, `not_done`. Commit and push the report as soon as the tables are judged. Your final message is one line starting with the verdict.
