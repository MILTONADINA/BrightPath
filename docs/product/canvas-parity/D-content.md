BrightPath should adapt Canvas’s learning-content concepts rather than pursue feature-for-feature parity. The strongest starting points are its existing material-progress tracking, baseline quiz tables, TVET competency records and forum-write paths; none should be treated as proof of a complete learner journey. Prioritize small downloadable learning resources, school-approved competency evidence and simple module organization before sophisticated quiz analytics or individualized pacing. This is a source-only study, not runtime or release verification. All designs, priorities, sizes and build rankings below are recommendations, not approved requirements. Evidence receipts at the end quote command-output lines from this session.

| Capability | BrightPath status | Fit | Priority | Size |
|---|---|---|---|---|
| Modules, requirements and locking | Partial: material progress exists; no module vocabulary found in scoped search | ADAPT | P1 | L |
| Pages and files | Partial: scoped material creation; public-URL upload path needs attention | ADAPT | P1 | M |
| Classic question banks | Missing in scoped source search; question-table foundation exists | ADAPT | P2 | M |
| Quiz attempts, timing and access codes | Partial: baseline tables; no matching quiz controller found | ADAPT | P2 | L |
| Quiz grading and statistics | Partial foundation only; no working engine established | ADAPT | P2; advanced statistics P3 | L |
| New Quizzes | No integration vocabulary found in scoped search | SKIP integration; REA candidate | P3 | L |
| Outcomes, proficiency and mastery | Partial: TVET units/results, not structured outcome mastery | ADAPT | P1; P0 only for an approved mandatory competency-reporting journey | L |
| Discussion topics | Partial: writes exist; portal reads conceal failures | ADAPT | P2 | M |
| Course pacing | Missing in scoped source search | ADAPT narrowly | P3 | M |

## Shared design constraints

These apply to every proposed capability below.

- Scope: every new transactional Prisma model carries `id`, `tenant_id` and non-null school-leaf `organization_id`. Include the appropriate course/class, academic period and resource identifiers. Use composite scope-preserving references and independently protective RLS. NestJS derives scope and predicates every read, write, join and reconciliation lookup. ADR-006 defines the tenant/leaf boundary at `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md:32-49` [D19].
- API: proposed routes below are relative to the canonical NestJS API prefix. Use validated DTOs, UUID checks, bounded text/arrays, closed enums, decimal-string scores, explicit date/time semantics and cursor pagination of at most 100. Every effectful POST requires a durable `Idempotency-Key`, stable intent binding, payload-conflict detection and outcome reconciliation.
- Surfaces: portal MUI owns dense authoring, configuration and reporting; Flutter owns enabled daily phone learning, evidence capture and learner/guardian reads. Guardian or learner access is conditional on an approved relationship/account journey—not created by this proposal. These ownership and offline rules follow `CLAUDE.md:108-119,156-184,414` [D00].
- Offline: a named operation below is a proposed allowlist candidate, not an existing generated operation or authorization to activate it. Use generated contracts, Drift custody, explicit pending/conflict/indeterminate states and shared-device purge/quarantine. Publication, authorization changes and authoritative assessment decisions remain online.
- Tests: every capability needs cross-tenant, sibling-school, group-root, forged-scope, unauthorized-resource, pagination, idempotency/reconciliation and concurrent-transition tests. Add low-end Android, adverse-network, accessibility and account-switch custody tests for enabled native journeys.
- Authorization lessons are not repeated here: use `docs/product/LMS_LESSONS_CANVAS_BLACKBOARD_2026-10-09.md:13-116`. Academic thresholds and calculation policies require the school’s written policy, not Canvas defaults (`:211-213`) [D20].
- Sizes are relative engineering judgments, including contracts, persistence, both relevant surfaces and verification—not delivery estimates.

## 1. Modules, requirements and locking

1. **Canvas behaviour.** Modules combine publication, prerequisites, timed unlocking and sequential item positions. Requirement changes can trigger relock warnings (`app/models/context_module.rb:67-81,450-479`) [D21]. Learner progression distinguishes locked, unlocked, started and completed. Completion supports all requirements or a required count; submission and score conditions differ, and excused work receives special handling (`app/models/context_module_progression.rb:153-218,540-545`) [D01].

2. **BrightPath today — partial.** Material tracking accepts reported progress/completion and accumulates time (`backend/src/lms/material-progress.service.ts:75-104`) [D02]. That is not prerequisite enforcement. D-GAPS found no module/progression/requirement vocabulary in the enumerated application roots [G1]. This is a bounded negative finding, not a claim that no similarly purposed code could exist under another name.

3. **Fit — ADAPT.** Start with term/topic organization and visible completion. Make hard sequential blocking opt-in: connectivity loss should not become an academic sanction. Portal owns module authoring; Flutter owns the daily topic checklist.

4. **Proposed clean-room design.**
   - Prisma: `learning_modules(course_id, academic_period_id, position, state, unlock_at, sequential, version)`, `learning_module_items(module_id, resource_kind, resource_id, position)`, `module_dependencies(module_id, prerequisite_id)`, `module_requirements(item_id, kind, threshold)` and `learner_module_progress(student_id, module_version, state)`, all with shared scope columns.
   - NestJS: GET/POST `/learning/modules`; POST `/:id/items`, `/:id/requirements`, `/:id/publish`; GET `/:id/progress`; POST `/learning/items/:id/completion-events`.
   - DTO rules: same-course references; acyclic dependencies; valid threshold units; unique positions; no silent removal of invalid requirements.
   - Portal MUI: ordered module editor, dependency diagram and publication-impact preview. Flutter: compact checklist with explicit lock reasons and cached-version status.
   - Offline: allowlist `RecordLearningItemCompletion` only for acknowledgment/view evidence. Submission, score qualification and unlocking are server-derived after reconciliation.
   - Tests: dependency cycles, direct locked-resource access, requirement edits after completion, score regrades, explicit excusal, duplicate completion events and stale offline module versions.

5. **Priority/size.** P1 / L. Deliver organization before hard progression gates.

6. **Closed-source dependency.** The studied progression path is in the Canvas source cited above; no New Quizzes dependency is needed for the proposed module design. A module item that launches New Quizzes crosses the separate boundary in section 6.

## 2. Pages and files

1. **Canvas behaviour.** Pages sanitize authored content, retain revisions and support publication states; the front page cannot simply be unpublished (`app/models/wiki_page.rb:173-174,292-326`) [D03]. Files distinguish hidden state from explicit/date-based locking (`app/models/attachment.rb:1606-1653`) [D22]. Treat discoverability and access authorization as different concepts.

2. **BrightPath today — partial.** Material creation derives school scope and requires a valid publication audience, but its upload path returns a public storage URL (`backend/src/lms/lms-materials-create.service.ts:119-120,131-172`) [D04]. This prevents treating that path as proof of revocable private content delivery. The legacy material list uses `take: 1000`, rather than the required paginated maximum of 100 (`backend/src/lms/lms-reads.service.ts:70-94`) [D26].

3. **Fit — ADAPT.** Prefer short text, small PDFs and explicit download sizes. Portal owns authoring and resource administration; Flutter owns reading and approved downloads. Do not make embedded video a prerequisite for ordinary lessons.

4. **Proposed clean-room design.**
   - Prisma: extend the existing material concept with `content_pages`, immutable `content_page_versions`, `content_assets` and `content_releases`. Store body format, version, checksum, byte length, media type, audience, publication state and availability interval. Store private object identity—not a durable signed URL.
   - NestJS: GET/POST `/learning/pages`; POST `/:id/versions`, `/:id/publish`; POST `/learning/assets/reservations` and `/:id/confirm`; GET authorized asset/download metadata. Reserve, transfer exact bytes and confirm through NestJS.
   - DTO rules: bounded sanitized body, safe media types, upload quota, checksum/length verification and consistent availability dates.
   - Portal MUI: page editor, revision comparison, asset list and download-budget preview. Flutter: text-first reader and download manager with size, expiry and removal controls.
   - Offline: cache only profile-approved versioned bytes/content within custody limits. Never cache private signed URLs. Publication and upload reservation/confirmation stay online.
   - Tests: stored XSS, unauthorized byte access, expired capabilities, revoked enrollment, stale revisions, interrupted downloads, shared-phone logout purge and page 101.

5. **Priority/size.** P1 / M. Address private-delivery semantics before expanding learner distribution.

6. **Closed-source dependency.** The cited page/file behaviours are source-visible; no Studio dependency is proposed. Rich-media services should be evaluated separately, not inferred from attachment support.

## 3. Classic question banks

1. **Canvas behaviour.** Classic banks supply question draws to quiz groups. An undersized pool may be drawn again to fill the requested count (`app/models/quizzes/quiz_question_builder/bank_pool.rb:29-44`) [D05]. That edge case matters when interpreting whether a “random quiz” guarantees distinct questions.

2. **BrightPath today — missing bank capability in searched source.** D-GAPS found no `question_bank`/`assessment_question_bank` vocabulary [G2]. The baseline does define quiz-question text, options and answer-key storage, but this is only a persistence foundation (`supabase/migrations/20260117000000_baseline.sql:4730-4744`) [D06].

3. **Fit — ADAPT.** Reusable, curriculum-tagged questions can reduce repeated teacher entry. Avoid sophisticated shared-bank marketplaces initially. Portal owns authoring; Flutter presents selected learner-safe questions.

4. **Proposed clean-room design.**
   - Prisma: `question_banks(subject_id, curriculum_version_id, state)`, `bank_questions`, immutable `question_versions(type, prompt, points, marking_rule)` and `quiz_draw_rules(bank_id, count, replacement_policy)`.
   - NestJS: GET/POST `/learning/question-banks`; GET/POST `/:id/questions`; POST `/learning/quizzes/:id/draw-rules`.
   - DTO rules: type-specific options/answers, nonnegative points and sufficient distinct eligible questions. Recommend rejecting undersized draws rather than silently repeating.
   - Portal MUI: bank grid, tags, question editor and draw preview. Flutter: lightweight question renderer; bulk bank editing remains portal-owned.
   - Offline: cache only the authorized learner projection, without answer keys. Teacher drafts may be local-only; initial bank publication is online, with no mutation queue.
   - Tests: immutable versions, school isolation, answer-key exclusion, insufficient pools, withdrawn questions, deterministic attempt snapshots and bounded pagination.

5. **Priority/size.** P2 / M.

6. **Closed-source dependency.** Classic bank selection is source-visible. New Quizzes item banks are a different integration boundary; do not assume their implementation from classic banks.

## 4. Quiz attempts, time limits and access codes

1. **Canvas behaviour.** Classic quizzes default to one attempt and highest-score retention; configured time limits must be positive, and access codes are supported (`app/models/quizzes/quiz.rb:145-162,686-687,996-1001`) [D07]. Attempt accounting includes extra attempts and an unlimited setting; overdue detection also considers timer-autosubmit configuration (`app/models/quizzes/quiz_submission.rb:621-629,681-684`) [D23].

2. **BrightPath today — partial schema foundation.** Baseline tables include quiz availability, time limits, attempts and stored answers (`supabase/migrations/20260117000000_baseline.sql:3948-3971,4707-4744`) [D06]. D-GAPS found no matching quiz controller/table usage in its controller scan [G6]. These findings do not establish a functioning assessment engine.

3. **Fit — ADAPT.** Begin with untimed formative practice. Enable timed assessments only with an approved interruption, accommodation and appeal policy. Treat access codes as a supplementary classroom control, never identity or authorization. Portal owns assessment setup/moderation; Flutter owns enabled attempts.

4. **Proposed clean-room design.**
   - Prisma: scope-complete `quizzes`, immutable `quiz_versions`, `quiz_attempts(student_id, attempt_number, started_at, deadline_at, state, version)` and `attempt_answers(question_snapshot_id, sequence, value)`. Add accommodations, hashed access-code material and explicit score-retention policy.
   - NestJS: POST `/learning/quizzes/:id/attempts`; GET `/learning/attempts/:id`; POST `/:id/answers`, `/:id/submit`; POST quiz accommodation and access-code rotation operations.
   - DTO rules: authorized enrollment, available window, bounded answer batches, attempt ceiling and expected version. Never accept client elapsed time as the authoritative clock.
   - Portal MUI: attempt policy and recovery console. Flutter: native question flow, server deadline and visible saved/pending indicators.
   - Offline: approved untimed practice may queue `SavePracticeAnswer` and `SubmitPracticeAttempt`. Timed summative start/submit stays online initially. Do not promise offline timed exams.
   - Tests: concurrent starts, repeated submit, response loss after commit, device-clock tampering, deadline boundaries, accommodations, wrong-code throttling and reconnect after expiry.

5. **Priority/size.** P2 / L.

6. **Closed-source dependency.** These are classic source-visible behaviours. The proposed engine is independent of New Quizzes and its service availability.

## 5. Quiz auto-grading and statistics

1. **Canvas behaviour.** Classic grading dispatches question scoring, retains versions, moves unresolved marking into review and updates aligned outcomes (`app/models/quizzes/submission_grader.rb:27-81,111-132`) [D08]. Classic item analysis excludes surveys and includes respondent counts, difficulty and discrimination information (`app/models/quizzes/quiz_statistics/item_analysis.rb:22-67`) [D09].

2. **BrightPath today — partial foundation only.** The quiz baseline stores answers, score, grading metadata and feedback [D06]. The controller scan found no matching quiz engine boundary [G6]. Do not confuse a general grade-management workflow with question-level auto-grading.

3. **Fit — ADAPT.** Start with transparent marking for a small approved question-type set and manual review. Defer psychometric statistics until sample sizes, purpose and school policy justify them. Portal owns marking and analysis; Flutter owns teacher review and released learner feedback.

4. **Proposed clean-room design.**
   - Prisma: `attempt_question_results(question_version_id, awarded_points, marking_state, marking_rule_version)`, `grading_runs`, `grade_decisions` and bounded aggregate snapshots. Link results to the canonical assessment/grade model rather than creating a competing transcript.
   - NestJS: POST `/learning/attempts/:id/grade`, `/:id/review-decisions`, `/learning/quizzes/:id/regrade`; GET paginated results and aggregate statistics.
   - DTO rules: exact decimal scores, configured partial-credit semantics, review reasons, expected result version and publication authority.
   - Portal MUI: marking queue, regrade-impact preview and question-response summaries. Flutter: compact review cards and released feedback.
   - Offline: queue only a proposed `SaveMarkingDraft`, if approved. Grade approval, regrade and result publication remain online.
   - Tests: scoring golden cases, ambiguous/manual answers, no unapproved scoring defaults, duplicate grading runs, immutable question snapshots, concurrent reviews, regrade audit and small-cohort disclosure controls.

5. **Priority/size.** P2 / L; advanced statistics P3.

6. **Closed-source dependency.** The cited classic grading/statistics path is source-visible. New Quizzes reporting must be assessed separately.

## 6. New Quizzes / `quizzes_next`

1. **Canvas behaviour.** The checkout exposes a remotely loaded application and separately configured API gateway (`lib/services/new_quizzes.rb:23-27,43-46,77-79`) [D10]. Assignment and item-bank routes require the quiz LTI integration and signed launch data (`app/controllers/new_quizzes_controller.rb:33-62,68-86`) [D24]. The shell is not evidence of the complete remote engine’s internals.

2. **BrightPath today — no integration found in scoped search.** D-GAPS returned zero matches for `quizzes_next`, `new_quizzes` and `NewQuizzes` across the specified source roots [G5].

3. **Fit — SKIP integration for the first-term proposal.** Keep it as a black-box behaviour-observation candidate. Do not introduce a remote assessment dependency merely to match Canvas branding or feature breadth.

4. **Proposed clean-room design.**
   - Initially: no provider model, endpoint, portal launch or Flutter launch.
   - If separately approved later: `external_assessment_connections`, `external_assessment_links` and `external_result_receipts`, with shared scope, issuer/deployment identifiers, external resource identity, signed-event identity and replay protection.
   - NestJS: POST connection validation/launch operations and a separately authenticated, schema-validated result-receipt endpoint. Idempotency includes provider event identity; browser callers never choose trusted scores.
   - Portal MUI: integration configuration and health/reconciliation. Flutter: native access only if an acceptable supported contract exists; do not substitute a WebView primary assessment shell.
   - Offline: none for launch or authoritative provider results.
   - Tests: forged issuer, replay, cross-school link substitution, stale authority, duplicate results, unavailable provider and incomplete outcome reconciliation.

5. **Priority/size.** P3 / L, conditional on a future integration decision.

6. **Closed-source dependency — yes, external-service boundary.** This is the domain’s clear REA candidate. Observe authorized behaviour for attempt recovery, item-bank sharing, moderation, feedback release, result exchange and accessibility. Do not infer proprietary implementation or claim those behaviours verified here.

## 7. Outcomes, proficiency ratings and mastery rollups

1. **Canvas behaviour.** Outcomes can be linked into nested groups with archival state (`app/models/learning_outcome_group.rb:39-44,62-65`) [D11]. Proficiency scales validate one mastery rating and strictly decreasing point levels (`app/models/outcome_proficiency.rb:29-40`) [D17]. Rollups support latest, highest, average, repeated mastery and distinct weighted/decaying calculations (`app/models/rollup_score.rb:99-170`) [D18].

2. **BrightPath today — partial.** TVET competency units and assessment results exist, but unit learning outcomes remain a text field (`backend/prisma/schema.prisma:1337-1356,1371-1384`) [D12]. D-GAPS found no structured outcome-group/proficiency/rollup vocabulary [G4]. That is not a complete CBC-style outcome evidence model.

3. **Fit — ADAPT.** Model curriculum outcomes and evidence independently of numeric grade averages. For a Kenya CBC profile, require reviewed curriculum identifiers, descriptors and school-approved reporting rules. Do not import Canvas’s mastery threshold or calculation defaults.

4. **Proposed clean-room design.**
   - Prisma: `curriculum_versions`, `outcome_groups(parent_id, code, title)`, `curriculum_outcomes(group_id, code, descriptor)`, immutable `proficiency_scale_versions` and `proficiency_levels`, `assessment_outcome_alignments`, `outcome_evidence(student_id, assessor_id, observed_at, level_id, evidence_ref)` and `mastery_rollups(policy_version, evidence_revision, calculated_at)`.
   - NestJS: GET/POST `/learning/outcome-groups`, `/learning/curriculum-outcomes`, `/learning/proficiency-scales`; POST `/learning/outcome-evidence`; GET `/learning/students/:id/mastery`; POST explicit recalculation/publication operations.
   - DTO rules: valid curriculum version, acyclic groups, ordered unique scale levels, explicit missing-evidence semantics and approved calculation parameters.
   - Portal MUI: curriculum/scale editor, evidence matrix and explainable rollup report. Flutter: teacher observation capture and approved learner/guardian progress summaries.
   - Offline: allowlist `RecordOutcomeObservationDraft`, tied to cached curriculum and scale versions. Final moderation, mastery calculation and report publication remain online.
   - Tests: missing versus below-standard evidence, repeated observations, corrections, policy-version changes, deterministic rollups, partial competency evidence, assessor scope and expired-device custody.

5. **Priority/size.** P1 / L. P0 only where an approved school profile makes competency reporting indispensable.

6. **Closed-source dependency.** The studied outcome/group/proficiency/rollup behaviours are source-visible. Do not assume they require Mastery Connect, and do not infer Mastery Connect capabilities from these models.

## 8. Discussion topics

1. **Canvas behaviour.** Discussions support delayed availability, locks and initial-post visibility gating. They also guard against unpublishing after student participation (`app/models/discussion_topic.rb:60,268-275,1161-1176,1328-1343`) [D13].

2. **BrightPath today — partial, not absent.** Forum and reply writes exist; locked forums and invalid cross-thread parents are rejected (`backend/src/lms/lms-forums.service.ts:119-131,153-188`) [D14]. This code comment marks this as an intentional product deferral. Portal forum reads suppress request failures into empty lists (`apps/portal/src/lib/api/lms/materials.ts:128-139`) [D15]. Empty UI therefore cannot establish that a forum is genuinely empty.

3. **Fit — ADAPT.** Prefer moderated, class-scoped text discussion. Keep learner discussion separate from guardian messaging and safeguarding workflows. Portal owns setup/moderation; Flutter owns daily reading and participation.

4. **Proposed clean-room design.**
   - Prisma: introduce explicit scoped `class_discussions` and `class_discussion_posts` models (names chosen not to coincide with the studied product's), including audience, publication/lock state, opening/closing dates, parent post, moderation state, revision and client intent identity.
   - NestJS: paginated GET topics/posts; POST topics/posts; POST explicit lock, moderation and publication transitions.
   - DTO rules: bounded content, same-topic parent, authorized audience and attachment reservations. Recheck locks and enrollment at commit time.
   - Portal MUI: moderation queue and availability settings. Flutter: text-first thread with distinct empty, failed, pending and removed states.
   - Offline: allowlist `CreateDiscussionPostDraft` or approved `SubmitDiscussionPost`. Reconnect revalidates authority, lock and parent; no automatic visible publication after rejection.
   - Tests: lock/post race, duplicate replay, wrong-thread parent, failed reads never rendered as empty, initial-post gating, moderation retention and account-switch purge.

5. **Priority/size.** P2 / M. Fix truthful read/error handling before expanding participation.

6. **Closed-source dependency.** The cited core discussion behaviours are source-visible. No external discussion service is required by this proposal.

## 9. Course pacing

1. **Canvas behaviour.** Pacing computes per-enrollment assignment dates, supports skipped-day/hard-end settings, derives starts from enrollment/section/course context and records publication (`app/models/course_pace.rb:29,156-178,240,296-314`) [D16].

2. **BrightPath today — missing in scoped search.** D-GAPS found no `course_pace`, `course_pacing` or `pace_plan` vocabulary in the specified source roots [G3]. This does not assert the absence of ordinary calendars or assignment due dates.

3. **Fit — ADAPT narrowly.** Prefer a term/cohort teaching plan before individualized rolling enrollment. Any later personalization should preserve school holidays, teaching days, placement schedules and explicit teacher exceptions.

4. **Proposed clean-room design.**
   - Prisma: `teaching_pace_plans(course_id, academic_period_id, calendar_version, state)`, `teaching_pace_items(module_item_id, instructional_days)`, `pace_exceptions` and `pace_publications(version, affected_audience, published_at)`, with shared scope.
   - NestJS: GET/POST `/learning/pace-plans`; POST `/:id/previews` as a validated no-effect calculation; POST `/:id/publications` as the idempotent effectful operation.
   - DTO rules: approved calendar, nonnegative bounded durations, explicit start/end policy and no silent compression across term boundaries.
   - Portal MUI: term planner and before/after deadline preview. Flutter: daily/weekly plan and changed-date indicators.
   - Offline: cached approved plan reads only; optionally local, unsent teacher notes. No queued authoritative deadline changes.
   - Tests: school-timezone boundaries, holidays, nonstandard teaching weeks, late enrollment, hard term ends, publication retries and preservation of explicit overrides.

5. **Priority/size.** P3 / M.

6. **Closed-source dependency.** The studied pacing model is source-visible; no external service is needed for the narrow term-plan proposal.

## Evidence interpretation

`D-EVIDENCE`, `D-SUPPLEMENT` and `D-GAPS` below name the correspondingly commented terminal commands in this session. The first two performed read-only source-anchor assertions and printed clean-room observations; D-GAPS performed scoped regex content searches. They did not execute Canvas or demonstrate production behaviour.

Canvas paths are relative to `../BrightPath-runtime/ext/canvas-lms` (a sibling of this clone; checkout identity in `PROVENANCE.md`). BrightPath paths are relative to this clone.

## Top 5 to build next

Ranked recommendations for value during an African school’s first term, conditional on profile approval:

1. **Private, small learning resources with truthful download/offline states.** Complete the scoped material journey before distributing more content.
2. **Teacher competency-observation evidence and explainable progress.** Extend the existing TVET foundation without inventing curriculum thresholds or activating unapproved guardian access.
3. **Simple term/topic modules and completion checklists.** Introduce organization first; defer hard prerequisite locks.
4. **Untimed formative quizzes with immutable questions and recoverable submission.** Build a small trustworthy engine before timed exams or advanced analytics.
5. **Reliable class discussion reads and moderated replies.** Stop presenting request failures as empty content; add explicit pending/rejected states before offline participation.

```json
{
  "status": "done",
  "summary": "Completed a read-only, source-grounded clean-room parity study for learning content, quizzes, outcomes, discussions and pacing. Designs and priorities are proposals; no runtime or release verification is claimed.",
  "claims": [
    {
      "kind": "fact",
      "claim": "The shared surface, offline and pagination constraints are grounded in BrightPath rules.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D00 | BrightPath assigns desktop administration to portal and daily phone journeys to Flutter; offline operations are allowlisted; lists are capped at 100. CLAUDE.md:108-119,156-184,414."
    },
    {
      "kind": "fact",
      "claim": "School scope is the exact tenant and leaf organization.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D19 | BrightPath school authorization uses the exact tenant and leaf organization; null scope is not a wildcard. docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md:32-49."
    },
    {
      "kind": "fact",
      "claim": "Existing LMS research is the reference for authorization lessons and school-written academic policy.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D20 | Existing BrightPath LMS research already covers authorization and requires school-written academic policy rather than invented thresholds. docs/product/LMS_LESSONS_CANVAS_BLACKBOARD_2026-10-09.md:13-116,211-213."
    },
    {
      "kind": "fact",
      "claim": "Canvas supports module availability and sequential progression controls.",
      "evidence_command": "D-SUPPLEMENT",
      "evidence_log_line": "D21 | Canvas modules combine publication, prerequisite completion, timed unlocking and sequential positions, with relock warnings for changed requirements. app/models/context_module.rb:67-81,450-479."
    },
    {
      "kind": "fact",
      "claim": "Canvas module completion has distinct states and requirement semantics.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D01 | Canvas module progression has locked/unlocked/started/completed states, all-or-count requirements, submission and score rules, and excused-work handling. app/models/context_module_progression.rb:153-218,540-545."
    },
    {
      "kind": "finding",
      "claim": "BrightPath material progress is not equivalent to module prerequisite enforcement.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D02 | BrightPath tracks per-material reported completion and accumulated time; that is not module prerequisite enforcement. backend/src/lms/material-progress.service.ts:75-104."
    },
    {
      "kind": "finding",
      "claim": "No module vocabulary matched the bounded source search.",
      "evidence_command": "D-GAPS",
      "evidence_log_line": "GAP modules: matches=0; regex=context_modules?|module_progression|module_requirements?|module_prerequisites?|learning_modules?; roots=backend/src,backend/prisma/schema.prisma,apps/portal/src,apps/flutter/lib"
    },
    {
      "kind": "fact",
      "claim": "Canvas pages support sanitized, versioned publication.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D03 | Canvas pages sanitize content, retain revisions, support publication states, and protect the published front page. app/models/wiki_page.rb:173-174,292-326."
    },
    {
      "kind": "fact",
      "claim": "Canvas files distinguish hidden state and locking.",
      "evidence_command": "D-SUPPLEMENT",
      "evidence_log_line": "D22 | Canvas files distinguish hidden state and explicit/date-based locking. app/models/attachment.rb:1606-1653."
    },
    {
      "kind": "finding",
      "claim": "BrightPath has scoped material creation but a public-URL upload path.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D04 | BrightPath material creation derives school scope and validates publication audience; its upload path returns a public storage URL. backend/src/lms/lms-materials-create.service.ts:119-120,131-172."
    },
    {
      "kind": "finding",
      "claim": "The legacy material list does not use the required paginated maximum.",
      "evidence_command": "D-SUPPLEMENT",
      "evidence_log_line": "D26 | BrightPath legacy material list reads cap at 1000 rather than the required paginated maximum of 100. backend/src/lms/lms-reads.service.ts:70-94."
    },
    {
      "kind": "fact",
      "claim": "Classic bank draws can repeat when filling an undersized pool.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D05 | Canvas classic banks draw questions and may repeat draws when a pool cannot fill the requested count. app/models/quizzes/quiz_question_builder/bank_pool.rb:29-44."
    },
    {
      "kind": "finding",
      "claim": "No question-bank vocabulary matched the bounded BrightPath search.",
      "evidence_command": "D-GAPS",
      "evidence_log_line": "GAP banks: matches=0; regex=question_banks?|assessment_question_banks?; roots=backend/src,backend/prisma/schema.prisma,apps/portal/src,apps/flutter/lib"
    },
    {
      "kind": "fact",
      "claim": "BrightPath has baseline quiz persistence, not evidence here of a working engine.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D06 | BrightPath baseline defines quiz metadata, limits, attempts, answer payloads and question answer keys; table declarations alone do not establish a working quiz engine. supabase/migrations/20260117000000_baseline.sql:3948-3971,4707-4744."
    },
    {
      "kind": "finding",
      "claim": "No quiz controller matched the stated controller search.",
      "evidence_command": "D-GAPS",
      "evidence_log_line": "QUIZ_CONTROLLER_SCAN matches=0; regex=online_quizzes|quiz_questions|quiz_attempts|Controller\\([^\\n]*quiz|(?:Get|Post|Patch)\\([^\\n]*quiz"
    },
    {
      "kind": "fact",
      "claim": "Canvas classic attempt defaults, access codes and time-limit validation are source-visible.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D07 | Canvas classic quizzes default to one attempt and highest-score retention; they expose access codes and reject nonpositive configured time limits. app/models/quizzes/quiz.rb:145-162,686-687,996-1001."
    },
    {
      "kind": "fact",
      "claim": "Canvas attempt accounting and overdue handling include configuration exceptions.",
      "evidence_command": "D-SUPPLEMENT",
      "evidence_log_line": "D23 | Canvas classic attempts account for extra attempts and unlimited configuration; overdue detection accounts for timer-autosubmit settings. app/models/quizzes/quiz_submission.rb:621-629,681-684."
    },
    {
      "kind": "fact",
      "claim": "Classic grading includes question scoring, review, versioning and outcome updates.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D08 | Canvas classic grading dispatches question scoring, retains versions, sends unresolved marking to review and updates aligned outcomes. app/models/quizzes/submission_grader.rb:27-81,111-132."
    },
    {
      "kind": "fact",
      "claim": "Classic item analysis includes question-response statistics and excludes surveys.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D09 | Canvas classic item analysis excludes surveys and reports respondent counts, difficulty and discrimination data. app/models/quizzes/quiz_statistics/item_analysis.rb:22-67."
    },
    {
      "kind": "finding",
      "claim": "New Quizzes crosses a remote application and API-service boundary.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D10 | Canvas New Quizzes loads a remote application and has a separately configured API gateway; the checkout exposes integration rather than the full service engine. lib/services/new_quizzes.rb:23-27,43-46,77-79."
    },
    {
      "kind": "fact",
      "claim": "The New Quizzes assignment and bank shell uses quiz LTI and signed launches.",
      "evidence_command": "D-SUPPLEMENT",
      "evidence_log_line": "D24 | Canvas New Quizzes assignment and bank routes require the quiz LTI integration and signed launch data. app/controllers/new_quizzes_controller.rb:33-62,68-86."
    },
    {
      "kind": "finding",
      "claim": "No New Quizzes integration vocabulary matched the bounded BrightPath search.",
      "evidence_command": "D-GAPS",
      "evidence_log_line": "GAP new_quizzes: matches=0; regex=quizzes_next|new_quizzes|NewQuizzes; roots=backend/src,backend/prisma/schema.prisma,apps/portal/src,apps/flutter/lib"
    },
    {
      "kind": "fact",
      "claim": "Canvas outcomes support nested groups and archive state.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D11 | Canvas organizes outcomes into nested groups with outcome links and archive state. app/models/learning_outcome_group.rb:39-44,62-65."
    },
    {
      "kind": "fact",
      "claim": "Canvas proficiency scales enforce ordered points and a mastery rating.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D17 | Canvas proficiency scales validate one mastery rating and strictly decreasing point levels. app/models/outcome_proficiency.rb:29-40."
    },
    {
      "kind": "fact",
      "claim": "Canvas supports several distinct mastery aggregation methods.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D18 | Canvas mastery rollups support latest, highest, average, repeated mastery and distinct weighted/decaying calculations. app/models/rollup_score.rb:99-170."
    },
    {
      "kind": "finding",
      "claim": "BrightPath TVET competency records are a partial foundation rather than structured outcome mastery.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D12 | BrightPath has TVET competency units and assessment results, while unit learning outcomes remain a text field. backend/prisma/schema.prisma:1337-1356,1371-1384."
    },
    {
      "kind": "finding",
      "claim": "No outcome-group, proficiency or mastery-rollup vocabulary matched the bounded search.",
      "evidence_command": "D-GAPS",
      "evidence_log_line": "GAP mastery: matches=0; regex=outcome_groups?|outcome_proficienc|outcome_rollups?|mastery_rollups?; roots=backend/src,backend/prisma/schema.prisma,apps/portal/src,apps/flutter/lib"
    },
    {
      "kind": "fact",
      "claim": "Canvas discussions have availability, visibility and unpublication safeguards.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D13 | Canvas discussions support delayed availability, locks, initial-post visibility gating and safeguards against unpublishing student participation. app/models/discussion_topic.rb:60,268-275,1161-1176,1328-1343."
    },
    {
      "kind": "fact",
      "claim": "BrightPath forum writes include lock and parent-thread checks.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D14 | BrightPath forum writes exist, reject locked forums and reject parents outside the target thread. backend/src/lms/lms-forums.service.ts:119-131,153-188."
    },
    {
      "kind": "finding",
      "claim": "Portal forum reads can misrepresent failures as empty content.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D15 | BrightPath portal forum reads suppress request failures into empty lists. apps/portal/src/lib/api/lms/materials.ts:128-139."
    },
    {
      "kind": "fact",
      "claim": "Canvas course pacing derives and publishes enrollment-specific assignment dates.",
      "evidence_command": "D-EVIDENCE",
      "evidence_log_line": "D16 | Canvas pacing computes per-enrollment assignment dates, supports skipped-day and hard-end settings, derives enrollment/section/course starts and records publication. app/models/course_pace.rb:29,156-178,240,296-314."
    },
    {
      "kind": "finding",
      "claim": "No course-pacing vocabulary matched the bounded BrightPath search.",
      "evidence_command": "D-GAPS",
      "evidence_log_line": "GAP pacing: matches=0; regex=course_pac(e|ing)|pace_plans?; roots=backend/src,backend/prisma/schema.prisma,apps/portal/src,apps/flutter/lib"
    },
    {
      "kind": "fact",
      "claim": "The final repository inspection showed no tracked diff.",
      "evidence_command": "git status --porcelain=v1; git diff --quiet && git diff --cached --quiet && printf 'READ_ONLY_END: no tracked diff; status output above includes any untracked files.\\n'",
      "evidence_log_line": "READ_ONLY_END: no tracked diff; status output above includes any untracked files."
    }
  ],
  "changed_files": [],
  "commits": [],
  "open_questions": [
    "Which release profile authorizes learning-content, learner-account and guardian-read journeys?",
    "Which school-written curriculum, proficiency descriptors, aggregation rules and reporting requirements apply?",
    "Which content classes and native operations may be retained or queued on shared devices, and for how long?",
    "What interruption, accommodation and appeal policy would permit timed assessments?",
    "Should New Quizzes receive authorized black-box observation, or remain outside the product roadmap?"
  ]
}
```
