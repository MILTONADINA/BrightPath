# PROFILE-R2 receipt draft: register line 793, BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001, BP-GLOBAL-AC-004

Status: DRAFT - UNSIGNED - NOT A DECISION. Not accepted, settled, signed, or applied. No owner decision is made here. Canonical register value on this tree: PENDING (csv parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv, this session).
This file does not edit the canonical register, any ADR, any answer sheet, or any receipt.
Structure copied from docs/product/receipts/profile-r1/RG-A1.md (a SIGNED N/A group receipt; headings Status, Reason, Approver, Evidence, Re-open condition). Structure only; it is not authority for this cell.
Binding: tree dev 8a802896ea (branch docs/r2-receipts-drafts-20261202, clean at start of this job). The draft commit adds only files under docs/product/receipts/drafts-20261202/.

## Cell
- Register: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv line 793; requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it); profile_id PILOT_TEMPLATE_UNAPPROVED; row disposition PENDING_INDEPENDENT_SEMANTIC_REVIEW.
- Cell: BP-GLOBAL-AC-004 (register column BP_GLOBAL_AC_004) = PENDING.
- Global AC wording, docs/product/PRODUCT_SPEC.md:799: "Duplicate, concurrent, reordered, timed-out, retried, crash-before-effect, and crash-after-effect/before-response cases preserve one logical `intent_id`; each transport attempt has a distinct `request_id`; the `idempotency_key` is bound to `catalogue_operation_id` + intent + actor/scope + semantic digest. Each catalogue node declares `NONE`, `ZERO_OR_ONE`, or a finite bounded per-item/effect graph; each accepted durable node has one server `effect_id`, and retries reproduce the exact declared server-issued set with no extras. They produce one deterministic typed state/graph, which may remain visibly indeterminate, plus status/reconciliation and recovery; uncertainty is never converted into success, failure, or permission to create an undeclared effect."

## Proposed disposition
- Proposed: APPLIES (agreed by the two blind records; the allocation question is separate).
- Owner status: OWNER TO DECIDE. Allocation question 9: the recommendation is an explicit control entry for replay and concurrency, with source-bound reuse only after review (answer sheet line 124). The cell is agreed as APPLIES (per-ID draft line 29). Question 19 signature covers the agreement.
- Sources (quoted, verified against the file line this session):
  docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:29 "10 | control | BP-GLOBAL-AC-004 | APPLIES (agree) | A3:87,118 / B3:86,110 / comparison:36 | docs/product/PRODUCT_SPEC.md:714-723 | 793"
  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:124 "Recommended answer: Require an explicit control entry for replay and concurrency, with source-bound reuse permitted only after review."

## Evidence on this tree
- Command: `cd backend && NODE_OPTIONS=--max-old-space-size=8192 npx jest --runInBand --testPathPatterns 'src/auth/adr007-preprincipal-effect-cardinality.spec.ts'`
  Spec: `backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts`
  Title, line 270: it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 sign-in: one request writes one session and one CREATED event, consuming one attempt', async () => {
  Title, line 282: it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 sign-in replay: a consumed login attempt cannot create a second session', async () => {
  Title, line 308: it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 sign-in, current behaviour: two concurrent identical sign-ins each create a session (no login idempotency; NOT a single-effect guarantee)', async () => {
  Title, line 334: it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 refresh replay: the superseded handle is refused and writes no second effect', async () => {
  Title, line 346: it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 refresh, concurrent: two identical refreshes of one handle yield one rotation; the loser is refused with no effect', async () => {
  Title, line 388: it('BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 logout, concurrent: two identical logouts write one REVOKED event; both calls return', async () => {
  Result line (verbatim, this session): "Tests:       9 passed, 9 total"

## Evidence strength: PARTIAL
Sign-in replay, refresh replay and concurrent refresh and logout are shown to write one effect. The concurrent sign-in test asserts the opposite for sign-in: two concurrent identical sign-ins each create a session, and its title states it is NOT a single-effect guarantee. So the single-effect requirement is not shown for sign-in, and the spec documents that gap.

## What the evidence does NOT prove
- the declared NONE, ZERO_OR_ONE or bounded effect graph per catalogue node (PRODUCT_SPEC.md:799);
- one server effect_id per accepted durable node for sign-in; the current sign-in behaviour is the gap above;
- actual effect counts reviewed by engineering (answer sheet line 125); no NONE effect may be assumed.

## Receipt fields (MASTERPIECE_WORKFLOW.md)
- Chain (MASTERPIECE_WORKFLOW.md:183): requirement BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (control; parent BP-RELEASE-TCB-001 does not settle it) -> BP-GLOBAL-AC-004 -> disposition -> evidence above -> owner decision (pending) -> independent review (not performed).
- Checks run here (verbatim result lines): adr007-preprincipal-effect-cardinality.spec.ts "Tests:       9 passed, 9 total".
- Checks not run here: the cell's own remaining evidence listed under 'does NOT prove'.
- Reachability (two axes, docs/architecture/MASTERPIECE_WORKFLOW.md:433): current-impact reachability not assessed by this draft; activation reachability: the cell is PENDING and docs/product/PRODUCT_SPEC.md:751-752 says PENDING blocks approval and activation of the named profile.
- Independent review: NOT PERFORMED. Required for release-boundary changes (docs/architecture/MASTERPIECE_WORKFLOW.md:422-423, fresh-context). The reviewer must not be the drafter; none is named here.
- Owner: owner has not answered this cell; the signature is owner-only. Nothing here is a decision.
- Re-open condition: Owner decision on sign-in single effect; engineering effect-count evidence; independent review.

## Who must still act
- Independent reviewer: fresh-context review of this receipt (not performed).
- Engineering: sign-in single-effect design, or the owner's decision that sign-in needs no single-effect rule (docs/evidence/profile-r2-owed-before-signature-20261202.md:259, section 16).
- Owner: signature over question 19.
- Owner: sign-in single-effect decision (section 16 of that status document).

## Sources
- Each quoted source line above is a verbatim file line checked by the generating script in this session.
