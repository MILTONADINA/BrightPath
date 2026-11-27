# Independent adversarial review — PROFILE-R1 amendment and receipt (2026-11-25)

Read-only review. One file was written: this report. No patch, receipt, profile,
register or digest was edited.

Reviewer's independence: this reviewer wrote neither artifact. Everything below
was re-derived in this session from the repository, not taken on trust.

## Scope

- `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch`
  (against `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`)
- `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md` sections 2, 3, 4, 7, 8, 9

Checked against: `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md`,
`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md`,
`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`,
`docs/audit/PROFILE_R1_C8_DELTA_REVIEW_20261125.md`,
`docs/audit/PROFILE_R1_O9_CLASSIFICATION_20261125.md`, plus the sources those
records themselves cite (profile file, register, reconciliation, LB-07, LB-08,
OWNER-DOC-001, ADR007_TRUST_R2_RECEIPT, backend sources for the one code claim).

## Answers to the four questions

**Q1 — does any amended row or ruling widen V1 beyond an owner decision? Yes: one S1.**
The patch rewrites profile section 10 item 2 (the "Before this profile can be
ENABLED" blocker list) so that the legal matrix and agreement (LB-08) — and, by
the same clause, LB-07 — become "onboarding inputs rather than pre-ship facts".
No owner decision moves LB-08, and the receipt's own section 4 still lists LB-08
as not covered. See finding S1-1. Every enabled row 47-55 was traced to its
authorizing decision (E:59 F01/F04/F06/F08, LB-26 A, O-3) and none widens scope.

**Q2 — wrong or unsupported quotes, counts, digests, decision ids? Yes: 3 S2, 6 S3.**
All eight SHA-256 values in section 8 and all O-9 counts (407 / 96 / 97) verified
correct; see "What checked out" below. The failures are one unlocatable decision
id, one over-broad gate claim, one wrong row count, and six lower-severity
citation/record defects.

**Q3 — does the receipt anywhere imply the owner reviewed or signed it? No.**
No finding. The status block, both delegation notes and every section 7 field
keep the receipt explicitly unsigned (evidence below).

**Q4 — does `git apply --check` succeed, and does the patched profile have 55
enabled rows with exactly one `UNASSIGNED` id? Yes to both.** See "What checked out".

## Findings

### S1

**S1-1 — `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch:104`
(resulting `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:336`): the
amendment moves LB-08 out of the pre-enable gate with no owner decision.**

Base text of profile section 10 item 2 listed "School policy values (LB-07), the
legal matrix and agreement (LB-08), the first school (LB-04)" as blockers that
must be true *before the profile can be ENABLED*. The patch changes it to:

> 2. School policy values (LB-07), the legal matrix and agreement (LB-08), and
>    the first school (LB-04), all as onboarding inputs rather than pre-ship
>    facts (C-1). Grade operations stay refused for a school until its own
>    policy is signed.

Why this widens V1:

- Section 10 is the profile's own enablement gate ("## 10. Before this profile
  can be ENABLED / Each item is a census blocker"). Reclassifying an item as an
  "onboarding input rather than a pre-ship fact" removes it as a precondition of
  enabling the profile, i.e. permits V1 to be enabled before that input exists.
- The cited basis is C-1, whose ruling (receipt line 267) reads: "LB-04 and
  LB-07 become onboarding inputs, and ADR-009 precondition 2 counsel clears
  before that school's real data is entered. Basis: OWNER-2026-11-07-B."
  **C-1 does not mention LB-08 at all**, so the patch's LB-08 clause is not
  authorized by the ruling it cites.
- The cited owner decision does not authorize it either.
  `OWNER_DECISIONS_2026-11-07.md:60` (OWNER-2026-11-07-B) says only: "LB-04
  moves from a pre-ship input to an onboarding input." Nothing in that decision
  (or in O-1..O-16, or in E:59/E:110/E:238) reclassifies LB-08.
- The receipt contradicts the patch. Receipt line 178 still records
  "Legal matrix, agreement (LB-08), commercial terms | **Not covered** |
  P:302-331 item 2" — i.e. the receipt points at the very item the patch
  rewrites as the source of the LB-08 blocker.
- LB-08 carries pre-ship obligations that cannot be "onboarding inputs":
  E:606 fixes the public privacy/terms placeholder "no later than Stage A
  (2026-11-09)", and E:61 makes "counsel (LB-08) requires guardian access,
  uploads or a screen the profile lacks" a reversal condition of the approval
  itself.
- C-1's own extension to LB-07 also outruns its stated basis (B moves LB-04
  only); that part is at least a necessary consequence of school-agnostic
  shipping, but LB-08 is not.

Effect: as amended, FIRST_SCHOOL_PORTAL_V1 could be enabled without the legal
matrix and agreement existing, which no owner decision authorizes. The receipt's
section 7 "Preconditions confirmed" field is blank, so nothing compensates for
it. Recommend: either drop LB-08 (and justify LB-07) from the item-2
reclassification, or add an owner decision that moves LB-08, and reconcile
receipt line 178.

### S2

**S2-1 — `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:273` and
`.../FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch:37`: decision id
"delegated decision D1 (2026-11-20)" cannot be located in any source.**

The C-4 ruling keeps the eight grade rows and deletes E:59's owner-set removal
condition ("leave the list if the academic policy is not supplied by 2026-11-06
(now 46 rows)") on the stated basis "delegated decision D1 (2026-11-20)".
`grep -rln 'delegated decision D1' docs` returns only the receipt, the patch and
this report (the pending-edits README carries a differently-worded "C-4/D1",
same author). None of the three cited owner-decision records contains the token
`D1` at all: `grep -n '\bD1\b'` over `OWNER_DECISIONS_2026-11-07-K14.md`,
`OWNER_DECISIONS_2026-11-07.md` and `OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`
returns no lines. The D1s that do exist elsewhere are unrelated to grade rows and
to 2026-11-20 — `docs/product/DELIVERY_PLAN.md:76` (a mandate/lane D1),
`DELIVERY_PLAN.md:188` "decision D1 (scheduler reorder) of 2026-10-07", and
`scripts/masterpiece/test_graph_controller.py:804` "Owner decision D1
(INV-VERIFY-052)". The receipt's own delegation note (line 235) describes a
2026-11-20 delegation without naming or quoting any decision. The authority for
overriding an owner-set condition therefore cannot be verified from the record.

**S2-2 — `.../FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch:34` (resulting
profile line 69) and `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:273`:
"every grade operation is refused ... until that school signs its own academic
and assessment policy" is false for two of the eight rows it is attached to.**

The same sentence scopes itself to "Grade rows (list A rows 20 and 29 to 35)".
Profile line 87 is row 20 `BP-ASSESSMENT-POLICY-001` "Grading/assessment rule
version" and profile line 96 is row 29 `BP-ASSESSMENT-DEFINE-001` "Define an
assessment" — the operations that author and bind the policy in the first place.

- `backend/src/academic-publication/academic-publication-policy.controller.ts:67`
  (`@Post('drafts')`) and `:83` (`@Post('drafts/:id/sign')`) are the
  `BP-ASSESSMENT-POLICY-001` endpoints; `grep -rn 'loadSignedAcademicPolicy'`
  over `academic-publication-policy.service.ts`, `academic-publication-policy.controller.ts`
  and `backend/src/academic/` returns `0` matches, so drafting and signing that
  policy is not (and cannot be) refused pending its own signature.
- `grep -rn 'signed_at' backend/src/academic/*.ts` returns no matches, so
  `BP-ASSESSMENT-DEFINE-001` is not gated by a signed policy either.

Read strictly, the amended row asserts a refusal that does not exist for 2 of the
8 rows it names; read loosely ("grade workflow operations"), it is ambiguous in a
document whose rows are the unit of approval. Either way the sentence as written
overstates a safety gate and should be narrowed to the rows that
`loadSignedAcademicPolicy` actually gates (draft, submit, review/approve,
publish, withdraw, correct — `grade-draft.service.ts:60`, `grade-submission.service.ts:45`,
`grade-review.service.ts:44,66`, `grade-publication.service.ts:44,123`,
`grade-correction.service.ts:37`).

**S2-3 — `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:141`:
"Rest of list B (45 rows) not named in 2b" is the wrong count.**

Base list B holds exactly 45 row IDs (counted from profile lines 115-136). Four
of them are named in section 2b and enabled there: `BP-IDENTITY-MFA-001`,
`BP-SESSION-ELEVATE-001`, `BP-PAYMENT-REVERSAL-001`, `BP-CRASH-EVENT-001`. So
the rest of list B "not named in 2b" is **41**, not 45; after the amendment list
B holds exactly 41 distinct IDs (measured: `LIST_B_DISTINCT_IDS=41`). As written,
section 3 counts 4 already-enabled rows inside the exclusion set, contradicting
section 2 of the same receipt.

### S3

**S3-1 — `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:179`:
`P:199` does not support the claim.**
Cited for "Portal transitional Supabase browser session ... CLAUDE.md rule 3,
P:199". Profile line 199 reads "`APP` (phone app, mobile-first and offline-capable).
Proposed: for this cohort". The supporting text is profile lines 209-210
("JavaScript. The transitional browser Supabase session is a release blocker.").
CLAUDE.md:88 does support the claim, so only the line reference is wrong.

**S3-2 — `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:288`
(C-12): `OWNER-DOC-001.md:6` is off by one.**
Cited for "OWNER-DOC-001 header Status is 'OPEN'". Line 6 is
`| Accountable | Product owner |`; the Status row is line 7. (The same
off-by-one affects section 1's `OWNER-DOC-001.md:13-16` for question 2, whose
real range is 14-16 — section 1 is outside the reviewed scope, noted for
completeness.)

**S3-3 — `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:169`:
`LB-07-SCHOOL-POLICY.md:3-6` does not include the quoted status.**
Cited for "LB-07 status OPEN, needs LB-04; 'Not owner-alone'". Line 6 is the
Accountable row (which does contain "Not owner-alone"); the Status row
"OPEN; needs LB-04 first" is line 7, outside the cited range.

**S3-4 — `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:268`
(C-2): "E:24-27 calendar (Stage A, T0 2026-12-12)" points at the wrong rows.**
E:24-27 are the ADR-007-checkpoint, TRUST-R1, TRUST-R2 and PROFILE-R1 rows of the
calendar table. Stage A is `E:21` and T0 is `E:33`. Neither figure appears at
E:24-27.

**S3-5 — `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch:12`:
the amended "Country and jurisdiction" row cites LB-07 as a source.**
The row now reads "[LB-04] and [LB-07] as **onboarding inputs**" for country and
jurisdiction. LB-07 is "School policy values for the enabled journeys"
(attendance, grades, fees, comms) and says nothing about country or
jurisdiction; OWNER-2026-11-07-B (the decision behind the change) does not
mention LB-07 either. The rest of the row (ADR-009 precondition 2, "synthetic
data only") matches OWNER-2026-11-07-B verbatim. Unsupported citation only, no
scope change.

**S3-6 — `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:237`:
the scope of the 2026-11-25 delegation is asserted but not recorded.**
The note says the delegation covers "the nine-item owner list given at 16:04 CST
and nothing else", but no source in the repository records those nine items
(`grep -rn 'nine-item\|16:04' docs` matches only this line). A reviewer cannot
check whether a given 2026-11-25 ruling — including S1-1's C-1/C-4 edits — fell
inside the delegated scope. Recorded so the owner can restate the nine items at
signing.

## What checked out

Commands were run in this session; the quoted lines are their output.

- `git apply --check docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch && echo GIT_APPLY_CHECK=PASS`
  → `GIT_APPLY_CHECK=PASS` (exit 0, no diagnostics).
- Patch applied into a scratch copy of the tree
  (`python3 /tmp/count_patch.py <patched profile>`), which printed
  `PATCHED_ENABLED_ROWS=55 UNASSIGNED_ROWS=1 LIST_B_DISTINCT_IDS=41 SEQ=True`,
  `HEADING_A=### A. Proposed ENABLED (55)`,
  `HEADING_B=### B. OWNER-DECISION candidates (41): disabled unless the packet enables them`,
  `UNASSIGNED_LINE=[134]`. Row numbers 1-55 are sequential; the single
  `UNASSIGNED` occurrence is row 55, the third onboarding/enrolment batch row
  named by O-3. **Q4 passes.**
- Row arithmetic: 46 list A + 4 promoted from list B (MFA, SESSION-ELEVATE,
  PAYMENT-REVERSAL, CRASH-EVENT) + 5 with no row in the 141-row partition
  (FEE-POLICY-DRAFT, FEE-POLICY-PUBLISH, LEARNER-ONBOARD, LEARNER-ONBOARD-BATCH,
  third batch row) = 55; list B 45 − 4 = 41. All consistent with the patch's
  intro paragraph and with receipt C-3.
- `shasum -a 256` on the eight section-8 inputs reproduced every recorded value
  exactly, e.g.
  `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2  docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`,
  `04193ec098f1e8f5c3773596fa8ed0f18870873adf18d07e7d00dbce00b2a5c9  docs/product/PRODUCT_SPEC.md`,
  `ed38510dbefb9d7e50b1fe0a466f24fe28d660e420eb007ae796fc2339fd250d  docs/architecture/BLUEPRINT_RECONCILIATION.json`.
  The "base commit, as recorded" column was re-derived with
  `git show eb8799ac9f:<file> | shasum -a 256` and matched all eight; and
  `git diff --stat eb8799ac9f..HEAD -- <the eight inputs>` returns
  `docs/architecture/BLUEPRINT_RECONCILIATION.json | 2 +-` /
  `1 file changed, 1 insertion(+), 1 deletion(-)`, confirming the section-8 claim
  that exactly one input changed. The most recent commit touching that file is
  `e828c60083 docs(blueprint): rebind the PRODUCT_DEVELOPMENT_TASKS digest after c084934f8`,
  which supports receipt line 182's "digest rebind only".
- `git merge-base --is-ancestor 916c03b235 HEAD` → `ANCESTOR`, and
  `git diff --stat 916c03b235..HEAD -- <the eight inputs>` is empty, so section 8's
  "computed ... at commit 916c03b235" is consistent with the values printed today.
- O-9 counts: `O9_TABLE_ROWS=407`, `grep -c '| YES |$'` → `96`,
  `grep '^O9: CLASSIFIED' ... | sed 's/.*DISAGREE=//' | tr ',' '\n' | grep -c .`
  → `O9_DISAGREE_IDS=97`. Receipt line 149's "407 / 96 / 97" is correct.
- Register state of the added rows: all six named rows appear in
  `PRODUCT_REQUIREMENT_REGISTER.csv`; `BP-LEARNER-ONBOARD-001`/`-BATCH-001` do
  not, matching `FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:83-84`
  ("added_onboarding (not in register)").
- Row-text sources for the new rows: F01 Path 1 (E:267) supports rows 50-51
  ("at most 1,500 items with a per-item outcome list, restartable", "no file
  reaches the server"); F04 (E:135) supports row 47 almost verbatim; F06
  (E:160) supports rows 48-49 ("the finance preparer drafts; a different finance
  approver publishes"); F08 (E:253) supports rows 52-53 ("mandatory at first
  sign-in", "password plus a fresh TOTP challenge ... valid 15 minutes"); LB-26 A
  (E:325) and O-14 support row 54 ("only after a seeded-canary test passes").
- Section 3's decision-id attributions (O-1, O-4, O-5, O-6, O-7, O-10, O-11,
  O-12, O-13, O-14, O-16, E:110 under the `LB-06-K11` heading, E:116, E:170,
  E:145, E:224) were each read back and match.
- Section 8 / C-8: the C-8 report's `DELTA_VERDICT: NO_VERDICT_AFFECTED`, the
  single WIDENED id `BP-BLUEPRINT-0154-R01-AC-001` on row 9
  `BP-SESSION-REVOKE-001 = ACCEPT_WITH_CHANGES`, and the digests
  `34bd6adf…`/`04193ec0…` all match what the receipt's C-8 disclosure says.

## Q3 detail — no owner-implication finding

- Receipt line 3: "**Status: UNSIGNED. Drafted for the owner's review by a worker
  session. It approves nothing, enables nothing and confers no authority.**"
- Section 7 (lines 218-237): every owner field is blank; line 235 records that
  the two 2026-11-20 entries were *moved out* of section 7 and that "no approval
  direction is recorded at all"; line 237 states the 2026-11-25 rulings are
  "delegated decisions: not an owner review, not an owner signature and not an
  owner approval."
- The only signature language in sections 4/7/8 refers to the separate
  `ADR007_TRUST_R2_RECEIPT.md` (verified: its line 3 is
  "Status: SIGNED — TRUST-R2 ACCEPTED", line 7 "Signature date: 2026-11-24") or
  to what the owner must do at signing. No text claims the owner reviewed or
  signed PROFILE-R1.

## R1_REVIEW: S1=1 S2=3 S3=6

## Disposition of review findings

Applied 2026-11-25 under the CTO dispositions; documents only. Line numbers are
in the files as committed with this section. "Patched profile" means
`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` after applying the
amendment patch to the tree of this commit. The patch was regenerated, `git apply
--check` passes, and its post-image blob id changed from `dd05b6fb5f` to
`4c0943123b` (patch line 2). The profile file itself is untouched, so the
section 8 digests are unchanged.

- S1-1 -> FIXED. LB-08 is not reclassified. Section 10 item 2 now keeps the
  legal matrix and agreement (LB-08) as a pre-enable blocker, worded as in the
  base text, and makes only LB-04 and LB-07 onboarding inputs, with the reason
  for LB-07: school policy values belong to a named school.
  `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch:111`
  (patched profile line 343). Receipt C-1 ruling states the same:
  `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:267`. The receipt's
  LB-08 row stays Not covered and now cites base P:314-315:
  `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:178`. README
  summary: `docs/product/pending-bound-edits/README.md:14`.
- S2-1 -> FIXED. "Delegated decision D1" is replaced by the actual record: the
  receipt's section 7 "Grade rows (8)" entry and its 2026-11-20 delegation note,
  with the owner words quoted as they appear there ("for my decisions waiting,
  use advisor and jev to make them").
  `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch:41-44`,
  `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:273`,
  `docs/product/pending-bound-edits/README.md:14` (no "D1" left).
- S2-2 -> FIXED. The refusal is narrowed to the six operations that
  `loadSignedAcademicPolicy` gates (draft, submit, review/approve, publish,
  withdraw and correct, rows 30 to 35). The amendment also says that
  `BP-ASSESSMENT-POLICY-001` (row 20) and `BP-ASSESSMENT-DEFINE-001` (row 29)
  are how a school authors and signs its policy and are not refused by that
  gate. `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch:34-40`
  (patched profile line 69), with the service-file citations at
  `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:273`; also
  `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:124`.
- S2-3 -> FIXED. 45 -> 41, with the four enabled IDs named.
  `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:141`.
- S3-1 -> FIXED. P:199 -> P:209-210, with CLAUDE.md:88.
  `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:179`.
- S3-2 -> FIXED. `OWNER-DOC-001.md:6` -> `:7`
  (`docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:288`). The
  section 1 range `:13-16` -> `:14-18`, the full extent of question 2
  (`docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:6`, `:26`).
- S3-3 -> FIXED. `LB-07-SCHOOL-POLICY.md:3-6` -> `:3-7`, which includes the
  Status row. `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:169`.
- S3-4 -> FIXED. "E:24-27 calendar" -> E:21 (Stage A) and E:33 (T0 2026-12-12).
  `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:268`.
- S3-5 -> FIXED. LB-07 is removed from the country/jurisdiction row, which now
  cites LB-04 as an onboarding input plus the LB-08 legal matrix.
  `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch:12`
  (patched profile line 27).
- S3-6 -> FIXED. The 2026-11-25 delegation note now records the scope: the
  owner's 16:06 CST words, quoted in section 7, cover the nine-item owner list
  given at 16:04 CST and nothing else. It also says the list's text is not
  reproduced in any repository source, so the owner restates it at signing.
  `docs/product/receipts/PROFILE-R1-FIRST_SCHOOL_PORTAL_V1.md:237`.
