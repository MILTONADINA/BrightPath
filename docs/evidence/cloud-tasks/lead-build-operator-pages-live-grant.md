# b86 cloud build (BLOCKING against dev): a live platform grant, never the role label, opens an operator endpoint and page

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Cut from the current `origin/dev` head and report it.
> Deliver ONE new branch `feature/cloud-operator-pages-live-grant-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-operator-pages-live-grant-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## The finding

A role label never creates authority. Yet `backend/src/auth/roles.guard.ts` admits any global `platform_admin` row of
`user_roles` on `@Roles(PLATFORM_ADMIN)` routes without reading a grant. A static count on dev found about 130 such routes
in 59 controllers; only a few also check a live grant (`PlatformOperatorGrantGuard`, `TenantProvisioningOperatorGuard`,
administrator invitations, audit search). `ReleaseAdmissionGuard` refuses unadmitted operations in a restricted runtime;
that is containment, not authorization. In the portal, a label with no grant also reaches the operator pages.

## Task, in this order

1. FIRST, list every operator endpoint with file and line: what admits it today, and whether a caller with the label and no
   live grant is refused (prove it by a request through the real guard chain, not by reading source). Commit the list
   (`docs/evidence/cloud-operator-endpoints.json`) and PUSH your branch once with only that file, before you change code.
2. SPEC: the clause. Failing tests first: label and no grant refused on EVERY operator endpoint and page (a census test that
   fails when a new label-only route appears); a live grant admits; an ended, revoked or not-yet-effective grant refuses;
   the grant is read on each request.
3. Code at ONE place (the guard chain), not route by route. Do not admit anyone who is refused today. Portal: an operator
   page is opened by the live grant, not by the label.
4. Say what stops working for an operator who has the label and no grant, and how the first operator gets the grant
   (the existing bootstrap), without widening it.

Sections [36], [43], [44] and every section of `scripts/ci-local-gates.sh` your files feed that needs no Docker; no baseline
or allow entry. Report `verdict`, `endpoints`, `spec_map`, `gates_on_head`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it.
