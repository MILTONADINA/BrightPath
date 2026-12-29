# b86 cloud verdict: wave c2 at its new head, ONE verdict for the whole piece, auth code (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `feature/q-wave-c2-boarding-hr-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `ce7639f460`
> (short form); otherwise stop and report. Deliver ONE new branch `feature/cloud-verify-wave-c2-placement-20261222` cut from that head, holding
> ONLY `docs/evidence/cloud-verify-wave-c2-placement-report.json`; push only that branch; open no pull request and comment on none; merge
> nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier. Another verifier is judging the piece at `2aca87ced1` (its brief:
`docs/evidence/cloud-tasks/lead-held-verify-wave-c2-assignment-routes.md` on the briefs branch). YOU judge the TWO COMMITS ON TOP, then give the
ONE verdict for `ce7639f460`:
(1) `4b14d781c7`: `POST /boarding/placements` was unreachable for a grant holder; it now has its own guard,
`boarding/placement-room-school.guard.ts`: it reads `room_id` from the body, finds that room under the caller's TENANT, takes the school from the
room's row (never from the request), refuses a support or impersonated session, requires live staff membership of that school (the same
`isStaffMemberOfSchool`), sets the school scope to it, and answers the same "Room not found" for a missing room, another tenant's room and a room
in a school the caller is not staff of; the service still requires `BOARDING_PLACE`.
(2) `ce7639f460`: requirement pairs in test titles, the separation-of-duty census now citing the route proof (`AS-BA-AC9`, `AS-HA-AC9`), its report.

JUDGE, each with its own line in `criteria`, with file and line: is the answer really identical in those three cases (status, code, body, timing
class); a `room_id` that is not an id gets the DTO's 400 before any school scope is set: is that order safe (a guard runs BEFORE the validation
pipe in NestJS: check what the guard does with a non-id, an array, an object, an upper-case id); does anything else on that controller now run
without `RolesGuard`; the student in the body belongs to the same school as the room; the proof (5 cases, all failed before the guard; with the
staff check removed the sibling-school case fails; nothing written on any refusal); three older specs that stub the route's guards now stub this
one too, assertions unchanged. Spec rows PROVISIONAL (feature-06 `AS-PR-AC1` to `AC5`). Not merged with dev yet; known reds as at `2aca87ced1`
(what is red on `143e8b0e42` alone; the production-mode admission census and the G3.6 route census; two push-check lines of the base).

THEN, for the one verdict (changed 12-29: the other verifier was cut off and left no report, so do NOT wait for it): judge the first part
yourself, everything its brief `lead-held-verify-wave-c2-assignment-routes.md` lists (read it on the briefs branch: items J122, J123, J164 on top of
`143e8b0e42`, criteria 1 to 5 and `narrowing_ruling`). Set `first_part: judged here`, carry `narrowing_ruling`; your `verdict` covers the whole
piece at `ce7639f460`.

ALSO ANSWER, as its own line in `criteria` (the oracle question): `BOARDING_PLACE` is checked in the placement service only AFTER learner and
allocation lookups (`students.findFirst`, `findPlacementReplay`). State with file and line the order of checks and the exact status, code and body a
room-school staff member WITHOUT the capability gets for an already placed, an unknown and a placeable learner, and whether anything is disclosed
across a school or tenant boundary (a learner of another school, a replay of another school's placement, a client id).

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `first_part`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
