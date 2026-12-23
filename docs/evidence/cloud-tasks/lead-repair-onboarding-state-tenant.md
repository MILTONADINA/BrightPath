# b86 cloud repair: onboarding state reads state the tenant

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev` at `c2d77b06ce` (if dev moved, use its current head and say which), NOT the base the rules file names. Deliver ONE new
> branch `fix/onboarding-state-tenant-20261223`; push only that branch; open no pull request; merge nothing. Commit
> `docs/evidence/onboarding-state-tenant-report.json` on it. Call no MCP tool.

## The fault (a tenant fault by the CTO's ruling)

`GET /onboarding/state` and `GET /onboarding/status` scope by `user_id` alone (`backend/src/onboarding/onboarding-state-page.helper.ts`), although
`onboarding_state` has a nullable `tenant_id`: a user's rows from ANOTHER TENANT are listed. Every read of a tenant-scoped table states the tenant,
whatever else narrows it.

## Do

1. Failing test first through the REAL route: a user with onboarding rows in two tenants sees only the session tenant's; a row with no tenant and a
   foreign row give no oracle (say what a null-tenant row should do, cite the spec line, and if the spec is silent treat it as not the session's).
2. The tenant comes from the session on both reads, and on any WRITE in that controller with the same shape: sweep the controller and its helpers
   and list every query with its predicate.
3. Run your tests, the type check and the two check scripts. This piece finishes no roadmap item: say so.
Your final message starts with `FOR VERDICT <head>`.
