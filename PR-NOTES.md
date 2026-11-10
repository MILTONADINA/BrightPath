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
