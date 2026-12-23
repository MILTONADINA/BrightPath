# b86 cloud verdict: staff authoring part 1, authorization code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/staff-authoring-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `8d85b1134b` (short form); otherwise stop and
> report. Deliver ONE new branch `feature/cloud-verify-staff-authoring-1-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-staff-authoring-1-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Stacked on the staff admission head `188dd094b7` plus a merge of the teacher assignment `d7133a8fce`: judge this builder's commits on top.
WHAT: quiz PUBLISH now asks the capability BEFORE it reads anything (a first call and a replay without the grant both answer not found; red first:
503 and 409); `GET lms/quizzes` admits on the staff grant with NO capability id: the CTO ruled it rests on the relationship the spec row names (a live
staff member of that school with a live teaching assignment), through the teacher-assignment helper (`liveAssignmentOnly`), tenant and school; spec
row FR-003a PROVISIONAL; the census has a third check kind, "relationship", pinned to this one route. Whole application, every guard, 8 of 8: own
list only; a sibling teacher refused here and sees only theirs there; ended assignment: empty; ended grant: refused; support session: refused. The
lms ids are mocked from a setup file outside the repository until the catalogue addendum lands.
Each with its own line in `criteria`, with file and line: (1) can the "relationship" check kind be used by any other route by accident; (2) does an
empty list ever differ from a refusal in a way that tells a caller something; (3) publish asks the capability before any read, replay included;
(4) say in `mock_gap` what the mocked ids leave unproven.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `mock_gap`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your
final message is one line starting with the verdict.
