BrightPath should adapt Canvas’s lifecycle and recovery concepts, not reproduce its course-centric structure or authorization model. The source comparison below finds existing BrightPath foundations for enrolment, terms, sections, guardian verification, imports and consent history; the largest first-term opportunities are making those paths coherent, recoverable and school-scoped. Temporary cover, account merging and self-enrolment deserve separate, narrower designs. Status means source-level coverage, not tested or released functionality. All designs, priorities and sizes below are recommendations. Existing authorization lessons are referenced rather than repeated: `docs/product/LMS_LESSONS_CANVAS_BLACKBOARD_2026-10-09.md:13–100`. Command evidence is recorded in the closing receipt; no test-pass claim is made.

| Capability | BrightPath status | Fit | Priority | Size |
|---|---|---|---|---|
| Enrolment types, lifecycle and effective dates | Partial: academic lifecycle exists; not Canvas’s unified membership system | ADAPT | P0 | M |
| Academic terms and participation overrides | Partial: term calendar exists; role-specific participation windows not established | ADAPT | P0 calendar; P2 overrides | M |
| School/class/section structure | Partial: classes and sections exist; scope and identity need careful reconciliation | ADAPT; SKIP cross-listing initially | P0 | M |
| Parent/observer linking and pairing | Partial: guardian relationships and OTP verification exist | ADAPT | P0 relationships; P1 pairing | M |
| Temporary teacher enrolments | Missing in bounded implementation search | ADAPT | P2 | M |
| SIS CSV imports, diffing and recovery | Partial: durable student/staff jobs; separate class import flow | ADAPT | P0 reliable import; P2 destructive synchronization | L |
| User merge and subsequent split | Missing in bounded implementation search | ADAPT narrowly | P2 | L |
| Terms-of-service acceptance | Partial: versioned consent receipts exist | ADAPT | P1, subject to legal release requirements | M |
| Self-enrolment | Missing in bounded implementation search | ADAPT for optional TVET; SKIP automatic K–12 admission | P3 | M |

### Shared design contract

All proposed school-operational records below should carry `tenant_id` and the canonical leaf `organization_id`, with same-tenant/same-school constraints on related resources. A school profile is not a substitute for that authorization scope: `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md:32–49`.

The proposed API contract applies to every section:

- NestJS owns business operations; validated DTOs reject unknown states, invalid UUIDs, oversized text and invalid date ranges.
- Collection endpoints support pagination with a maximum page size of 100.
- Every effectful POST requires a durable idempotency key bound to actor, scope and effect-defining payload, with ambiguous-outcome reconciliation.
- Portal screens use MUI; Flutter consumes the generated mobile API projection.
- Authority-changing operations are online-only. Cached reads require explicit profile approval, freshness indications and shared-device purge/quarantine rules. No generic HTTP replay queue.

These boundaries follow `CLAUDE.md:75–118,134–152,156–184,414–417`. They are proposed requirements here, not assertions that every existing endpoint already conforms.

### 1. Enrolment types, lifecycle and effective dates

1. **Canvas behaviour.** Canvas represents student, teacher, TA, observer and designer course memberships through enrolments. Creation normally invites the user and does not send a notification unless requested; inactive membership preserves roster visibility without participation. See Canvas `app/controllers/enrollments_api_controller.rb:589–625`. Stored state and effective date-based state differ: participation can be pending before its window and completed after it. The date builder selects explicit enrolment dates when both bounds exist, otherwise restricted section dates, restricted course dates, then term dates; administrator memberships can receive additional term ranges. See `app/models/enrollment_state.rb:154–200` and `lib/canvas/builders/enrollment_date_builder.rb:80–128`.

2. **BrightPath today — partial.** `student_enrollments` contains student, year, optional term, section, status and enrolment/completion dates: `backend/prisma/schema.prisma:4526–4551`. Readers recognize both legacy `active` and canonical `enrolled`: `backend/src/students/enrollment-status.ts:18–31`. Terminal transitions use an atomic active-status claim, and the generic update path rejects direct transfer and terminal revival: `backend/src/enrollments/enrollment-status-guard.ts:23–40`; `backend/src/enrollments/enrollment-update-transition.helper.ts:17–38`. These are academic-placement semantics, not evidence of one Canvas-style membership model.

3. **Fit — ADAPT.** Keep academic placement separate from login invitations and staff assignments. Do not require a young child to accept a digital invitation before appearing on an attendance register. Portal owns placement administration; native owns daily roster consumption.

4. **Clean-room design.**
   - Extend the existing placement model with explicit leaf scope, `effective_from`, `effective_to`, `version`, source and transition reason; retain school-calendar dates separately from timestamp-based access windows.
   - Proposed endpoints: `GET /schools/:schoolId/enrolments`, `POST /schools/:schoolId/enrolments`, and named transition POSTs for withdrawal, completion and transfer. Do not expose arbitrary state assignment.
   - Portal: MUI roster, effective-state explanation and transfer preview. Flutter: compact current roster with last synchronization time.
   - Offline: no queued placement transitions. A separately approved attendance operation may reference a cached placement and must be reauthorized on synchronization.
   - Tests: legacy-status compatibility, transition races, transfer atomicity, boundary-time behaviour, duplicate requests, sibling-school denial and preserved academic/financial history.

5. **Priority/size.** P0/M for dependable placement; advanced participation-window policy can follow.

6. **Closed-source dependency.** The examined behaviour has Rails implementation points in the cited files. No mandatory closed-service dependency was identified on those paths.

### 2. Academic terms and participation overrides

1. **Canvas behaviour.** An account term supplies default dates and enrolment-type overrides. Administrative enrolments have different start-date fallback behaviour. The default term and terms with active courses cannot simply be deleted: Canvas `app/models/enrollment_term.rb:58–62,124–136,175–182`.

2. **BrightPath today — partial.** Terms already have academic-year identity, ordering, calendar dates and current-term status: `backend/prisma/schema.prisma:5183–5206`. The write helper validates ordering, containment within the academic year and overlap, and updates current-term selection: `backend/src/academic/academic-term-write.helper.ts:16–79,117–132`. Those paths do not establish Canvas-style role-specific participation windows.

3. **Fit — ADAPT.** Preserve termly calendars and make school applicability explicit. Separate the dates used for attendance, billing and reports from optional early teacher preparation or late marking windows. Portal owns configuration; native displays the approved calendar.

4. **Clean-room design.**
   - Reconcile tenant calendar templates with explicit school applicability rather than silently treating tenant-wide dates as independently school-scoped.
   - Proposed `SchoolTerm` and `ParticipationWindow`: tenant, leaf organization, term/template reference, actor category, effective bounds, version and policy reference.
   - Proposed endpoints: paginated `GET /schools/:schoolId/terms`, `POST /schools/:schoolId/terms`, and `POST /schools/:schoolId/terms/:termId/windows`.
   - Portal: MUI calendar editor with impact preview. Flutter: term summary and upcoming change.
   - Offline: approved calendar reads only; no queued calendar or participation-policy changes.
   - Tests: school-specific current-term selection, adjacent/overlapping dates, timezone conversion, leap-day handling, referenced-term archival and window changes during an active session.

5. **Priority/size.** P0/M for school-calendar coherence; P2 for participation overrides.

6. **Closed-source dependency.** Source-backed in `enrollment_term.rb`; no required external service identified there.

### 3. School, class and section structure

1. **Canvas behaviour.** A course section holds enrolments, optional participation restrictions and SIS identity. Date ordering is validated. Cross-listing moves the section to another course while retaining its original-course association for a later reversal: Canvas `app/models/course_section.rb:27,66–80,211–220,345–369`.

2. **BrightPath today — partial.** `classes` has mandatory tenant and organization scope: `backend/prisma/schema.prisma:1240–1249`. `class_sections` has tenant, optional parent class, year/program and teacher, but no direct organization column in its model: `backend/prisma/schema.prisma:1181–1207`. The service explicitly documents that some class-facing operations use a section ID: `backend/src/classes/classes.service.ts:100–103`. This is an identity distinction to preserve, not grounds to assume every class ID denotes the same resource.

3. **Fit — ADAPT; SKIP cross-listing initially.** Support familiar classes and streams, with explicit subject offerings for TVET where needed. Avoid importing Canvas’s course-container semantics into the school hierarchy. Portal owns configuration; native displays assigned cohorts.

4. **Clean-room design.**
   - Reconcile existing `classes` and `class_sections`; add direct leaf scope and composite school-consistency constraints where appropriate.
   - Keep class identity, stream identity and subject-offering identity distinct. A future shared offering should reference cohorts rather than move them across schools.
   - Proposed endpoints: `GET/POST /schools/:schoolId/classes` and `GET/POST /schools/:schoolId/classes/:classId/sections`.
   - Portal: MUI class/stream tree, capacity and teacher assignment editor. Flutter: assigned class/stream picker with unambiguous labels.
   - Offline: approved assigned-roster snapshots only; no queued structural moves.
   - Tests: class-versus-section ID confusion, cross-school parent references, concurrent capacity claims, teacher reassignment and archival with retained history.

5. **Priority/size.** P0/M for coherent structure; P3 for any later cross-listing analogue.

6. **Closed-source dependency.** The cited section behaviour is implemented in Canvas source; no LTI dependency identified.

### 4. Parent/observer linking and pairing

1. **Canvas behaviour.** Pairing-code creation requires a student enrolment and enabled self-registration, with permission checks: Canvas `app/controllers/observer_pairing_codes_api_controller.rb:59–65`. Codes expire after seven days; the observee endpoint consumes a valid code before creating account-associated observation links: `app/models/user.rb:3986–3992`; `app/controllers/user_observees_controller.rb:135–179`. The current model is `UserObservationLink`; `UserObserver` is a compatibility alias. Links reject self-observation, create related observer enrolments and remove those enrolments when unlinked: `app/models/user_observer.rb:4`; `app/models/user_observation_link.rb:25–35,85–128`. Android has a native pairing flow: `apps/parent/src/main/java/com/instructure/parentapp/features/addstudent/AddStudentViewModel.kt:68–77`.

2. **BrightPath today — partial.** Guardian relationships already include contact priority, pickup and custody fields: `backend/prisma/schema.prisma:4566–4583`. OTP verification includes attempt limiting, expiry and conditional consumption: `backend/src/misc/misc-guardian-verify.service.ts:26–31,137–186`. Delivery uses the contact on file and a ten-minute expiry: `backend/src/misc/misc-guardian-otp-delivery.service.ts:23,42–98`. Importantly, the examined verification path updates `parent_verifications`; it does not itself demonstrate atomic creation of a `student_guardians` relationship. Its authorization helper selects staff-side roles: `backend/src/misc/misc-guardian-verification-scope.helper.ts:9–14`. The portal dialog presents a parent-facing ceremony: `apps/portal/src/components/parents/VerifyParentDialog.tsx:43–47,77–85`. This mismatch needs end-to-end proof, not an assumption that pairing is complete.

3. **Fit — ADAPT.** Keep custody, contact verification and educational-data access distinct. Offer school-assisted linking for parents without private email or smartphones. Never request the child’s password. Portal owns relationship administration; Flutter owns parent acceptance and child switching.

4. **Clean-room design.**
   - Proposed `GuardianLinkInvitation`: tenant, leaf organization, student, intended guardian/account binding, token digest, expiry, consumed/revoked timestamps and issuer.
   - Add lifecycle/version fields to the relationship as needed; require separate approved decisions for access, pickup and payment capabilities.
   - Proposed POSTs: `/schools/:schoolId/students/:studentId/guardian-invitations`, `/me/guardian-invitations/accept`, and a named revocation operation; paginated `/me/children`.
   - Portal: MUI linking/custody review. Flutter: enter code or scan QR, confirm relationship, switch child and sign out safely.
   - Offline: no code issuance, redemption or new access grant. Previously approved child summaries require explicit custody-aware cache policy.
   - Tests: simultaneous redemption, expired/revoked code, wrong account/school, shared-phone leakage, delivery failure, relationship creation atomicity and immediate protected-boundary denial after revocation.

5. **Priority/size.** P0/M for reliable administered relationships; P1 for self-service pairing.

6. **Closed-source dependency.** Rails and Android implementation points are present. No mandatory closed pairing service was identified.

### 5. Temporary teacher enrolments

1. **Canvas behaviour.** Temporary enrolments reference a source user and pairing record: Canvas `app/controllers/enrollments_api_controller.rb:760–769`. Pairings record creation/deletion actors. The pairing API accepts completed or inactive expiry outcomes and otherwise defaults to deleted; the feature is gated: `app/models/temporary_enrollment_pairing.rb:24–30`; `app/controllers/temporary_enrollment_pairings_api_controller.rb:91–99,140–149`. Date-state calculation applies that terminal outcome after the access window: `app/models/enrollment_state.rb:173–184`.

2. **BrightPath today — missing in the bounded search.** Search G below found no temporary-enrolment or substitute-teacher implementation identifiers in non-spec `backend/src`. Existing class teacher assignment is only a foundation: `backend/prisma/schema.prisma:1248–1266`. This does not prove that all possible time-bounded grant mechanisms are absent.

3. **Fit — ADAPT.** Model explicitly approved cover of selected classes/subjects, not wholesale copying of another teacher’s authority. Portal owns scheduling; native shows current cover duties.

4. **Clean-room design.**
   - Proposed `TeachingCoverAssignment`: tenant, leaf organization, original and substitute staff IDs, selected cohort/subject references, start/end, reason, approver, revocation and version.
   - Proposed `POST /schools/:schoolId/teaching-cover`, revocation POST and paginated `GET /me/teaching-cover`.
   - Portal: MUI cover planner. Flutter: current duties and expiry warning.
   - Offline: creating/extending cover is online-only. Any allowlisted attendance intent requires a valid assignment at server reconciliation; expiry conflicts must remain visible.
   - Tests: expiry without scheduler execution, early revocation, overlapping cover, sibling-school substitution, no privilege escalation and delayed offline submission.

5. **Priority/size.** P2/M.

6. **Closed-source dependency.** Source-backed pairing and expiry logic; feature gating alone is not evidence of a closed service.

### 6. SIS CSV import, diffing, errors and recovery

1. **Canvas behaviour.** SIS batch mode treats a feed as authoritative and can remove previously imported items omitted from it; term restriction and deletion thresholds limit cleanup. Diffing instead compares feeds under a dataset identity, and cannot be combined with batch mode: Canvas `app/controllers/sis_imports_api_controller.rb:529–539,565–614`. Import processing has distinct successful, warning, failed, aborted and restoring states: `app/models/sis_batch.rb:121–134`. Recovery restores recorded workflow states, with limited retention and selective modes; it is not a promise of arbitrary database rollback: `app/controllers/sis_imports_api_controller.rb:760–805`.

2. **BrightPath today — partial.** Durable bulk jobs expose validation, progress, paginated errors, cancellation and retry: `backend/src/import/bulk-import.controller.ts:56–145`. Jobs and row-effect receipts carry tenant and organization scope: `backend/prisma/schema.prisma:6511–6565`. The durable entity union is currently students/staff: `backend/src/import/bulk-import.types.ts:4`. Classes have a separate browser-driven per-row import loop: `apps/portal/src/components/onboarding/steps/imports/hooks/useClassesImport.ts:169–193`. Search G found no Canvas-style dataset-diffing or restore-state identifiers.

3. **Fit — ADAPT.** Prioritize resumable, non-destructive onboarding over authoritative feed deletion. A partial upload or lost connection must not imply that omitted children have left school. Portal owns imports; native needs at most an authorized status summary.

4. **Clean-room design.**
   - Extend existing jobs/receipts rather than create another queue. Add school-scoped source identity mappings, an immutable preview plan, row action/version expectations and recovery provenance.
   - Bring classes/sections into the durable execution path. Make update, retirement and any omission-based action explicit.
   - Proposed POSTs: `/schools/:schoolId/imports/preview`, `/imports/:id/commit`, `/imports/:id/recovery-preview`, `/imports/:id/recover`; retain paginated job/error reads.
   - Portal: MUI mapping, before/after preview, error-row export, progress and recovery conflict review. Flutter: optional compact status only.
   - Offline: no queued import commit or recovery. Connection loss must permit retrieval of the existing job, not trigger a fresh import.
   - Tests: Unicode names, malformed rows, duplicate source identities, crash after row commit, retry without duplicate effects, mixed outcomes, concurrent manual edits, partial-upload safety and recovery refusing to overwrite newer work.

5. **Priority/size.** P0/L for dependable students/staff/classes onboarding; P2 for source synchronization and compensating recovery.

6. **Closed-source dependency.** The examined SIS batch and restore operations have source implementation points. No need to substitute Canvas Data 2 or another closed product for this study.

### 7. User merge and split

1. **Canvas behaviour.** Merge checks permission on both source and destination users: Canvas `app/controllers/users_controller.rb:2736–2750`. The merge subsystem records provenance and handles conflicting enrolments, communication channels and observation links: `lib/user_merge.rb:52–83,417–463,542–601,674–739`. A later split is best-effort, not full restoration; its documented availability window is 180 days: `app/controllers/users_controller.rb:2760–2773,2832–2840`.

2. **BrightPath today — missing in the bounded search.** Search G found no user/identity merge implementation identifiers in non-spec backend source. Import duplicate reporting already exists, but that is not account merging: `backend/src/import/bulk-import.types.ts:18–25`.

3. **Fit — ADAPT narrowly.** Separate duplicate pupil-record correction from authentication-account merging. Never infer identity from matching names or a shared family phone number. Portal owns reviewed correction; native should not perform merges.

4. **Clean-room design.**
   - Proposed `PersonResolutionCase`, `PersonAlias` and immutable `ResolutionEffect`: tenant, leaf scope, source/target IDs, evidence references, expected versions, approved mapping and effect provenance.
   - Proposed preview and execution POSTs under `/schools/:schoolId/person-resolution`; paginated case/effect reads.
   - Portal: MUI side-by-side review, explicit survivor and conflict resolution. Flutter: only a resulting account/profile-change notice.
   - Offline: no queued merge or split.
   - Tests: same-name pupils, twins sharing contacts, overlapping placements, incompatible guardian links, immutable financial history, cross-school refusal and conflict-aware compensation. Provider-account merging needs separate approval.

5. **Priority/size.** P2/L.

6. **Closed-source dependency.** Merge and split implementation points are present in source. LTI-related identity handling inside merge does not establish a required closed merge service.

### 8. Terms-of-service acceptance

1. **Canvas behaviour.** Account configuration supports passive or required terms, with built-in/custom/no-terms alternatives: Canvas `app/models/terms_of_service.rb:40–79`. Required acceptance compares the user’s acceptance timestamp with the policy change timestamp and includes a legacy-account exception: `app/models/account.rb:684–700`. Acceptance is recorded on the user: `app/models/user.rb:1690–1695`.

2. **BrightPath today — partial.** The consent DTO supports terms-of-service purpose, version and accepted/refused decisions: `backend/src/consents/dto/user-consent-history.dto.ts:15–29`. Authenticated users can append their own receipts, and the service records them transactionally: `backend/src/consents/user-consent-history.controller.ts:32–58`; `backend/src/consents/user-consent-history.service.ts:34–59`. The examined history reader is ownership-filtered but unpaginated: `backend/src/consents/user-consent-history.service.ts:22–31`. These receipts alone do not prove published-policy binding or reacceptance enforcement.

3. **Fit — ADAPT.** Distinguish contractual acceptance from optional data-processing consent and guardian authorization for a child. Do not copy Canvas’s legacy exemption. Portal and native each need accessible acceptance ceremonies.

4. **Clean-room design.**
   - Proposed immutable `PolicyVersion`: tenant, school applicability, purpose, version, locale, content digest and publication/effective timestamps.
   - Bind receipts to the server-selected policy version and represented subject. Any tenant-wide/global publication requires its explicitly reviewed catalogue scope, not a null-school wildcard.
   - Proposed paginated policy/history GETs and `POST /me/policy-acceptances`.
   - Portal: MUI policy publication/preview and acceptance view. Flutter: readable text, explicit decision and receipt access.
   - Offline: approved policy reading only; acceptance becomes authoritative online. Define recovery access before enforcing a new policy during an outage.
   - Tests: old-version submission, actor/subject substitution, refusal versus acceptance, duplicate requests, content/version mismatch, pagination and shared-device session switching.

5. **Priority/size.** P1/M; legal release requirements may make a particular policy ceremony a release blocker.

6. **Closed-source dependency.** The examined policy configuration and acceptance checks are source-backed; no mandatory external service identified.

### 9. Self-enrolment

1. **Canvas behaviour.** Self-enrolment accepts a course code for the current user and creates active student participation rather than an invitation: Canvas `app/controllers/enrollments_api_controller.rb:627–637,785–820`. The implementation rejects master-template courses and handles section availability. Notably, the implementation accepts an explicit active section, despite the simpler default-section description in the API commentary: `app/controllers/enrollments_api_controller.rb:798–813`.

2. **BrightPath today — missing in the bounded search.** Search G found no self-enrolment identifiers in non-spec backend source; search N found none in Flutter implementation source. Existing administered placement is not proof of self-admission: `backend/prisma/schema.prisma:4526–4551`.

3. **Fit — ADAPT for optional TVET; SKIP automatic K–12 admission.** A joining code should not bypass school admission, capacity, safeguarding, payment or guardian requirements. Portal owns offering policy; native owns the learner’s request.

4. **Clean-room design.**
   - Proposed `OfferingJoinCode` and `JoinRequest`: tenant, leaf organization, offering, token digest, expiry/revocation, usage limit, applicant, requested cohort, decision and version.
   - Proposed code-issue POST, `/me/join-requests` POST and paginated request reads; explicit approval POST creates placement only after prerequisite checks.
   - Portal: MUI offering/code controls and approval queue. Flutter: enter code, review minimal offering information, request and track status.
   - Offline: no code redemption or admission queue. A local unsent draft must not appear as enrolled.
   - Tests: wrong-school code, expired/revoked code, capacity races, duplicate submission, impersonated applicant and missing admission prerequisites.

5. **Priority/size.** P3/M.

6. **Closed-source dependency.** The examined self-enrolment path is implemented in Canvas source; it does not require Catalog for this behaviour.

### Evidence boundaries

Missing means “not found by the following bounded identifier searches,” not proof of repository-wide semantic absence.

- **Search G:** `git grep -n -E 'self.?enrol|temporary.?enrol|substitute.teacher|pairing.?code|merge.?user|user.?merge|identity.?merge|diffing_data_set|restore_states' -- backend/src ':!*.spec.ts'`  
  Recorded output line: `scoped_gap_search_exit=1`.
- **Search N:** `git grep -n -E 'pairing.?code|temporary.?enrol|self.?enrol|consents/history' -- apps/flutter/lib`  
  Recorded output line: `native_feature_search_exit=1`.

No application, Canvas, migration or integration tests were executed. The tests listed above are proposed acceptance tests.

## Top 5 to build next

1. **Reliable enrolment and transfer lifecycle:** make the first attendance register accurate, school-scoped and recoverable without losing history.
2. **Coherent school/class/stream identity:** resolve resource identity and scope before expanding roster-dependent features.
3. **Durable student/staff/class onboarding:** extend existing import infrastructure, expose actionable row errors and recover after connection loss.
4. **School-applicable term calendars:** support each school’s first term without tenant-wide current-term ambiguity.
5. **End-to-end guardian linking:** prove the actual relationship/access effect, then add low-cost native pairing and school-assisted recovery.

```json
{
  "status": "done",
  "summary": "Completed the bounded source-level parity study. Recommendations and proposed tests are not implementation or release claims. No files were changed and no commits were created.",
  "claims": [
    {
      "kind": "fact",
      "claim": "BrightPath recognizes active and enrolled as current-enrolment statuses.",
      "evidence_command": "git grep -n -e 'ACTIVE_ENROLLMENT_STATUSES =' -- backend/src/students/enrollment-status.ts",
      "evidence_log_line": "backend/src/students/enrollment-status.ts:24:export const ACTIVE_ENROLLMENT_STATUSES = ['active', 'enrolled'] as const;"
    },
    {
      "kind": "fact",
      "claim": "BrightPath has a terms model.",
      "evidence_command": "git grep -l -e 'model terms {' -- backend/prisma/schema.prisma",
      "evidence_log_line": "backend/prisma/schema.prisma"
    },
    {
      "kind": "fact",
      "claim": "BrightPath has a class_sections model.",
      "evidence_command": "git grep -l -e 'model class_sections {' -- backend/prisma/schema.prisma",
      "evidence_log_line": "backend/prisma/schema.prisma"
    },
    {
      "kind": "fact",
      "claim": "BrightPath guardian verification has a verified-state write.",
      "evidence_command": "git grep -l -e \"status: 'verified'\" -- backend/src/misc/misc-guardian-verify.service.ts",
      "evidence_log_line": "backend/src/misc/misc-guardian-verify.service.ts"
    },
    {
      "kind": "fact",
      "claim": "The durable bulk-import entity union names students and staff.",
      "evidence_command": "git grep -n -e 'BulkImportEntityType =' -- backend/src/import/bulk-import.types.ts",
      "evidence_log_line": "backend/src/import/bulk-import.types.ts:4:export type BulkImportEntityType = 'students' | 'staff';"
    },
    {
      "kind": "fact",
      "claim": "BrightPath consent history recognizes terms_of_service.",
      "evidence_command": "git grep -n -e 'TERMS_OF_SERVICE =' -- backend/src/consents/dto/user-consent-history.dto.ts",
      "evidence_log_line": "backend/src/consents/dto/user-consent-history.dto.ts:15:  TERMS_OF_SERVICE = 'terms_of_service',"
    },
    {
      "kind": "finding",
      "claim": "The bounded backend identifier search found no matches for the searched self-enrolment, temporary-enrolment, pairing-code, identity-merge, dataset-diffing or restore-state patterns.",
      "evidence_command": "git grep -n -E 'self.?enrol|temporary.?enrol|substitute.teacher|pairing.?code|merge.?user|user.?merge|identity.?merge|diffing_data_set|restore_states' -- backend/src ':!*.spec.ts'; printf 'scoped_gap_search_exit=%s\\n' \"$?\"",
      "evidence_log_line": "scoped_gap_search_exit=1"
    },
    {
      "kind": "finding",
      "claim": "The bounded Flutter feature search found no matching pairing-code, temporary-enrolment, self-enrolment or consents/history identifiers.",
      "evidence_command": "git grep -n -E 'pairing.?code|temporary.?enrol|self.?enrol|consents/history' -- apps/flutter/lib; printf 'native_feature_search_exit=%s\\n' \"$?\"",
      "evidence_log_line": "native_feature_search_exit=1"
    },
    {
      "kind": "fact",
      "claim": "Canvas contains an enrolment date-state calculation implementation point.",
      "evidence_command": "git -C /Users/milto/Projects/BrightPath-runtime/ext/canvas-lms grep -l -e 'def calculate_state_based_on_dates' -- app/models/enrollment_state.rb",
      "evidence_log_line": "app/models/enrollment_state.rb"
    },
    {
      "kind": "fact",
      "claim": "Canvas contains term-specific enrolment-date calculation.",
      "evidence_command": "git -C /Users/milto/Projects/BrightPath-runtime/ext/canvas-lms grep -l -e 'def enrollment_dates_for' -- app/models/enrollment_term.rb",
      "evidence_log_line": "app/models/enrollment_term.rb"
    },
    {
      "kind": "fact",
      "claim": "Canvas contains a section cross-listing implementation point.",
      "evidence_command": "git -C /Users/milto/Projects/BrightPath-runtime/ext/canvas-lms grep -l -e 'def crosslist_to_course' -- app/models/course_section.rb",
      "evidence_log_line": "app/models/course_section.rb"
    },
    {
      "kind": "fact",
      "claim": "Canvas contains the UserObservationLink model.",
      "evidence_command": "git -C /Users/milto/Projects/BrightPath-runtime/ext/canvas-lms grep -l -e 'class UserObservationLink' -- app/models/user_observation_link.rb",
      "evidence_log_line": "app/models/user_observation_link.rb"
    },
    {
      "kind": "fact",
      "claim": "Canvas contains the TemporaryEnrollmentPairing model.",
      "evidence_command": "git -C /Users/milto/Projects/BrightPath-runtime/ext/canvas-lms grep -l -e 'class TemporaryEnrollmentPairing' -- app/models/temporary_enrollment_pairing.rb",
      "evidence_log_line": "app/models/temporary_enrollment_pairing.rb"
    },
    {
      "kind": "fact",
      "claim": "Canvas contains an SIS restore_states implementation point.",
      "evidence_command": "git -C /Users/milto/Projects/BrightPath-runtime/ext/canvas-lms grep -l -e 'def restore_states' -- app/controllers/sis_imports_api_controller.rb",
      "evidence_log_line": "app/controllers/sis_imports_api_controller.rb"
    },
    {
      "kind": "fact",
      "claim": "Canvas contains a user merge implementation point.",
      "evidence_command": "git -C /Users/milto/Projects/BrightPath-runtime/ext/canvas-lms grep -l -e 'def merge_into' -- app/controllers/users_controller.rb",
      "evidence_log_line": "app/controllers/users_controller.rb"
    },
    {
      "kind": "fact",
      "claim": "Canvas contains an account terms-acceptance requirement check.",
      "evidence_command": "git -C /Users/milto/Projects/BrightPath-runtime/ext/canvas-lms grep -l -e 'def require_acceptance_of_terms?' -- app/models/account.rb",
      "evidence_log_line": "app/models/account.rb"
    },
    {
      "kind": "fact",
      "claim": "Canvas contains a self-enrolment creation implementation point.",
      "evidence_command": "git -C /Users/milto/Projects/BrightPath-runtime/ext/canvas-lms grep -l -e 'def create_self_enrollment' -- app/controllers/enrollments_api_controller.rb",
      "evidence_log_line": "app/controllers/enrollments_api_controller.rb"
    },
    {
      "kind": "fact",
      "claim": "The final tracked working-tree diff check returned zero.",
      "evidence_command": "git diff --exit-code; printf 'read_only_diff_exit=%s\\n' \"$?\"",
      "evidence_log_line": "read_only_diff_exit=0"
    }
  ],
  "changed_files": [],
  "commits": [],
  "open_questions": [
    "Which relationship record and transaction should authoritatively bind guardian verification to educational-data access?",
    "Should school calendars derive from tenant templates with school applicability, or become independently school-owned?",
    "Which import actions and compensating recovery operations are authorized for the first-school profile?",
    "Which legal policies, represented subjects and outage-recovery rules must govern acceptance?",
    "Is optional TVET self-enrolment in scope for any approved release profile?"
  ]
}
```
