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
- FR-006 through US-77.12 rows beyond the helper wiring are not re-verified here.
