# b0101 j095-round2: Finish J095: sports teams are created with a real coach

> Rules: `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b0101-RULES.md`. They and this brief win over every older rule.
> Base: origin/feature/base-j095-round2-0101 at 785381b156. Start your branch there and merge the newest origin/dev once, first.
> Deliver ONE new branch `feature/cloud-b0101-j095-round2`. Report `docs/evidence/cloud-reports/b0101-j095-round2-report.json`.
> No question is open: where something is silent take the narrower choice and write PROVISIONAL. Write the failing test first. Commit and push after every finished part, so that a stop loses nothing.

Earlier work: this branch is the piece itself. The independent check said FIX: docs/evidence/cloud-tasks/earlier-verdicts/verifier-j095-785381b156-FIX.json (on origin/chore/b86-cloud-briefs-20261222, read with git show). Read it in full; every file:line is there.
PREDECESSOR-ANSWERED: none.
LIST-C-AUTHORIZED: none. Nothing is enabled or activated.
Items: J095

## The task (each with its failing test first)
1. (HIGH) activities-sports-team.routes.spec.ts: a team created with a real coach of the acting school (201), asserting the exact where clause of the coach lookup (id, tenant_id, organization_id, deleted_at null); refused with real rows: a coach of a sibling school, of another tenant, and a deleted one. The staff double filters only on the keys it is given, so removing one predicate turns a test red. Prove that once for each predicate.
2. (HIGH, ruled 2027-01-01, provisional) GET /activities/sports/teams: a caller admitted only by the grant is answered the teams WITHOUT the captain's name; operators who read it today keep what they have. Route test for both.
3. (MEDIUM) the create and the coach picker use liveStaffWhere (backend/src/teacher/teaching-assignee.helper.ts): a terminated or suspended person is not offered and is refused; a test for each.
4. (MEDIUM) node scripts/generate-portal-capability-ids.mjs --write; capability-id-list-freshness.test.ts passes.
5. (MEDIUM) one route test each: another tenant, missing step-up on a grant that asks for one, a grant ended by effective_to, a revoked grant, no acting school.
6. (LOW, small) the step-up refusal of activities-sports.service.ts near line 62 is marked provenNoEffect; the create route carries @ReplayedThrough with a route test through the real IdempotencyInterceptor; the same intent sent while acting at a sibling school does not read out the first school's team.

AC1. Both type checks 0 errors, eslint clean on your files; src/activities and src/departments/school-records show no red that dev lacks, by name; the portal tests of the sports screens and the two freshness tests pass.
AC2. Every finding of the verdict is answered in your report: closed with its test name, or why it stands.

