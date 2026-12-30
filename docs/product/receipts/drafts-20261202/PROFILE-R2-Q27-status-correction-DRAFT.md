DRAFT - UNSIGNED - NOT A DECISION

Item: docs/evidence/profile-r2-owed-before-signature-20261202.md, item 11 (question 27: receipt and answer-sheet text that still says "open").
Author: Hermes job 20261202-021508-hermes-r2-packet-corrections, anthropic, claude-haiku-5-5. Not an independent review. Not a decision. No canonical file is edited by this draft.
Test titles: none apply. Every citation below is a document line, verified by grep or sed on this tree in this session.

## Current facts (what the record says now)

- The owner's answer to question 27, verbatim, from docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:340: "OWNER ANSWER (provenance, not a signature): collect them once the supplied LB-08 matrix requires them, under the consent and lawful basis it names (the second candidate below). Until that matrix is supplied they are not collected at learner-only onboarding. Given by the owner in chat, 2026-11-30 03:59 CST, in answer to the CTO's question."
- Commit d77666b4c5, dated 2026-11-30 04:02:17 -0600: "docs(profile-r2): record the owner's answer to signing question 27 (provenance, not a signature)" (git log).
- Answer sheet line 7, verbatim: "No owner-only question is still open (27 answered 2026-11-30); silence never accepts a school policy or commercial fact."
- Receipt section 8 item 7, docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:386-391, already says the owner answered 27 on 2026-11-30 and that "No question is unanswered."
- Answer sheet line 4 (verbatim, part): "...owner-only and still open: 0."

## Stale statements and PROPOSED replacements (PROPOSED ONLY)

Replacement text is a proposal for the receipt or answer sheet owner to apply after review. Nothing is applied here.

1. docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:456-457 (stale, current text): "owner records a value in the durable record. Question 27 is the one OWNER-ONLY question still open"
   PROPOSED: "Question 27 was answered by the owner on 2026-11-30 (provenance, not a signature). Until a supplied LB-08 matrix requires them, date of birth and sex are not collected at learner-only onboarding; then only under the consent and lawful basis that matrix names."

2. docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:453-455 (stale, current text, the clause "and 27, where the restrictive default stands"): "...owner answers recorded as provenance, not a signature: 1-4 (APPLIES); platform defaults decided under the owner's delegation: 14, 15 and 17; and 27, where the restrictive default stands"
   PROPOSED: "...owner answers recorded as provenance, not a signature: 1-4 (APPLIES) and 27 (answered 2026-11-30); platform defaults decided under the owner's delegation: 14, 15 and 17; for 27, date of birth and sex are not collected at learner-only onboarding until a supplied LB-08 matrix requires them."

3. docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:489-492 (stale, current text, sentence at :490-492): "19 recommendations (5-13, 16, 18-26), 4 owner answers recorded as provenance (1-4), 3 platform defaults decided under delegation (14, 15, 17) and 1 OWNER-ONLY question still open (27, the restrictive default stands)."
   PROPOSED: "19 recommendations (5-13, 16, 18-26), 5 owner answers recorded as provenance (1-4, and 27 on 2026-11-30), 3 platform defaults decided under delegation (14, 15, 17), and no owner-only question still open."

4. docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:506-508 (stale, current text): "It does not silently answer question 27, authorize any unlisted choice, settle canonical cells ... The owner records the reserved answer to question 27 separately in the durable numbered record referenced by the owner block."
   PROPOSED: "Question 27's 2026-11-30 answer is recorded in the answer sheet as provenance, not a signature. The owner confirms it, with the other numbered answers, in the section 9 owner block at signing. It does not authorize any unlisted choice, settle canonical cells, supply missing evidence, or establish implementation acceptance or readiness."

5. docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:16 (stale, current text, part): "question 27 stays at its restrictive default until the owner records a value separately"
   PROPOSED: "question 27 was answered by the owner on 2026-11-30 (provenance); until a supplied LB-08 matrix requires them, date of birth and sex are not collected."

6. docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:301 (stale, current text, part): "and 27, where the restrictive default stands (date of birth and sex are not collected at learner-only onboarding)."
   PROPOSED: "and 27, as answered by the owner on 2026-11-30 (provenance): collected only once a supplied LB-08 matrix requires them, under the consent and lawful basis it names."

7. docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md:310 (historical, not stale once annotated): "> Provenance for questions 25-27 (not a signature): the owner wrote in chat on 2026-11-29 02:05 CST: ... Read as: ... for 27 the restrictive default stands ..."
   PROPOSED annotation, appended at the end of that line: "Superseded for question 27 by the owner's 2026-11-30 answer (line 340)."

## Consequence to record with the replacement

- The operative effect is unchanged: date of birth and sex are not collected at learner-only onboarding until a supplied LB-08 matrix requires them. What changes is the label: answered by the owner as provenance, not open.
- The answer sheet's bytes changed when the 2026-11-30 answer was recorded, so the section 10 digest in docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:497 is stale. The current digest for that file is eacd930faa4a3d60cdd508af88e9964d57a4407b20acecf1a982ee16808e2df2 (session `git show 3e69f3e717:... | shasum -a 256`), recorded in docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202-R2.md section A. That digest is a bytes digest, not a signature.

## Not claimed by this draft

- Not a signature. Not an acceptance. Not the owner's block (receipt section 9 is blank and stays blank until the owner completes it).
- Not a decision on question 27's value. The owner's 2026-11-30 answer is quoted as it stands.
