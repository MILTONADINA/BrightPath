# FIRST_SCHOOL_PORTAL_V1 — subset review brief (census LB-06)

> **Preparation only.** This brief prepares the independent semantic review that
> owner mandate decision D6 requires before the controlled first-school
> release. It records no review verdict, settles no cell and approves nothing.
> The review itself is done later by a different session.

## What the review decides

Under D6 ([record](../DELIVERY_PLAN.md#recorded-owner-direction-d3-and-d6)),
the controlled release needs an independently reviewed, owner-approved semantic
disposition of every requirement row its profile enables, with every `PENDING`
applicability cell in that subset settled (`PRODUCT_SPEC.md` `BP-DONE-AC-001`,
section 13). What "that subset" contains is an open question (question 8 below;
the owner answers it in [OWNER-DOC-001](../owner-decisions/OWNER-DOC-001.md)
question 4):

| Reading | Subject | `PENDING` cells that block activation, before any enabled list B row's own cells |
| --- | --- | --- |
| Narrow | List A of the draft profile [`FIRST_SCHOOL_PORTAL_V1.md`](FIRST_SCHOOL_PORTAL_V1.md) (46 atomic rows), plus every list B row the owner enables | 72 |
| **Wide (preparer's recommendation)** | The narrow subject, plus the 27 control prerequisites the profile references outside the list B file and export rows (groups C1 to C4 below) | 72 + 216 = 288; 311 if list B enables files or exports (group C5) |

The specification supports the wide reading. A `CONTROL_PREREQUISITE` "must be
satisfied by dependent rows" (`PRODUCT_SPEC.md` line 721, section 6); "Any
missing/duplicate/stale row or `PENDING` cell blocks the affected requirement"
(line 1768, section 11); and `BP-DONE-AC-001` (line 1850, section 13) keeps out
of the release claim any requirement whose chain has a `PENDING` or owner-gated
link. D6 itself says it "matches PRODUCT_SPEC BP-DONE-AC-001". Under the narrow
reading, list A rows would be released while 216 cells of the controls they
depend on stay `PENDING`. An earlier version of this brief scoped the review to
list A without saying so: 72 is the atomic-row count, not the number of cells
that block activation.

## Independence and inputs

- The reviewer must not be the preparer (this documentation lane and its
  session). Use a fresh process that receives only the inputs below.
- Bind the review to exact bytes. At preparation time:
  `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` SHA-256
  `9c2aaefe6aea6df6b2abf9ed3d1a1f0b2614907fef591b866090445149d5f35e` and
  `docs/product/PRODUCT_SPEC.md` SHA-256
  `c9c430cdbc8f678051d47d51f740d38650213de0cd684e0aaedaa8e7bc978665` (both at
  `e75af030d`). If either digest differs when the review starts, regenerate the
  tables with the command at the end and review the new bytes.
- Inputs: the draft profile, `PRODUCT_SPEC.md` (the row tables in sections
  7.1.1 to 7.7.1, the control definitions at the lines given in the control
  table below, the global acceptance contract in section 6 and the
  `### Acceptance BP-BLUEPRINT-…` texts in the full-scope proposals), the
  register, and `docs/architecture/BLUEPRINT_RECONCILIATION.json` for each
  row's source spans.

## The 46 rows and their PENDING cells

The register's cells belong to profile `PILOT_TEMPLATE_UNAPPROVED`. That
template assumed an offline-capable native attendance journey; this profile is
portal-only and online-only. The reviewer therefore confirms every inherited
`APPLIES` cell for this profile (526 of the 598 cells) and proposes a
settlement for each of the 72 `PENDING` cells. "Acceptance IDs" counts the row's
own AC plus its Blueprint-derived ACs (263 in total); all of them are in scope.

| # | Requirement | Acceptance IDs | PENDING global cells |
| --- | --- | --- | --- |
| 1 | `BP-TENANT-PROVISION-001` | 8 | AC-005, AC-006 |
| 2 | `BP-TENANT-RESTRICT-001` | 3 | AC-005, AC-006 |
| 3 | `BP-SAAS-ACTIVATE-001` | 4 | AC-005 |
| 4 | `BP-PRINCIPAL-BIND-001` | 10 | AC-005, AC-006 |
| 5 | `BP-IDENTITY-PASSWORD-001` | 8 | AC-005, AC-006 |
| 6 | `BP-IDENTITY-RECOVERY-001` | 8 | AC-005, AC-006 |
| 7 | `BP-SESSION-CREATE-001` | 6 | AC-005 |
| 8 | `BP-SESSION-REFRESH-001` | 7 | AC-005 |
| 9 | `BP-SESSION-REVOKE-001` | 10 | AC-005 |
| 10 | `BP-INVITATION-ISSUE-001` | 4 | AC-005 |
| 11 | `BP-INVITATION-ACCEPT-001` | 3 | AC-005 |
| 12 | `BP-INVITATION-REVOKE-001` | 2 | AC-005 |
| 13 | `BP-GRANT-ISSUE-001` | 6 | AC-005, AC-006 |
| 14 | `BP-GRANT-REVOKE-001` | 5 | AC-005, AC-006 |
| 15 | `BP-ACADEMIC-CALENDAR-001` | 4 | AC-005 |
| 16 | `BP-ACADEMIC-LEVEL-001` | 2 | AC-005, AC-006 |
| 17 | `BP-ACADEMIC-SUBJECT-001` | 2 | AC-005, AC-006 |
| 18 | `BP-ACADEMIC-COHORT-001` | 2 | AC-005, AC-006 |
| 19 | `BP-ACADEMIC-ASSIGNMENT-001` | 5 | AC-005, AC-006 |
| 20 | `BP-ASSESSMENT-POLICY-001` | 4 | AC-005, AC-006 |
| 21 | `BP-ENROLMENT-CREATE-001` | 8 | AC-005, AC-006 |
| 22 | `BP-PROGRESSION-WITHDRAW-001` | 6 | AC-005, AC-006 |
| 23 | `BP-ATTENDANCE-POLICY-001` | 4 | AC-005 |
| 24 | `BP-ATTENDANCE-SESSION-001` | 4 | AC-005 |
| 25 | `BP-ATTENDANCE-CAPTURE-001` | 7 | none |
| 26 | `BP-ATTENDANCE-COMMIT-001` | 7 | none |
| 27 | `BP-ATTENDANCE-CORRECT-001` | 5 | AC-005 |
| 28 | `BP-ATTENDANCE-PROJECTION-001` | 9 | AC-005 |
| 29 | `BP-ASSESSMENT-DEFINE-001` | 3 | AC-005, AC-006 |
| 30 | `BP-GRADE-DRAFT-001` | 8 | AC-006 |
| 31 | `BP-GRADE-SUBMIT-001` | 7 | AC-005, AC-006 |
| 32 | `BP-GRADE-APPROVE-001` | 5 | AC-005, AC-006 |
| 33 | `BP-GRADE-PUBLISH-001` | 7 | AC-005, AC-006 |
| 34 | `BP-GRADE-CORRECT-001` | 7 | AC-005, AC-006 |
| 35 | `BP-GRADE-WITHDRAW-001` | 6 | AC-005, AC-006 |
| 36 | `BP-FEE-ITEM-001` | 3 | AC-005 |
| 37 | `BP-INVOICE-ISSUE-001` | 8 | AC-005 |
| 38 | `BP-FIN-MANUAL-SETTLEMENT-001` | 7 | AC-005 |
| 39 | `BP-PAYMENT-ALLOCATE-001` | 7 | AC-005 |
| 40 | `BP-FIN-CORRECTION-001` | 6 | AC-005 |
| 41 | `BP-STATEMENT-VIEW-001` | 5 | AC-005 |
| 42 | `BP-FIN-VIEW-001` | 5 | AC-005 |
| 43 | `BP-REPORT-VIEW-001` | 5 | AC-005, AC-006 |
| 44 | `BP-AUDIT-WRITE-001` | 6 | AC-005, AC-006, AC-008, AC-009 |
| 45 | `BP-AUDIT-SEARCH-001` | 3 | AC-005, AC-006 |
| 46 | `BP-OPS-SIGNAL-001` | 12 | AC-005, AC-006, AC-008, AC-009 |

`PENDING` totals for list A: `BP-GLOBAL-AC-005` 43, `BP-GLOBAL-AC-006` 25,
`BP-GLOBAL-AC-008` 2 and `BP-GLOBAL-AC-009` 2 (72 cells).

## The control prerequisites and their PENDING cells

The register holds 32 `CONTROL_PREREQUISITE` rows for profile
`PILOT_TEMPLATE_UNAPPROVED`, with 247 `PENDING` cells. The draft profile
references 31 of them (section 3, "Control prerequisites referenced, never
enabled"), with 239 `PENDING` cells:

| Group | Rows | `PENDING` cells | In the subject |
| --- | --- | --- | --- |
| C1. Cross-cutting: obligations on every enabled operation, record, view, release or provider | 20 | 160 | Wide reading |
| C2. Their subject is enabled only by an owner decision: crash diagnostics ([LB-26](../owner-decisions/LB-26-TELEMETRY.md)) and lead capture ([LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md)) | 2 | 16 | Wide reading |
| C3. Kept off: the control governs the off state (product analytics, session replay) | 2 | 16 | Wide reading |
| C4. Native controls: `N/A` candidates, each needing a decision receipt | 3 | 24 | Wide reading |
| C5. File and export controls | 4 | 23 | Only if list B enables files or exports |
| C6. Not referenced | 1 | 8 | Neither reading |

C1 and C2 together are the 22 unconditional, non-native rows (176 cells) that
the independent review of this brief counted.

| Control | Group | `PENDING` global cells | Defined at `PRODUCT_SPEC.md` line |
| --- | --- | --- | --- |
| `BP-IDENTIFIER-CONTRACT-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 288 |
| `BP-ERROR-CONTRACT-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 315 |
| `BP-REVOCATION-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 242 |
| `BP-PAGE-COMPLETENESS-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 1282 |
| `BP-AUDIT-ATOMICITY-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 1320 |
| `BP-AUDIT-INTEGRITY-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 1332 |
| `BP-OPS-TELEMETRY-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 1398 |
| `BP-PRIVACY-RIGHTS-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 1378 |
| `BP-PRIVACY-INCIDENT-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 1389 |
| `BP-INT-PROVIDER-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 1699 |
| `BP-LEGAL-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 1705 |
| `BP-OPS-READINESS-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 1711 |
| `BP-RELEASE-ACTIVATION-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 468 |
| `BP-RELEASE-MANIFEST-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 491 |
| `BP-RELEASE-ARTIFACT-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 503 |
| `BP-RELEASE-OPERATIONS-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 516 |
| `BP-RELEASE-TRUST-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 535 |
| `BP-RELEASE-TCB-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 548 |
| `BP-RELEASE-COEXISTENCE-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 562 |
| `BP-RELEASE-RECOVERY-001` | C1 | AC-001 to AC-006, AC-008, AC-009 | 571 |
| `BP-CRASH-DIAGNOSTICS-001` | C2 | AC-001 to AC-006, AC-008, AC-009 | 1416 |
| `BP-LEAD-001` | C2 | AC-001 to AC-006, AC-008, AC-009 | 1368 |
| `BP-PRODUCT-ANALYTICS-001` | C3 | AC-001 to AC-006, AC-008, AC-009 | 1408 |
| `BP-SESSION-REPLAY-001` | C3 | AC-001 to AC-006, AC-008, AC-009 | 1423 |
| `BP-NATIVE-TRANSPORT-TRUST-001` | C4 | AC-001 to AC-006, AC-008, AC-009 | 1502 |
| `BP-NATIVE-LOCAL-AUTH-001` | C4 | AC-001 to AC-006, AC-008, AC-009 | 1511 |
| `BP-NATIVE-DISTRIBUTION-001` | C4 | AC-001 to AC-006, AC-008, AC-009 | 1520 |
| `BP-EXPORT-001` | C5 | AC-001 to AC-006, AC-008, AC-009 | 1295 |
| `BP-EXPORT-DOWNLOAD-001` | C5 | AC-001 to AC-006, AC-008, AC-009 | 1307 |
| `BP-FILE-CAPABILITY-CUSTODY-001` | C5 | AC-006, AC-008, AC-009 | 380 |
| `BP-FILE-REVOCATION-BOUNDARY-001` | C5 | AC-005, AC-006, AC-008, AC-009 | 403 |
| `BP-PILOT-OUTCOME-001` | C6 | AC-001 to AC-006, AC-008, AC-009 | 112 |

**Per-row links.** The specification links only two of these controls to a
list A row in the same paragraph or table row: `BP-REVOCATION-001` to
`BP-GRANT-REVOKE-001` (row 14), and `BP-AUDIT-ATOMICITY-001` to
`BP-AUDIT-WRITE-001` (row 44). The others state obligations for every
operation, record, view, release or provider in their scope, so a per-row table
would repeat them on all 46 rows. The review confirms each control's reach row
by row instead (question 8).

**Why C6 is not referenced.** `BP-PILOT-OUTCOME-001` is the pilot outcome
hypothesis of `PRODUCT_SPEC.md` section 1.1, disposition `ROADMAP_CANDIDATE`.
Until its measurement protocol is approved, it makes no efficacy claim and
cannot justify implementation. The controlled release claims no outcome, so the
profile does not reference it. Adopting it would add its 8 cells and the
protocol's owner approvals.

## Preparer's notes on the PENDING criteria

These are inputs for the reviewer, not settlements. A cell is exactly
`APPLIES`, `PENDING` or `N/A:<decision-receipt-ref>`; a bare `N/A` fails
traceability.

- **AC-005 (offline and degraded states), 43 cells.** No enabled journey keeps
  local intent, so the local-intent and device-restart clauses have nothing to
  act on. The degraded-network half still bites: lost responses, timeouts and
  indeterminate outcomes must stay visible and must never become success. One
  reading is `APPLIES` with the online-only boundary as the evidence target;
  another is a reasoned `N/A` receipt per row. The same question applies to the
  three inherited `APPLIES` cells (`BP-ATTENDANCE-CAPTURE-001`,
  `BP-ATTENDANCE-COMMIT-001`, `BP-GRADE-DRAFT-001`), which were written for an
  offline native journey.
- **AC-006 (school timezone and calendar; exact money), 25 cells.** Rows with
  school-local dates or periods (calendar, cohorts, grades, withdrawal, reports)
  look like `APPLIES`. Identity and audit rows that only carry UTC instants may
  justify a receipt, but expiry windows and effective times still need a stated
  clock.
- **Control rows, AC-001 to AC-004.** Every control in groups C1 to C5 except
  the two file controls also has `PENDING` cells for `BP-GLOBAL-AC-001` to
  `-004` (normal and boundary outcomes, malicious input, cross-scope attacks,
  retries and indeterminate effects), which no list A row has. Read each
  against the control's own definition: for a release control such as
  `BP-RELEASE-ACTIVATION-001`, the "interface" is the activation path, not a
  school screen.
- **AC-008 (accessibility) and AC-009 (locale fixtures), 2 cells each:**
  `BP-AUDIT-WRITE-001` and `BP-OPS-SIGNAL-001`. Neither has its own screen, but
  `BP-AUDIT-SEARCH-001` and the operational dashboards render their output, so
  check where the obligation actually lands before writing a receipt.

## Questions the review must answer

1. **Fit.** Does each row's outcome and full acceptance set express the right
   outcome for a staff-only, single-school, online-only portal cohort? Flag
   Blueprint-derived ACs attached to rows they do not fit. Worked example:
   `BP-BLUEPRINT-0050-R01-AC-001`, `-R02-AC-001` and `-R03-AC-001` share one
   seat-capacity race text across `BP-ACADEMIC-CALENDAR-001`,
   `BP-ACADEMIC-COHORT-001` and `BP-ACADEMIC-ASSIGNMENT-001`.
2. **Safety completeness.** Does enabling list A without a list B sibling
   strand identity, money, rights, correction or recovery? Check at least:
   manual settlement without `BP-PAYMENT-REVERSAL-001`; grade publication
   without `BP-GRADE-APPEAL-001`; activation without any subscription
   suspension or cancellation row; provisioning without `BP-TENANT-DELETE-001`;
   invitations without `BP-ACCOUNT-STATUS-001`.
3. **Onboarding gap.** Is an existing roster record an "authorized
   prerequisite" for `BP-ENROLMENT-CREATE-001`, or is a new atomic onboarding
   row required (profile section 9)? This gap blocks the profile until decided.
4. **Staff-only publication.** Does `BP-GRADE-PUBLISH-001` with a staff-only
   audience satisfy its AC, whose cases include learner and guardian
   relationship changes?
5. **Native controls (group C4).** Confirm or reject `N/A` receipts for
   `BP-NATIVE-TRANSPORT-TRUST-001`, `BP-NATIVE-LOCAL-AUTH-001` and
   `BP-NATIVE-DISTRIBUTION-001` in a portal-only profile.
6. **Sources.** For each row, confirm its source spans in the reconciliation
   manifest. D6 replaces global Blueprint admission for these rows only; it does
   not make their `BLUEPRINT_DERIVED_PENDING_RECONCILIATION` source class
   terminal for anything else.
7. **Labels.** Every row's register disposition is `APPROVED_REQUIREMENT`, a
   preparer's label. Record a fresh verdict; do not inherit the label.
8. **Subset scope.** For each list A row, confirm which referenced control
   prerequisites it depends on. Propose a value for every `PENDING` cell of the
   controls in groups C1 to C4, and of group C5 if list B enables files or
   exports. A reviewer who finds the narrow reading defensible must say why
   `BP-DONE-AC-001` would not keep the dependent rows out of the release claim.
   The owner decides the reading
   ([OWNER-DOC-001](../owner-decisions/OWNER-DOC-001.md) question 4); a review
   of the wide subject serves either answer.

## What the review produces

- One retained, content-addressed record naming the reviewer (distinct from
  the preparer), the exact input digests and, per row: a verdict (`ACCEPT`,
  `ACCEPT_WITH_CHANGES` or `REJECT`), objections, and a proposed value with a
  reason for each `PENDING` cell and for any inherited `APPLIES` cell it
  disputes. Raw output is kept.
- The owner then approves or rejects the subset
  ([OWNER-DOC-001](../owner-decisions/OWNER-DOC-001.md)).
- The approved cells are recorded in the register as new
  `FIRST_SCHOOL_PORTAL_V1` rows in the same governed, batched edit as the
  pending bound-document patches (`../pending-bound-edits/`), because the
  register is content-bound too. Until then the profile stays unapproved.
- Which rows that edit creates depends on the reading. Under the wide reading
  it creates `FIRST_SCHOOL_PORTAL_V1` rows for the 46 list A rows, every
  enabled list B row and the 27 referenced controls in groups C1 to C4 (group C5
  as well if list B enables files or exports), each cell `APPLIES` or
  `N/A:<decision-receipt-ref>`. Under the narrow reading it creates rows for
  the atomic rows only, and the controls keep only their
  `PILOT_TEMPLATE_UNAPPROVED` cells, whose `PENDING` values then remain in
  every dependent row's chain. `BP-PILOT-OUTCOME-001` gets no row under
  either reading.

## Appendix — list B rows, if the owner enables any

| # | Requirement | Acceptance IDs | PENDING global cells |
| --- | --- | --- | --- |
| 1 | `BP-IDENTITY-MFA-001` | 9 | AC-005, AC-006 |
| 2 | `BP-SESSION-ELEVATE-001` | 4 | AC-005 |
| 3 | `BP-ACCOUNT-STATUS-001` | 3 | AC-005, AC-006 |
| 4 | `BP-ACCOUNT-CONTACT-001` | 3 | AC-005, AC-006 |
| 5 | `BP-GRANT-NARROW-001` | 2 | AC-005, AC-006 |
| 6 | `BP-GRADE-MODERATE-001` | 5 | AC-005, AC-006 |
| 7 | `BP-GRADE-APPEAL-001` | 5 | AC-005, AC-006 |
| 8 | `BP-ATTENDANCE-BULK-001` | 6 | AC-005 |
| 9 | `BP-INVOICE-CREDIT-001` | 3 | AC-005 |
| 10 | `BP-PAYMENT-REVERSAL-001` | 2 | AC-005 |
| 11 | `BP-PAYMENT-REFUND-001` | 5 | AC-005 |
| 12 | `BP-REPORT-CARD-ISSUE-001` | 6 | AC-005, AC-006 |
| 13 | `BP-REPORT-CARD-REISSUE-001` | 4 | AC-005, AC-006 |
| 14 | `BP-EXPORT-GENERATE-001` | 10 | AC-005 |
| 15 | `BP-EXPORT-RETRIEVE-001` | 9 | AC-005 |
| 16 | `BP-FIN-EXPORT-001` | 3 | AC-005 |
| 17 | `BP-TIMETABLE-DRAFT-001` | 3 | AC-005 |
| 18 | `BP-TIMETABLE-PUBLISH-001` | 3 | AC-005 |
| 19 | `BP-TIMETABLE-WITHDRAW-001` | 3 | AC-005 |
| 20 | `BP-TIMETABLE-VIEW-001` | 3 | AC-005 |
| 21 | `BP-APPLICATION-SUBMIT-001` | 11 | AC-005, AC-006 |
| 22 | `BP-ADMISSION-DECIDE-001` | 10 | AC-005, AC-006 |
| 23 | `BP-OFFER-RESPOND-001` | 6 | AC-005, AC-006 |
| 24 | `BP-GUARDIAN-LINK-001` | 8 | AC-005, AC-006 |
| 25 | `BP-MESSAGE-DIRECT-001` | 6 | AC-005, AC-006 |
| 26 | `BP-MESSAGE-GROUP-001` | 5 | AC-005, AC-006 |
| 27 | `BP-MESSAGE-CLASS-001` | 5 | AC-005, AC-006 |
| 28 | `BP-ANNOUNCEMENT-001` | 3 | AC-005, AC-006 |
| 29 | `BP-LEAD-CAPTURE-001` | 4 | AC-005, AC-006 |
| 30 | `BP-LEAD-FOLLOWUP-001` | 4 | AC-005, AC-006 |
| 31 | `BP-CRASH-EVENT-001` | 4 | AC-005, AC-006 |
| 32 | `BP-INCIDENT-MANAGE-001` | 3 | AC-005 |
| 33 | `BP-RIGHTS-INTAKE-001` | 3 | AC-005, AC-006 |
| 34 | `BP-RIGHTS-ACCESS-001` | 2 | AC-005, AC-006 |
| 35 | `BP-RIGHTS-CORRECT-001` | 3 | AC-005, AC-006 |
| 36 | `BP-RIGHTS-RESTRICT-001` | 2 | AC-005, AC-006 |
| 37 | `BP-RIGHTS-ERASE-001` | 4 | AC-005, AC-006 |
| 38 | `BP-FILE-RESERVE-001` | 6 | AC-005, AC-006 |
| 39 | `BP-FILE-CONFIRM-001` | 9 | AC-005, AC-006 |
| 40 | `BP-FILE-SCAN-001` | 9 | AC-005, AC-006, AC-008, AC-009 |
| 41 | `BP-FILE-READ-001` | 8 | AC-005, AC-006 |
| 42 | `BP-FILE-ATTACH-001` | 13 | AC-005, AC-006 |
| 43 | `BP-FILE-CLEANUP-001` | 4 | AC-005, AC-006, AC-008, AC-009 |
| 44 | `BP-FILE-TRANSFER-001` | 6 | AC-005, AC-006 |
| 45 | `BP-TENANT-DELETE-001` | 3 | AC-005, AC-006 |

List B totals: 232 acceptance IDs and 81 `PENDING` cells. Any row the owner
enables joins the review subject with all of its cells.

## Regenerating the tables

From the repository root (Python 3, standard library only). The script
asserts that groups C1 to C6 partition the pilot control prerequisites, so a
new control row fails it until it is placed in a group.

```sh
python3 - <<'PY'
import csv, hashlib
reg = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
spec = "docs/product/PRODUCT_SPEC.md"
print("register sha256", hashlib.sha256(open(reg, "rb").read()).hexdigest())
rows = {r["requirement_id"]: r for r in csv.DictReader(open(reg))}
acs = [k for k in next(iter(rows.values())) if k.startswith("BP_GLOBAL")]
def pending(rid):
    return ["AC-" + k[-3:] for k in acs if rows[rid][k] == "PENDING"]
list_a = """BP-TENANT-PROVISION-001 BP-TENANT-RESTRICT-001 BP-SAAS-ACTIVATE-001
BP-PRINCIPAL-BIND-001 BP-IDENTITY-PASSWORD-001 BP-IDENTITY-RECOVERY-001
BP-SESSION-CREATE-001 BP-SESSION-REFRESH-001 BP-SESSION-REVOKE-001
BP-INVITATION-ISSUE-001 BP-INVITATION-ACCEPT-001 BP-INVITATION-REVOKE-001
BP-GRANT-ISSUE-001 BP-GRANT-REVOKE-001 BP-ACADEMIC-CALENDAR-001
BP-ACADEMIC-LEVEL-001 BP-ACADEMIC-SUBJECT-001 BP-ACADEMIC-COHORT-001
BP-ACADEMIC-ASSIGNMENT-001 BP-ASSESSMENT-POLICY-001 BP-ENROLMENT-CREATE-001
BP-PROGRESSION-WITHDRAW-001 BP-ATTENDANCE-POLICY-001 BP-ATTENDANCE-SESSION-001
BP-ATTENDANCE-CAPTURE-001 BP-ATTENDANCE-COMMIT-001 BP-ATTENDANCE-CORRECT-001
BP-ATTENDANCE-PROJECTION-001 BP-ASSESSMENT-DEFINE-001 BP-GRADE-DRAFT-001
BP-GRADE-SUBMIT-001 BP-GRADE-APPROVE-001 BP-GRADE-PUBLISH-001
BP-GRADE-CORRECT-001 BP-GRADE-WITHDRAW-001 BP-FEE-ITEM-001
BP-INVOICE-ISSUE-001 BP-FIN-MANUAL-SETTLEMENT-001 BP-PAYMENT-ALLOCATE-001
BP-FIN-CORRECTION-001 BP-STATEMENT-VIEW-001 BP-FIN-VIEW-001
BP-REPORT-VIEW-001 BP-AUDIT-WRITE-001 BP-AUDIT-SEARCH-001
BP-OPS-SIGNAL-001""".split()
groups = {
    "C1 cross-cutting": """BP-IDENTIFIER-CONTRACT-001 BP-ERROR-CONTRACT-001
        BP-REVOCATION-001 BP-PAGE-COMPLETENESS-001 BP-AUDIT-ATOMICITY-001
        BP-AUDIT-INTEGRITY-001 BP-OPS-TELEMETRY-001 BP-PRIVACY-RIGHTS-001
        BP-PRIVACY-INCIDENT-001 BP-INT-PROVIDER-001 BP-LEGAL-001
        BP-OPS-READINESS-001 BP-RELEASE-ACTIVATION-001 BP-RELEASE-MANIFEST-001
        BP-RELEASE-ARTIFACT-001 BP-RELEASE-OPERATIONS-001 BP-RELEASE-TRUST-001
        BP-RELEASE-TCB-001 BP-RELEASE-COEXISTENCE-001
        BP-RELEASE-RECOVERY-001""".split(),
    "C2 subject set by an owner decision": "BP-CRASH-DIAGNOSTICS-001 BP-LEAD-001".split(),
    "C3 kept off": "BP-PRODUCT-ANALYTICS-001 BP-SESSION-REPLAY-001".split(),
    "C4 native, N/A candidates": """BP-NATIVE-TRANSPORT-TRUST-001
        BP-NATIVE-LOCAL-AUTH-001 BP-NATIVE-DISTRIBUTION-001""".split(),
    "C5 only with list B files or exports": """BP-EXPORT-001
        BP-EXPORT-DOWNLOAD-001 BP-FILE-CAPABILITY-CUSTODY-001
        BP-FILE-REVOCATION-BOUNDARY-001""".split(),
    "C6 not referenced": ["BP-PILOT-OUTCOME-001"],
}
controls = {rid for rid, r in rows.items() if r["record_kind"] == "CONTROL_PREREQUISITE"
            and r["profile_id"] == "PILOT_TEMPLATE_UNAPPROVED"}
grouped = [rid for ids in groups.values() for rid in ids]
assert sorted(grouped) == sorted(controls), "groups must partition the pilot controls"
for rid in list_a:
    assert rows[rid]["record_kind"] == "ATOMIC_REQUIREMENT", rid
lines = open(spec).read().split("\n")[:1865]
def defined_at(rid):
    for n, line in enumerate(lines, 1):
        if line.startswith("`" + rid + "` \u2014"):
            return n
a_cells = sum(len(pending(rid)) for rid in list_a)
print(f"list A: {len(list_a)} rows, {a_cells} PENDING cells")
totals = {}
for name, ids in groups.items():
    cells = sum(len(pending(rid)) for rid in ids)
    totals[name[:2]] = cells
    print(f"{name}: {len(ids)} rows, {cells} PENDING cells")
    for rid in ids:
        print(f"  {rid} PRODUCT_SPEC.md:{defined_at(rid)} {', '.join(pending(rid))}")
wide = a_cells + totals["C1"] + totals["C2"] + totals["C3"] + totals["C4"]
print(f"narrow reading: {a_cells}; wide reading: {wide}; wide with list B files or exports: {wide + totals['C5']}")
PY
```

Expected at `e75af030d`: list A 46 rows and 72 `PENDING` cells; groups C1 to
C6 with 20, 2, 2, 3, 4 and 1 rows and 160, 16, 16, 24, 23 and 8 cells;
narrow reading 72, wide reading 288, and 311 with list B files or exports.
