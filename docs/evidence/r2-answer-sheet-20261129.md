# PROFILE-R2 answer-sheet evidence — 2026-11-29

Scope: documentation recommendations only. No owner signature, activation,
key, hosting choice, purchase, device run, canonical applicability settlement,
ADR edit, signed-receipt edit or implementation acceptance is supplied here.

## Deliverable and counts

`docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md` preserves
questions 1–24 from the receipt's signing checklist. The first ten lines give
the summary and signature boundary. There are 17 recommended answers and seven
OWNER-ONLY questions: 1, 2, 3, 4, 14, 15 and 17. Each question has candidates,
quoted source spans, a recommendation or restrictive owner-only default, and
its engineering/receipt consequence. The receipt links and digest-binds the
sheet and limits any later signature to its recommendations as written,
including conditions, and nothing else. Its existing 24 questions are unchanged.

The model was read with:

    git log --all --oneline -1 -- docs/product/owner-decisions/ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md
    git show 34464808ab:docs/product/owner-decisions/ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md

The task's explicit “Two commits” delivery instruction is followed: the first
commit carries the sheet, receipt update and read-only verifier; the second
retains this evidence note. No push is performed.

## Checks actually run

Command:

    python3 -B docs/evidence/r2-answer-sheet-20261129-check.py

Output:

    ANSWER_SHEET_COUNTS questions=24 recommendations=17 owner_only=7
    QUOTE_CHECK checked=56 mismatches=0
    RECEIPT_CHECK numbered_questions=24 unchanged; status=DRAFT — NOT SIGNED; owner_block=blank
    BOUND_INPUT_CHECK existing_pins=23 unchanged_and_matching=23
    ANSWER_SHEET_DIGEST d4b5750d52fb3fcc099944e5213583420d2811404d76373247e306d443bd3394 receipt_binding=MATCH
    DOC_PACKET_CHECK OK; no implementation, signature readiness or activation claim

Correction (fix job, batch 39): the output above is that of the first commit,
when the sheet had 24 questions. The committed sheet has 27 questions (rows 25 to
27 added), and the command as first committed failed on it at its first pin.
The pins were updated to the committed sheet, recounted from the sheet itself:
27 `## N.` headings; 19 lines `Recommended answer: ` (questions 5 to 13, 16 and
18 to 26); 1 line `Default: ` (question 27); 4 owner answers recorded as
provenance (1 to 4); 3 platform defaults decided under delegation (14, 15, 17);
19 + 1 + 4 + 3 = 27; one OWNER-ONLY question still open (27); 72 quotations;
the receipt lists 27 numbered questions, the first 24 identical to those of
8057c24eb6 (the commit that introduced the 24-question receipt in this
repository). The command now prints `ANSWER_SHEET_COUNTS questions=27
recommendations=19 provenance=4 platform_defaults=3 owner_only_open=1`,
`QUOTE_CHECK checked=72 mismatches=0` and ends with `DOC_PACKET_CHECK OK`. The
addendum check `docs/evidence/r2-sheet-row50-addendum-20261129-check.py` also
passes (`ADDENDUM_CHECK OK`). The counts in the prose above describe the
24-question state.

The verifier checks numbering, recommendation/default presence and line limits,
reserved-question costs/defaults, quote membership in the cited source spans,
the unchanged original checklist and blank owner name/date, all 23 original
section 5 digests against working-tree bytes, and the new sheet digest. It is a
document consistency check, not independent semantic approval or product proof.

Command:

    shasum -a 256 docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md

Output:

    d4b5750d52fb3fcc099944e5213583420d2811404d76373247e306d443bd3394  docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md

Only the additional answer-sheet binding is new; original section 5 input bytes
and pins did not change, so they require no regeneration or rebind here.

Command:

    python3 docs/product/release-profiles/k14-tools/reconcile.py --check

Output:

    CHECK OK

`git diff --check` also exited 0 with no output before the first commit.
No implementation test suite is claimed: this lane edits documentation and a
read-only documentation verifier, not application behavior. The first commit's
pre-commit hook reported `pre-commit: secret scan passed.`

## What could not be answered by recommendation

- Questions 1–4: the four level/subject cell dispositions are expressly reserved
  to owner receipts by feature 24. PENDING remains the default; no present N/A
  receipt is inferred.
- Question 14: the school-authorized existing-learner prerequisite and its
  permitted-status policy cannot be inferred from a learner record. The
  admissions-transition conflict and rejected parent remain to be repaired and
  independently reviewed.
- Question 15: no exact school-approved status-by-period allowlist is supplied
  by the sources. None is invented; withdrawal/re-enrolment needs explicit
  policy and tests.
- Question 17: commercial date confirmation depends on the real first-school
  calendar, go-live, counsel and observation facts. Existing dates and their
  documented shift/reversal rules are candidates, not verified school inputs.

The other 17 questions have recommendations, not signatures or satisfaction
findings. The three disputed control exclusions are conservatively recommended
as APPLIES obligations; neither blind review nor any canonical cell is changed.
The receipt's section 8 engineering, independent review, exact-byte signing
checks and owner acts remain open. School policy, privacy/counsel, key custody,
hosting and live activation retain their separate gates.

## Verification corrections during drafting

The first quote check reported:

    QUOTE_CHECK checked=56 mismatches=1

It identified the Q2 quotation's starting line as 291 although the quoted
“another” begins on line 290. The citation was corrected to 290–293; the
retained final verifier run above checks all 56 spans successfully. A receipt
patch initially matched two occurrences of “51 and 55.” and made no changes;
a contextual hunk then applied. Neither issue altered a source or relaxed a
check.
