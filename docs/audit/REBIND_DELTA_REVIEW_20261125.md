# Rebind delta review, 2026-11-25

This is an independent delta review of the reconciliation inputs that changed
after the two K14-era review records were made:

- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json`
  (the first record, 2026-10-07, review base `91176a9637`)
- `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`
  (the K14 record, 2026-11-07)

The reviewer did not write the change under review. This document approves
nothing, settles no register cell and edits no reviewed input. It is evidence
for the owner and for the next classifier.

## Method

1. Inputs come from the `inputs` section of
   `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json`.
   `expected_by_brief_v2` is the pinned (reviewed) digest and `sha256` is the
   current digest. R5 (`match: true`) and R6 (`match: null`) are out of scope.
2. For each input with `match: false`, the reviewer walked `git log` on the
   file, hashed `git show <commit>:<path>` with `shasum -a 256` and took the
   latest commit whose bytes hash to the pinned digest. The delta is
   `git diff <pinned-commit> HEAD -- <path>`.
3. Each changed passage was mapped to the review subject: the 55 current
   list A rows plus every control in either record. Changed `PRODUCT_SPEC.md`
   acceptance sections were joined to subject rows through the register's
   `acceptance_ids`. Each hit was compared with the first record's per-AC fit
   class (`ac_fit_list_a`, `ac_fit_controls`), with both records' row verdicts
   and with both records' global-criterion cells.
4. The reviewer reproduced the mechanical checks with a scratch script
   (`deltarev_check.py`, outside the repository). It makes no repository
   writes.

| Id | Path | Pinned digest, commit | Current digest, last commit |
| --- | --- | --- | --- |
| R1 | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `44ff67b6...b2b2`, `91176a9637` | `356a3f2f...81ce`, `c466f19110` |
| R2 | `docs/product/PRODUCT_SPEC.md` | `34bd6adf...57a2`, `fd62df7961` | `24f25601...938c2a`, `3704bf7d43` |
| R3 | `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `5d5cc38b...85d3`, `6d077339b1` | `84aafa96...abe7`, `aa29df72c7` |
| R4 | `docs/architecture/BLUEPRINT_RECONCILIATION.json` | `af1b87eb...26a4`, `9cc9183bdb` | `35b9d7a6...79a3`, `aa29df72c7` |

Each current digest equals the file in the working tree at `HEAD`.

## R1: FIRST_SCHOOL_PORTAL_V1.md

Delta `91176a9637..HEAD`: 48 insertions and 15 deletions, made in
`3704bf7d43` (governed rebind K-15) and `c466f19110` (row 55 gets its own ID).

### Changes that alter row membership

1. **List A grows from 46 to 55 rows.** The added rows are
   `BP-PAYMENT-REVERSAL-001` (47), `BP-FEE-POLICY-DRAFT-001` (48),
   `BP-FEE-POLICY-PUBLISH-001` (49), `BP-LEARNER-ONBOARD-001` (50),
   `BP-LEARNER-ONBOARD-BATCH-001` (51), `BP-IDENTITY-MFA-001` (52),
   `BP-SESSION-ELEVATE-001` (53), `BP-CRASH-EVENT-001` (54) and
   `BP-ENROLMENT-BATCH-001` (55).
   - K14 record: rows 47 to 54 already exist (`added_list_A`,
     `added_onboarding`) because the brief v2 composite reading included them.
     Their membership agrees. Row 55 is not in K14 under its new ID; see
     below.
   - First record: none of rows 47 to 55 is a first-record row. Rows 47, 52,
     53 and 54 are classified only as `list_b_conditional`, each on a condition
     the new profile text now fixes. Row 52 is option A TOTP for operator and
     administrator, row 53 is the step-up, row 47 is manual reversal for
     non-cash instruments and row 54 is LB-26 backend only. The first-record
     conditional cells therefore carry over without a flip, but the first
     record has no list A row-level fit or verdict for these rows. Rows 48 to
     51 and 55 have no first-record classification at all (reconciliation
     ambiguity A-7 already notes this for 48 and 49).
2. **`BP-GRADE-MODERATE-001` and `BP-GRADE-APPEAL-001` are refused outright**
   (O-7, C-5). Before, they could be enabled if the school's policy had that
   stage. Both records classify them as conditional rows: first record
   `list_b_conditional`, both `ACCEPT_WITH_CHANGES`; K14 `conditional_grade`,
   `ACCEPT` and `ACCEPT_WITH_CHANGES`, `in_subject_count: false`, with 4
   cells: AC-005 and AC-006 each. Their condition can no longer be met in v1,
   so they leave the conditional subject and their conditional verdicts and
   cells become moot. Nothing needs re-classification. Each record needs only
   an annotation that these rows are now absence tests.
3. **Row 55 (`BP-ENROLMENT-BATCH-001`) is new.** It is K14's
   `PROPOSED-THIRD-ROW-ENROLMENT-BATCH` under an owner-delegated ID:
   membership per item through `BP-ENROLMENT-CREATE-001` semantics,
   restartable, at most 1,500 items. The semantics match K14's ruling in
   question 3. Its 13 cells were never classified. See "Row 55" below.

### Changes that alter no verdict or cell

- **C-1, school-agnostic v1.** Locale, currency and country are now captured
  at onboarding, and ADR-009 counsel clears before real data. The only cell
  reasons that rest on this are the first record's
  `BP-TENANT-PROVISION-001`/AC-006 (provisioning fixes timezone, calendar
  basis and currency) and the `BP-LEGAL-001` cells (the matrix for the named
  school, with a gate). Both stay `APPLICABLE`: the value is still fixed at
  provisioning and the gate still withholds. Only the wording "named school"
  becomes "onboarded school".
- **Grade gate.** Rows 30 to 35 are refused per tenant and school until that
  school signs its academic policy, and rows 20 and 29 are not gated. This
  adds a refusal outcome inside the existing AC-001 and AC-003 obligations.
  No record proposes `N/A` for these rows' AC-005 or AC-006, and both remain
  `APPLIES`/`APPLICABLE`.
- **C-10.** Case exclusions and MISFIT removals do not stand until a per-ID
  second classification. This changes the standing of proposals, not their
  values. It matches reconciliation ambiguity A-3: K14 has no per-AC-ID fit
  class, so first-record PARTIAL and MISFIT entries stay attached.
- **Native controls.** They now take RG-C6 worded to ADR-007-A7(i), listed
  only after LB-34's direct Bearer test passes on `dev`. Both records already
  propose `N/A` with value `RG-C6` for all native-control cells, and both
  keep the register value `PENDING` until the receipt exists. The new
  precondition delays the receipt but flips no disposition. The first
  record's stated basis ("portal-only, D3.6") must be reworded to A7(i) when
  the receipt is written.
- **Census item 2.** LB-04 and LB-07 move to onboarding inputs. This is
  wording only, and the cells already gated on LB-08 or LB-26 are unchanged.

### Findings in the current R1 text (not verdict changes)

- R1-F1. Line 62 says "All 614 `FULL_SCOPE_PROPOSAL_UNAPPROVED` rows stay
  disabled". The register now has 615 such rows, and row 55 is one of them
  while being enabled in list A. The same paragraph says list A rows come
  from `PILOT_TEMPLATE_UNAPPROVED`. The sentence and the row's profile class
  contradict each other.
- R1-F2. Row 55's text says "the row has no register row". `aa29df72c7` added
  that register row after `c466f19110` wrote the sentence, so the sentence is
  stale.
- R1-F3. Row 50's outcome is "creates one learner record and its
  membership". K14's question-3 ruling, which created row 55, makes
  `BP-LEARNER-ONBOARD-001` learner-only, with membership done through
  `BP-ENROLMENT-CREATE-001`. K14's `ACCEPT_WITH_CHANGES` on row 50 stays
  correct, but the profile text has re-introduced the composite effect that
  the objection asked to remove.
- R1-F4. Rows 50 and 51 still have no register row, so their 26 K14-proposed
  cells remain outside the register (reconciliation ambiguity A-8).

Verdict R1: **VERDICT_AFFECTED**.

- Row 55 `BP-ENROLMENT-BATCH-001`: all 13 cells, AC-001 to AC-013, need
  classification by construction.
- First record: rows 48, 49, 50, 51 and 55 have no classification, and rows
  47, 52, 53 and 54 have only list B conditional cells. A first-record
  equivalent (second) classification of these rows is needed.
- Membership: drop `BP-GRADE-MODERATE-001` and `BP-GRADE-APPEAL-001` from the
  conditional subject in both records (K14: 4 cells; first record: its
  conditional cells for those two rows). No re-classification is needed.

## R2: PRODUCT_SPEC.md

Delta `fd62df7961..HEAD`: 228 insertions and 207 deletions in 192 changed
sections, with no section added or removed. It comes from the 2026-11-08
Blueprint correction commits (`c911a9dbca` to `5a1943cd2f`) and `3704bf7d43`.

- The global acceptance contract (section 6, `BP-GLOBAL-AC-001` to `-013`)
  is byte-identical. No global-criterion definition moved.
- No definition section of a subject row or control changed.
- Non-ID sections changed: the document header (named owner, release
  posture), section 2 (ladder note), section 5 (the controlled first-school
  exception) and section 11 (`OWNER-PILOT-001`). They restate D3 and D6, which
  the records already took as given, and change no row text.
- 26 acceptance sections attached to subject rows or controls changed:

| AC | Owner row or control | Added text (summary) | Effect on records |
| --- | --- | --- | --- |
| `BP-BLUEPRINT-0189-R01-AC-001` | `BP-OPS-SIGNAL-001` (row 46) | "independent tests also cover ... draft disclosure, offline restart/conflict, publication/correction/withdrawal, report snapshot integrity, relationship revocation and document reissue" | **Affected.** First-record fit is `FIT` with no tags. "Offline restart/conflict" has no subject in an online-only profile (section 6). "Document reissue" has no subject because `BP-REPORT-CARD-REISSUE-001` is disabled. "Relationship revocation" for guardians has no subject because `BP-GUARDIAN-LINK-001` is disabled. The fit becomes `PARTIAL` [OFFLINE, SIBLING_DISABLED]. K14's row verdict `ACCEPT`, with no objections, then conflicts with K14's own treatment of vacuous offline AC clauses: `BP-GRADE-DRAFT-001` is `ACCEPT_WITH_CHANGES` for "AC names offline replay". It should become `ACCEPT_WITH_CHANGES`, with the clauses declared absence tests. The first-record verdict is already `ACCEPT_WITH_CHANGES` and gains one objection. No global cell flips: K14's AC-005 reason already treats restart clauses as vacuous. |
| `BP-BLUEPRINT-0154-R01-AC-001` | `BP-SESSION-REVOKE-001` (row 9) | "a separately authorized security actor may revoke the necessary scope with reason and audit, but cannot inspect raw credentials" | **Affected (fit content, not class).** The profile actor table (section 2) names no security actor. The clause must either be scoped to the platform operator under OWNER-OPS-001 or recorded as an absence test. The first-record fit stays `PARTIAL` and both verdicts stay `ACCEPT_WITH_CHANGES`. The open K14-F02 ruling (LB-06-F03 absence test versus LB-06-F11 case exclusion for this exact AC) must be re-taken over the new text. Cells do not flip. |
| `BP-BLUEPRINT-0463-AC-001` | `BP-OPS-SIGNAL-001` | completion not reported before outcome and recovery are observed; dashboards split request, acceptance, outcome and reconciliation age | Already `MISFIT` [PROVIDER] in the first record, and still is. The added half applies to operational signals. No change. |
| `BP-BLUEPRINT-0213-R01-AC-001` | `BP-PROGRESSION-WITHDRAW-001` | "cannot coerce health, family or financial disclosure" | Applies (minimal reason). Fit stays `PARTIAL` [SIBLING_DISABLED]. No change. |
| `BP-BLUEPRINT-0120-R01-AC-001` | `BP-SESSION-REFRESH-001` | a failed refresh must not create two live sessions or destroy the last recoverable one | Applies. Fit stays `FIT`. |
| `BP-BLUEPRINT-0145-R01-AC-001` | `BP-IDENTITY-PASSWORD-001` | "reject known-compromised values where supported" | Applies. Fit stays `FIT`. |
| `BP-BLUEPRINT-0082-R01-AC-001`, `-R02-AC-001` | `BP-PAGE-COMPLETENESS-001`, `BP-REPORT-VIEW-001` | "totals" becomes "counts, totals, aggregates, existence and sort keys" | Applies. Fit stays `FIT`. |
| `BP-BLUEPRINT-0351-R01/R02/R03-AC-001` | `BP-ACADEMIC-LEVEL-001`, `-SUBJECT-001`, `-CALENDAR-001` | curriculum and term examples are fixtures only | Consistent with AC-009 and C-1. Fit stays `FIT`. |
| `BP-BLUEPRINT-0364-R01-AC-001`, `BP-BLUEPRINT-0390-AC-001` | `BP-ERROR-CONTRACT-001` | "empty is not error"; an idempotent replay returns the existing result | Applies. Fit stays `PARTIAL` with the same tags. |
| `BP-BLUEPRINT-0394-AC-001` | `BP-PAGE-COMPLETENESS-001` | maximum page size, scope bound | Applies. `FIT`. |
| `BP-BLUEPRINT-0025-R01-AC-001` | `BP-RELEASE-TRUST-001` | branches outside `feature/*` fail admission | Applies. `FIT`. |
| `BP-BLUEPRINT-0334-R01/R02`, `0336-R01/R02/R03`, `0356-R01`, `0384-R01/R02`, `0385-R01/R02` | release controls (`MANIFEST`, `TRUST`, `ACTIVATION`, `OPERATIONS`, `RECOVERY`, `TCB`) | no profile may activate or claim `ENABLED` before ADR-007, schema and enforcer are verified; anti-rollback; one country does not validate another | They reinforce the controls' existing obligations. Fit stays `FIT` and K14 stays `ACCEPT_WITH_CHANGES`. |
| `BP-BLUEPRINT-0010-R02-AC-001` | `BP-FILE-REVOCATION-BOUNDARY-001` (C5) | no client calls Supabase business APIs | C5 is outside K14 and wide-with-C5 only in the first record. Fit stays `FIT`. |

The scenario-only changes `BP-CAND-0402` (option (b) promotion,
`BP-FILE-CAPABILITY-CUSTODY-001`, C5, files disabled) and `BP-CAND-0434`
(invalid consent grant denied, `BP-PRIVACY-RIGHTS-001`, cells already
`BLOCKED` or on an RG-C3 addendum) alter nothing.

Verdict R2: **VERDICT_AFFECTED**.

- `BP-OPS-SIGNAL-001` (row 46): re-classify the fit of AC
  `BP-BLUEPRINT-0189-R01-AC-001` in both records (`FIT` to `PARTIAL`
  [OFFLINE, SIBLING_DISABLED]). Re-decide the K14 row verdict (`ACCEPT` to
  `ACCEPT_WITH_CHANGES` expected). Global cells AC-001 to AC-013 are
  unchanged.
- `BP-SESSION-REVOKE-001` (row 9): re-classify the new security-actor clause
  of AC `BP-BLUEPRINT-0154-R01-AC-001` (scope or absence test) and re-take
  K14-F02 over the new text. The verdict class and global cells are
  unchanged.

## R3: PRODUCT_REQUIREMENT_REGISTER.csv

Delta `6d077339b1..HEAD`: one appended line from `aa29df72c7`. No row was
removed or changed. The new row:

`BP-ENROLMENT-BATCH-001`, profile `FULL_SCOPE_PROPOSAL_UNAPPROVED`, parent
`BP-ENROLMENT-CREATE-001`, acceptance `BP-ENROLMENT-BATCH-AC-001`,
disposition `PENDING_INDEPENDENT_SEMANTIC_REVIEW`, all 13 global cells
`PENDING`.

- R3-F1. `BP-ENROLMENT-BATCH-AC-001` appears nowhere in `PRODUCT_SPEC.md`
  (0 occurrences). Outside the register it appears only in
  `docs/product/BLUEPRINT_RECONCILIATION_TASKS.json`. The register points at
  an acceptance criterion with no text, so a fit classification has nothing
  to read.
- R3-F2. The row's profile class is `FULL_SCOPE_PROPOSAL_UNAPPROVED` while
  the profile enables it in list A. See R1-F1.

Verdict R3: **VERDICT_AFFECTED**. Row `BP-ENROLMENT-BATCH-001`, cells
AC-001 to AC-013, need classification by construction. Membership in the
register subject grows by this row.

## R4: BLUEPRINT_RECONCILIATION.json

The 2026-11-25 governed rebind review (section B of
`docs/audit/GOVERNED_REBIND_REVIEW_20261125.md` on `review/rebind-20261125`)
covers the R4 delta. That branch and file are not reachable from this clone
(no local or remote-tracking ref contains them), so the reviewer did not read
them. The rebind commit is `3704bf7d43`, and the only later commit touching
R4 is `aa29df72c7`. The re-check therefore covers `3704bf7d43..HEAD`, and as
a safety margin the whole `9cc9183bdb..HEAD` delta was also diffed field by
field.

- `9cc9183bdb..3704bf7d43`: 6,502 changed leaf values, none added or removed.
  All are `sha256` digest rebinds except `candidates[BP-CAND-0721].authoritative_outcome`
  (alumni hosted job applications, outside the subject) and `manifest_id`.
- `3704bf7d43..aa29df72c7` (after section B): 2 changed values. One is the
  register digest `5d5cc38b...` becoming `84aafa96...`, which follows R3; the
  other is `manifest_id`.
- `aa29df72c7..HEAD`: no change.

No subject row text, candidate membership or acceptance mapping changed. The
register rebind carries R3's change and is judged under R3.

Verdict R4: **NO_VERDICT_AFFECTED**.

## Row 55 (`BP-ENROLMENT-BATCH-001`)

Its 13 cells are VERDICT_AFFECTED by construction. The row needs **both
independent classifications before enablement**:

- The first record never saw the row, so there is no first classification.
- K14's `PROPOSED-THIRD-ROW-ENROLMENT-BATCH` proposed `APPLIES` for all 13
  cells with one shared reason ("Proposed row; 13 cells"). That is a
  placeholder, not a per-cell classification. K14 also had no per-AC-ID fit
  class (ambiguity A-3), and C-10 makes no exclusion stand without a per-ID
  second classifier.
- Neither classification can run yet, because the row's only acceptance ID
  has no text in `PRODUCT_SPEC.md` (R3-F1). Define
  `BP-ENROLMENT-BATCH-AC-001` through a governed spec edit first, then run
  two independent per-cell and per-AC classifications.
- The row runs "through `BP-ENROLMENT-CREATE-001` semantics". The
  reconciliation holds `BP-ENROLMENT-CREATE-001` at `REJECT` (first record,
  stricter verdict governs, ambiguity A-4). Row 55 cannot be enabled while
  the row whose semantics it reuses stands rejected.

## Summary

| Input | Verdict | Rows and cells to re-classify |
| --- | --- | --- |
| R1 | VERDICT_AFFECTED | row 55: 13 cells; first-record classification of rows 47 to 55; drop the MODERATE and APPEAL conditional rows (no re-classification) |
| R2 | VERDICT_AFFECTED | row 46 `BP-OPS-SIGNAL-001`: fit of AC 0189-R01 and the K14 row verdict; row 9 `BP-SESSION-REVOKE-001`: AC 0154-R01 security-actor clause and K14-F02 |
| R3 | VERDICT_AFFECTED | row 55 `BP-ENROLMENT-BATCH-001`: 13 cells; its AC is undefined |
| R4 | NO_VERDICT_AFFECTED | none |

DELTA: docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md=VERDICT_AFFECTED
DELTA: docs/product/PRODUCT_SPEC.md=VERDICT_AFFECTED
DELTA: docs/product/PRODUCT_REQUIREMENT_REGISTER.csv=VERDICT_AFFECTED
DELTA: docs/architecture/BLUEPRINT_RECONCILIATION.json=NO_VERDICT_AFFECTED

## Addendum: register rows for rows 50 and 51 (author record, not an independent review)

This addendum was written by the author of the change it records, so it is
not part of the independent review above and settles nothing. The change
appends two register rows after `BP-ENROLMENT-BATCH-001`, following the
`aa29df72c7` precedent:

- `BP-LEARNER-ONBOARD-001`, acceptance `BP-LEARNER-ONBOARD-AC-001`, parent
  `NONE`.
- `BP-LEARNER-ONBOARD-BATCH-001`, acceptance
  `BP-LEARNER-ONBOARD-BATCH-AC-001`, parent `BP-BLUEPRINT-0472-001`.

Both rows are `FULL_SCOPE_PROPOSAL_UNAPPROVED` / `ATOMIC_REQUIREMENT`, with
disposition `PENDING_INDEPENDENT_SEMANTIC_REVIEW` and all 13 global cells
`PENDING`. No existing line changed. R3 is now `da27cf79...cdc87`. R4 changes
only in the register digest and `manifest_id` and is now `3d907c46...e942`.
The first-school role catalogue already grants both IDs (list A rows 50 and
51, school administrator), so it is unchanged.

Verdict impact (for the next independent reviewer to confirm):

- R3 stays **VERDICT_AFFECTED**. The register subject grows by two rows. This
  closes R1-F4 as a register gap: the 26 K14-proposed cells now have register
  cells, all `PENDING`. They still need two independent classifications.
  `reconcile.py` still groups both rows as `added_onboarding` outside its
  346-cell universe, so the regenerated reconciliation changes only the R3 and
  R4 digests.
- R3-F1 also applies to the new rows: neither acceptance ID has
  `PRODUCT_SPEC.md` text, so a fit classification has nothing to read yet.
  R3-F2 applies to them too (profile class versus list A enablement).
- R1-F3 is unchanged. Row 50's profile text still states the composite
  learner-plus-membership effect, and the register row does not restate it.
- R4 stays **NO_VERDICT_AFFECTED**. It carries only R3's digest.
