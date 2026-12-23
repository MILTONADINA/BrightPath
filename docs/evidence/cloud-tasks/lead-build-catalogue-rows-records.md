# b86 cloud: draft catalogue rows, records (reading only, no code)

> CLOUD FORM (CTO, 2026-12-23). Rules: `docs/evidence/cloud-tasks/b86-cloud-RULES.md`; read it with
> `git show origin/chore/b86-cloud-briefs-20261222:docs/evidence/cloud-tasks/b86-cloud-RULES.md`. This brief decides base, branch and delivery.
> Base branch: `dev`, NOT the base the rules file names. Deliver ONE new branch `docs/catalogue-rows-records-20261223` holding ONLY
> `docs/evidence/catalogue-rows-records-20261223.tsv`; that file is the report, commit no other. Push only that branch; open no pull request;
> merge nothing. Run no test. Edit no code, spec, catalogue, profile or register:
> `backend/src/auth/role-grants/school-capability.catalogue.ts` has ONE owner and no session edits it. Call no MCP tool.

## Why

The closed catalogue of school capabilities (ids, holders, MFA, pairs) and the issue route that writes grants for them are being
finished on the Mac. You draft the catalogue ADDENDUM rows for the bindings below, by reading.

## Read first

- The accepted reader: `origin/feature/shared-capability-grant-reader-20261223` at `1f8c47a031`
  (`backend/src/auth/role-grants/school-capability.catalogue.ts`, `school-capability-holding.helper.ts`).
- The first-school role catalogue: `backend/src/auth/role-grants/first-school-role.catalogue.ts`.
- The PROVISIONAL grant table:
  `git show origin/docs/owner-grant-001-provisional-20261223:docs/product/owner-decisions/OWNER-GRANT-001-PROVISIONAL-20261223.md`.
- The feature specs under `features/`.

## Your bindings (as the builders reported them; each builder's full report is on `origin/feature/<piece>-20261222` under `docs/evidence/`)

- (screens-analytics-risk) `{"n": 1, "module": "AnalyticsModule", "token": "RolesGuard with RISK_ROLES", "where": "backend/src/analytics/analytics-risk.controller.ts:47 (alerts :51-52, calculate :75-77, calculate-bulk :94-96); backend/src/auth/request-authorization-snapshot.helper.ts:243", "missing": "A grant source. The guard reads user_roles labels only, which the grant store does not write."}`
- (screens-analytics-risk) `{"n": 2, "module": "AnalyticsModule", "token": "AnalyticsCapabilityGrantSource", "where": "backend/src/analytics/analytics.module.ts:187-190 (DenyAllAnalyticsCapabilityGrantSource)", "missing": "A source that admits a holder of analytics.support_cue.review or analytics.support_cue.generate."}`
- (screens-analytics-risk) `{"n": 3, "module": "shared school capability reader", "token": "SCHOOL_CAPABILITIES", "where": "backend/src/auth/role-grants/school-capability.catalogue.ts on origin/feature/shared-capability-grant-reader-20261223 (b096d322bf); the file is not in base b197fcd8c6", "missing": "Catalogue rows. It ships empty, so the reader answers no for every id."}`
- (screens-analytics-risk) `{"n": 4, "module": "school capability issue route", "token": "/access/schools/{school}/capabilities", "where": "backend/openapi.json publishes /api/v1/access/schools/{organizationId}/approvers and no .../capabilities", "missing": "The route that writes the named grant."}`
- (screens-analytics-risk) `{"n": 5, "module": "shared school capability reader", "token": "AnalyticsCapabilityGrantSource.grantedScope", "where": "backend/src/analytics/analytics-capability.guard.ts:28-32 against holdsCapability in school-capability-holding.helper.ts (reader branch)", "missing": "The source asks in which schools a person holds a capability; the reader answers for one named school. grantedScope also passes no impersonation or second-factor input."}`
- (screens-analytics-risk) `{"n": 6, "module": "release capability projection", "token": "BP-* capability id", "where": "backend/src/auth/role-grants/first-school-role.catalogue.ts; docs/product/PRODUCT_REQUIREMENT_REGISTER.csv:527-528 (BP-BLUEPRINT-0669-001, 0670-001, FULL_SCOPE_PROPOSAL_UNAPPROVED)", "missing": "No role holds a BP-* id for a cue or risk read. The feature 63 ids are dotted names and the provisional grant table names none for the legacy /analytics/risk routes."}`
- (screens-reports) `{"item": "J077", "module": "record-boundaries report cards", "token": "record-boundaries.report-card.issue / .issue.read", "file": "backend/src/common/capabilities/record-boundaries.capabilities.ts:72", "detail": "Lines 72-74 grant report card issue, reissue and issue read to no one. Filling the table would still not meet THE BAR d: the routes use RolesGuard with those roles (backend/src/record-boundaries/report-cards/report-card-issues.controller.ts:58,66,84,104), which reads user_roles rows. features/feature-31-record-boundaries.md:73 names teacher, school administrator and enabled guardian as actors of issue, but no stored grant carries it; O-31-3 leaves report cards out of the window and FR-031 bars issuing a client-generated PDF. The first-school role catalogue (backend/src/auth/role-grants/first-school-role.catalogue.ts) has no report card operation and the provisional OWNER-GRANT-`
- (screens-reports) `{"item": "J078", "module": "grades and students transcript reads", "token": "no grant-source token: GradesModule binds none for transcript reads (backend/src/grades/grades.module.ts)", "file": "backend/src/grades/grades-reports.controller.ts:89", "detail": "The existing transcript read is admitted by role label only (also backend/src/students/students-transcript.controller.ts, and the transcript issuance and retrieval controllers in backend/src/grades use RolesGuard too). No first-school role and no provisional grant row holds a transcript read. features/feature-90-transcript-gpa.md:367 and FIRST_SCHOOL_PORTAL_V1.md:257 leave transcripts out."}`
- (screens-reports) `{"item": "J079", "module": "TimetableModule", "token": "TIMETABLE_CAPABILITY_GRANTS_TOKEN", "file": "backend/src/timetable/timetable.module.ts:71", "detail": "Bound to TIMETABLE_CAPABILITY_GRANTS_DENY_ALL (backend/src/common/capabilities/timetable.capabilities.ts:67), so timetable.view refuses everyone. Filling the table would still not meet THE BAR d: the guard decides on role assignment rows (backend/src/timetable/timetable-capability.guard.ts:66). The provisional grant table lists no timetable capability. FIRST_SCHOOL_PORTAL_V1.md:155 defers BP-TIMETABLE-VIEW-001."}`
- (screens-university) `{"items": ["J073"], "module": "grades (transcripts) and university registrar", "token": "role labels only; no transcript capability id", "file_line": ["backend/src/grades/transcript-issuance.controller.ts:29", "backend/src/grades/transcript-label.controller.ts:37", "backend/src/grades/transcript-disclosure.controller.ts:43,58", "backend/src/university/university-registrar.controller.ts:62"], "why": "OWNER-GRANT-001 provisional has no transcript row."}`

## Already requested (CTO; check it so nobody drafts the same thing twice)

A binding whose request below already NAMES the capability ids (items 2 to 6) is not drafted again: give one line for it, class `-`, note
`already requested, item N`. Items 1 and 7 to 9 name a gap with no ids: draft those. Item 8 (the institution acts) is classed by
another agent: leave it out.

> Rule (supervisor 08:19 CST): the spec names a holder: bind that; spec silent and the act is inside one school: a PROVISIONAL named
> capability (spec row first); tenant-wide, cross-school or platform: stays refused.
> 
> 1. The 18 "kind 2" rows of notes/class-c-ruling-1223.tsv, and its listed disagreements with the grant table.
> 2. TIMETABLE: timetable.view, draft, publish, withdraw, exception.record, utilization.read, policy.configure (J086; the student
>    projection may be an own right of the learner or guardian: check the spec).
> 3. Two drafting acts (platform operations piece): draft an evidence hold on a file or message; draft a national exam result record
>    (each paired against its approver family: evidence_hold, national_exam_result).
> 4. TVET requests (J161, J085), ruled: tvet.assessor_qualification.request (FR-022), tvet.placement_record.request (FR-018); MFA NONE; no pair.
> 5. finance.governance.* (J175, J196): no id in PRINCIPAL_OPERATION_METADATA (principal-capabilities.capabilities.ts:114).
> 6. PRIVACY (feature 24), found by the locale binder; all refused today, no role holder:
>    - open a rights case (no capability id): the subject, an authorized guardian or the school privacy contact (24:38, :172): mostly an own right.
>    - privacy.case.read: school privacy contact or platform operator (24:143, :174).
>    - privacy.erasure.approve: school privacy contact AND platform operator, distinct from the executor (24:48, :173).
>    - privacy.erasure.execute: same (24:49, :173).
>    The spec names a holder (the school privacy contact): how is a privacy contact named? If by a named appointment, it is an approver
>    family, not a capability.
> 7. LMS: the quiz DRAFT capability (the LMS binder is checking whether the table names one); forum moderation (LMS_FORUM_GRANTS is a
>    role map with empty lists: who moderates a forum?).
> 8. Institution acts (roadmap item 44): 77 routes with no stored grant naming their acts; a classification is being written to
>    notes/item44-institution-acts-1223.tsv.
> 9. Accommodation and security lifecycle (cloud binders stopped: their capability ids are not in the table).
> The cloud is drafting rows per module group on branches docs/catalogue-rows-<group>-20261223 (TSV under docs/evidence/): merge from those.

## The file

Tab separated, a header line, then one row per binding (split a row that asks several capabilities). Columns:
`binding` (module and port token), `port_at` (file:line), `asks` (one school / which school / no school), `capability_asked_today`,
`spec_sentence` (the feature-spec sentence that says who may do the act, or `spec silent`), `spec_at` (file:line), `class`, `bind_to_bp_id`,
`bind_to_role`, `proposed_id`, `mfa` (REQUIRED or NONE), `prepare_approve_pair`, `port_change_first`, `items`, `note`.

Classes, by the supervisor's rule:
1. The spec or the first-school role catalogue ALREADY NAMES A HOLDER: bind to that existing role capability (no new id); give the BP id
   and the role, with the catalogue line in `note`.
2. The spec is silent and the act is INSIDE ONE SCHOOL: a PROVISIONAL named capability: proposed id, MFA (REQUIRED where the act moves
   money, changes access or publishes), and its prepare and approve pair if any.
3. Tenant-wide, cross-school or platform: it stays refused; say why in `note`.

Where the port takes no school, say in `port_change_first` what it must take before anything may be bound. A row that is not a
capability question (a missing route, an unsigned release profile, an unmounted module) gets class `-` and one line in `note`.
Never guess a holder: if you cannot find the sentence, write `spec silent`. Your final message: one line with the counts per class.
