# b1229 cloud scout: which unfinished items can be proved today

> CLOUD FORM (CTO, 2026-12-29). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base `dev`. READ-ONLY. Deliver ONE new branch `feature/cloud-b1229-scout-proofs` holding ONLY `docs/evidence/cloud-reports/b1229-scout-proofs-report.json`;
> push only that branch; open no pull request. Call no MCP tool.

Read `docs/evidence/cloud-tasks/proof-generic.md` on the briefs branch (what a proof piece must show). Then read dev and return, for EVERY
not-finished roadmap item with code on dev (the rows below first, then any other in roadmap/roadmap.json), one record:
item | routes | the capability | which role holds it (backend/src/auth/role-grants/first-school-role.catalogue.ts) | can the product's chain
write that grant today: `yes` (school administrator directly, or a role the administrator grants through POST access/role-grants that needs no
staff row and no class) / `needs staff row` / `needs class` / `needs staff admission` / `no` | the existing test that comes closest | the way in
(menu or screen) yes or no | typed id on the path yes or no.
Leave out P1 58 (publication policy), P1 6 (statements) and J051 (approve a grade): others have them. Prove each `yes` by file and line; do
not guess. Order the report: `yes` with a way in and no typed id first.

Audit rows (independent sweep on dev 0359a2d4a9; points 1 real route test, 2 real guard chain, 3 ids from GET /me/capabilities, 4 grant written
by the chain, 5 way in, 6 no hand-typed id):

## Rows examined
| Item | Verdict | 1 | 2 | 3 | 4 | 5 | 6 |
|---|---|---|---|---|---|---|---|
| P1 6 Statements | STILL LACKS | finance-students.statement-grants.http.spec (statement route; list-for-statements only refused at limit=101, never admitted) | no: SupabaseGuard overridden | staging-operator-projection.INV-AUTHZ-045.spec emits BP-STATEMENT-VIEW-001 | no: seedGrant finance_preparer (role holds it, first-school-role.catalogue.ts:242) | yes: menu "Finance Reports" bound, navOperationBindings.ts:146 | read: StatementDialog picks learner from a select |
| 125 J051 approve grade | STILL LACKS | reads only: fr-021.approver-way-in.route.spec; POST .../decision has no HTTP test; portal FR-021.submitted-grades-way-in (stubbed API) | no: SupabaseGuard overridden | portal stand-in | no: seedGrant | yes: Grades menu -> Submitted grades (FR-021 way-in) | read path picks; upstream assessment chain not traced |
| 127 J053 correct / 128 J054 withdraw | STILL LACKS | portal J052-J054.grade-lifecycle-route (stubbed API); no HTTP test of corrections/withdrawal | no | ? | no | yes: /grades/manager | NO: first publication needs a typed "Learner id" (GradeLifecycleWorkspace.tsx:86-100); the published list never shows unpublished versions and PublishGradeDialog is opened only from that workspace's history |
| 120 J046 supersede cohort | STILL LACKS | no HTTP test of supersede (FR-005.cohort-level-reads-both covers create); portal version-actions | no | ids fixed to BP-* on the screen; stand-in in tests | no | yes: menu "Classes and Cohorts" | NO: cohort is created with typed "Published calendar version (UUID)" (CohortVersionsPage.tsx:137); calendar page types "Academic year (UUID)" |
| 121 J047 / 122 J048 assignment supersede, end | STILL LACKS | no HTTP test | no | as J046 | no | yes: "Teaching Assignments" | NO: typed "Staff member (UUID)" and "Published cohort version (UUID)" (StaffAssignmentsPage.tsx:148-150) |
| 123 J049 / 124 J050 locale supersede | STILL LACKS | locale-policy-role-grant.route.spec | no: LocalePolicyAdmissionGuard AND SupabaseGuard overridden | ? | no: hand-made administrator grant | yes: "Class Levels", "Subject Versions" | NO chain: the forms need an admitted variant and no route on dev creates one (locale-policy-lifecycle.module.ts: "No route mounts any of them") |
| 118 J044 attendance correct / P1 4 commit idempotency | STILL LACKS | portal correction-screen test | no | ? | no | yes | n/a. Lack: GET attendance/markable-classes is still RolesGuard + role label (attendance-markable-classes.controller.ts:31,36); the configured screen still reads it (lib/api/attendance-configured.ts:266) |
| P1 58 publication policy screen | STILL LACKS | academic-publication-policy.controller.spec is not HTTP; PublicationPolicySection.test mocks the API | no | no | no | yes: menu "Grading Policy", /academic/assessment-policies bound | read: sign uses the server's draft id |
| P1 56 teacher navigation | STILL LACKS | - | - | - | - | nav-academic.ts:67-115: /teacher entries still have no operation id (only configured attendance has one) | - |
| 75 J001 / 76 J002 enrolment store | STILL LACKS | no portal caller of enrolment-memberships; attendance, grade cohort and invoicing still read student_enrollments (also item 54) | | | | no | |
| 83 J009 / 84 J010 audiences, school quiet hours | STILL LACKS | no writer of communication audiences on dev; the only quiet-hours writer is the alumni one | | | | | |
| 201 J127 / 202 J128 / 200 J126 jurisdiction, legal hold, variant | STILL LACKS | services only, no route (locale-policy-lifecycle.module.ts) | | | | none | |
| Wave a1: 161 J087, 169, 170, 172, 173, 181 (milestones, teams, departments, achievements, certificates, subject assignments) | STILL LACKS | routes on dev with specs | ? | ? | no chain test found | NO portal caller of staffing/..., learner-records, milestone-definitions | ? |
| Wave a2: 158 J084 programmes, 191 J117 participation definitions | STILL LACKS | routes on dev | ? | ? | ? | NO portal caller of university/programmes drafts or participation/definition-drafts | ? |
| Wave c1: 211, 247, 248, 250 (J137, J173, J174, J176), 254 J180, 235 J161 | STILL LACKS | routes on dev | ? | ? | ? | NO portal caller | ? |
| Wave c1: 234 J160 competency rule versions | STILL LACKS | portal calls competency-unit versions | ? | ? | ? | ? | typed rule version UUID in tvet/unit-versions/unitVersionForm.ts:176 |
| Wave c1: 251-253 J177-J179 metrics, geography, journey evidence | STILL LACKS | portal calls alumni/outcomes; no chain-grant route test found | ? | ? | ? | partial | typed "Frozen cohort id" (EmploymentOutcomesReport.tsx:82) |
| 160 J086 course enrolments | STILL LACKS | no change seen since the 60% note: no timetable grant source / route test identified | ? | ? | ? | ? | ? |

## Not examined in depth (STILL LACKS by default: no evidence produced by this audit)
- Coded on branches, no writer found on dev: 217-223 and 257-265 (J143-J149, J183-J191), 237 J163, 274 J200. Writer search covered prisma create/upsert and SQL INSERT under backend/src and supabase.
- Portal binding items 133-154: for risk/scores, bulk-check, invoice-data, transcript-data, payments/status the portal still calls a path with no matching controller found. 133, 137, 140, 142, 144, 146 not judged.
- P1 3, 5, 7 (blocked at least by the J053 publish lookup), 8, 9, 10, 13, 16, 20, 54, 55, 57: journey or whole-area items; not walked here.
- P2-P7 umbrella items (34-53): each spans many routes and screens; no single piece of today proves one whole. P8 59-74: not walked (price-list module not mounted, BM-244).

## Nearest to Finished (the one missing thing)
1. P1 6 Statements: one route test over the application with no guard overridden, the grant written by the invitation chain, admitting both list-for-statements and the statement.
2. 125 J051: one such test for review-queue, assessment detail and POST decision (200).
3. P1 58: one such test for POST policy drafts then sign by the school administrator (the screen's own test still uses a stubbed API, so it should take its ids from the real projection).
4. 118 J044 (with P1 4): markable-classes admits the stored teacher grant and assignment (product change), then the route test.
5. 127 J053 (and 128): a screen lists approved, unpublished grades so publishing needs no typed learner id (product change); route tests still owed after it.

Your final message is one line starting with DONE or PARTIAL, with the number of `yes` items.
