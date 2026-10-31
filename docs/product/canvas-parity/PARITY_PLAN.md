# Canvas -> BrightPath parity plan (clean-room)

Status: proposal and INPUT TO RECONCILIATION ONLY. Not approved scope, not a release profile,
not an implementation claim, and not a schedule. Nothing in this file selects, orders or
authorises work. Work is selected by the engineering graph
(docs/architecture/ENGINEERING_GRAPH.md) from requirements that exist in
docs/product/PRODUCT_REQUIREMENT_REGISTER.csv after disposition through
docs/architecture/BLUEPRINT_RECONCILIATION.md. A "work package" (WP) below is a candidate
requirement bundle for that reconciliation; it becomes work only when a requirement id,
acceptance criterion and decision exist for it. "P0..P3" and "Depends on" are the studies'
relative value judgments carried into the candidate bundles, not a sequence anyone has agreed to.
Branch: feature/canvas-parity-study-20261029.
Inputs: A-grading, B-communication, C-people, D-content, E-mobile, F-closed (this directory);
PROVENANCE.md and CLEAN_ROOM.md (this directory);
docs/product/LMS_LESSONS_CANVAS_BLACKBOARD_2026-10-09.md (the "lessons doc"); CLAUDE.md; AGENTS.md;
backend/AGENTS.md; apps/flutter/AGENTS.md; ADR-006.

Verification note. This plan was built by reading the six studies and the lessons doc. Every Canvas
citation and almost every BrightPath path:line below is carried over from the studies and was NOT
re-verified. I re-checked only these BrightPath anchors, and each matched the study's description:
announcement publish-now hardcode (communication-announcement-input.helper.ts:22-23),
BulkImportEntityType = 'students' | 'staff' (bulk-import.types.ts:4), maxQueueSize = 500
(sync_queue.dart:27), the quiet-hours "intentionally NOT applied" comment (notification-prefs.util.ts:48),
`take: 1000` (lms-reads.service.ts:93), and the models grading_systems / attendance_records /
student_guardians / class_sections in backend/prisma/schema.prisma. Anything else is "per study".
Line numbers drift; re-anchor them when a WP starts.

---------------------------------------------------------------------------------------------------
## 1. Licence boundary
---------------------------------------------------------------------------------------------------

- Canvas LMS and the Canvas mobile clients are AGPL/GPL software. BrightPath takes behaviour only:
  what the product does, which rules it enforces, which states exist. It never takes code, SQL,
  migrations, UI strings, translations, icons or other assets.
- The Canvas paths in the six studies (for example app/models/...) are evidence that a behaviour
  exists. They are not templates. Do not open them while implementing; implement from the
  BrightPath requirement written in the WP. Canvas paths are relative to the checkouts recorded
  in PROVENANCE.md (`../BrightPath-runtime/ext/canvas-lms` and
  `../BrightPath-runtime/ext/canvas-android`, siblings of this clone). The commits on disk on
  2026-10-31 are recorded there and are NOT confirmed to be the commits the studies read.
- Who read Canvas, who may implement, and the attestation each WP carries are in CLEAN_ROOM.md.
  Today the only recorded person is exposed (reader and committer), so no WP can yet claim a
  clean implementer.
- Table, column, endpoint and state names in this plan are BrightPath proposals taken from the
  studies' clean-room designs. They are not Canvas identifiers. On 2026-10-31 the five proposals
  that coincided exactly with Canvas names were renamed here and in the studies: submission
  comments -> `feedback_notes`, submission drafts -> `attempt_drafts`, rubric assessment ->
  `rubric_scorings`, learning outcomes -> `curriculum_outcomes`, discussion topics/posts ->
  `class_discussions` / `class_discussion_posts`. Check every further name against the studied
  product before it reaches a migration; the detector in gate [61] does not check names.
- Evidence receipts (the fenced JSON blocks) carry `path:line` only. Source statements, grep
  output and UI strings were removed on 2026-10-29 and are now refused by gate [61]
  (INV-STRUCT-011).
- Behaviour of closed services (Roll Call, New Quizzes, Studio, Data 2, the notification service,
  AI) is not in any source. See section 5. It may be learned only by authorised passive
  observation, and the notes written from it follow the same rule: requirements, not copy.
- Blackboard (lessons doc) is proprietary. Only public documentation was used there; the same
  behaviour-only rule applies.

---------------------------------------------------------------------------------------------------
## 2. Capability matrix
---------------------------------------------------------------------------------------------------

Status, fit, priority and size are copied from each study's own table. I did not upgrade any of
them. Where a study's table and its own section text differ, both are shown. "Surface" is the
study's stated ownership (portal = MUI web; native = Flutter; backend = no client surface of its
own). "Depends on" lists WP ids from section 3. WP "-" means no WP is scheduled (see section 4).
Status words are source-observed coverage, not production readiness.

ID   | Capability | Dom | BrightPath status (per study) | Fit | Priority | Size | Surface | Depends on | WP
-----|------------|-----|-------------------------------|-----|----------|------|---------|------------|----
A-1  | Assignments, groups, weighting, drop rules | A | Partial: assignments and assessment weights; group/drop-rule vocabulary missing in searched sources | ADAPT | P1 (advanced exclusions P3) | L | portal config; native entry | WP-5, WP-6 | WP-26, WP-49
A-2  | Grading standards and schemes | A | Partial: configurable ranges plus fixed fallback | ADAPT | P0 (national adapters sized separately) | M | portal; native read-only | - | WP-5
A-3  | Grading periods and terms (closure) | A | Partial: terms; grading-closure vocabulary missing in searched sources | ADAPT | P0 | M | portal; native badge | WP-3 | WP-4
A-4  | Late and missing-work policies | A | Partial: late controls and flags; richer penalty/missing gap | ADAPT | P2 | M | portal; native | WP-6, WP-28 | WP-34
A-5  | Standard/custom grade statuses | A | Partial: submission lifecycle; assessment-status catalogue missing in searched sources | ADAPT; SKIP arbitrary catalogue initially | P1 | M | portal; native | WP-6 | WP-27
A-6  | Submissions, versions, drafts | A | Partial: drafts and concurrency protection; attempt/version vocabulary missing in searched sources | ADAPT | P1 | L | portal timeline; native capture | WP-2, WP-6, WP-13 | WP-28
A-7  | Submission comments | A | Partial: feedback and notes; threaded-comment vocabulary missing in searched sources | ADAPT | P2 | M | portal; native | WP-7, WP-28 | WP-35
A-8  | Rubrics and rubric assessments | A | Partial: criteria, levels, scoring (substantial foundation) | ADAPT | P1 for TVET; P2 otherwise | M | portal authoring; native practical assessment | WP-6 | WP-29
A-9  | Moderated grading | A | Partial: approval workflow, not independent provisional marks | ADAPT | P2 | L | portal adjudication; native marking | WP-6, WP-29 | WP-36
A-10 | Gradebook, import/export, history | A | Partial: entry, structured import, export, audit logging | ADAPT | P0 core; P2 CSV expansion | L | portal grid; native roster entry | WP-4, WP-5 | WP-6 (core), WP-37 (CSV)
A-11 | Student/parent grade summary | A | Partial: views exist; aggregation/release consistency needs reconciliation | ADAPT | P1 | M | native primary; portal preview | WP-7, WP-20 | WP-21 (reconcile part in WP-7)
A-12 | Manual/automatic grade posting | A | Partial: assessment release; posting-policy vocabulary missing in searched sources | ADAPT | P0 | M | portal publish; native receipt | WP-6 | WP-7
B-1  | Inbox, batch send, archive | B | Partial | ADAPT | P1 | M | native threads; portal broadcast | WP-2 | WP-17
B-2  | Announcements: schedule, targeting, read state | B | Partial | ADAPT | P0 | M | portal compose; native list | - | WP-10
B-3  | Notification policies and digests | B | Partial | ADAPT | P1 | M | portal + native settings | WP-15 | WP-16
B-4  | Channel health: SMS, push, email, bounce | B | Partial | ADAPT | P1 | M | portal report; native inbox | WP-14 | WP-15
B-5  | Observer (guardian) alerts and thresholds | B | Missing | ADAPT | P1 | M | native primary; portal defaults | WP-9, WP-14, WP-16 | WP-20
B-6  | Account-wide notices | B | Missing | ADAPT | P2 | S | portal banner; native card | - | WP-42
B-7  | Calendar events and recurrence | B | Partial | ADAPT | P1 | M | portal calendar; native agenda | WP-4 | WP-18
B-8  | Appointment groups (parent-teacher booking) | B | Missing | ADOPT concept | P1 | L | native booking; portal setup | WP-9, WP-16 | WP-19
C-1  | Enrolment types, lifecycle, effective dates | C | Partial: academic lifecycle exists; not a unified membership system | ADAPT | P0 | M | portal; native roster | WP-3 | WP-3
C-2  | Academic terms and participation overrides | C | Partial: term calendar exists; role-specific windows not established | ADAPT | P0 calendar; P2 overrides | M | portal; native read | WP-3 | WP-4 (calendar), WP-39 (overrides)
C-3  | School/class/section structure | C | Partial: classes and sections exist; scope and identity need reconciliation | ADAPT; SKIP cross-listing initially | P0 | M | portal; native picker | - | WP-3
C-4  | Parent/observer linking and pairing | C | Partial: guardian relationships and OTP verification exist | ADAPT | P0 relationships; P1 pairing | M | portal admin; native accept | WP-3, WP-1 | WP-9 (P0), WP-22 (P1)
C-5  | Temporary teacher enrolments | C | Missing in bounded search | ADAPT | P2 | M | portal; native duties | WP-3, WP-11 | WP-40
C-6  | SIS CSV import, diffing, recovery | C | Partial: durable student/staff jobs; separate class import flow | ADAPT | P0 reliable import; P2 destructive sync | L | portal | WP-3, WP-8 | WP-8 (P0), WP-38 (P2)
C-7  | User merge and split | C | Missing in bounded search | ADAPT narrowly | P2 | L | portal | WP-3, WP-8 | WP-41
C-8  | Terms-of-service acceptance | C | Partial: versioned consent receipts exist | ADAPT | P1, subject to legal release requirements | M | portal + native | - | WP-33
C-9  | Self-enrolment | C | Missing in bounded search | ADAPT for optional TVET; SKIP automatic K-12 admission | P3 | M | portal policy; native request | WP-3, WP-9 | WP-47
D-1  | Modules, requirements, locking | D | Partial: material progress exists; no module vocabulary found in scoped search | ADAPT | P1 | L | portal authoring; native checklist | WP-13 | WP-32
D-2  | Pages and files | D | Partial: scoped material creation; public-URL upload path needs attention | ADAPT | P1 | M | portal authoring; native reader | - | WP-13
D-3  | Classic question banks | D | Missing in scoped source search; question-table foundation exists | ADAPT | P2 | M | portal | WP-13 | WP-43
D-4  | Quiz attempts, timing, access codes | D | Partial: baseline tables; no matching quiz controller found | ADAPT | P2 | L | portal setup; native attempts | WP-2, WP-43 | WP-44
D-5  | Quiz grading and statistics | D | Partial foundation only; no working engine established | ADAPT | P2 (advanced statistics P3) | L | portal marking; native review | WP-6, WP-44 | WP-45
D-6  | New Quizzes | D | No integration vocabulary found in scoped search | SKIP integration; REA candidate | P3 | L | portal config only if ever approved | - | WP-50 (conditional)
D-7  | Outcomes, proficiency, mastery | D | Partial: TVET units/results, not structured outcome mastery | ADAPT | P1; P0 only for an approved mandatory competency-reporting journey | L | portal authoring/rollup; native observation | WP-5, WP-2 | WP-30, WP-31
D-8  | Discussion topics | D | Partial: writes exist; portal reads conceal failures | ADAPT | P2 | M | portal moderation; native thread | WP-2 | WP-46
D-9  | Course pacing | D | Missing in scoped source search | ADAPT narrowly | P3 | M | portal planner; native plan | WP-32 | WP-48
E-1  | Selective offline downloads, local DB | E | Partial; Drift and backend packs exist, native pack/quota integration not found by bounded search | ADAPT | P1 | L | native manager; portal publish | WP-2, WP-3 | WP-23, WP-24
E-2  | Durable operation queue, retries, conflicts | E | Partial; builders exist, active persistence and conflict policy diverge from target | ADAPT | P0 | L | native; portal review | WP-1 | WP-2
E-3  | Push registration, notification privacy, deep links | E | Partial; registration, rotation callbacks, route allowlist exist | ADAPT | P1 | M | native; portal policy | WP-1 | WP-14
E-4  | Parent child switching, actionable alerts | E | Partial; guardian relationships and grade card exist, selector/threshold symbols not found | ADAPT | P1 (threshold customisation P2) | L | native; portal policy | WP-9, WP-14 | WP-20, WP-51
E-5  | Teacher grading on phones | E | Exists in source; end-to-end governed offline partial | ADAPT | P0 | M | native; portal moderation | WP-2, WP-5, WP-6 | WP-12
E-6  | Teacher attendance on phones | E | Exists in source; strengthen custody, reconciliation, conflict | ADAPT | P0 | M | native; portal corrections | WP-1, WP-2, WP-3 | WP-11
E-7  | Login, session authority, shared-device recovery | E | Partial; duplicate token persistence remains | ADAPT | P0 | L | native; portal separate BFF | - | WP-1
E-8  | Low-bandwidth paging, images, caching | E | Partial; bounded mechanisms exist, measured budgets not established | ADAPT | P1 | M | native; portal media prep | - | WP-25
E-9  | Accessibility of daily and recovery journeys | E | Partial; specific semantic controls exist, whole-app conformance not established | ADOPT | P0 acceptance criterion | M | all surfaces | - | gate on every WP (section 3 "Common gates")
F-1  | Roll Call attendance | F | Partial: native attendance models exist | SKIP the tool, keep our own | P0 (own build) | M | native | WP-1, WP-2, WP-3 | WP-11
F-2  | New Quizzes (quiz LTI) | F | Not checked | ADAPT, observe | P2 | L | portal | - | none (see conflict C-11)
F-3  | Studio (media) | F | Not checked | SKIP | P3 | S | - | - | -
F-4  | Data services (Data 2) | F | Not checked | SKIP | P3 | M | - | - | -
F-5  | Mastery Connect | F | Not checked | SKIP | P3 | S | - | - | -
F-6  | Catalog | F | Not checked | SKIP | P3 | S | - | - | -
F-7  | Credentials/badges | F | Not checked | SKIP | P3 | S | - | - | -
F-8  | Impact (Pendo) | F | Not checked | SKIP | P3 | S | - | - | -
F-9  | AI (conversations, embeddings) | F | Partial: AI settings only | ADAPT, later | P3 | L | not stated | - | - (no design yet)
F-10 | Fees, M-Pesa, transport, hostel | F | Partial: models exist, completeness unchecked | ours to build | P0 | L | not stated | - | - (needs inventory first; see C-12)

Row count: 12 (A) + 8 (B) + 9 (C) + 9 (D) + 9 (E) + 10 (F) = 57.

---------------------------------------------------------------------------------------------------
## 3. Candidate work packages (reconciliation input, not a build sequence)
---------------------------------------------------------------------------------------------------

Each WP is a candidate bundle for docs/architecture/BLUEPRINT_RECONCILIATION.md. Until a WP has a
requirement id in docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, an acceptance criterion and a
recorded decision, it is text, not work. The grouping into P0..P3 blocks and the "Depends on"
lists preserve the studies' judgments for the reconciler; they do not order anyone's work.

### Common contract (applies to every WP; WPs below add only what is specific)

Backend
- Every new school-operational table: `id`, non-null `tenant_id`, non-null leaf `organization_id`
  (ADR-006 point 5; docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md:32-49), plus the
  resource ids. Composite FKs or triggers prove same-tenant, same-leaf, non-group-root references
  (SCHOOL-SCOPE-AC-002). Null scope is never a wildcard. RLS enabled. Studies that write
  `school_id` mean this leaf `organization_id`; see conflict C-7.
- Schema changes are new files `supabase/migrations/YYYYMMDDHHMMSS_description.sql`; never edit an
  existing migration. How backend/prisma/schema.prisma is kept in step with a migration was not
  verified here; follow the repo's current procedure.
- Prisma uses service_role and bypasses RLS, so every query carries explicit tenant + leaf +
  resource predicates. Scope is derived server-side, never from a client claim.
- NestJS endpoints: class-validator DTOs, UUID checks, bounded strings/arrays, closed enums,
  decimals as strings. Lists use cursor pagination, limit <= 100. Effectful POSTs carry a durable
  `Idempotency-Key` bound to intent, actor, scope and payload (same key + same payload returns the
  original effect; same key + different payload is a conflict). Mutable records take an expected
  version. Authorization denials are logged without protected identifiers.
- Regenerate backend/openapi.json with `pnpm --filter backend swagger:export`; regenerate the TS and
  Dart projections only through the pinned scripts; never hand-edit generated files.
- Caps: backend service 200 lines, controller 150, portal source 300, Flutter lib 200. Split into
  helpers rather than weaken a guard.

Clients
- Portal: MUI v7 with sx/styled; calls go through @brightpath/shared/api and the /api BFF. No
  Supabase SDK calls for business data.
- Flutter: Material 3/Cupertino; consumes brightpath_mobile_api (packages/dart-sdk/mobile). No
  WebView. No arbitrary HTTP in the queue.
- Offline wording in each WP is a candidate for profile approval, not permission to queue. Only
  generated, allowlisted operations enter Drift. Publication, approval, authority changes and
  provider ceremonies stay online.

Common gates (every WP's "tests" include these)
- Tenant isolation, sibling-leaf isolation, group-root refusal, forged-scope refusal.
- DTO validation, page 101 rejected, cursor stability.
- Same-key retry vs different-payload conflict; lost-response reconciliation; stale-version refusal.
- Protected-data redaction in logs and error bodies.
- Native WPs only: semantic-tree assertions plus a TalkBack/VoiceOver run (E-9 acceptance
  criterion); account-switch/logout purge test; measurement on the profile's named low-end Android
  device under the adverse-network profile. Thresholds are the profile's, not invented here.

PR sizing. Sizes S/M/L are the studies' relative judgments. "One PR (<~1500 lines)" is my judgment
from those sizes and is unverified until the work is done. Where a study size is L, the WP is
already cut to one vertical slice; if it overruns, split at the line named in "Split point".
Backend + portal + Flutter slices of one capability may be separate PRs, each independently
shippable behind the profile; WPs say so.

Grouping (a proposal for the reconciler, not an order of work): P0 block (WP-1 to WP-12), P1
(WP-13 to WP-33), P2 (WP-34 to WP-46, WP-51), P3 (WP-47 to WP-50). "Depends on" records
technical prerequisites between candidates. Owner decisions gate some WPs (section 4).

---------------------------------------------------------------------------------------------------
### P0 block
---------------------------------------------------------------------------------------------------

#### WP-1  Native session authority and shared-device custody   [E-7, P0, L]
Gate: Owner decision 3 (at-rest provider-session representation ADR). apps/flutter/AGENTS.md says
the native profile stays disabled until that decision is approved and proved.
- Goal: one native session authority and one platform-backed provider-session representation; no
  separate persisted access/refresh token copy; locked-storage recovery; safe logout, restore and
  next-principal isolation.
- Backend: optional `native_session_bindings` (tenant_id, organization_id, principal_id,
  installation_ref, session_generation, revoked_at, recovery_status; never credentials). Endpoints:
  GET /me/mobile-context; idempotent POST /mobile/session-bindings and
  POST /mobile/session-bindings/:id/revoke. DTOs must not let a caller choose principal or scope.
- Portal: operator-approved revocation/support view with redacted state (portal keeps its own
  ADR-005 BFF session; unchanged).
- Flutter: remove the duplicate access_token/refresh_token persistence; explicit "remote revocation
  pending" state; no prior-principal display while cleanup is incomplete; read-cache wipe that does
  not swallow failures.
- Offline: first login, new school binding and provider recovery need connectivity. Unacknowledged
  intent is preserved under inaccessible custody, not erased.
- Tests: concurrent refresh; user change during hydration; revoked session; locked Keystore/Keychain;
  device restore; process death; cleanup failure; offline logout; next-principal isolation.
- Extends (per study): apps/flutter/lib/core/auth/auth_service.dart:83-127;
  secure_supabase_local_storage.dart:43-55; auth_token_store.dart:15-21;
  auth_offline_wipe.dart:25-40.
- Size: L. Split point: backend binding endpoints / Flutter custody change.

#### WP-2  Typed Drift operation queue and mobile intent receipts   [E-2, P0, L]
Depends on WP-1.
- Goal: replace the active secure-storage JSON queue with typed Drift operation records; replace
  unconditional "keep mine" overwrite with version-bound correction; preserve intent through crashes.
- Backend: `mobile_intent_receipts` (tenant_id, organization_id, principal_id,
  catalogue_operation_id, intent_id, idempotency_key_hash, payload_digest, base_version, outcome,
  effect_id, retention) only where the operation catalogue requires it. GET
  /mobile/intents/:intentId/outcome (authenticated, request-bound). Receipt/review lists <= 100.
- Portal: restricted conflict/correction review. No universal "force overwrite".
- Flutter: Drift records carrying principal, tenant, leaf school, session generation, dependency
  order, lease, attempt classification, reconciliation id. Separate states: pending, rejected,
  conflicted, indeterminate. Unknown kinds and generic HTTP material fail before persistence.
- Offline: this WP is the boundary every later "queue X" depends on.
- Tests: kill before send / after send before reply / after commit; concurrent foreground and
  background claims; lost acknowledgement; duplicate delivery; saturation (current cap 500); clock
  rollback; revocation; schema upgrade; conflicting edits. Prove one logical effect, no silent
  intent loss.
- Extends: apps/flutter/lib/core/offline/sync_operation.dart:5-45,84-106; sync_queue.dart:22-42;
  sync_queue_persistence.dart:144-157; sync_queue_conflict_mutations.dart:81-107;
  sync_service.dart:64-79; background_sync.dart:168-179; core/database/app_database.dart:35-86.
- Size: L. Split point: Drift storage migration / conflict-policy change.

#### WP-3  School structure and enrolment lifecycle   [C-3 P0 M + C-1 P0 M]
- Goal: one coherent, leaf-scoped class/stream identity and named enrolment transitions, so the
  first attendance register is accurate and recoverable.
- Backend: add direct leaf `organization_id` to class_sections (new migration, backfill from
  parent class, composite consistency constraint); keep class id, stream id and subject-offering id
  distinct (class-id vs section-id confusion is a test). Extend student_enrollments with
  effective_from/effective_to, version, source, transition reason. Endpoints:
  GET/POST /schools/:schoolId/classes, GET/POST .../classes/:classId/sections,
  GET/POST /schools/:schoolId/enrolments, named transition POSTs (withdraw, complete, transfer);
  no arbitrary state assignment. Keep legacy `active` and canonical `enrolled` readable.
- Portal: MUI class/stream tree with capacity and teacher assignment; roster with effective-state
  explanation and transfer preview.
- Flutter: read-only assigned class/stream picker and current roster with last-sync time.
- Offline: approved assigned-roster snapshots only; no queued placement or structural moves.
- Tests: legacy-status compatibility; transition races; transfer atomicity; boundary-time; duplicate
  requests; sibling-school denial; concurrent capacity claims; history preserved.
- Extends: backend/prisma/schema.prisma:1181-1207 (class_sections), 1240-1249 (classes),
  4526-4551 (student_enrollments); students/enrollment-status.ts:18-31;
  enrollments/enrollment-status-guard.ts:23-40; enrollment-update-transition.helper.ts:17-38;
  classes/classes.service.ts:100-103.
- Size: M + M. If over budget, split enrolment transitions from class/section scope work.

#### WP-4  School-applicable terms and grade-entry windows   [C-2 P0 calendar M + A-3 P0 M]
Depends on WP-3.
- Goal: each school has its own current term and an explicit grade-entry window with controlled
  close/reopen; no tenant-wide current-term ambiguity.
- Backend: keep `terms` as the tenant template; add a leaf-scoped school-applicability row with the
  school's dates and current flag (decision C-3). `term_grading_windows` (term applicability ref,
  entry_opens_at, entry_closes_at, timezone, state, version) and immutable reopening events with
  reason and actor. Endpoints: GET/POST /schools/:schoolId/terms; GET /terms/:id/grading-window;
  POST .../grading-window-revisions, .../close-grading, .../reopen-grading.
- Portal: MUI calendar editor with impact preview; closure checklist.
- Flutter: term summary, entry-eligibility and closing-warning badge.
- Offline: calendar reads only. Marks captured before closure stay pending; on reconciliation the
  server rechecks closure and exposes a conflict, never silently backdating.
- Tests: school-specific current-term selection; adjacent/overlapping dates; timezone and leap-day
  boundaries; closure/save race; explicit reopening; referenced-term archival.
- Extends: backend/prisma/schema.prisma:5183-5206, :631, :2346; academic/academic-term-write.helper.ts:16-79,117-132.
- Size: M + M.

#### WP-5  School-approved grading policy version   [A-2, P0, M]
- Goal: remove silent policy substitution from official results. An immutable, versioned policy
  contains scale (unit, maximum, labels, bounds, fractional-mark placement), rounding (mode, decimals,
  stage; no default), weights (must sum to the school's stated total) and unmarked-work treatment.
  Missing policy fails closed.
- Backend: `grading_policy_versions` and child band rows (leaf-scoped, immutable after publish,
  supersede instead of edit). Bind assessments and published results to a version id. Endpoints:
  POST /grading-schemes, POST /grading-schemes/:id/revisions, POST
  /grading-scheme-revisions/:id/activate, GET .../preview. Exact decimals as strings. Country
  adapters (KE, NG, GH, ZA, UG) are NOT in this WP; each needs its own authority review (A study).
- Portal: MUI policy editor with import preview and boundary tester.
- Flutter: read-only scheme explanation; cached approved revision travels with captured marks.
- Offline: activation online only.
- Tests: every boundary, gaps/overlaps, missing policy fails closed, weights-sum rejection, golden
  vectors at band boundaries, historical results unchanged after a later supersede.
- Extends: backend/prisma/schema.prisma:2384-2399 (grading_systems, legacy; retired on the enabled
  path per lessons doc 3.1); grades/grades-scale.helper.ts:115-140 (fixed A-F fallback removed);
  grades/grades-average.helper.ts:29-44.
- Size: M. Inputs required from the school: Owner decision 2.

#### WP-6  Grade versions, correction history, gradebook entry   [A-10 core, P0, L]
Depends on WP-4, WP-5.
- Goal: transactional, append-only history for every mark change; recoverable teacher entry with
  conflict detection.
- Backend: `grade_versions` (append-only; tenant_id, organization_id, grade/assessment ref, exact
  value, policy_version_id, reason, actor, capability, intent_id, source) with a "current" projection
  (decision C-5: this is the one table both A's GradeRevision and E's GradeCorrection mean). Audit fact
  written in the same transaction and linked, not copied. Revoke UPDATE/DELETE. Endpoints:
  GET /gradebook (cursor <= 100), GET /grades/:id/revisions, GET /assessments/:id/grade-entry,
  POST /assessments/:id/grade-intents, POST /grades/:id/corrections (new version through approval,
  never in-place). Rechecks the WP-4 grading window. Backfill from existing grades rows; stop
  relying on the mutable row and on a DB-rounded percentage.
- Portal: MUI grid with history drawer and separation-of-duty controls.
- Flutter: handled in WP-12.
- Offline: only allowlisted, version-bound mark-entry intents (via WP-12).
- Tests: stale base; two teachers; blank vs zero; audit-write rollback; closed term; published
  result immutable; fractional marks; lost reply with committed version.
- Extends: grades/grade-audit.helper.ts:32-47,63-69,98-114; grades/grades-assessments.service.ts:165-176;
  export/export-grades.controller.ts:53-56; backend/prisma/schema.prisma:2339-2358.
- Size: L. Split point: version table + write path / portal history UI.

#### WP-7  One authoritative publication boundary   [A-12, P0, M]
Depends on WP-6.
- Goal: reconcile verification, release, `is_published` and learner visibility into a single
  server-side grade-state enum (draft, submitted, [moderated], approved, published, withdrawn;
  correction = new version) with publication as one recorded event on one approved version.
- Backend: `grade_publications` (immutable; version set, audience, publisher, time, policy_version_id,
  version). Endpoints: POST /assessments/:id/publications, POST /grade-publications/:id/corrections,
  GET /grade-publications/:id/status. Concurrent release is singular. Notification retries do not
  duplicate effects. Audience stays STAFF-only until a profile adds others (decision C-1).
- Portal: MUI release checklist and preview. Flutter: publication receipt.
- Offline: no release/hide queue; approved published snapshots only.
- Tests: marks never visible before release; concurrent release singular; lost response reconciles;
  withdrawn removes from projection but keeps history.
- Extends: grades/grades-verification.controller.ts:78-87; grades-assessment-transition.helper.ts:15-49;
  grades-assessments-workflow.service.ts:121-139,158-178; grades-learner-visibility.helper.ts:15-29.
- Size: M.

#### WP-8  Durable onboarding import (students, staff, classes)   [C-6 P0, L]
Depends on WP-3.
- Goal: resumable, non-destructive onboarding; omission never withdraws anyone.
- Backend: extend the existing bulk-import jobs and row-effect receipts (do not add a second
  queue); add classes/sections to the durable entity union; school-scoped source identity mapping;
  immutable preview plan; per-row action and version expectations. Key (tenant, leaf, learner
  number) as an opaque, normalised string. Endpoints: POST /schools/:schoolId/imports/preview,
  POST /imports/:id/commit; keep paginated job and error reads. Item-atomic, chunked, restartable.
- Portal: MUI mapping, before/after preview, error-row view (no file export unless approved),
  progress. Retire the browser-driven per-row class import loop.
- Flutter: none (at most an authorised status summary).
- Offline: none; connection loss must allow retrieving the existing job, not starting a new one.
- Tests: Unicode names, leading zeros, malformed rows, duplicate source identities, crash after row
  commit, retry without duplicate effects, mixed outcomes, concurrent manual edit, truncated paste.
- Extends: backend/src/import/bulk-import.controller.ts:56-145; bulk-import.types.ts:4,18-25;
  backend/prisma/schema.prisma:6511-6565; apps/portal/src/components/onboarding/steps/imports/hooks/useClassesImport.ts:169-193.
- Size: L. Split point: server job path for classes / portal preview UI.

#### WP-9  Administered guardian relationship, end to end   [C-4 P0 relationships, M]
Depends on WP-3. Gate: Owner decision 1 (lessons doc 1.7 says build nothing for guardians in
release 1 until a profile admits it).
- Goal: prove the real effect of guardian verification on educational-data access; school-assisted
  linking without student credentials or student-generated codes.
- Backend: lifecycle/version on `student_guardians`; one capability per purpose (access, pickup,
  payment) each separately approved; atomic creation of the relationship with the verification;
  immediate protected-boundary denial after revocation. Endpoints: POST
  /schools/:schoolId/students/:studentId/guardian-invitations (staff-issued, token digest, expiry,
  single use), named revocation POST, paginated GET /me/children.
- Portal: MUI linking and custody review (fix the parent-facing dialog/staff-role mismatch in the
  verification path). Flutter: arrives with WP-22.
- Offline: no issuance, redemption or new grant offline.
- Tests: simultaneous redemption; expired/revoked code; wrong account/school; relationship creation
  atomic with verification; revocation takes effect at next protected request; shared-phone leakage.
- Extends: backend/prisma/schema.prisma:4566-4583; misc/misc-guardian-verify.service.ts:26-31,137-186;
  misc-guardian-otp-delivery.service.ts:23,42-98; misc-guardian-verification-scope.helper.ts:9-14;
  apps/portal/src/components/parents/VerifyParentDialog.tsx:43-47,77-85.
- Size: M.

#### WP-10  Announcement scheduling and read receipts   [B-2, P0, M]
- Goal: stop forcing publish-now; add draft/scheduled/published/expired, expiry, and per-user read
  state.
- Backend: `status` enum next to `is_published` with backfill migration; `announcement_receipts`
  (tenant_id, organization_id, announcement_id, user_id, read_at; unique (announcement_id, user_id)).
  DTOs: publish_at (>= now, or null for draft), expires_at (> publish_at); remove the hardcode.
  Endpoints: POST /announcements/:id/read (idempotent), GET /announcements?status (cursor <= 100),
  GET /announcements/:id/receipts (staff only, paginated). Scheduler flips scheduled to published
  using an idempotent claim (same style as the broadcast claim helper).
- Portal: schedule picker, status filter, read-count column. Flutter: list with unread badge.
- Offline: queue `mark_announcement_read` (after WP-2); composing is online-only.
- Tests: invisible to parents before publish_at; double read = one receipt; scheduler double-run
  sends once; expires_at <= publish_at is 400; cross-school read denied.
- Extends: communication/communication-announcement-input.helper.ts:22-23;
  announcement-visibility.ts:8-9; communication-announcements.controller.ts:51,72,95,115,134;
  backend/prisma/schema.prisma:571,610; apps/portal/src/pages/communication/AnnouncementsPage.tsx,
  ComposeAnnouncementDialog.tsx. Uses organization_id; no new school_id column (C-7).
- Size: M.

#### WP-11  Native attendance, end to end   [E-6 P0 M, F-1 P0 M]
Depends on WP-1, WP-2, WP-3. Own domain; no Canvas/Roll Call dependency.
- Goal: downloaded roster -> durable intent -> authoritative acknowledgement, with school-local
  dates and conflict recovery.
- Backend: keep attendance_records/attendance_entries; add exact leaf bindings and version/
  correction metadata; school-local dates stay dates. Endpoints: GET /classes/:id/attendance-roster
  (<= 100, complete-page signal), POST /classes/:id/attendance-intents (roster membership, date/term
  policy, statuses, payload bounds, base version, idempotency).
- Portal: register review and audited correction screen. Flutter: large controls, explicit
  "unmarked", outstanding-count summary, honest pending vs server-confirmed.
- Offline: queue approved attendance intents from an authorised cached roster only. Never mark an
  unloaded pupil; never turn "not marked" into "absent".
- Tests: timezone/date boundary; incomplete roster pages; duplicate class/date intent; transfer;
  stale correction; concurrent teachers; full queue; lost acknowledgement.
- Extends: apps/flutter/lib/features/attendance/screens/attendance_offline_save.dart:9-60;
  backend/prisma/schema.prisma:892-908 (and models at :368, :839, :866).
- Size: M.

#### WP-12  Native teacher grade entry   [E-5, P0, M]
Depends on WP-2, WP-5, WP-6, WP-4.
- Goal: reliable numeric entry (competency entry later via WP-31) on downloaded assessment and
  scale versions.
- Backend: uses WP-6 endpoints; validates decimal precision, maximum marks, term state and policy
  membership.
- Flutter: compact roster entry, localised decimal input, unsaved/pending status, row-specific error
  recovery. Portal: unchanged (WP-6).
- Offline: approved grade-entry intents against downloaded versions; approval and publication online.
- Tests: fractional marks; invalid maxima; changed scale; closed term; stale base; two teachers;
  lost reply where the replacement version cannot yet be fetched.
- Extends: apps/flutter/lib/features/grades/providers/grade_entry_notifier_save.dart:94-139,159-176;
  backend/prisma/schema.prisma:2339-2358.
- Size: M.

---------------------------------------------------------------------------------------------------
### P1 block
---------------------------------------------------------------------------------------------------

#### WP-13  Private learning resources and truthful lists   [D-2, P1, M]
Start of the P1 block because it closes a legacy path (conflict C-9).
- Goal: remove the public-URL upload path; deliver private content by reserve -> transfer exact
  bytes -> confirm through NestJS; paginate material reads; text-first pages.
- Backend: `content_pages`, immutable `content_page_versions`, `content_assets`, `content_releases`
  (store object identity, not a signed URL). Endpoints: GET/POST /learning/pages,
  POST /:id/versions, /:id/publish; POST /learning/assets/reservations and /:id/confirm. Fix the
  `take: 1000` list to cursor <= 100. Sanitise bodies. Uploads in other lanes stay as the lessons
  doc has them (files off in release 1 unless a profile enables them).
- Portal: page editor, revision comparison, asset list, download-size preview. Flutter: text-first
  reader (downloads arrive in WP-24).
- Offline: none new; never cache private signed URLs.
- Tests: stored XSS; unauthorised byte access; expired capability; revoked enrolment; stale
  revision; page 101.
- Extends: lms/lms-materials-create.service.ts:119-120,131-172; lms/lms-reads.service.ts:70-94.
- Size: M. Split point: security fix (public URL + pagination) lands first as its own PR.

#### WP-14  Push bindings and opaque notifications   [E-3, P1, M]
Depends on WP-1.
- Goal: a device-token table with lifecycle, and notifications that carry an opaque hint (not
  grades, balances or message bodies).
- Backend: one table `mobile_push_bindings` (decision C-4; replaces B's push_devices and E's
  MobilePushBinding naming): tenant_id, organization_id, principal_id, installation_ref, platform,
  app_build, encrypted token, token_hash, session_generation, consent_state, deactivated_at.
  Migrate off the tenant_settings JSON blob (cap 10 per user). Harden POST
  /notifications/device-token; idempotent rotation/deactivation; GET /mobile/events cursor feed <= 100.
- Portal: redacted binding health and revocation; never show tokens.
- Flutter: foreground display uses a local generic string, not remote title/body; one navigation
  resolver for push taps and app links with route allowlist.
- Offline: store at most a bounded opaque wake hint; no cursor advance before authenticated sync.
- Tests: permission denied; repeated registration; token rotation; late callback after logout;
  reinstall; malformed links; wrong principal/school; revoked child relationship; device-token
  ownership transfer evicts old user.
- Extends: apps/flutter/lib/core/notifications/push_notification_service.dart:80-117,143-150;
  notification_router.dart:86-93; backend/src/notifications/notification-push.service.ts:5,26;
  notification-device-tokens.service.ts:7-9.
- Size: M.

#### WP-15  Channel health and delivery reports   [B-4, P1, M]
Depends on WP-14. Closed-service behaviour is an REA candidate (section 5).
- Goal: per-contact health (unreachable, opted_out) and a fallback chain so paid SMS is not wasted.
- Backend: `contact_channels` (tenant_id, organization_id, user_id, type, address_hash, state
  unverified|active|unreachable|opted_out, fail_count, last_failure_at, last_success_at),
  `delivery_attempts`; a provider-agnostic ChannelProvider port returning delivered | transient |
  permanent | invalid_address (provider stays tenant configuration; WhatsApp stays a candidate, not
  default). POST /provider-callbacks/:channel (signature verified, rate limited, idempotent by
  provider message id); GET /contact-channels (<= 100); POST /contact-channels/:id/reverify.
  Record the contact owner, not the device user.
- Portal: delivery report per announcement and a "fix contact" list. Flutter: in-app notification
  inbox as zero-cost fallback.
- Offline: inbox read-state sync only.
- Tests: permanent failure skips next send; three transient failures escalate; replayed callback is
  idempotent; SMS daily limit stops sends and leaves item queued.
- Extends: communication/sms/sms-sender.service.ts:37-49; backend/prisma/schema.prisma:4149 (sms_settings),
  :6107; exams-messages/message-channel-registry.helper.ts:6-9.
- Size: M.

#### WP-16  Notification frequency, digests, quiet hours   [B-3, P1, M]
Depends on WP-15.
- Goal: immediately | daily digest | never per category x channel, quiet hours enforced in the
  school time zone, and a server-owned "urgent" class (fees overdue, closures, safeguarding,
  meeting reminders) that bypasses digest and quiet hours. Clients cannot mark anything urgent.
- Backend: `notification_category_policies`; quiet_start/quiet_end/timezone on preferences;
  `digest_queue` with a claim column. GET/PUT /notifications/policies (bulk <= 100, idempotent),
  PUT /notifications/quiet-hours. Weekly and per-course overrides excluded.
- Portal and Flutter: category x channel settings grid.
- Offline: policy edits as an allowlisted `set_notification_policy` only where the operation
  catalogue declares last-write-wins (conflict C-6); digest delivery is server-only.
- Tests: N items = one send at due_at; urgent bypass; never sends nothing; midnight-crossing window
  in school zone; cross-tenant rows rejected.
- Extends: notifications/notification-prefs.util.ts:49-51; notification-quiet-hours.helper.ts:1;
  notification-preferences.controller.ts:38,49,66; backend/prisma/schema.prisma:3339,7894.
- Size: M.

#### WP-17  Conversation participant state and batch send   [B-1, P1, M]
Depends on WP-2.
- Goal: per-participant unread/read/archived and starred; one private thread per recipient as the
  default for bulk sends; batch resource with status.
- Backend: columns on conversation_participants; `message_batches` (state created|sending|sent|
  partial|error, counts, idempotency key unique per tenant+creator). POST /messages/batches
  (<= 100 recipients or an audience selector), GET /messages/batches, PATCH
  /conversations/:id/participant. Larger audiences use the existing broadcast path.
- Portal: inbox with "individual replies" default and a batch progress chip. Flutter: archive/unread
  gestures.
- Offline: `send_message` (already client_message_id-keyed) and `set_thread_state`; batch creation
  stays online because the server resolves audiences.
- Tests: 150 recipients handled as designed; replay = one batch; cross-tenant/leaf recipient
  rejected; new message revives archived thread; chunk failure ends `partial` and retriable.
- Extends: backend/prisma/schema.prisma:1435,1459,1400,3249; messages/messages-send.service.ts:94;
  messages/conversations-crud.controller.ts:84,120,136; communication/comm-broadcast.dto.ts:46.
- Size: M.

#### WP-18  Calendar series and agenda   [B-7, P1, M]
Depends on WP-4.
- Goal: bounded term-tied recurrence with one/following/all edit scope and cancellation reason; the
  timetable stays its own model and is projected into a read-only "my day" feed.
- Backend: `calendar_event_series` (until required, <= term end, time_zone) and
  `calendar_event_occurrences` (timestamptz, state, overrides; unique (series_id, starts_at));
  materialise on create, cap ~200. POST /calendar/series, PATCH /calendar/occurrences/:id?scope=,
  POST .../cancel; reads by window <= 92 days, limit <= 100. No open-ended series.
- Portal: MUI calendar with scope dialog. Flutter: agenda merging occurrences and timetable (a
  calendar feature does not exist yet).
- Offline: cached read-only term agenda; authoring online.
- Tests: cap accepted, cap+1 rejected; "following" splits correctly; cancelled hidden from
  guardians; cross-leaf never returned. Uses organization_id (C-7).
- Extends: calendar/calendar-events.service.ts:38-53,154-156; calendar/calendar.controller.ts:56,93,132;
  backend/prisma/schema.prisma:1051,5251,5285,7566,7583; apps/flutter/lib/features/timetable/.
- Size: M.

#### WP-19  Parent-teacher meeting booking   [B-8, P1, L]
Depends on WP-9, WP-16. Needs guardian accounts (Owner decision 1).
- Goal: race-safe slot booking, one slot per child per teacher, plus a walk-in list for
  low-connectivity parents.
- Backend: `meeting_sessions`, `meeting_slots` (DB exclusion constraint against per-teacher
  overlap), `meeting_bookings` (state booked|cancelled|attended|no_show, idempotency key). Row-locked
  reservation returning conflict when full. POST /meetings/sessions, POST .../slots:bulk (<= 100),
  GET slots (cursor <= 100), POST /meetings/slots/:id/book, POST /meetings/bookings/:id/cancel (not
  after start). Guardian-to-student and teacher-to-class links verified every call. Reminder uses
  the WP-16 urgent class.
- Portal: session setup, slot generator, printable roster. Flutter: slot picker per child, "my
  bookings".
- Offline: cached bookings read-only; booking and cancelling need connectivity; queue nothing.
- Tests: 50 concurrent bookings -> exactly one; same key returns original; other-child/other-school
  guardian refused; per-student limit; cancel after start fails; DB rejects overlap.
- Extends: nothing in BrightPath to extend (no model exists); adjacent calendar_events.meeting_url.
  Parent-teacher message threads: messages/conversations-parent-teacher.controller.ts:39-81.
- Size: L. Split point: backend + portal setup / Flutter booking.

#### WP-20  Guardian alerts and child-scoped parent home   [B-5 P1 M + E-4 P1 L]
Depends on WP-9, WP-7, WP-11, WP-14, WP-16. Needs guardian profile (Owner decision 1).
- Goal: a child switcher with fenced requests and a small, server-defined alert set.
- First trigger set: attendance exception and published-result notice (E's narrower start). Grade-
  below-pass-mark waits for a school pass mark from WP-5 (C-8). Fee-overdue waits for the F-10
  inventory. Missing homework waits for WP-28.
- Backend: `guardian_alert_rules` and `guardian_alerts` (decision C-4: B's names; E's preference/state
  are the same thing), unique (rule_id, source_ref) so a trigger fires once; retention window.
  Link active and leaf-scoped at create and at fire time. GET/PUT /guardians/me/alert-rules (<= 100),
  GET /guardians/me/alerts, POST .../dismiss (idempotent), GET /students/:id/guardian-summary.
  Server job evaluates after attendance close, grade publication and invoice due. Alert bodies never
  contain other students' data.
- Portal: read-only list plus school-side defaults. Flutter: child picker; every request and cache
  key includes selected child and exact school; switching fences stale responses; alert list and
  settings.
- Offline: switch only among already authorised cached children; queue `dismiss_alert` if
  allowlisted; no add-child or authority change offline.
- Tests: unlinked guardian gets nothing; rerun fires once; other-school rule rejected; delayed
  response from previous child; custody removal; unpublished results never alert; shared-phone logout.
- Extends: apps/flutter/lib/features/dashboard/providers/parent_dashboard_provider.dart:29-46;
  screens/parent_home_screen.dart:37-40; backend/src/guardians/guardians-links.service.ts;
  parents/parents-access-scope.helper.ts; backend/prisma/schema.prisma:7939 (risk_alerts is staff-
  facing and not reused as-is).
- Size: M + L. Split point: backend rules/job / Flutter picker and alert UI.

#### WP-21  Student and parent grade summary   [A-11, P1, M]
Depends on WP-7, WP-20.
- Goal: one server-calculated, released-only summary reused by native and portal reports; remove the
  portal's separate points-ratio calculation.
- Backend: `grade_summary_snapshots` (learner, term, policy_version_id, calculation_version,
  publication_version, generated_at). GET /me/grade-summaries,
  GET /guardian/learners/:id/grade-summaries, GET /grade-summaries/:id/components. Distinguish no
  result from zero.
- Portal: report preview. Flutter: learner switcher, subject cards, freshness and provisional/final
  meaning.
- Offline: approved released snapshots with visible age; no local authoritative recalculation.
- Tests: identical totals across surfaces; withdrawn learners; guardian revocation; sibling leakage.
- Extends: apps/portal/src/pages/parent/ChildGrades.tsx:68-85; grades/grades-average.helper.ts:29-44;
  grades-learner-visibility.helper.ts:20-29; apps/flutter/lib/features/grades/screens/grades_screen.dart:13-32,94-120.
- Size: M.

#### WP-22  Guardian self-service pairing   [C-4 P1, M]
Depends on WP-9, WP-1.
- Goal: Flutter accept flow for a school-issued code (enter or scan), relationship confirmation,
  child switching entry point, safe sign-out. Never request a child's password; no student-generated
  codes (lessons doc 1.7).
- Backend: POST /me/guardian-invitations/accept (idempotent, atomic with relationship creation).
- Offline: no redemption offline.
- Tests: wrong account; replay; expired; shared phone.
- Size: M.

#### WP-23  Offline pack publishing and manifests   [E-1 backend/portal, P1, L share]
Depends on WP-3.
- Goal: approved, versioned, revocable packs with explicit data classes and byte estimates.
- Backend: `offline_pack_versions` (tenant_id, organization_id, class_id, term_id, version,
  manifest_digest, byte_count, published_at, revoked_at). Evolve GET /lms/offline/packs to cursor
  pagination and leaf/resource authorisation (currently tenant predicate, LIMIT 200); GET
  /lms/offline/packs/:id/manifest; idempotent POST .../download-reservations.
- Portal: pack preparation and publication screen listing exact data classes and size.
- Tests: cross-school selection; revoked pack; expired capability; manifest digest.
- Extends: backend/src/offline/offline-packs.service.ts:122-138.
- Size: M (L study size is shared with WP-24).

#### WP-24  Native download manager   [E-1 native, P1]
Depends on WP-2, WP-23.
- Goal: per-class selection, Wi-Fi preference, byte estimate, progress, last refresh, deletion;
  local byte accounting in Drift; never evict unsent intent for cache space.
- Offline: authorised downloaded reads; never retain signed URLs as reusable capabilities.
- Tests: migration interruption; insufficient disk; partial download; checksum mismatch; logout and
  account-switch isolation. Measure on the profile's low-end device.
- Extends: apps/flutter/lib/core/database/app_database.dart:35-86.
- Size: M.

#### WP-25  Low-bandwidth paging, images, data-saving   [E-8, P1, M]
- Goal: data-saving mode, text-first screens, deliberate media loading, bounded decode memory,
  continuation controls; measured, not assumed, budgets.
- Backend: `media_variants` metadata (tenant_id, organization_id, media_id, variant, byte_count,
  dimensions, digest); GET /media/:id/variants; idempotent POST /media/:id/read-capabilities.
  Lists capped at 100 everywhere this WP touches.
- Tests: metered/capped network; duplicate cursors; expired capability; decode pressure; principal
  switch invalidates caches; actual bytes and memory on the named device.
- Extends: apps/flutter/lib/core/performance/image_optimizer.dart:57-61, image_optimizer_cache.dart:14-56;
  features/timetable/providers/timetable_page_loader.dart:3-4.
- Size: M.

#### WP-26  Assessment categories (weighting)   [A-1, P1, L]
Depends on WP-5, WP-6.
- Goal: school-defined coursework/practical/exam categories with weights; explicit mapping of LMS
  assignments to academic assessments. No drop-rule columns (lessons doc 3.3; see WP-49).
- Backend: `assessment_groups` (term, subject, name, weight, calculation_version) and membership;
  weights per policy must sum to the school total. GET/POST /assessment-groups,
  POST /assessment-groups/:id/rule-revisions, GET .../calculation-preview.
- Portal: category editor with before/after totals. Flutter: compact category breakdown.
- Offline: draft marks only; no category/rule changes.
- Tests: unequal maxima; empty groups; rounding reproducibility.
- Extends: backend/prisma/schema.prisma:628-646,3156-3183; grades/grades-average.helper.ts:29-44.
- Size: L. Split point: model/preview endpoint / portal editor.

#### WP-27  Grade dispositions   [A-5, P1, M]
Depends on WP-6.
- Goal: a closed vocabulary (excused, absent, exempt, not assessed and similar, as the school's
  policy allows) separate from submission lifecycle; excluded and flagged, never zero. No custom
  status catalogue.
- Backend: `grade_dispositions` (closed), `grade_disposition_events` (append-only, reason, actor,
  version). GET /grade-dispositions, POST /submissions/:id/disposition-events.
- Portal: exception register. Flutter: accessible disposition sheet (labelled, not colour-only).
- Offline: disposition drafts only; exemption approval online.
- Tests: excused vs zero; clearing; denominator effect; late/excused precedence.
- Extends: backend/prisma/schema.prisma:743-748; assignments/assignment-submit.helper.ts:188-202;
  assignments/assignment-submissions.service.ts:142-165.
- Size: M.

#### WP-28  Submission attempts and drafts   [A-6, P1, L]
Depends on WP-2, WP-6, WP-13.
- Goal: numbered immutable attempts, versioned drafts, grades bound to an attempt; text-first, with
  attachment bytes only through reserve -> transfer -> confirm.
- Backend: `submission_attempts`, `attempt_drafts` (base_version). POST
  /assignments/:id/submission-attempts, POST /attempt-drafts/:id/revisions,
  GET /submissions/:id/attempts. Submission types a closed enum (lessons doc 4.2).
- Portal: attempt timeline. Flutter: recoverable editor and receipts.
- Offline: allowlisted draft/submit intents.
- Tests: retry duplication; draft/submit race; returned work; attempt limit; stale grade attachment;
  lost-response recovery.
- Extends: backend/prisma/schema.prisma:734-756; assignments/assignment-submit.helper.ts:28-86,187-205,240-276.
- Size: L. Split point: attempt model + grade binding / drafts + Flutter editor.

#### WP-29  Rubric revisions and TVET practical assessment   [A-8, P1 TVET / P2 otherwise, M]
Depends on WP-6.
- Goal: immutable rubric revisions, assignment-rubric binding (use_for_grading, aggregation), per-
  attempt rubric scorings (`rubric_scorings`); criterion evidence kept distinct from an overall
  pass rule.
- Backend: POST /rubrics/:id/revisions, POST /assignments/:id/rubric-bindings,
  POST /submissions/:id/rubric-scorings.
- Portal: criterion/level editor. Flutter: criterion cards. Offline: version-bound assessment drafts.
- Tests: wrong rubric/criterion; changed revision; incomplete criteria; aggregate agreement.
- Extends: backend/prisma/schema.prisma:7680-7737; grades/rubrics-scoring-write.helper.ts:65-104;
  rubrics.controller.ts:54-116; rubrics-scoring.controller.ts:38-99.
- Size: M.

#### WP-30  Outcomes, proficiency scales and explainable rollups   [D-7 backend/portal, P1, L share]
Depends on WP-5.
- Goal: curriculum outcomes and evidence modelled independently of numeric averages; school-approved
  scales and rollup rules only (no Canvas mastery threshold or calculation defaults).
- Backend: `curriculum_versions`, `outcome_groups`, `curriculum_outcomes`, immutable
  `proficiency_scale_versions` and levels, `assessment_outcome_alignments`, `mastery_rollups`
  (policy_version, evidence_revision). Endpoints under /learning/outcome-groups,
  /learning/curriculum-outcomes, /proficiency-scales; GET /learning/students/:id/mastery;
  explicit recalculation/publication.
- Portal: curriculum/scale editor, evidence matrix, explainable rollup report.
- Tests: missing vs below-standard evidence; repeated observations; corrections; policy-version
  change; deterministic rollups.
- Extends: backend/prisma/schema.prisma:1337-1356,1371-1384 (TVET units; learning outcomes are text).
- Size: L share. Split point: model + scale endpoints / rollup + report. P0 only if Owner decision 2
  names a mandatory competency-reporting journey.

#### WP-31  Native outcome observation capture   [D-7 native, P1]
Depends on WP-2, WP-30.
- Flutter: teacher observation capture tied to cached curriculum and scale versions.
- Backend: POST /learning/outcome-evidence (idempotent).
- Offline: allowlisted `RecordOutcomeObservationDraft`; moderation, mastery calculation and
  publication online.
- Tests: assessor scope; expired-device custody; duplicate draft.
- Size: M.

#### WP-32  Modules as organisation and checklists   [D-1, P1, L]
Depends on WP-13.
- Goal: term/topic modules with visible completion first; hard sequential locking opt-in and later.
- Backend: `learning_modules`, `learning_module_items`, `module_dependencies` (acyclic),
  `module_requirements`, `learner_module_progress`. GET/POST /learning/modules, /:id/items,
  /:id/requirements, /:id/publish, GET /:id/progress, POST /learning/items/:id/completion-events.
- Portal: ordered editor and publication-impact preview. Flutter: checklist with lock reasons.
- Offline: allowlisted `RecordLearningItemCompletion` (acknowledgement/view evidence only);
  connectivity loss never becomes an academic sanction.
- Tests: cycles; direct locked-resource access; requirement edits after completion; duplicate events;
  stale offline module version.
- Extends: lms/material-progress.service.ts:75-104.
- Size: L. Split point: organisation + checklist / requirements and locking.

#### WP-33  Policy acceptance   [C-8, P1 subject to legal, M]
- Goal: immutable policy versions; receipts bound to the server-selected version and represented
  subject; contractual acceptance kept separate from data-processing consent and guardian
  authorisation. No legacy exemption.
- Backend: `policy_versions` (school applicability, purpose, version, locale, content digest,
  effective time; any tenant-wide publication needs its own reviewed catalogue scope). Paginated
  history GET; POST /me/policy-acceptances. History reader becomes paginated.
- Portal: publication/preview and acceptance view. Flutter: readable text, explicit decision, receipt.
- Offline: policy reading only; acceptance authoritative online; define outage recovery before
  enforcing a new policy.
- Tests: old-version submission; actor/subject substitution; content/version mismatch; shared device.
- Extends: consents/dto/user-consent-history.dto.ts:15-29; user-consent-history.controller.ts:32-58;
  user-consent-history.service.ts:22-59.
- Size: M.

---------------------------------------------------------------------------------------------------
### P2 block (compressed; each keeps the common contract and common gates)
---------------------------------------------------------------------------------------------------

WP-34  Late and missing-work policy   [A-4, P2, M]. Depends on WP-6, WP-28.
  Goal: server-decided deadline treatment, automatic penalties off by default; treatment kept apart
  from the entered mark. Backend: `submission_policy_revisions`, `grade_adjustments` (raw, adjustment,
  final, policy revision, reason); POST /submission-policy-revisions, GET /submissions/:id/
  adjustment-preview, POST /submissions/:id/adjustments. Portal: policy simulator. Flutter: receipt
  and appeal reason. Offline: completion intent may keep device capture time; server decides.
  Conflict C-2 applies: the lessons doc says no raw/adjustment/final field until a written school
  policy needs it. Build only when Owner decision 2 supplies such a policy. Tests: exact deadline,
  partial interval, floor, zero maximum, exemptions. Extends: assignments/assignment-submit.helper.ts:
  174-202; assignment-submissions.service.ts:121-145; schema.prisma:3169-3171.

WP-35  Submission comments   [A-7, P2, M]. Depends on WP-7, WP-28.
  Goal: draft/published feedback notes with explicit audience. Backend: `feedback_notes`; GET/POST
  /submissions/:id/feedback-notes, POST .../publish, .../retractions. Portal thread; Flutter feedback
  inbox. Offline: private draft save only; publication online. Tests: private draft leakage,
  guardian visibility, sanitisation, hidden-grade notifications. Extends: schema.prisma:739-746;
  assignment-submissions.service.ts:142-145.

WP-36  Moderated marking for approved high-stakes work   [A-9, P2, L]. Depends on WP-6, WP-29.
  Goal: independent provisional marks and one final decision, only where a school asks. Backend:
  `marking_assignments`, immutable `provisional_marks`, `moderation_decisions`; POST endpoints per
  A study. Author-not-approver is a hard invariant (lessons doc 3.6). Portal discrepancy queue;
  Flutter isolated marking task. Offline: marker drafts; adjudication/release online. Tests:
  independent-marker visibility; separation of duties; concurrent adjudication; published immutable.
  Extends: grades/grades-assessments-workflow.service.ts:121-139,158-178. Split point: marks /
  adjudication.

WP-37  CSV import/export expansion and saved filters   [A-10 P2 part, L share]. Depends on WP-6.
  Administrator workflow approved separately, not an automatic entitlement. Backend:
  `grade_import_batches`/rows, POST /grade-import-previews, POST /grade-import-batches/:id/commit,
  POST /grade-export-jobs, saved scoped filters. Portal preview. Tests: stale import; blank vs zero;
  CSV formula injection; export authorisation. Exports remain barred in release 1 (lessons doc 3.7).

WP-38  Import synchronisation and compensating recovery   [C-6 P2]. Depends on WP-8.
  Source-identity sync with explicit retire actions, recovery-preview and recover POSTs refusing to
  overwrite newer work. No delete-by-omission mode (lessons doc 2.1; conflict C-10).

WP-39  Participation windows (role-specific)   [C-2 P2]. Depends on WP-4.
  `participation_windows` on the school-applicability row; POST /schools/:schoolId/terms/:termId/
  windows. Keep attendance, billing and report dates separate from marking-window dates.

WP-40  Temporary teaching cover   [C-5, P2, M]. Depends on WP-3, WP-11.
  `teaching_cover_assignments` (original and substitute staff, cohort/subject refs, start/end,
  approver, revocation). POST /schools/:schoolId/teaching-cover, revocation POST, GET /me/teaching-
  cover. Expiry must hold without a scheduler run. Offline: attendance intent revalidated at sync;
  expiry conflicts visible. Tests: early revocation, overlap, sibling-school substitution, no
  escalation.

WP-41  Person resolution (duplicate pupil correction, narrow)   [C-7, P2, L]. Depends on WP-3, WP-8.
  `person_resolution_cases`, `person_aliases`, immutable `resolution_effects`; preview and execute
  POSTs; never infer identity from name or shared phone. Authentication-account merging needs its
  own approval. Portal side-by-side review. Flutter: notice only.

WP-42  Platform notices   [B-6, P2, S].
  Control-plane `platform_notices` (closed catalogue class, operator-only writes, role audience,
  starts_at/ends_at, severity) and `platform_notice_dismissals`. GET /notices/active (<= 20),
  POST /notices/:id/dismiss. Tenants cannot create notices. Portal banner; Flutter card; cached read,
  dismiss may queue. Independent authorisation review required (AGENTS.md rule 5).

WP-43  Question banks   [D-3, P2, M]. Depends on WP-13.
  `question_banks`, `bank_questions`, immutable `question_versions`, `quiz_draw_rules`. Reject
  undersized draws instead of repeating questions. Learner projection excludes answer keys.
  Extends: supabase/migrations/20260117000000_baseline.sql:4730-4744 (read-only; new migrations only).

WP-44  Untimed formative quiz attempts   [D-4, P2, L]. Depends on WP-2, WP-43.
  `quizzes`, `quiz_versions`, `quiz_attempts`, `attempt_answers`. Server clock only. Offline:
  untimed practice may queue SavePracticeAnswer/SubmitPracticeAttempt. Timed assessments stay
  online and need an approved interruption/accommodation/appeal policy (open question).
  Extends: baseline.sql:3948-3971,4707-4744.

WP-45  Quiz marking and review   [D-5, P2, L; advanced statistics P3]. Depends on WP-6, WP-44.
  `attempt_question_results`, `grading_runs`, results linked into the canonical grade model.
  Small question-type set with manual review. Statistics deferred.

WP-46  Discussion with truthful reads   [D-8, P2, M]. Depends on WP-2.
  Start by fixing the portal read helper that turns failures into empty lists
  (apps/portal/src/lib/api/lms/materials.ts:128-139) with distinct empty/failed/pending/removed
  states; then scoped models (`class_discussions`, `class_discussion_posts`), moderation and
  lock/enrolment recheck at commit
  (lms/lms-forums.service.ts:119-131,153-188). Offline: post drafts revalidated on reconnect; no
  automatic publish after rejection.

WP-51  Guardian alert threshold customisation   [E-4 P2]. Depends on WP-20, WP-5.
  Parent may tighten or loosen only within school-allowed bounds; high-above-low ordering;
  explicit units. Percentage thresholds wait for approved term-grading and competency semantics.

---------------------------------------------------------------------------------------------------
### P3 block
---------------------------------------------------------------------------------------------------

WP-47  Self-enrolment (optional TVET only)   [C-9, P3, M]. Depends on WP-3, WP-9.
  `offering_join_codes`, `join_requests`; approval creates a placement only after admission,
  capacity, safeguarding, payment and guardian checks. Never automatic for K-12.

WP-48  Teaching pace plans   [D-9, P3, M]. Depends on WP-32.
  Term/cohort plan first; preview endpoint is a no-effect calculation; publication is the
  idempotent effect.

WP-49  Drop rules and protected assignments   [A-1 advanced, P3]. Depends on WP-26.
  Only if a school supplies a written rule (lessons doc 3.3). Specify the algorithm with test
  vectors first.

WP-50  External assessment integration (conditional)   [D-6 P3, L; F-2]. 
  Not scheduled. See conflict C-11 and Owner decision 5. If ever approved: connections, links, and
  signed-event result receipts with replay protection; no WebView primary shell.

No WP: F-3 Studio, F-4 Data 2, F-5 Mastery Connect, F-6 Catalog, F-7 Credentials, F-8 Impact
(all SKIP, P3); F-9 AI (ADAPT later, P3, no design yet); F-10 fees/M-Pesa/transport/hostel (see C-12).

---------------------------------------------------------------------------------------------------
## 4. Conflicts and decisions
---------------------------------------------------------------------------------------------------

C-1  Automatic vs manual posting (A-12) and audiences.
  A proposes a GradePostingPolicy with manual default and optional automatic formative posting, and
  A-11/A-7 add learner and guardian audiences. The lessons doc (3.5) says one publish event, no
  automatic posting, no hide switch, STAFF-only audience until a profile adds others.
  Decision: WP-7 builds one publish event and a STAFF audience. Automatic posting is not built.
  Learner/guardian audiences arrive only with a profile (Owner decision 1) in WP-21.

C-2  Late/missing adjustments (A-4) vs "no automatic deductions in V1".
  A designs GradeAdjustment (raw/adjustment/final). Lessons doc 3.4 says no raw/adjustment/final
  field until a school's written policy needs it. Both rank it P2.
  Decision: WP-34 stays P2 and is blocked on a written school policy (Owner decision 2).

C-3  Terms: A's TermGradingWindow, C's SchoolTerm/ParticipationWindow, existing `terms` table.
  Three proposals over one calendar. C itself asks whether calendars are tenant templates or
  school-owned. ADR-006 makes the leaf organization the operational scope.
  Decision: `terms` stays the tenant template; one leaf-scoped school-applicability row holds the
  school's dates; A's grading window and C's participation windows both hang off that row (WP-4,
  WP-39). No second parallel term table.

C-4  Overlapping table designs.
  B and E each propose a push-token table (push_devices vs MobilePushBinding) and a guardian alert
  pair (guardian_alert_rules/alerts vs GuardianAlertPreference/State).
  Decision: one of each. WP-14 owns mobile_push_bindings; WP-20 owns guardian_alert_rules and
  guardian_alerts, adopting E's child-fencing rules.

C-5  Grade history: A's GradeRevision, E's GradeCorrection, lessons doc 3.6/3.7 (append-only
  version rows, no second event table copying learner data).
  Decision: one append-only `grade_versions` table plus a current projection (WP-6). A and E's
  names are views of it.

C-6  Offline conflict policy.
  B proposes queued last-write-wins operations (set_notification_policy, rule changes). E finds
  the current queue defaults to lastWriteWins and "keep mine" strips concurrency bases, and treats
  that as non-conforming for authored data. CLAUDE.md rule 6 requires explicit conflict states.
  Decision: every "queue X" line in every WP waits for WP-2. Last-write-wins is allowed only for
  preference rows where the operation catalogue declares it and no academic, financial or authority
  data is involved; everything else is version-bound.

C-7  `school_id` vs `organization_id`.
  B writes `school_id` and asks whether organization_id already serves. ADR-006 point 5 says the
  leaf organization_id is the school scope. Decision: no `school_id` columns. announcements and
  calendar_events already carry organization_id and use it; class_sections lacks it and gets it in
  WP-3. Every study's `school_id` reads as leaf organization_id.

C-8  Guardian alert triggers.
  B lists attendance, fees, grade-below-pass, homework, announcements. E says start with attendance
  exceptions and published results and defer percentages. Lessons doc: no pass mark or threshold is
  ever invented (OWNER-ACADEMIC-001).
  Decision: WP-20 ships E's narrower set. Grade-threshold waits for WP-5's school pass mark; fee
  trigger waits for the F-10 inventory.

C-9  Files, pages and public URLs.
  D rates pages/files P1 and notes the public-URL upload path. The lessons doc says files are off in
  release 1 and lists closing legacy file paths among its first ten actions.
  Decision: WP-13 starts with the closure and pagination fix as its own small PR. The priority in
  the matrix stays as D wrote it (P1). If the owner treats the public-URL path as a security
  defect, it can be pulled ahead of P1 without changing any other WP.

C-10 Destructive import.
  C offers authoritative-feed deletion at P2; the lessons doc (2.1) forbids delete-by-omission.
  Decision: WP-38 has explicit retire actions only. No omission-based withdrawal.

C-11 New Quizzes: D says SKIP integration, P3; F says ADAPT, observe, P2.
  Decision: no LTI integration is built. The matrix keeps both studies' own priorities. D-4/D-5
  (native untimed quiz engine, P2) are the BrightPath answer. Observation of New Quizzes is
  optional and only under Owner decision 5. WP-50 stays P3 and unscheduled.

C-12 Fees, M-Pesa, transport, hostel, report cards (F).
  F ranks fees P0 "ours to build" but did not check completeness, and could not find a report-card
  model with class position. It is also not a Canvas capability. 
  Decision: no WP now. First a read-only inventory of what exists (not done here). The plan
  does not claim any of it is missing.

C-13 Guardian features vs lessons doc 1.7 ("keep every guardian row disabled, build nothing").
  C ranks the administered relationship P0, B/E rank alerts and child switching P1, A ranks
  parent summaries P1.
  Decision: build them, but gated on Owner decision 1. WP-9 is P0 per C but does not start until
  the profile admits guardians. Nothing guardian-facing is enabled by merging these WPs.

C-14 Offline claims across studies are candidates only. Study text says so itself; this plan does
  not promote any to an approved offline boundary. Release profiles do that.

C-15 Grading scale source.
  A proposes GradingSchemeRevision with country/authority fields; lessons doc 3.1 says scale lives in
  the immutable policy version and no default template ever. National board bands are unverified
  (A study). Decision: WP-5 is the school's policy only. Country adapters are separate, each after
  authority review.

Owner decisions (max 5; default shown)
  1. Which release profile admits learner and guardian surfaces (WP-9, 19, 20, 21, 22 and parent
     visibility of WP-10)? Default: staff and teacher surfaces first; guardian WPs are built behind
     the profile but nothing guardian-facing is enabled until the owner admits it.
  2. School written grading policy: scale, rounding, weights, pass mark, treatment of late/absent,
     and whether competency reporting is mandatory (lessons doc says due 2026-11-06 under its
     Option C). Default: build the mechanism with no default values and fail closed; do not start
     WP-34; keep WP-30 at P1.
  3. Native at-rest provider-session representation (apps/flutter/AGENTS.md says it needs an
     accepted decision). Default: one platform-backed secure adapter, delete the separate token
     store, ADR before WP-1 code.
  4. Publication model: one publish event, no automatic or hide (lessons doc 3.5) versus an optional
     automatic policy for formative feedback. Default: one manual event; automatic is not built.
  5. May a trial Canvas course be passively observed (section 5), and by whom? Default: no
     observation until the owner names the account and course in writing.

---------------------------------------------------------------------------------------------------
## 5. Closed-source parts (REA candidates)
---------------------------------------------------------------------------------------------------

Method for all of them: passive observation of a live Canvas session on a course or account the
owner is authorised to use. Observe, take structural notes, convert them to BrightPath
requirements. Nothing here has been observed; every "what to observe" below is a plan, and F's
own note says its BrightPath coverage for most of these was not checked.

Privacy guard (applies to every session)
- Use only a synthetic course and synthetic users created for the purpose, or owner-held accounts.
  No real student, parent or staff data is entered, opened, captured or stored. If any appears on
  screen, stop and discard the capture.
- Store structure, not content: endpoint paths, methods, status codes, field names and types,
  timings, byte sizes, retry counts, storage keys. Redact values at capture time.
- Never save tokens, cookies, session ids, signed URLs, names, emails, phone numbers or screenshots
  showing them. Raw captures are deleted after redaction; only the redacted notes enter the repo.
- Passive only: no replay, no scripted calls, no load, no probing of other tenants, no attempt to
  bypass any control. Respect the service's terms.
- Record the owner's written authorisation (account, course, date) with the notes.
- Notes state BrightPath requirements in our own words. No copied strings, assets, payload text or
  code. The AGPL/GPL boundary in section 1 applies.

Candidates, in the order of value to the plan
1. Roll Call attendance (F-1, E-6). Closed host reached through an external-tool assignment. Observe:
   the launch, the calls to the attendance `statuses` paths (create/update/delete-to-unmark),
   offline behaviour and what happens on a failed save. Use: only to sanity-check WP-11's unmarked/
   pending states. BrightPath owns its design, so this is low priority.
2. Notification delivery service (B-4). Observe: delivery receipt timing, retry and throttling on a
   transient failure, behaviour after a hard bounce, push payload content, digest timing. Feeds
   WP-15 and WP-16. This is the highest-value one because the source holds none of it.
3. New Quizzes (D-6, F-2). Observe: LTI launch parameters, score callback, autosave and local
   storage on a poor connection, attempt recovery, item-bank sharing, moderation, feedback release,
   accessibility. Only if Owner decision 5 allows; informs WP-44/WP-45 requirements, not an
   integration.
4. Observer alert generation timing and delivery (E-4, B-5). Observe: when an alert appears after a
   grade change or missed work, and whether a push is sent. E notes the source cannot answer this.
   Feeds WP-20 trigger timing.
5. Studio (F-3, E-1). Upload a short clip in an authorised account; capture embed and upload calls
   and download behaviour. SKIP fit, so only needed if media policy is reopened.
6. Data services / Data 2 (F-4). View the admin analytics page; capture request shapes only. SKIP.
7. AI features (F-9). Open the feature; capture calls and what is stored locally. P3, later.
8. Offline content quota in the Canvas mobile app (E open question): whether a global quota exists
   beyond the 250 MiB file cache the study inspected. Feeds WP-24's storage policy.
9. LTI grade return from an external tool (A-12). Observe grade return and posting/hiding effects.
   Feeds contract tests only if WP-50 is ever approved.

Not worth observing (F): Mastery Connect (F-5), Catalog (F-6), Credentials/badges (F-7), Impact/
Pendo (F-8). F says "observe nothing" for the last.

Behaviour that is source-visible and needs no observation: the studies found the grading, term,
enrolment, module, outcome, discussion, calendar and appointment logic in open source, so those
were studied from source.

---------------------------------------------------------------------------------------------------
## 6. Open questions carried from the studies (not decided here)
---------------------------------------------------------------------------------------------------

- Official KE/NG/GH/ZA/UG grading and promotion rules were not validated (A). No national
  threshold appears in this plan.
- Does BrightPath have report cards with class position? Unresolved (F).
- How complete are fees, M-Pesa, transport and hostel? Unchecked (F).
- Which release profile admits the proposed operations and offline boundaries (all studies)?
- Which interruption, accommodation and appeal policy would allow timed assessments (D)?
- Whether any Canvas behaviour listed under "closed" was cached or handled differently in
  Canvas versions other than the checkout the studies read: not examined.
