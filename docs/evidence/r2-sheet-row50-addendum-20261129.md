# PROFILE-R2 answer sheet: row 50 addendum, 2026-11-29

Documents only. DRAFT — NOT SIGNED; recommendations, not owner decisions. No ADR,
register cell or classification was edited. The code job's record is cited as
"engineering finding", not authority:
`/Users/milto/Projects/BrightPath-runtime/work/w-rows-50-09-code-1128/docs/evidence/rows-50-09-code-20261129.md`.

## The three questions added to
`docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md`

- 25 (recommended): enrolment date of an onboarded, not-enrolled learner.
  Recommendation: forward migration letting `students.enrollment_date` be
  absent until enrolment sets it; no sentinel, which would report a false
  enrolment in history; keeping the rows joined was rejected as contrary to
  question 18. "The sources do not decide; this is the restrictive choice."
- 26 (recommended): durable replay record without a membership.
  Recommendation: learner-keyed record, unique by tenant and intent, under the
  existing replay-window/retention configuration (no new period); refusing
  replay protection is not acceptable (PRODUCT_SPEC.md:799).
- 27 (OWNER-ONLY): date of birth and sex at learner-only onboarding and their
  consent. Default: not collected until the LB-08 matrix is supplied; the
  minimum set (name, school learner number, status) is quoted from
  PRODUCT_SPEC.md:1036.

Counts now: 27 questions; 19 recommended; 8 owner-only (1–4, 14, 15, 17, 27).
Question 24 states it covers 1–27. Receipt section 8 item 4 names 25, 26, 27;
section 10 counts and the sheet digest were updated. The receipt's own numbered
24-question owner list is unchanged and its status is still DRAFT — NOT SIGNED.
Question 12 (duplicate number) was not repeated. Receipt citations in the sheet
to lines after section 8 item 4 were moved by 4 lines to follow the inserted text.

## Source searches (order given)

- `features/feature-96-workflow-identity-enrolment.md`: silent on the enrolment
  date and on the replay record of a learner-only onboarding; line 297 gives the
  composite create-and-enrol decision; line 375 sends minimum fields to LB-08.
- Owner feature of BP-LEARNER-ONBOARD-001 (`grep -rln`): features 96, 22 and 31
  and the receipts/profile files. Feature 22 line 405 (retention is counsel's, no
  default in code) and 409 (O-22-5) were read; silent on (a) and (b).
- `docs/product/PRODUCT_SPEC.md`: line 1036 fixes the minimum data and the
  no-membership outcome; line 799 is the replay rule; silent on the date.
- `BLUEPRINT.md`: grep for learner-only/onboarding/date of birth found nothing
  relevant to these three items (silent).
- LB-08 documents (`grep -rln`): `docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md`
  has no date-of-birth or sex rule and line 113 says no real student data is
  collected until decided; no matrix with field rows was found: not supplied.
- `docs/audit/RECLASS_A3_20261129.md` lines 61-62: DEFINED text only; silent on all three.

## Grep proof (grep -nF on each quoted span at its cited line)

- /Users/milto/Projects/BrightPath-runtime/work/w-rows-50-09-code-1128/docs/evidence/rows-50-09-code-20261129.md:277 -> grep -nF match on line 277: YES
- backend/AGENTS.md:21 -> grep -nF match on line 21: YES
- features/feature-96-workflow-identity-enrolment.md:297 -> grep -nF match on line 297: YES
- backend/prisma/schema.prisma:6672 -> grep -nF match on line 6672: YES
- backend/src/common/api-replay/api-replay-window.config.ts:9 -> grep -nF match on line 9: YES
- docs/product/PRODUCT_SPEC.md:799 -> grep -nF match on line 799: YES
- /Users/milto/Projects/BrightPath-runtime/work/w-rows-50-09-code-1128/docs/evidence/rows-50-09-code-20261129.md:216 -> grep -nF match on line 216: YES
- backend/src/common/api-replay/api-replay-intent-transaction.helper.ts:16 -> grep -nF match on line 16: YES
- features/feature-22-learner-membership.md:405 -> grep -nF match on line 405: YES
- docs/product/PRODUCT_SPEC.md:1036 -> grep -nF match on line 1036: YES
- features/feature-04-admissions.md:414 -> grep -nF match on line 414: YES
- /Users/milto/Projects/BrightPath-runtime/work/w-rows-50-09-code-1128/docs/evidence/rows-50-09-code-20261129.md:223 -> grep -nF match on line 223: YES
- docs/product/PRODUCT_SPEC.md:1036 -> grep -nF match on line 1036: YES
- docs/product/PRODUCT_SPEC.md -> grep -nF “after success the learner has no membership until `BP-ENROLM…” -> line 1036
- docs/product/owner-decisions/LB-08-LEGAL-PRIVACY.md -> grep -nF “No real student data anywhere, including staging.…” -> line 113

All 69 quotes in the sheet (56 earlier, 13 new) are checked by
`python3 docs/evidence/r2-sheet-row50-addendum-20261129-check.py`, which prints the
counts, QUOTE_CHECK, the receipt digest match and ADDENDUM_CHECK OK. The earlier
`docs/evidence/r2-answer-sheet-20261129-check.py` is pinned to 24 questions and 56
quotes, so it is superseded by the new check and is not expected to pass.

Later correction: the pins of the earlier check were updated to the committed
27-question sheet (see `r2-answer-sheet-20261129.md`), and it passes again.
