# b86 cloud delta look: pull request 957, wave E portal (wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base: `pull request 957 head (git fetch origin pull/957/head, switch --detach 81991d4c79)`, NOT the base the rules file names. `git rev-parse HEAD` must print `81991d4c79` (short form); otherwise stop and report.
> Deliver ONE new branch `feature/cloud-verify-pr957-delta-20261222` cut from that head, holding ONLY
> `docs/evidence/cloud-verify-pr957-delta-report.json`; push only that branch; open no pull request and comment on none; merge nothing.
> Call no MCP tool.

You are an independent, READ-ONLY verifier.

Pull request 957's head (your last line: SAFE at `0ac73d7ef9`); dev `e42243e27c` merged; no backend files against dev. Three own commits since:
(1) the correction screen test: its register stand-in built to `CommittedSessionViewDto` (`marks.pagination` typed), a new reload case for both
routes, one setup change in "offers no correction" (admitted `[]` to `['BP-ATTENDANCE-PROJECTION-001']`); existing assertions unchanged.
(2) THE J006 WAY IN, a CTO ruling: the join put dev's "Published grades" tab behind wave E's gate, which would have hidden it for everyone in a release
build: so `/grades/manager` now declares an EMPTY opening list (`opens ['AssessmentsReadController_findAll']` to `[]`;
`teacherDeclarations.shared.ts`, `generate-declarations.mjs`), the tabs keep their own admission; new `routes/FR-019.grade-list-release.test.tsx`,
3 release cases: an administrator with the publish duty reaches the published list; one without sees no Published tab; a teacher without it is
redirected. (3) WAVE E ASSERTIONS CHANGED, judge each: opening-operations: opens-without-a-read `['/dashboard']` to `['/grades/manager','/dashboard']`;
the admitted-only list gains `/grades/manager`; teacherEntries.release "every teacher entry but two" to "but three"; sidebar and icon sidebar gain
`/grades/manager`; bottom nav `['Home']` to `['Home','Grades']`; route-gate.release: `/grades/manager` ROUTES requirement `[]`, grant-only row
`['BP-GRADE-PUBLISH-001']`; teacher-routes.release: leaves `SHARED_TEACHING`; new cases: mounts in a release build (teacher, admin) and in a
non-release build.
JUDGE, each with its own line in `criteria`: does opening `/grades/manager` with an empty list expose ANY grade data to a person the server would
refuse (confirm the screen's reads are gated server-side); does any OTHER screen change its admission; each changed assertion.
Known: `FR-010.everyBoundScreenEntry` stays red for `/teacher/attendance/configured` until pull request 1008. Run the portal tests the range touches
and the portal type check.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `findings` (only HIGH or CRITICAL, money being wrong, a tenant or school boundary,
or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
