# b86 cloud delta verdict: staff grant admission, declared refusal and membership kind, auth code (wanted now; three builders wait)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/staff-admission-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `143e8b0e42` (short form);
> otherwise stop and report. The delta is `188dd094b7` (ACCEPT) `..143e8b0e42`, which also merges dev `c898248525`. Deliver ONE new branch
> `feature/cloud-verify-staff-admission-delta-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-staff-admission-delta-report.json`; push only that branch; open no pull request; merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of authorization code. WHAT IT ADDS:
1. The four quiz journey expectations are back to the not-found answer feature 70 FR-003 requires (red on `188dd094b7`).
2. THE DECLARED REFUSAL: each route in the role-refusal admission census names its own refusal (the function its service or guard already throws),
   and on a declared route ANYONE the hook does not admit (sibling school, unknown school, no grant, impersonated session) is thrown that body
   instead of `RolesGuard`'s 403; undeclared routes and admitted label holders unchanged.
3. A SECOND DECLARATION KIND, "membership": `pathSchool('<param>')` takes the school from a named path parameter (the census checks the route has
   it); the proof is `isStaffMemberOfSchool` for THAT school (a live staff role grant; the read pull request 1005 uses); no capability id; the
   nomination stays in the service; the school lookup list moved from `lms/` to `role-grants/`.

Each with its own line in `criteria`, with file and line:
a. No route outside the census changes its answer.
b. Per declared route, a label holder at a sibling school, a grant holder at a sibling school and a grant holder at an unknown school get ONE body
   (no existence oracle).
c. An impersonated session is never admitted, gets that same body, with NO grant read.
d. The refusal cannot turn a real authorization failure on an ADMITTED person into a not-found that hides a bug.
e. Membership kind: the school can only come from the path parameter of the matched route (never query, body or header); staff at school A is not
   admitted at school B; an ended or future-dated grant does not admit; the moved lookup list changes no LMS entry's behaviour.
KNOWN, do not report as new: of 8100 specs 6 are red: 2 learner cases the builder calls known, 2 red on dev alone, and `INV-AUTHZ-350` and
`INV-AUTHZ-353` (the census wanting every platform route behind `RolesGuard`: `FR-050` takes it off the owner's cancellation, deletion-plan and
lifecycle routes): a closed expected list is being ruled. Real chain 40 of 40; tsc 0; gate `[37]` green. Run the real-chain and census specs and
`[36]` `[43]` `[44]`.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, a tenant or school boundary, or a sign-in or permission
bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final message is one line starting with the
verdict.
