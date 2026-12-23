# b86 cloud security reading: tenant and school predicates, clinic (reading only, no code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `8dfddb4aa0` (`git switch --detach 8dfddb4aa0`), NOT the base the rules file names. Deliver ONE new branch
> `docs/p5-39-predicates-clinic-20261223` holding ONLY `docs/evidence/p5-39-predicates-clinic-20261223.tsv`. Push only that branch; open no
> pull request; merge nothing. Change no code, spec or test; run no test. Call no MCP tool.

## Why

Tenant isolation is the first rule of this platform. The backend connects with a role that BYPASSES row security, so a missing predicate in
a query is a real leak. A static scan, by name, flagged routes whose queries may lack a tenant or a school predicate. It is not a proof:
the queries were not read. You read them.

## Your rows

`git show origin/docs/p5-39-scan-20261223:docs/evidence/p5-39-label-gates-20261223.tsv` (header lines start with `#`). Take every row whose
`module` is one of: clinic-visits, clinical-billing, clinical-emergency, clinical-encounters, clinical-medication, clinical-referrals, clinical-screening, immunizations, medical-records. The columns `queries_without_tenant_scan` and `queries_without_school_scan` name the flagged queries
(`file:line model.operation`).

## What to do

For EVERY route of those rows with a flagged query (tenant first, all of them; then school), READ every query the route reaches, including
helpers, guards, scoped clients and earlier lookups. Do not trust the scan either way; if you meet an unflagged query on your routes with no
predicate, report it too.

- TENANT: `PRESENT` (file:line; say which helper or scoped lookup adds it and why it narrows THIS query), or `MISSING`: name the query, what a
  caller of tenant A could read or write of tenant B (an id from the request is the usual door), and who can reach the route TODAY. Most
  routes are gated on a role label that no designed chain writes on dev (self sign-up is off): say `dormant`, or `reachable by <who>` and
  through which route that person gets that standing.
- A lookup by an id alone followed by a tenant comparison counts as PRESENT only if nothing leaks or changes before the comparison.
- SCHOOL: the same answers, for a school of the SAME tenant.

## The file

Tab separated, a header line, one row per route: `route`, `controller_at`, `tenant` (PRESENT or MISSING), `tenant_evidence` (file:line),
`tenant_leak` (what, or `-`), `school` (PRESENT, MISSING or NOT_APPLICABLE), `school_evidence`, `school_leak`, `reach_today` (dormant, or
reachable by whom), `note`.

## Speed for the serious ones

The MOMENT you find a MISSING TENANT predicate, commit the file with that row and PUSH your branch, then continue. A missing tenant predicate
on a route someone can reach today is HIGH: put it first in the file and in your final message.

## Final message

`counts: routes read N, tenant present N, tenant MISSING N, school MISSING N`, then EVERY missing-tenant route by name with `dormant` or
`reachable by <who>`, then anything you did not read.
