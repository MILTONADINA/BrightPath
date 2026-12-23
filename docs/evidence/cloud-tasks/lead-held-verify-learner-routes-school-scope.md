# b86 cloud verdict: learner routes school scope, tenant and school (ledger BM-148; wanted now)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `fix/learner-routes-school-scope-20261223`, NOT the base the rules file names. `git rev-parse HEAD` must print `c85ffb3d53` (short
> form); otherwise stop and report (from dev `e686d7eb19`). Deliver ONE new branch `feature/cloud-verify-learner-routes-school-scope-20261222` cut
> from that head, holding ONLY `docs/evidence/cloud-verify-learner-routes-school-scope-report.json`; push only that branch; open no pull request;
> merge nothing. Call no MCP tool.

You are an independent, READ-ONLY verifier of tenant and school isolation.

Background: 17 label-gated learner routes checked the tenant only, 8 of them writes: staff at one school could write a learner of another school of
the same tenant. ONE predicate, no new definition: `assertLearnerWritable`
(`institution/services/institution-learner-scope.helper.ts:42`: `resolveActorCapabilityOrganizationScope` plus `assertStudentInSchoolScope`); records
without a learner use the same derived scope (`requiredOrganizationRecordScopeWhere`). CLOSED 15: writes: POST `junior-secondary/pathways/select`;
`preprimary/students/:id` daily-report, daily-report/send, milestone-progress; `primary/students/:id/reading-assessment`; institution
`primary/homework`; institution `secondary/subject-combinations`. Reads: JSS student pathway; pre-primary milestones; primary homework; secondary
form-streams and subject-combinations; JSS, primary and secondary stats. NOT CLOSED 2, stated: GET and POST `/institution/jss/practical-assessments`
(the table has no school column and the request no class).

Each with its own line in `criteria`, with file and line:
1. The school scope is derived on the server from the principal, never from the request.
2. A sibling school's learner answers exactly as a missing one (no existence leak) and nothing is written (the send route: no update at all).
3. A principal whose scope covers the tenant still works; a role label alone never widens it.
4. Milestones, combinations and clubs keep school-less rows visible on purpose (tenant-wide definitions): no school-owned row leaks that way.
5. Staff of several schools now get 403 creating a combination because the request names no school: fail closed: say if that is wrong.
6. One test flipped to stricter (`getMilestones` with no caller is refused); 4 specs gained mock rows only.
7. The 2 NOT CLOSED: can a learner named in the write still be checked through the learner's own school without a migration, and how bad is it as
   left? Answer in `practical_assessments`.
8. SWEEP: the builder says each other caller of `assertStudentInTenant` (clinic visit PATCH, KCPE progress upsert, transport assignment POST, TVET
   attachment POST, course registration and university application POST) has a school or reach check before or after: confirm or name the one that
   does not; and look for learner routes of the same shape it did not list (`missed_routes`).
Proof claimed: route test 34 (18 red first) with the real `RolesGuard` and `ParentChildGuard`, only the session stubbed; 29 institution suites, 542
pass; tsc 0; `[36]` `[43]` `[44]` PASS. The G5.5 census red in its related run is dev's own (pull request 1013). Run the route test; one mutation of
the predicate, restore.

Report `verdict` (ACCEPT or FIX), `head`, `criteria`, `practical_assessments`, `missed_routes`, `findings` (only HIGH or CRITICAL, a tenant or school
boundary, or a sign-in or permission bypass), `follow_ups`, `not_done`. A HIGH finding: commit and push the report at once, then go on. Your final
message is one line starting with the verdict.
