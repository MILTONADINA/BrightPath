# b86 cloud reading: does a grant-only person pass every gate, communication (reading only, no code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/school-capability-bindings-1-20261223`, NOT the base the rules file names (`git switch --detach 7ebdc25f92`). Deliver ONE new branch
> `docs/label-gate-sweep-communication-20261223` holding ONLY `docs/evidence/label-gate-sweep-communication-20261223.tsv`; push only that branch; open no
> pull request; merge nothing. Change no code; run no test. Call no MCP tool.

## Why

A person on the operator chain has ONLY `access_grants` rows, never a `user_roles` row. LMS staff controllers kept `@Roles` with `RolesGuard`
(which reads `user_roles`) in front of the capability check, so a grant-only staff member was refused; the route tests overrode `RolesGuard`
and seeded an admin row, so they passed.

## Task: for EVERY route this branch's binding opens

1. The guards in order (global guards, then `UseGuards` on the controller and on the method) with what EACH reads: `user_roles`,
   `access_grants`, a session field.
2. Does a person with `access_grants` rows only and no `user_roles` row pass ALL of them?
3. Any service-level or helper lookup that decides from label rows (as LMS's `loadAssignmentForStaff` does).
4. Do the piece's own admitting tests override a guard, call the controller directly, or seed a label row?

## The file

Tab separated, a header line, one row per route: `route`, `controller_at`, `guards_in_order`, `reads`, `grant_only` (ADMITTED or REFUSED),
`refused_by` (file:line or `-`), `label_lookup_in_service` (file:line or `-`), `test_overrides_or_seeds` (file:line and which, or `none`),
`note`. As soon as you find a REFUSED route, commit and push, then continue.

Final message: `routes opened N, admitted N, refused N`, then each refused route with the file:line that refuses it, then whether the tests
hide it.
