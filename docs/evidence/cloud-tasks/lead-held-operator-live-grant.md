# b86 cloud build (BLOCKING against dev): a platform_admin role row is honoured only with a live platform operator grant

> HELD (CTO, 2026-12-23): do not start. It is built from the assessor's route list; the CTO sends its path and says whether the
> builder runs in the cloud or on the Mac.

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Cut from the current `origin/dev` head and report it.
> Deliver ONE new branch `feature/cloud-operator-pages-live-grant-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-operator-pages-live-grant-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The finding

A role never creates authority by itself. `platform_admin` is a role ROW on the server that outlives the grant:
`backend/src/auth/roles.guard.ts` admits a global `platform_admin` row of `user_roles` on `@Roles(PLATFORM_ADMIN)` routes
without reading a grant. A static count on dev found about 130 such routes in 59 controllers; only a few also check a live
grant. `ReleaseAdmissionGuard` refuses unadmitted operations in a restricted runtime; that is containment, not
authorization. In the portal, the role row with no grant also reaches the operator pages.

## Task

1. Start from the assessor's list (path to be given by the CTO): every platform route, grant-checked or role-only.
2. SPEC, then failing tests: a TABLE TEST over EVERY platform route through the real guard chain: role row and no live grant
   refused; a live grant admits; an ended, revoked or not-yet-effective grant refuses; read on each request. A new role-only
   platform route makes the test fail.
3. Code as ONE central change in the roles guard: a `platform_admin` role is honoured only with a live platform operator
   grant. Admit nobody who is refused today. Seeds and fixtures follow, without widening any grant. Portal: an operator page
   is opened by the live grant.
4. Say what stops working for someone with the role row and no grant, how the role row is granted and removed, and how the
   first operator gets the grant (the existing bootstrap).

Sections [36], [43], [44] and every section of `scripts/ci-local-gates.sh` your files feed that needs no Docker; no baseline
or allow entry. Report `verdict`, `endpoints`, `spec_map`, `gates_on_head`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it.
