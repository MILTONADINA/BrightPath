# PROFILE-R2: what is still owed before any sign script may exist (2026-12-02)

Status: DRAFT, UNSIGNED. Checklist only. It records what is owed, which artifact would satisfy it, who may produce that artifact, and the sources. Nothing here is accepted, signed, settled or done. No sign script exists or may be run for this packet.

Tree: dev 3e69f3e717 for register, catalogue and digest facts; branch docs/r2-rebind-20261202 (HEAD at drafting: 2913ce68df). Corrected rebind: docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202-R2.md.

Classes: ENGINEERING (code, tests or evidence the engineering team produces); DOCUMENT (a text artifact an agent may draft, with an independent review before use); INDEPENDENT-REVIEW (a record that must come from a reviewer who did not draft the thing reviewed; an agent may not produce it for itself); OWNER (only the owner may decide or sign).

Sources are file:line on this branch unless marked otherwise. "Receipt" means docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md. "Status" means docs/evidence/profile-r2-packet-status-20261202.md. "Review" means docs/evidence/profile-r2-delta-review-20261202.md. "12-01 review" means docs/evidence/profile-r2-independent-review-20261201.md. "Answer sheet" means docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md.

Standard for what counts as a review record: MASTERPIECE_WORKFLOW.md:411-423 requires security, governance, release and evidence-boundary changes to receive a fresh-context independent review. MASTERPIECE_WORKFLOW.md:433-446 requires every finding and every zero claim to separate two facts (what was checked, and what that check does not prove). A record that reports PARTIAL or NOT VERIFIED does not satisfy a requirement for closure.

---

## 1. Durable per-ID receipts for the register cells of rows 790-793 (receipt section 8 item 1; status Item 1)

What is owed: explicit per-ID traceability and durable receipts for the cells in register rows 790 to 793.

Verified count (session, `csv` parse of docs/product/PRODUCT_REQUIREMENT_REGISTER.csv on the working tree): rows 790, 791, 792 and 793 each hold 13 PENDING cells in the BP_GLOBAL_AC_001..013 columns. That is 52 PENDING cells in total. The brief's "16 register cells" is the scope of the per-ID draft, not the whole PENDING set: the draft's scope is the 3 AC-013 cells on rows 790 to 792 plus the 13 control cells on row 793 (docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:9). The other 36 PENDING cells on rows 790 to 792 (AC-001..AC-012) are not in that draft's scope. Their historical values are APPLIES in the classification records (receipt:147-148, "Historical AC-001..012 APPLIES (A2 and B agree)"), but the canonical cells are PENDING, and receipt:206 says "The register cells below stay PENDING until this receipt, or a later receipt it names, settles them." Whether those 36 need per-ID receipts is not decided by any source read here. This is an open question, not a finding that they are missing.

Exact artifact that satisfies it: an explicit per-ID/profile traceability file that binds the six agreed row-50/51/55 classifications and all thirteen new-control cells, plus durable per-ID receipts. Receipt wording: "bind the six agreed row-50/51/55 classifications and all thirteen new-control cells into explicit per-ID/profile traceability. The owner resolves comparison D1-D3; engineering records the resulting durable receipts under governed review." (receipt:342-346). The current file is a DRAFT: "This draft records traceability only ... It approves nothing, settles no register cell" (docs/product/receipts/PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:3-5).

Who may produce it: engineering produces the receipts and evidence; an independent reviewer must review them; the owner alone resolves D1-D3 (receipt:343-344, "The owner resolves comparison D1-D3").

Class: ENGINEERING (evidence and receipts) + INDEPENDENT-REVIEW + OWNER (D1-D3).

Sources: register rows 790-793 (python csv parse, session); receipt:342-346, :206; status:13-17; per-ID draft:9.

Owner-only sub-item: comparison D1, D2, D3 (AC-006, AC-008, AC-009 for the new control). Receipt:427-429 (questions 5-7) asks the owner to choose APPLIES or N/A for each. Answer sheet recommendations: APPLIES retained restrictively (receipt:427-429). No N/A exists.

## 2. AC-005 and AC-006 receipts for rows 16 and 17 (receipt section 8 item 2; status Item 2)

What is owed: AC-005 and AC-006 evidence for each row and durable receipts. Canonical PENDING stays until they exist (receipt:349-354).

Verified (session csv parse): register line 5 (BP-ACADEMIC-LEVEL-001, row 16) and line 6 (BP-ACADEMIC-SUBJECT-001, row 17) carry PENDING in BP_GLOBAL_AC_005 and BP_GLOBAL_AC_006 and APPLIES in the other eleven cells.

Exact artifact that satisfies it: a durable receipt per row and per cell recording the AC-005 and AC-006 evidence. Receipt wording: "What remains is engineering's AC-005 and AC-006 evidence for each row and the competent durable receipts. Canonical PENDING is not edited and remains blocking until those receipts exist" (receipt:351-354). Existing AC-005 and AC-006 specs: backend/src/locale-policy/locale-policy.AC-005.replay.spec.ts and backend/src/locale-policy/locale-policy.AC-006.school-date.spec.ts (status:21). They were not re-run for this checklist.

Owner's part: the owner answered APPLIES to questions 1 to 4 (answer sheet, recorded as provenance, not a signature). Feature 24 line 350 makes the global-AC cells owner-only: "no atomic requirement is activated ... until each BP-GLOBAL-AC-001..012 cell is APPLIES with evidence or N/A:<decision-receipt-ref>" (features/feature-24-locale-policy.md:350). The sentence in the receipt is "Canonical PENDING is not edited and remains blocking until those receipts exist" (receipt:353).

Who may produce it: engineering produces the evidence; an independent review records it; the owner keeps the settlement of the canonical cells.

Class: ENGINEERING + INDEPENDENT-REVIEW + OWNER (settlement).

Sources: register lines 5, 6; receipt:349-354; features/feature-24-locale-policy.md:350; status:19-23.

## 3. The 3c review record: both admissions-to-enrolment routes (receipt section 8 item 3; status Item 3c)

What is owed: a written independent review of the admissions transitions that names both routes, and a governed qualification of the unqualified admissions-only wording at PRODUCT_SPEC:10316.

Does the 12-01 independent review already satisfy it? NO. Its own verdict: "Item 3c is PARTIAL, not conclusively closed." (12-01 review:81). It also says the end-to-end existing-roster prerequisite-to-membership proof is "NOT VERIFIED" (12-01 review:81). Its section 2 is a predicate-level read, not a service or HTTP proof (12-01 review:79-81).

Missing, from the status note and the review:
- end-to-end existing-roster prerequisite-to-membership proof, HTTP and concurrency (status:41-43; review:81);
- closed or ended period refusal, NOT_PROVEN (see item 7);
- other-school refusal carries no machine code (status:42);
- backend/src/enrolment-create/FR-022.spec.ts:20 still cites BP-BLUEPRINT-0470-R04-AC-001 (status:44);
- the governed qualification of PRODUCT_SPEC:10316 (status:45-46). The answer sheet question 14 defaults to the OR route and says: "Resolve AC 0470-R04 with independent review, not by silently deleting admissions transitions (S:10316)." (receipt:436-437).

Exact artifact that satisfies it: an independent review record of the admissions transitions naming both routes, with the qualification of 0470-R04 recorded by its owner-governed route, plus the engineering evidence listed above. A new review record is required, not the 12-01 review.

Who may produce it: the review must be made by an independent reviewer (INDEPENDENT-REVIEW). The qualification of PRODUCT_SPEC:10316 changes an unqualified acceptance criterion, so the owner decides it (OWNER); the sources do not name who may qualify it, so this is a judgement recorded here, not a source rule.

Class: INDEPENDENT-REVIEW + ENGINEERING (proof gaps) + OWNER (the qualification).

Sources: status:37-46; 12-01 review:73-81; PRODUCT_SPEC:10316 (cited by status:45); receipt:359-360; answer sheet question 14 (line 176).

## 4. The 3d review record: independent reclassification of BP-ENROLMENT-CREATE-001 REJECT (receipt section 8 item 3; status Item 3d)

What is owed: an independent reclassification of the parent REJECT.

Does the 12-01 independent review satisfy it? NO. It proposes ACCEPT_WITH_CHANGES at requirement-design level (12-01 review:87), but then says: "Does earlier REJECT stand? Historically and canonically YES: this independent proposal does not rewrite reconciliation:49 or receipt:359-363, and row 55 remains blocked by its rejected parent. As a new design recommendation, replace REJECT with ACCEPT_WITH_CHANGES only through the competent governed disposition that qualifies 0470-R04 and binds the exact evidence." (12-01 review:89). A proposal and a governed disposition are different things.

Where REJECT is recorded: the reconciliation table, docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:49. Its columns are first record, K14, status, reconciled; the line reads "| BP-ENROLMENT-CREATE-001 | list_A | REJECT | ACCEPT_WITH_CHANGES | DISAGREE | REJECT | 6 | attached |". The register does not carry REJECT: register line 40 reads disposition APPROVED_REQUIREMENT, with AC-005 and AC-006 PENDING (session csv parse). The register and the reconciliation table disagree on the disposition column; that disagreement is recorded here and is not resolved by this checklist.

Exact artifact that satisfies it: a governed disposition record that replaces or confirms REJECT for BP-ENROLMENT-CREATE-001, citing the exact evidence, plus an independent review record. No such record exists on this tree.

Who may produce it: an independent reviewer produces the review; the owner (or the competent governed authority the 12-01 review names, 12-01 review:89) produces the disposition.

Class: INDEPENDENT-REVIEW + OWNER (disposition).

Sources: 12-01 review:83-89; reconciliation:49; register line 40; receipt:359-363; status:48-50.

## 5. BP-RECON-001: register row or review entry (receipt section 8 item 6; status Item 6)

What is owed: a decision on how BP-RECON-001 is recorded: a register row, or a review entry attached to an existing row.

Verified facts (session):
- `grep -c 'BP-RECON-001' docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` returns 0 on 3e69f3e717 (status:74).
- BP-RECON-001 appears in 10 docs files and no register row (status:74).
- The requirement is BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 at docs/product/PRODUCT_SPEC.md:577 ("Control prerequisite under"), with its acceptance BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001 at :714 (session sed of both lines). The control has register line 793 with 13 PENDING cells.
- The task file lists BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001 (docs/product/BLUEPRINT_RECONCILIATION_TASKS.json:37) and BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 (:69), and says: "Source-bound review allocation only; it is not a semantic disposition, product approval, or release profile." (:74).
- Receipt wording: "complete BP-RECON-001's added requirement/AC review, independently reviewed admission-contract tuples and exact-artifact response/key/mutation evidence for the new control" (receipt:377-380). It asks for a review, not a register row.
- 12-01 review recommendation: keep BP-RECON-001 as review-task allocation and attach the reviewed control and exact evidence to existing row 793 (12-01 review:97). That is a recommendation, not a decision.

Exact artifact that satisfies it: either (a) a register row for BP-RECON-001, which would need a governed edit and an independent semantic review, or (b) a review entry attached to row 793, with the reviewed AC text and the exact per-ID evidence. Agents may draft (b); see drafts-20261202/BP-RECON-001-review-entry-DRAFT.md.

Who may produce it: a draft by an agent; an independent review of the draft; the choice between (a) and (b) is the responsible engineer's or owner's decision, not an agent's.

Class: DOCUMENT (agent draft allowed). Draft: docs/product/receipts/drafts-20261202/BP-RECON-001-review-entry-DRAFT.md.

Sources: status:74; PRODUCT_SPEC.md:577, :714; BLUEPRINT_RECONCILIATION_TASKS.json:37, :69, :74; receipt:377-380; 12-01 review:97.

## 6. Admission-contract tuples and G-3 / G-4 evidence (receipt section 8 item 6; status Item 6; review section 4)

What is owed, and which parts need a real signed profile artifact and therefore cannot exist before the owner's signature:
- Concrete admitted tuple set and digest D for the first-school profile. NEEDS A SIGNED ARTIFACT. The review: "Concrete D/admission tuples, issuer independence and artifact/key proof ... STILL NOT VERIFIED. Do not fill D with a synthesized digest." (review:223). Status: "concrete first-school admitted tuple set and digest D; contract issuer independence; exact deployment artifact response and key evidence" (status:76). The 12-01 review's tuple list covers the three catalogue operations, but states: "It does NOT prove a real signed profile's concrete D, contract issuer independence or exact deployment artifact acceptance. Concrete first-school admitted tuple set NOT VERIFIED; no synthetic digest substituted." (12-01 review:109).
- Exact deployment artifact response and key evidence. NEEDS A SIGNED ARTIFACT (status:76).
- Mutation proof for the new control. Review: "control-specific mutation ... remain NOT VERIFIED" (review:227; 12-01 review:112-113).

What does NOT need the signature (engineering, can run before it): real PostgreSQL behaviour of the bff_* functions; lost-response recovery for login, refresh and logout; cross-connection concurrency (status:76; review:227). The G-4 evidence in backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts is in-process model only: "The source itself states the database is a hand-written synchronous in-process model, not PostgreSQL" (review:227). Its concurrent sign-in test asserts two sessions: "current behaviour: two concurrent identical sign-ins each create a session (no login idempotency; NOT a single-effect guarantee)" (review:227, title at backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts:308).

G-3: backend/src/auth/adr007-preprincipal-account-oracle.spec.ts and backend/src/auth/adr007-preprincipal-refresh-unclassified.spec.ts exist and are "diagnostic attack proofs, not exhaustive cross-school or cross-account release evidence" (status:77).

Receipt's ordering rule, quoted: the owner's signature is "CONFIRM, CONFIRM WITH CHANGES, or REJECT the rebound design packet ... After the named engineering/review work and exact-byte checks" (receipt:446-447), and "All section 8 work and exact-byte checks remain prerequisites before this draft is offered to sign." (receipt:509-510). The receipt has no explicit sentence on the order of tuple evidence against the signature. The nearest rule is the one above. A digest of a signed artifact cannot exist before the artifact is signed; the review's instruction is not to synthesize it (review:223).

Who may produce it: the signed artifact and D belong to the owner's signature step; the G-3/G-4 evidence and PostgreSQL tests are ENGINEERING with INDEPENDENT-REVIEW. Q8 (G-3 scope) and Q9 (G-4 explicit entry) are OWNER questions (receipt:430-431; status:107).

Class: OWNER (signed artifact, D, tuple confirmation); ENGINEERING (PostgreSQL, lost-response, cross-connection, G-4 evidence); INDEPENDENT-REVIEW (issuer independence, tuple review).

Sources: review:109, :112-113, :223, :227; status:75-77, :107; receipt:377-382, :430-431, :446-447, :509-510; backend/src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts (test "userId in a built artifact yields no producer evidence and refuses enablement", line 222).

## 7. Closed or ended period: NOT_PROVEN in enrolment (status Item 3c, Item 4; review section 4)

What is owed: refusal of enrolment into a closed or ended period, in the shared create path.

Current state (session grep): backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.period-state.NOT_PROVEN.spec.ts:6 says "NOT_PROVEN: the answer ..."; the describe at :108 is titled "BP-ENROLMENT-CREATE-001 PROFILE-R2 Q15 NOT_PROVEN (period state): today a single create on an ended or archived period is not refused". backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.spec.ts:320 says "NOT_PROVEN at this layer: a closed or ended calendar period is not refused".

Source requirement: the answer sheet's platform default for question 15 says "the target period must be in a state that admits enrolment today (not ended, not archived), enumerated from the code and pinned by tes[t]" (answer sheet:196). That default is a platform default decided under delegation, not an owner decision (receipt:436-439, :454-455).

Exact artifact that satisfies it: code that refuses ended or archived periods in the shared create helper, with tests that exercise that refusal and no write on refusal, and then an independent review of the change.

Who may produce it: engineering; then independent review. The period states are enumerated from the code (answer sheet:196), so no owner decision is needed to pick the states, but the owner has not signed the default.

Class: ENGINEERING + INDEPENDENT-REVIEW.

Sources: backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.period-state.NOT_PROVEN.spec.ts:6, :108; backend/src/enrolment-create/BP-ENROLMENT-CREATE-001.existing-roster.spec.ts:319-324; answer sheet:188-196; status:41, :62.

## 8. Dead legacy composite writer (backend/src/enrollments/learner-batch/learner-batch-item-commit.helper.ts)

What is owed: remove the legacy composite writer when nothing needs it, or record why it stays.

Current state (session):
- `decideItem` is defined at learner-batch-item-commit.helper.ts:108 and is not exported. It writes `tx.student_enrollments.create` at :195.
- It is reached only from `commitLearnerBatchItem` at :79, and only when `ctx.learnerOnly` is falsy (:77-79).
- `commitLearnerBatchItem` is called only from backend/src/enrollments/learner-batch/learner-batch-chunk.helper.ts:68, and only when no `execution.commitItem` is supplied.
- learner-batch.service.ts:79 and :140 pass `learnerOnly: true` and call runLearnerBatchChunk at :135 with no commitItem. So the learner-only path is taken.
- enrolment-batch.service.ts:128 calls runLearnerBatchChunk with `commitItem: (tx, index) => commitEnrolmentBatchItem(tx, ctx, index)`, so row 55 does not use `commitLearnerBatchItem`.
- No non-spec path reaches decideItem. grep for `learnerOnly: false` in backend/src spec files returns no batch spec.

Conclusion: no live caller reaches the legacy writer on this tree. Status:58-61 says the writer "was not removed" and feature-96 specs still assert the legacy enrolment (status:60-61, "the feature-96 assertions that expect the legacy enrolment remain"). Removal waits until those assertions are ported to row 55, not deleted (the rule is never to delete an assertion).

Exact artifact that satisfies it: either a removal commit with the ported assertions and a note, or a recorded decision to keep the writer dead. Either needs an engineering change and an independent review.

Who may produce it: engineering; independent review.

Class: ENGINEERING + INDEPENDENT-REVIEW.

Sources: as listed above; status:58-61; backend/src/enrollments/learner-batch/learner-batch-item-commit.helper.ts:77-79, :108, :195; learner-batch-chunk.helper.ts:68; learner-batch.service.ts:79, :135, :140; enrolment-batch.service.ts:128.

## 9. Learner onboarding and the published-policy gate (review open question; status Item 3b)

What is owed: a decision whether learner onboarding should still call the policy gate.

Current state (session): backend/src/learner-onboard/learner-onboard.service.ts:93-98 loads the published policy with `loadPublishedPolicy` and throws `prerequisiteNotConfigured()` if there is none. The onboarding write creates no membership: session grep of backend/src/learner-onboard for `.create(` finds only `learner_onboard_intents.create` (learner-onboard-write.helper.ts:54) and `students.create` (:107). The only `enrolment_memberships` reference is a read at learner-onboard.helper.ts:184.

Requirement text: PRODUCT_SPEC:1036 (BP-LEARNER-ONBOARD-AC-001) says the record carries minimum data and that "after success the learner has no membership until `BP-ENROLMENT-CREATE-001` creates one". It names no published-policy prerequisite for onboarding (session read of the row). The policy gate's stated purpose (the membership prerequisite) therefore does not appear in the onboarding requirement.

Two facts the checklist separates: (a) the gate exists and refuses onboarding with no published policy (service:98); (b) no source read here requires that refusal for onboarding. Receipt section 4 (receipt:77-82) describes the membership-creating onboarding as the current implementation; that description is historical. On this tree the membership create is not present in the onboarding write helper (session grep), so receipt:77-82 is stale and should not be used as the current fact.

Exact artifact that satisfies it: an engineering decision record, either removing the gate with a spec clause that does not require it, or keeping it with a written reason. A removal changes a school-facing refusal (onboarding is refused today with no published policy), so it needs an independent review. No answer-sheet question covers this gate; the owner is not required unless the removal changes a school-facing refusal that the owner has approved.

Who may produce it: engineering decision; independent review. The owner decides only if the refusal is part of an approved school behaviour.

Class: ENGINEERING + INDEPENDENT-REVIEW (no owner question today; escalate if the refusal is school-facing).

Sources: learner-onboard.service.ts:93-98; learner-onboard-write.helper.ts:54, :107; learner-onboard.helper.ts:184; PRODUCT_SPEC.md:1036; receipt:77-82 (stale); status:35, :63.

## 10. Row 9 staff exit: scope, reason, audit, sibling grants (receipt section 8 item 5; status Item 5)

What is owed: the owner's confirmation of delegated Q1 to Q3, which is separate from the Q22 confirmation (receipt:444).

Current state: the audit, reason and sibling-grant evidence is closed by engineering at source for the audit rows and sibling grants (status:68-69; backend/src/staff/staff-offboarding.school-exit-audit.spec.ts). Still open: backend/src/staff/staff-offboarding.helper.ts:325 "if (globallyDisabled || scope.tenantWide)" is unchanged, so sessions for a school-scoped exit are not revoked globally (status:69). Row 9 stays PARTIAL with scope_gap (receipt:373-376).

Exact artifact that satisfies it: the owner's separate Q22 confirmation (yes or no) for Q1, Q2 and Q3 in the signing record (receipt:444; section 9 owner block). Unconditional session termination is not claimed by any source here.

Who may produce it: OWNER only.

Class: OWNER (Q22). ENGINEERING only if the owner later requires unconditional session termination.

Sources: receipt:373-376, :444; status:66-70; backend/src/staff/staff-offboarding.helper.ts:325 (cited by status:69).

## 11. Question 27: receipt and answer-sheet text that still says "open" (receipt section 9-10 text; answer sheet headers)

What is owed: the receipt and answer sheet must say what the owner actually recorded. The owner answered question 27 on 2026-11-30 as provenance (answer sheet:340; commit d77666b4c5). Several receipt and answer-sheet lines still say it is open or still the restrictive default pending an answer.

Stale statements, verbatim, with proposed replacements: docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202-R2.md section D (S1 to S6). A drafted copy is in docs/product/receipts/drafts-20261202/PROFILE-R2-Q27-status-correction-DRAFT.md.

What is owed beyond the text: the owner's signature block for question 27 (section 9 owner block, receipt:476-477), and the recomputed section 10 digest for the answer sheet once it changes (receipt:390-392). The answer sheet's bytes changed when the 2026-11-30 answer was recorded, so the section 10 digest in receipt:497 is stale (see the R2 proposal, section A).

Who may produce it: a draft by an agent, then independent review, then the owner's signature for the owner block.

Class: DOCUMENT (agent draft allowed) + OWNER (the signed owner block).

Draft: docs/product/receipts/drafts-20261202/PROFILE-R2-Q27-status-correction-DRAFT.md.

Sources: answer sheet:3, :4, :7, :16, :301, :310, :336-343; receipt:386-391, :453-458, :489-492, :506-509, :476-477, :497; commit d77666b4c5.

## 12. Row 8 release catalogue: semantic review and rebind (status Item 8; review sections 2-3; R2 section B-C)

What is owed:
- Semantic review of the 14 additions (R2 section B), the 7 scope_kind changes and the 3 duty-separation rewordings (R2 section C). The review's verdicts are ACCEPTABLE-FOR-REBIND for the 14 additions and the 7 scope changes, and NEEDS-OWNER for the 3 duty rewordings (review:195-197).
- A rebind of section 5 row 8 and the section 10 digest, only after that review is accepted. The 12-02 proposal says so (proposal lines 84, 118).

Exact artifact: the review record (independent), the owner's acceptance of the three duty rewordings (the decision record at docs/product/owner-decisions/OWNER_DECISIONS_2026-11-30-DUTY-SEPARATION.md states its own provenance, lines 3-5), and then a new section 5 with the new digest for row 8.

Who may produce it: review by an independent reviewer; the three duty rewordings are OWNER decisions by the owner's signature; the rebind is ENGINEERING after the owner accepts.

Class: INDEPENDENT-REVIEW + OWNER (three duty rewordings) + ENGINEERING (rebind).

Sources: review:49-97 (additions and scope), :191-205 (duty), :195-197 (verdicts); decision record lines 3-5, 12-16, 26, 30-40; proposal:84, :118.

## 13. finance.reversal.list: full authorization and test conformance (review section 4, :222)

What is owed: fresh execution of the complete finance authorization battery for this read. The review says the queue assertion exists at backend/src/finance-collection/ledger/ledger-reversal.fr-028.spec.ts:333 and "cannot alone close full finance authorization/test conformance" (review:81; :222). Not run here.

Exact artifact: the canonical test receipt for the finance battery, bound to the exact tested artifact (MASTERPIECE_WORKFLOW.md:411-423), plus an independent review.

Who may produce it: engineering runs the battery; independent review; no owner act.

Class: ENGINEERING + INDEPENDENT-REVIEW.

Sources: review:81, :222; status:95.

## 14. Engine provenance of the drafter (review section 1 header; proposal line 3)

What is owed: a verified record of the engine that drafted the 12-02 proposal, so that an independent-engine claim can be checked. The review says different-engine independence is NOT VERIFIED (review:9). The 12-02 proposal names only a worker session (12-02 proposal:3). The task brief gives the drafter as anthropic, claude-haiku-5-5 (Hermes job 20261202-011126-hermes-r2-rebind-final). That is stated, not verified from the repository.

Exact artifact: an engine-provenance record citing the job metadata (not the repository), reviewed by a reviewer on a different engine.

Who may produce it: an independent reviewer records it; the drafter cannot verify its own engine.

Class: INDEPENDENT-REVIEW.

Sources: review:9; 12-02 proposal:3; R2 provenance block.

## 15. Owner-only confirmations at signing (receipt section 8 item 7 and section 9)

What is owed, all OWNER:
- Signature: the owner's own signed commit that changes the Status line of the receipt. No agent may sign or make it (receipt:5-8, :483).
- Q12 (single-entry duplicate rule) and Q13 (learner data class): unanswered, owner-only (receipt:434-436). Answer sheet question 12 and 13.
- Q25 and Q26 (row 50 storage recommendations) and Q27 (answered 2026-11-30): owner confirmation (receipt:447-448; answer sheet:305-343).
- Confirmations of delegated decisions Q1 to Q3 and the platform defaults 14, 15, 17 (receipt:436-439, :444).
- The R1 erratum must be shown at signing: "the R1 receipt's CHECK OK on 2026-11-25 was wrong, and --check gave CHECK DRIFT" (receipt:329-330).
- Section 9 owner block (receipt:461-483) completed by the owner only.

Class: OWNER.

## 16. Sign-in single-effect rule (status Item 6; review section 4)

What is owed: the owner decides whether transport-level sign-in requires a single-effect contract. Current behaviour is asserted two sessions by a concurrent identical sign-in (review:227). The status says "whether sign-in needs a single-effect rule is an owner decision" (status:76).

Who may produce it: OWNER.

Class: OWNER.

Sources: status:76, :107; review:227.

---

## Summary of classes

- ENGINEERING (with an independent review before closure): items 7, 8, 13, and the engineering parts of 1, 2, 3, 6 and 9.
- DOCUMENT (agent draft allowed, with drafts): item 5 (BP-RECON-001) and item 11 (question 27 text).
- INDEPENDENT-REVIEW: items 3, 4, 12, 14 and the review parts of 1, 2, 6, 7, 8, 9, 13.
- OWNER: items 3 (qualification), 4 (disposition), 6 (signed artifact and D), 10 (Q22), 12 (three duty rewordings), 15 (signature and owner block), 16 (single-effect rule), and the owner part of 1 and 2.

Nothing on this list is done. No sign script exists or may run until every item that needs the owner's signature is answered and every review record exists.
