BrightPath already has assignments, draft submission handling, weighted assessment averages, configurable grade ranges, rubric scoring, approval/release transitions, exports and learner grade views; the main opportunity is to make these a coherent, versioned grading contract rather than reproduce Canvas wholesale [A1–A12]. The highest-value adaptations are explicit term closure, school-approved grading schemes, one authoritative release boundary, recoverable teacher entry and consistent student/parent summaries. This is a clean-room, read-only source study, not runtime verification [METHOD]; the worktree remained clean [READONLY]. One requested comparison remains incomplete: official, board-specific grading and promotion rules for KE/NG/GH/ZA/UG were not validated, so no national thresholds are presented as authoritative [NATIONAL].

| Capability | BrightPath status | Fit | Priority | Size |
|---|---|---|---|---|
| Assignments, groups, weighting and drop rules | Partial: assignments and assessment weights; group/drop-rule vocabulary missing in searched sources | ADAPT | P1 | L |
| Grading standards and schemes | Partial: configurable ranges plus fixed fallback | ADAPT | P0 | M |
| Grading periods and terms | Partial: terms; grading closure vocabulary missing in searched sources | ADAPT | P0 | M |
| Late and missing-work policies | Partial: late controls and flags; richer penalty/missing-policy gap | ADAPT | P2 | M |
| Standard/custom grade statuses | Partial: submission lifecycle; equivalent assessment-status catalogue missing in searched sources | ADAPT; SKIP arbitrary catalogue initially | P1 | M |
| Submissions, versions and drafts | Partial: drafts and concurrency protection; separate attempts/version vocabulary missing in searched sources | ADAPT | P1 | L |
| Submission comments | Partial: feedback and notes; separate threaded-comment vocabulary missing in searched sources | ADAPT | P2 | M |
| Rubrics and rubric assessments | Partial: criteria, levels and scoring | ADAPT | P1 for TVET; P2 otherwise | M |
| Moderated grading | Partial: approval workflow, not independent provisional marks | ADAPT | P2 | L |
| Gradebook, import/export and history | Partial: entry, structured import, export and audit logging | ADAPT | P0 core; P2 CSV expansion | L |
| Student/parent grade summary | Partial: views exist; aggregation/release consistency needs reconciliation | ADAPT | P1 | M |
| Manual/automatic grade posting | Partial: assessment release; equivalent posting-policy vocabulary missing in searched sources | ADAPT | P0 | M |

Status means source-observed implementation, not profile admission or production readiness. Missing statements are bounded to the searches recorded below.

### Shared clean-room design contract

The following applies to every proposed model and endpoint below.

- School-scoped Prisma records carry `tenant_id` and non-null leaf-school `organization_id`, plus their resource references. Composite scope constraints and backend predicates must prevent cross-school references. ADR-006 defines the leaf organization as the operational scope, not the group root: `docs/architecture/ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md:32–49`.
- Proposed NestJS endpoints use class-validator DTOs, UUID/reference validation, bounded strings/arrays, explicit enums and decimal precision. Lists use cursor pagination with a maximum of 100. Effectful POSTs require a durable idempotency key bound to intent, actor, scope and payload; mutable records require an expected version.
- Portal owns configuration, dense administration, reporting and export, using MUI. Flutter owns phone-first teacher work and student/parent viewing. These boundaries follow `CLAUDE.md:156–184`.
- Offline suggestions are candidates for future profile approval, not permission to queue today. Only generated, allowlisted native operations may enter Drift/SQLite; approval, publication, authoritative reconciliation and provider upload ceremonies remain online. Shared-device logout/revocation must quarantine or purge protected cached data. See `CLAUDE.md:108–119`.
- Every capability needs tenant/sibling-school/resource isolation tests, DTO and pagination tests, same-key retry versus different-payload conflict tests, stale-version tests and protected-data redaction tests.
- Existing authorization/grant lessons are referenced rather than repeated: `docs/product/LMS_LESSONS_CANVAS_BLACKBOARD_2026-10-09.md:13–116`, especially separation of duties and guardian relationships.

All models, endpoint names, screens, priorities and tests below are proposals.

### 1. Assignments, assignment groups, weighting and drop rules

1. **Canvas behaviour.** Groups have weights and rules for excluding low/high results while protecting named assignments. Negative drop counts are rejected. Calculation excludes excused work, distinguishes current results from calculations including ungraded work, and reduces excessive drop counts rather than dropping every eligible result. Point-bearing assignments use contribution-aware selection—not simply the lowest raw mark. Evidence: Canvas `app/models/assignment_group.rb:154–207`; `lib/grade_calculator.rb:253–254,793–839,863–906`.

2. **BrightPath today — partial.** LMS assignments have class/subject/term references, maximum score, due date and publication state: `backend/prisma/schema.prisma:3156–3183`. Assessments have individual weights: `backend/prisma/schema.prisma:628–646`; weighted averaging uses percentages and assessment weights: `backend/src/grades/grades-average.helper.ts:29–44`. `assessment_gap_search` found no `assignment_groups|drop_lowest|drop_highest|never_drop` matches in the searched production sources/schema.

3. **Fit — ADAPT.** Start with school-defined coursework/practical/exam categories. Defer highest-result exclusion and complex optimisation until a school supplies a written rule. Portal owns category setup and simulation; Flutter shows category membership and teacher entry.

4. **Design.** Add `AssessmentGroup(term_id, subject_id, name, weight, calculation_version)` and scoped group membership; later add `DropRule(low_count, high_count)` and protected-membership rows. Explicitly map LMS assignments to academic assessments before combining totals. Proposed endpoints: `GET/POST /assessment-groups`, `POST /assessment-groups/:id/rule-revisions`, `GET /assessment-groups/:id/calculation-preview`. Portal: MUI category editor with before/after totals. Flutter: compact category breakdown. Offline: draft marks only, not category/rule changes. Tests: unequal maxima, protected work, empty groups, excessive exclusions, ties and rounding reproducibility.

5. **Priority/size.** P1/L; advanced exclusions P3.

6. **Closed-source dependency.** The examined core group/calculation behaviour is source-visible. External-tool assignment behaviour is separate; see the New Quizzes integration note under capability 6.

### 2. Grading standards and schemes, including national-policy fit

1. **Canvas behaviour.** Assignments distinguish points, percentages, letter grades, GPA-scale grades, pass/fail and ungraded work. Schemes map labels to boundaries, reject duplicate boundary values, require a lowest boundary covering zero and support point scaling. Canvas also supplies a default scheme. Evidence: Canvas `app/models/abstract_assignment.rb:43`; `app/models/grading_standard.rb:308–330,335–378`.

2. **BrightPath today — partial.** `grading_systems` stores type, passing score and JSON ranges, uniquely by tenant/type—not school/version: `backend/prisma/schema.prisma:2384–2399`. The loader selects tenant ranges, while missing/inactive ranges reach a fixed A–F fallback: `backend/src/grades/grades-scale.helper.ts:115–140`. The targeted production grading-source search found no national-board identifiers.

3. **Fit — ADAPT.** Do not adopt either product’s default ladder as a national policy. For each of KE, NG, GH, ZA and UG, require a separately approved adapter covering:
   - awarding authority, programme/level, subject and effective year;
   - labels and numeric/points direction;
   - coursework/exam combination;
   - competency/pass rules, promotion rules and rounding.

   NG and GH must remain separate policy identities even where a board/framework is shared. Letter mapping alone must not imply national certification or promotion compliance. This is a proposed comparison framework; official country-specific bands and rules remain unverified.

4. **Design.** Add immutable `GradingSchemeRevision(country_code, authority_code, programme_code, effective_from, rounding_rule, source_reference, approval_state)` and `GradeBand(lower_bound, upper_bound, label, points, pass_result)`. Bind assessments and published results to a revision. Proposed endpoints: `POST /grading-schemes`, `POST /grading-schemes/:id/revisions`, `POST /grading-scheme-revisions/:id/activate`, `GET /grading-scheme-revisions/:id/preview`. Portal: MUI policy editor/import preview; Flutter: read-only scheme explanation. Offline: cache an approved revision with captured marks; activation online. Tests: every boundary, gaps/overlaps, missing policy failing closed, and historical results surviving later changes.

5. **Priority/size.** P0/M for a selected school’s approved scheme; national adapters require separate sizing after authority review.

6. **Closed-source dependency.** Examined scheme behaviour is source-visible; national-policy authority cannot be inferred from Canvas.

### 3. Grading periods and terms

1. **Canvas behaviour.** Periods distinguish start, end and closing dates, support weights and validate date ordering/overlap. Closing is separate from the instructional end. Evidence: Canvas `app/models/grading_period.rb:31–54,130–145,232–267`.

2. **BrightPath today — partial.** Terms have academic-year identity, sequence and calendar dates: `backend/prisma/schema.prisma:5183–5206`; assessments and grades reference terms at `:631,2346`. The gap search found no grading-period/grade-closing vocabulary matching its recorded expressions.

3. **Fit — ADAPT.** Preserve the term calendar but introduce an explicit grade-entry window. Portal owns calendar/closure administration; Flutter shows entry eligibility and closing warnings.

4. **Design.** Add `TermGradingWindow(term_id, entry_opens_at, entry_closes_at, timezone, state, version)` and immutable reopening events with reason/actor. Proposed endpoints: `GET /terms/:id/grading-window`, `POST /terms/:id/grading-window-revisions`, `POST /terms/:id/close-grading`, `POST /terms/:id/reopen-grading`. Portal: MUI calendar and closure checklist; Flutter: window badge. Offline: marks captured before closure may remain pending, but reconciliation rechecks closure and exposes conflict—never silently backdates. Tests: timezone boundaries, adjacent terms, closure/save races and explicit reopening.

5. **Priority/size.** P0/M.

6. **Closed-source dependency.** Examined period validation is source-visible.

### 4. Late policies and missing-work policy

1. **Canvas behaviour.** Late deductions use rounded-up hourly/daily intervals and can stop at a configured minimum percentage. They apply only to supported grading types. Missing work has a separate deduction calculation; pass/fail missing work is handled distinctly. Evidence: Canvas `app/models/late_policy.rb:22–60,69–70`.

2. **BrightPath today — partial.** Assignment fields include late permission and penalty percentage: `backend/prisma/schema.prisma:3169–3171`. Submission checks reject disallowed late work and otherwise flag it late: `backend/src/assignments/assignment-submit.helper.ts:174–202`. The inspected grading path writes the supplied score/feedback without a penalty calculation: `backend/src/assignments/assignment-submissions.service.ts:121–145`. Storage of a penalty field is therefore not evidence of Canvas-equivalent enforcement.

3. **Fit — ADAPT.** Default automatic penalties off. Distinguish delayed upload from late completion; require school policy before treating lack of connectivity as academic non-compliance. Portal owns policy; Flutter presents deadlines, evidence and any deduction transparently.

4. **Design.** Add `SubmissionPolicyRevision(grace_seconds, late_allowed, deduction_mode, rate, interval, floor_percent, missing_action)` and `GradeAdjustment(raw_score, adjustment, final_score, policy_revision_id, reason)`. Proposed endpoints: `POST /submission-policy-revisions`, `GET /submissions/:id/adjustment-preview`, `POST /submissions/:id/adjustments`. Portal: MUI policy simulator; Flutter: receipt and appeal reason. Offline: allowlisted completion intent may retain device capture time, but the server decides deadline treatment. Tests: exact deadline, partial interval, floor, zero maximum, exemptions and policy revisions.

5. **Priority/size.** P2/M.

6. **Closed-source dependency.** Examined late/missing calculation is source-visible.

### 5. Standard and custom grade statuses

1. **Canvas behaviour.** Standard statuses include late, missing, resubmitted, dropped, excused and extended. Custom statuses are root-account managed, have validated presentation attributes and are limited to three active entries. Submission logic prevents excused/custom-status work from automatically following some late/extended paths. Evidence: Canvas `app/models/standard_grade_status.rb:21`; `app/models/custom_grade_status.rb:25–41,53–74`; `app/models/submission.rb:279–326,2841–2846`.

2. **BrightPath today — partial.** Submission status is a lifecycle string, defaulting to draft, beside score and feedback: `backend/prisma/schema.prisma:743–748`. Submit/grade paths use states such as late, submitted, returned and graded: `backend/src/assignments/assignment-submit.helper.ts:188–202`; `backend/src/assignments/assignment-submissions.service.ts:142–165`. The targeted grading/assignment/LMS search found no matching assessment-status catalogue or excused-grade vocabulary; attendance’s excused state is not equivalent.

3. **Fit — ADAPT; SKIP arbitrary custom statuses initially.** Separate workflow from academic meaning. Portal configures approved meanings; Flutter provides labelled, accessible status selection, not colour-only indicators.

4. **Design.** Add `GradeDisposition(code, excludes_from_denominator, requires_reason)` as a closed vocabulary, and `GradeDispositionEvent(submission_id, code, reason, actor_id, version)`. Keep lifecycle independent. Proposed endpoints: `GET /grade-dispositions`, `POST /submissions/:id/disposition-events`. Portal: MUI exception register; Flutter: disposition sheet. Offline: proposed allowlisted disposition drafts only, with authoritative exemption approval online. Tests: excused versus zero, clearing a status, denominator effects and late/excused precedence.

5. **Priority/size.** P1/M.

6. **Closed-source dependency.** Examined status models are source-visible.

### 6. Submissions, submission versions and drafts

1. **Canvas behaviour.** Drafts are separate records bound to a submission attempt, with uniqueness per attempt and validation preventing a draft from advancing too far beyond the current attempt. Submission versions have an index usable for history. Assignment attempt limits accept a positive limit or an unlimited sentinel. Evidence: Canvas `app/models/submission_draft.rb:22–34,71–76`; `app/models/submission_version.rb:31–65`; `app/models/abstract_assignment.rb:243–244`.

2. **BrightPath today — partial.** One submission row is unique per assignment/student: `backend/prisma/schema.prisma:734–756`. Draft/submit persistence uses compare-and-set protection; graded work cannot be overwritten; returning and resubmitting clears prior grading fields: `backend/src/assignments/assignment-submit.helper.ts:28–86,187–205,240–276`. Separate attempt/version/draft vocabulary was absent from the recorded production search.

3. **Fit — ADAPT.** Support text-first work and controlled attachments without requiring large uploads. Portal handles assignment setup and attempt comparison; Flutter owns capture, draft recovery and submission receipts.

4. **Design.** Add immutable `SubmissionAttempt(submission_id, attempt_number, received_at, content_reference, state)` and versioned `SubmissionDraft(attempt_number, body, base_version)`. Bind grades to attempts. Proposed endpoints: `POST /assignments/:id/submission-attempts`, `POST /submission-drafts/:id/revisions`, `GET /submissions/:id/attempts`. Portal: MUI attempt timeline; Flutter: recoverable editor. Offline: allowlisted draft/submit intents; attachment bytes require a fresh NestJS reservation and confirmation. Tests: retry duplication, draft/submit race, returned work, attempt limit, stale grade attachment and lost-response recovery.

5. **Priority/size.** P1/L.

6. **Closed-source dependency.** Core drafts/versions are source-visible. New Quizzes is an external LTI integration: Canvas `app/models/quizzes_next/service.rb:25–28`. Treat its assessment-engine behaviour as an REA candidate, not as understood from this adapter. The source establishes the integration point, not the external implementation.

### 7. Submission comments

1. **Canvas behaviour.** Comments distinguish draft/published and hidden visibility. Draft access includes the author; publishing an instructor comment interacts with automatic posting, while manual posting changes that behaviour. Evidence: Canvas `app/models/submission_comment.rb:76–97,137–141`.

2. **BrightPath today — partial.** Submission notes and grader feedback live on the submission row: `backend/prisma/schema.prisma:739–746`; grading writes feedback at `backend/src/assignments/assignment-submissions.service.ts:142–145`. The recorded search found no separate `submission_comments` vocabulary.

3. **Fit — ADAPT.** Start with short text feedback, not mandatory audio/video. Portal provides a grading conversation panel; Flutter provides a compact thread with explicit audience.

4. **Design.** Add `SubmissionComment(attempt_id, author_id, body, audience, state, published_at, version)` plus scoped attachment references. Proposed endpoints: `GET/POST /submissions/:id/comments`, `POST /submission-comments/:id/publish`, `POST /submission-comments/:id/retractions`. Portal: MUI thread; Flutter: feedback inbox. Offline: allowlisted private comment-draft save; publication online after audience/release checks. Tests: private draft leakage, guardian visibility, sanitisation, duplicate send and hidden-grade notifications.

5. **Priority/size.** P2/M.

6. **Closed-source dependency.** Examined text-comment behaviour is source-visible. External document/media services are outside this finding.

### 8. Rubrics and rubric assessments

1. **Canvas behaviour.** Reusable rubric associations separately control whether rubric results determine a grade. Rubric assessments distinguish grading, peer/self and provisional contexts; some contexts do not update outcome results. Evidence: Canvas `app/models/rubric_association.rb:33–48,228–229,267–290`; `app/models/rubric_assessment.rb:42–56,210–228`.

2. **BrightPath today — partial, substantial foundation.** Models include rubric definitions, criteria, levels and per-submission criterion scores: `backend/prisma/schema.prisma:7680–7737`. Scoring validates criterion maxima and selected-level points: `backend/src/grades/rubrics-scoring-write.helper.ts:65–104`. Rubric CRUD and scoring routes exist: `backend/src/grades/rubrics.controller.ts:54–116`; `backend/src/grades/rubrics-scoring.controller.ts:38–99`.

3. **Fit — ADAPT.** Prioritise practical/competency assessment for a TVET cohort. Keep criterion evidence and an overall pass rule distinct. Portal owns rubric authoring; Flutter owns practical assessment.

4. **Design.** Introduce immutable `RubricRevision`, `AssignmentRubricBinding(use_for_grading, aggregation_rule)` and `RubricAssessment(attempt_id, revision_id, assessor_id, state)` with criterion-result children. Proposed endpoints: `POST /rubrics/:id/revisions`, `POST /assignments/:id/rubric-bindings`, `POST /submissions/:id/rubric-assessments`. Portal: MUI criterion/level editor; Flutter: criterion cards. Offline: allowlisted version-bound assessment drafts, not rubric edits or final approval. Tests: wrong rubric/criterion, changed revision, incomplete criteria, level consistency and aggregate-grade agreement.

5. **Priority/size.** P1/M for TVET; P2 otherwise.

6. **Closed-source dependency.** Examined rubric/grading association is source-visible; do not infer Mastery Connect functionality from it.

### 9. Moderated grading

1. **Canvas behaviour.** Moderation stores independent provisional grades and selected/final results. A final provisional mark requires an existing non-final mark. Moderation cannot simply be toggled after grading and is restricted for ungraded, group and peer-reviewed assignments. Evidence: Canvas `app/models/moderated_grading/provisional_grade.rb:24–67`; `app/models/abstract_assignment.rb:760–772`.

2. **BrightPath today — partial, different mechanism.** HOD approval moves submitted assessments to verified; release moves verified to released: `backend/src/grades/grades-assessments-workflow.service.ts:121–139,158–178`. This is an approval workflow, not independent marking. No provisional-grade/moderation-grader vocabulary appeared in the recorded search.

3. **Fit — ADAPT.** Keep simple approval for ordinary term work. Add independent marking only for approved high-stakes practicals/exams. Portal owns comparison/adjudication; Flutter captures assigned marks.

4. **Design.** Add `MarkingAssignment`, immutable `ProvisionalMark(attempt_id, marker_id, score, rubric_assessment_id)` and `ModerationDecision(selected_mark_id, final_score, reason, decided_by)`. Proposed endpoints: `POST /assessments/:id/marking-assignments`, `POST /submissions/:id/provisional-marks`, `POST /submissions/:id/moderation-decisions`. Portal: MUI discrepancy queue; Flutter: isolated marking task. Offline: allowlisted marker drafts; adjudication/release online. Tests: independent-marker visibility, separation of duties, maximum markers, concurrent adjudication and published-result immutability.

5. **Priority/size.** P2/L.

6. **Closed-source dependency.** Examined provisional-mark mechanism is source-visible.

### 10. Gradebook, filters, CSV import/export and history

1. **Canvas behaviour.** Saved gradebook filters belong to a user/course and validate their payload. CSV upload creates a progress-backed import. Import processing retains original values, understands excused work and guards read-only custom columns. History exposes a paginated submission-version feed with assignment/student filters and ordering. Evidence: Canvas `app/models/gradebook_filter.rb:22–27`; `app/models/gradebook_upload.rb:27–36`; `lib/gradebook_importer.rb:223–257,300–316`; `app/controllers/gradebook_history_api_controller.rb:294–311`.

2. **BrightPath today — partial.** Export supports CSV/Excel/PDF: `backend/src/export/export-grades.controller.ts:53–56`. Assessment import accepts structured student/score rows: `backend/src/grades/grades-assessments.service.ts:165–176`. Grade mutation logging exists, but the helper describes best-effort publication logging and records save summaries rather than a complete immutable before/after revision history: `backend/src/grades/grade-audit.helper.ts:32–47,63–69,98–114`.

3. **Fit — ADAPT.** First deliver reliable entry, scope filters and correction history. CSV is a separately approved administrator workflow, not an automatic first-release entitlement. Portal owns dense gradebook/export; Flutter owns narrow roster entry.

4. **Design.** Add `GradeRevision(before_value, after_value, reason, actor_id, intent_id, source)` transactionally with each mark change; add `GradeImportBatch`/`GradeImportRow` and saved scoped filters if approved. Proposed endpoints: `GET /gradebook`, `GET /grades/:id/revisions`, `POST /grade-import-previews`, `POST /grade-import-batches/:id/commit`, `POST /grade-export-jobs`. Portal: MUI grid, preview and history drawer; Flutter: paged roster. Offline: only allowlisted versioned mark entry. Tests: stale import, duplicate rows, blank versus zero, CSV formula injection, export authorisation and audit-write rollback.

5. **Priority/size.** P0/L for entry/correction integrity; P2 for broader CSV tooling.

6. **Closed-source dependency.** Examined gradebook/CSV/history mechanisms are source-visible; Canvas Data 2 is not required to understand these paths.

### 11. Student and parent grade summaries

1. **Canvas behaviour.** Summaries resolve the learner or linked observer’s learners, restrict selectable observed learners and distinguish learner self-editability. Calculation supports current versus final views. Evidence: Canvas `app/presenters/grade_summary_presenter.rb:47–64,81–108`; `lib/grade_calculator.rb:253–254`.

2. **BrightPath today — partial.** Learner visibility accepts either a verified grade or a released assessment: `backend/src/grades/grades-learner-visibility.helper.ts:20–29`. The portal child view additionally filters `is_published` and computes a ratio of summed marks to maxima: `apps/portal/src/pages/parent/ChildGrades.tsx:68–85`; backend averages instead use assessment weights: `backend/src/grades/grades-average.helper.ts:29–44`. Flutter has a grades screen: `apps/flutter/lib/features/grades/screens/grades_screen.dart:13–32,94–120`. These source paths warrant reconciliation, not an untested claim of a demonstrated user-visible defect.

3. **Fit — ADAPT.** Native is the primary student/parent surface; portal provides staff preview and approved reporting. Prefer short subject/term cards with freshness and provisional/final meaning.

4. **Design.** Produce server-calculated `GradeSummarySnapshot(learner_id, term_id, scheme_revision_id, calculation_version, publication_version, generated_at)` only for released data. Proposed endpoints: `GET /me/grade-summaries`, `GET /guardian/learners/:id/grade-summaries`, `GET /grade-summaries/:id/components`. Portal: MUI report preview; Flutter: learner switcher and subject cards. Offline: approved released snapshots with visible age; no hidden/provisional grades and no local authoritative recalculation. Tests: identical totals across surfaces, withdrawn learners, guardian revocation, sibling leakage and no-result versus zero.

5. **Priority/size.** P1/M.

6. **Closed-source dependency.** Examined observer-summary behaviour is source-visible. Guardian authority remains governed by the existing lessons document, not copied Canvas pairing behaviour.

### 12. Grade posting: manual versus automatic release

1. **Canvas behaviour.** Assignment posting policy falls back to the course policy. Posting stamps submission visibility, notifies previously unposted submissions and recomputes scores; hiding clears grade/comment posting timestamps. Comment publication also interacts with manual/automatic posting. Evidence: Canvas `app/models/abstract_assignment.rb:4335–4340,4367–4399,4417–4433`; `app/models/submission_comment.rb:137–141`.

2. **BrightPath today — partial.** Explicit assessment release exists: `backend/src/grades/grades-verification.controller.ts:78–87`. Release and grade locks are stamped transactionally: `backend/src/grades/grades-assessment-transition.helper.ts:15–49`. Learner visibility also accepts legacy grade verification: `backend/src/grades/grades-learner-visibility.helper.ts:15–29`. No matching manual/automatic posting-policy vocabulary appeared in the recorded production search.

3. **Fit — ADAPT.** Default to manual, reviewed term-result release. Automatic formative feedback should be a separately approved policy, not a shortcut around exam approval. Portal owns publication; Flutter receives released results and authorised notifications.

4. **Design.** Add `GradePostingPolicy(mode, assessment_kind, policy_revision)` and immutable `GradePublication(assessment_id, result_revision_set, audience, published_by, published_at, version)`. Proposed endpoints: `POST /grade-posting-policy-revisions`, `POST /assessments/:id/publications`, `POST /grade-publications/:id/corrections`, `GET /grade-publications/:id/status`. Portal: MUI release checklist/preview; Flutter: publication receipt. Offline: no release/hide queue; approved published snapshots only. Tests: marks never leak before release, comments obey audience, concurrent release is singular, lost response reconciles and notification retries do not duplicate effects.

5. **Priority/size.** P0/M.

6. **Closed-source dependency.** Examined posting/hiding behaviour is source-visible. LTI grade-return behaviour, including external New Quizzes, requires separate observation and contract tests.

## Top 5 to build next

These are proposed value rankings for an approved first-term scope, not instructions to bypass the engineering graph or enable disabled journeys.

1. **One authoritative release boundary.** Reconcile verification, release, publication flags and learner visibility before adding automatic posting.
2. **School-approved, versioned grading schemes and calculations.** Remove silent policy substitution from official results; bind every result to its scheme/calculation version.
3. **Recoverable teacher entry with transactional correction history.** Preserve marks across adverse networks, detect conflicts and retain explainable revisions.
4. **Explicit term closing and reopening.** Make pending offline entry, deadlines and controlled corrections predictable.
5. **One server-calculated student/parent summary.** Reuse the same released-result calculation across native viewing and approved reports; add guardian access only when its relationship/profile prerequisites are admitted.

The following command/log-line pairs support the corresponding factual sections above. Proposed designs and rankings are not claims of implementation.

```json
{
  "status": "partial",
  "summary": "Read-only clean-room assessment and grading source study completed. Official KE/NG/GH/ZA/UG grading boundaries and promotion rules remain unvalidated; no runtime test or release-readiness claim is made.",
  "claims": [
    {
      "kind": "finding",
      "claim": "A1: Assignment groups and drop-rule parity is partial.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A1 | Canvas assignment groups support weights and low/high exclusions; BrightPath has per-assessment weights and LMS assignments, not matching group/drop-rule vocabulary."
    },
    {
      "kind": "finding",
      "claim": "A2: BrightPath has configurable grading ranges and a fixed fallback, not validated national-policy parity.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A2 | BrightPath loads tenant grade ranges and falls back to a fixed A-F ladder; Canvas validates schemes including full-range coverage and point scaling."
    },
    {
      "kind": "finding",
      "claim": "A3: Terms exist but are not equivalent to Canvas grading-period closure.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A3 | BrightPath terms carry academic-year identity and calendar dates; Canvas grading periods additionally distinguish end and closing dates and validate overlap."
    },
    {
      "kind": "finding",
      "claim": "A4: Late-submission controls are not full late/missing-policy parity.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A4 | Canvas late deduction uses rounded-up hour/day intervals and a configurable floor; missing work has a separate deduction, including pass/fail handling. BrightPath stores late controls and flags late submissions."
    },
    {
      "kind": "finding",
      "claim": "A5: Submission lifecycle status is not an equivalent grade-status catalogue.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A5 | Canvas has root-account custom status limits and standard statuses; BrightPath assignment submission status is a lifecycle string, not an equivalent status catalogue."
    },
    {
      "kind": "finding",
      "claim": "A6: BrightPath draft/concurrency protection exists; separate attempt/version parity remains incomplete.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A6 | BrightPath protects graded submissions and compare-and-sets draft/submit writes; returned work clears prior grading data. Canvas separately models per-attempt drafts and indexed submission versions."
    },
    {
      "kind": "finding",
      "claim": "A7: Feedback fields are not equivalent to separately published submission comments.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A7 | Canvas submission comments distinguish drafts, publication and hidden visibility; BrightPath assignment submissions store feedback and submission notes on the submission row."
    },
    {
      "kind": "finding",
      "claim": "A8: BrightPath has a substantive rubric-scoring foundation.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A8 | BrightPath has rubric criteria, levels and per-submission criterion scores, checking maxima and selected-level consistency; Canvas separately controls whether rubric scores determine grades."
    },
    {
      "kind": "finding",
      "claim": "A9: Approval workflow is distinct from independent moderated marking.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A9 | BrightPath has submitted-to-verified approval and verified-to-released transitions; Canvas moderation stores separate provisional marks and final selections."
    },
    {
      "kind": "finding",
      "claim": "A10: Grade import/export and audit foundations exist, but do not establish full Canvas gradebook parity.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A10 | BrightPath exposes grade export and structured grade import and invokes grade audit logging; Canvas also has saved gradebook filters, CSV processing and submission-version history."
    },
    {
      "kind": "finding",
      "claim": "A11: Learner visibility and portal summary calculation need reconciliation.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A11 | BrightPath learner visibility accepts either grade verification or assessment release; portal child grades additionally filter is_published and compute a points-ratio summary. Canvas summaries support linked observers."
    },
    {
      "kind": "finding",
      "claim": "A12: Assessment release exists without matching posting-policy vocabulary in the searched production sources.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "A12 | Canvas assignment posting policy falls back to the course, with explicit post/hide operations. BrightPath has assessment release but no matching posting-policy vocabulary in the searched production sources."
    },
    {
      "kind": "fact",
      "claim": "The proposed surface and offline boundaries follow the repository operating rules.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "BOUNDARY | BrightPath assigns reports/exports to portal and student/parent grade viewing to native; business APIs, approved allowlisted offline operations and explicit school scope remain mandatory."
    },
    {
      "kind": "fact",
      "claim": "New Quizzes source evidence establishes an external LTI integration, not its assessment-engine implementation.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "REA | Canvas New Quizzes integration selects LTI quiz assignments; this checkout exposes the integration, not proof of the external service implementation."
    },
    {
      "kind": "fact",
      "claim": "The assignment-group/drop-rule absence statement is bounded to the recorded production-source search.",
      "evidence_command": "assessment_gap_search",
      "evidence_log_line": "GAP SEARCH | groups/drop rules | regex=assignment_groups|drop_lowest|drop_highest|never_drop | production backend/src + portal/src + flutter/lib + Prisma schema | matches=0"
    },
    {
      "kind": "fact",
      "claim": "The separate submission-version/comment/draft absence statement is bounded to the recorded vocabulary search.",
      "evidence_command": "assessment_gap_search",
      "evidence_log_line": "GAP SEARCH | submission versions/comments | regex=submission_versions|submission_attempts|submission_comments|submission_drafts | production backend/src + portal/src + flutter/lib + Prisma schema | matches=0"
    },
    {
      "kind": "fact",
      "claim": "The moderation/posting-policy absence statement is bounded to the recorded vocabulary search.",
      "evidence_command": "assessment_gap_search",
      "evidence_log_line": "GAP SEARCH | moderated marks/post policies | regex=provisional_grades|moderation_graders|moderated_grading|post_manually|posting_policy | production backend/src + portal/src + flutter/lib + Prisma schema | matches=0"
    },
    {
      "kind": "fact",
      "claim": "The grading-period closure absence statement is bounded to the recorded vocabulary search.",
      "evidence_command": "assessment_gap_search",
      "evidence_log_line": "GAP SEARCH | grading-period closure | regex=grading_periods|grading_close_date|grade_close_date | production backend/src + portal/src + flutter/lib + Prisma schema | matches=0"
    },
    {
      "kind": "fact",
      "claim": "Assessment-domain status vocabulary was searched separately from unrelated attendance statuses.",
      "evidence_command": "assessment_targeted_search",
      "evidence_log_line": "TARGETED SEARCH | assessment status catalogue | regex=custom_grade_status|standard_grade_status|late_policy_status|excused | roots=backend/src/grades,backend/src/assignments,backend/src/lms | matches=0"
    },
    {
      "kind": "fact",
      "claim": "Official national-policy comparison remains incomplete.",
      "evidence_command": "assessment_targeted_search",
      "evidence_log_line": "NATIONAL | KE/NG/GH/ZA/UG official board-specific boundaries and promotion rules were not validated in this source-only study; proposed country adapters must remain unapproved."
    },
    {
      "kind": "fact",
      "claim": "No implementation or runtime test result is claimed.",
      "evidence_command": "assessment_source_inventory",
      "evidence_log_line": "METHOD | Read-only source study; no implementation or runtime test result is claimed."
    },
    {
      "kind": "fact",
      "claim": "The final worktree status was clean.",
      "evidence_command": "assessment_readonly_check",
      "evidence_log_line": "READONLY | git status --porcelain is empty"
    }
  ],
  "changed_files": [],
  "commits": [],
  "open_questions": [
    "Which official authority, programme, subject and effective-year grading/promotion policies should be validated for KE, NG, GH, ZA and UG?",
    "Which release profile admits the proposed assessment, guardian-view, offline, CSV and export operations?",
    "Should one canonical publication contract replace the legacy grade-verification visibility path?",
    "Which schools require independent moderated marking rather than approval of one teacher-entered mark?"
  ]
}
```
