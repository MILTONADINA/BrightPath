# PR notes: feature-77 research supervision

Spec: features/feature-77-research-supervision.md (API Requirements table, lines 235-251).

## Spec gaps (CTO to decide)

1. No spec'd operation writes research-data collection. The collection route
   POST /university/research/:id/collections was removed (a5a8801c6). The
   deny-before-collection gate is applied to POST /university/research/:id/drafts
   (the student's draft write, the closest spec'd write of research data),
   commit 8ecea06b2.
2. No spec'd operation suspends or reinstates an ethics approval. `suspended`
   stays a state that the gate refuses from its instant. No route exposes it.
3. The drafts operation names no subject-class or site fields. The body now
   carries `subjects` (required, closed ETHICS_SUBJECT_CLASSES) and `site_ids`
   (optional). Open question: confirm the field names and that they belong on
   this operation.
4. ETHICS_APPROVE grants: deny by default. No grant route (OWNER-GRANT-001,
   owner item).

## Not done in this round

- UniversityResearchEthicsService.suspendApproval and reinstateApproval are still
  present as unrouted methods. The CTO 08:55 answer asked for their deletion; the
  specs that call them must be rewritten onto a routed or state-model path first.
- Helper wiring still open (no non-test caller):
  research-authority.helper (6 exports), research-capstone.helper (5),
  research-supervision-eligibility.helper (3), research-examination.helper (8),
  research-result-publication.helper (2).
- research-draft-partition.helper:isDraftQuarantineState is exported and used
  internally by quarantineStateOf. Its spec imports it directly. Making it
  module-private means rewriting those assertions. Left as is.
- University-research-ethics.helper:toEthicsApproval is wired (8ecea06b2).
## Round status (supersedes the list above where they differ)

- Done: suspendApproval/reinstateApproval deleted (cf64dac00); the suspended
  state stays in applyEthicsTransition and the collection gate refuses it.
- Done: isDraftQuarantineState is module-private (cf64dac00).
- Done: supervisor assignment, POST /university/research/:id/supervisors
  (FR-004, FR-018, US-77.2). Uses evaluateSupervisionAssignment and
  bindSupervisionApproval; the helper moved from src/common to
  src/university. Migration 20261110151639_research_supervisor_assignments.sql.
- Spec gaps for this slice (CTO to decide):
  a. No spec'd operation writes supervision_rules, staff_research_qualifications
     or supervisor_conflict_declarations. The assignment reads them and refuses
     with RESEARCH.RULE.NOT_CONFIGURED when no current rule exists.
  b. The assignment does not change research_projects.supervisor_id. The spec
     says the supervisor identity is unified; that is an open question.
  c. "Proposal reviewed" is read as a research_proposal_versions row for the
     bound version with transition 'approved'. The spec does not name the rule.
  d. Dart projection (packages/dart-sdk) is not regenerated. It has no ethics or
     other research routes either, and university is not in the native profile
     (CTO 08:04).
- Still open from the helper list: research-authority.helper (6 exports),
  research-capstone.helper (5), research-examination.helper (8),
  research-result-publication.helper (2), supervisor bindSupervisionApproval
  wired; admitCapacityRequests is the reference model and has no caller.
- FR-006 through US-77.12 rows beyond the helper wiring are not re-verified here.

## Round 2 (CTO 09:27 and later)

- FR-016 / US-77.9 done: POST /university/research/:id/results (Graduate board
  capability research.result.issue). Migration 20261110152951_research_results.
  Spec gaps:
  a. No graduation rule table is named in the data model. The award projection
     reads a null rule, so every result records award_projection
     "rule_not_configured" and grants no award.
  b. The decision the result issues against is read as an approved row in
     research_proposal_versions. The spec does not name the examined decision that
     a result consumes (open question for the CTO).
  c. research.result.issue and research.examiner.appoint are added to the
     capability vocabulary. No grant route exists (OWNER-GRANT-001).
- FR-012 / FR-013 done: POST /university/research/:id/examiners (Registrar
  capability research.examiner.appoint). Migration 20261110160155_research_examiner_appointments.
  Spec gaps:
  a. examiner_rules is versioned with NULL (undecided) fields and no default. No
     spec'd operation writes it, so every appointment refuses with
     RESEARCH.RULE.NOT_CONFIGURED until a rule row is configured (owner/LB-07).
  b. The spec names no source for detected related persons. The check uses declared
     relations from supervisor_conflict_declarations only.
  c. examiner_appointments carries no submission_version: the spec lists it but does
     not say how a submission version is selected at appointment time.
  d. The examiner's external flag is taken from the request body. The spec does not
     say how externality is derived from the person.
- admitCapacityRequests (FR-018): the serial-order oracle moved into the spec file;
  the production arbitration is the service's FOR UPDATE lock.
- Still unwired helpers (no non-test caller): research-authority.helper (6 exports, in
  src/common), research-capstone.helper (5, in src/common), research-examination.helper
  (evaluateDefenceRecord, evaluateDefenceDecision, evaluateReviewState,
  evaluateCorrectionResubmission, DEFENCE_ATTENDANCE), and the spec API table has no
  capstone route (spec gap: capstone progression and award contribution have no
  operation; FR-020/021/US-77.12 remain open).

## Round 2026-11-10 (CTO 09:27 list) — wiring status and spec gaps

Wired this round (each with a spec test named after the row):
- storedReasons: module-private (reached through resultView on the result route).
- evaluateThesisSubmission: POST /university/research/:id/submissions (FR-011, US-77.6).
- evaluateCorrectionResubmission: POST /university/research/:id/corrections (FR-015, US-77.8).
- evaluateDefenceRecord, DEFENCE_ATTENDANCE: POST /university/research/:id/defences (FR-014, US-77.7).
- evaluateDefenceDecision: POST /university/research/:id/decisions (FR-014, US-77.7).

Still unwired (no non-test caller): research-authority.helper (6), research-capstone.helper
(5), evaluateReviewState (1). Capstone has no spec API route; FR-020/021/US-77.12 open.

Spec gaps and open questions (not decided here):
1. Defence capability: the spec API table names "Registrar" for POST .../defences but no
   capability. The record is gated on research.examiner.appoint (the registrar's examiner
   control). Owner decision needed for a dedicated capability.
2. Decision vocabulary writer: decision_vocabularies has no write route; the spec names no
   operation that configures it. Until configured, defences and decisions refuse with
   RESEARCH.RULE.NOT_CONFIGURED (fail-closed, no default).
3. Examined version: the spec names no "examination started" operation. The examined version
   for corrections is the latest thesis submission version.
4. Submission/correction base_version: the spec says submissions carry base_version; the pure
   helper evaluateThesisSubmission has no base. Submissions carry only intent_id and
   content_digest; base_version is carried on corrections only.
5. Rate limits: the spec names medium-tier limits for submissions and reviews; no
   research controller in this repo applies @Throttle today, so none is added here (LB-34).
6. Legacy table: thesis_submissions (DVC pending/dashboard) predates the content-addressed
   research_thesis_submissions. The two are not reconciled; DVC views still read the legacy table.
7. evaluateReviewState: the spec defines review and receipt states (FR-013) but names no
   receipt or review-state operation. Not wired.
8. Migration order: scripts/check-migration-order.mjs reports six earlier research
   migrations on this branch (20261110102048 .. 20261110123631) as sorting before dev's
   20261110124002. Renaming existing migrations is forbidden; CTO decision needed.

## Round 2026-11-10 (CTO 10:20 helper wiring) - what is wired and what is not

Wired this round (each with a spec test named after its row):
- evaluateReviewState: POST /university/research/:id/examiners/:aid/receipts and
  GET /university/research/:id/examiners/:aid/review-state (FR-013, US-77.6). Table
  research_review_receipts (append-only events, UNIQUE tenant+intent). Authority is the
  research.examiner.appoint capability. A held receipt cannot be withdrawn.
- research-authority.helper (6 exports): GET /university/research/:id/authority-status
  (FR-001, FR-002, US-77.1). Moved from src/common to src/university. Grants are read from
  the record that is each decision (approved proposal version, ethics approval, supervisor
  assignment, examiner appointment, a result that consumed the award rule). Table
  research_family_activations (no default row: BP-RESEARCH-001 and BP-TVET-COMPETENCY-001
  stay inactive candidates).
- research-capstone.helper (5 exports): GET /university/research/:id/capstone (FR-020,
  FR-021, US-77.12); the presentation write (POST .../defences) is gated by the capstone
  rule, required authorities and predecessor steps; the result write records the capstone
  award contribution in its audit row. Table capstone_rules (nullable fields, no default).
- Capability vocabulary moved to backend/src/common/capabilities/research-supervision.capabilities.ts.
- Unbounded findMany sites from earlier rounds now carry take (unbounded-queries gate).

Spec gaps and open questions (CTO to decide):
1. No spec'd operation reads authority status, capstone status or review state, and none
   writes capstone_rules, research_family_activations or examiner_rules. The three read
   routes and the receipt write are the smallest surface that reaches the helpers.
2. No source table exists for the safety, ip_disclosure, competency and employer_attestation
   authorities, nor for the privacy, ip, accessibility and integrity capstone authorities.
   They are never held, so the actions that need them stay denied.
3. A capstone programme is a programme with a capstone_rules row; a programme with none is
   not gated. Capstone steps are derived from records (approved proposal, current supervisor
   assignment, progress record, thesis submission, attended defence); no step is written.
4. The authorised assessment result is read as an issued research_results row. The spec does
   not say how a result is approved for award contribution.
5. The authority-status and capstone reads require a live supervision relationship; the
   student and registrar relationships have no source table (FR-022 open question).
6. review_receipts due_at has no spec'd source; the registrar supplies it with each event.
