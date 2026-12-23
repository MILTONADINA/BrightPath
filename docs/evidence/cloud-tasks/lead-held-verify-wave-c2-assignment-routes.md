# b86 cloud verdict: wave c2 assignment routes J122, J123, J164, auth code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-wave-c2-boarding-hr-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `2aca87ced1` (short form);
> otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-wave-c2-assignment-routes-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-wave-c2-assignment-routes-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

The head is wave c2's join branch (code at `0bc54e70d0`; the last commit adds only its report). It CONTAINS the staff admission delta
`143e8b0e42` (already ACCEPTED) and dev `b1381a0371`: JUDGE ONLY what is on top of `143e8b0e42`. Items J122, J123, J164. The six routes
(`POST .../decisions` and `GET` on `/boarding/schools/:schoolId/welfare-assignments`, `/boarding/schools/:schoolId/placement-assignments`,
`/staff/schools/:schoolId/hr-assignments`) are declared in `staff-grant-routes.census.ts` as `{ checkedBy: 'membership', refuse: schoolNotFound }`
with `pathSchool('schoolId')`: admitted by staff membership of the path school (feature-30 FR-072, FR-073); the service then checks the self rule,
the nomination, membership and forbidden duties. Route proof 27 of 27 with `access_grants` rows only, the real `RolesGuard` and admission, only
`SupabaseGuard` stubbed.

Each with its own line in `criteria`, with file and line:
1. The three sibling-school cases answer exactly the 404 an unknown school gets; no school or tenant boundary can be crossed on any of the six.
2. The three self-approval cases are refused (403 `ASSIGNMENT_SELF_APPROVAL_REFUSED`, nothing written); no other path to self-approval.
3. The app-wide guards are not mounted in that proof: does that matter here?
4. Mutations as stated: removing the declaration fails that controller's cases; removing the self check fails the three. Repeat two.
5. JUDGE, done without a ruling (`narrowing_ruling`): the six routes used to list EVERY app role, so a tenant-less vendor passed `RolesGuard` on
   them; they now exclude `vendor` and `platform_admin`: is that narrowing right and complete?
Spec rows are PROVISIONAL (feature-06 FR-019 and FR-020, feature-17 FR-018; BM-152), stating that a role label still passes `RolesGuard` today.
KNOWN RED, not yours: what is red on `143e8b0e42` alone; the production-mode admission census and the G3.6 route census (the six operations await
the join's regeneration); one deliberate red test showing `POST /boarding/placements` is unreachable (fixed in the next commit); two push-check
lines that belong to the base. Run the route proof, `[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `narrowing_ruling`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
