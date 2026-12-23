# b86 cloud build (security, High on dev and staging): platform operator authority

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Cut from the current `origin/dev` head and report it (the assessment measured `5e4c37e8127165ac0093d06c53676dcf546e93a7`; say what moved).
> Deliver ONE new branch `feature/cloud-platform-operator-authority-20261222`; push only that branch; open no pull request; merge nothing.
> Commit `docs/evidence/cloud-platform-operator-authority-report.json` on it. Nothing is admitted, enabled or activated. Call no MCP tool.

## Source (read both first)

On branch `chore/b86-cloud-briefs-20261222`: `docs/evidence/cloud-tasks/assessment-platform-admin-label.md` and
`assessment-platform-admin-label-routes.json`.

Verdict: High on dev and staging, not reachable in a release-restricted runtime. 128 of 144 routes that carry the platform
administrator role accept the role row with no live platform operator grant; a revoked or expired operator is still
admitted; a school user holding a tenant-scoped row changed and invoiced another school.

## Task (spec first; this change only NARROWS access)

1. Failing tests FIRST, a table over ALL 144 routes (from the compiled routes, with a floor of 140 so it cannot pass empty):
   role row with no grant, revoked grant, expired grant, tenant-scoped row: refused (on mixed-role routes the platform role
   is lost and other roles still admit); live grant: as today. Plus: an impersonation header and a web support session are
   refused outright in this release, on every route.
2. When the request's authorization snapshot is built, keep the platform administrator label only for a TENANT-LESS
   principal with a LIVE operator grant (`livePlatformRoleGrants`, the reader `PlatformOperatorGrantGuard` uses).
3. Move the few places that read the label directly onto the same check (section 6 of the assessment names them), with a
   source rule that no non-test code selects `user_roles` by a platform role outside that one helper.
4. Seeds and fixtures that have the label and no grant get a grant where the test means an operator; widen nothing else.

## Out of scope: list each in the report as an open question, build none

- letting the bootstrap operator (a grant, no role row) in;
- the edge functions and database row-security helpers that read the same label (list every one, file and line);
- exact platform execution identities for control-plane operations (wave a2's 8 routes and wave b's 10 removed entries:
  a second piece after this one).

Sections [36], [43], [44] and the other items of the merge bar. Report `verdict`, `spec_map`, `route_table`,
`open_questions`, `gates_on_head`, `lane`, `commits`, `not_done`.

## Done means registered (CTO 12-23, binding)

This piece is NOT done until `node scripts/generate-operation-catalogue.mjs --check` passes on it.
