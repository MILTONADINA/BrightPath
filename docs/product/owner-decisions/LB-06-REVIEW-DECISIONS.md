# LB-06 — Decisions raised by the subset review

Written 2026-10-07 from
[`../release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.md`](../release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.md)
(findings F-01 to F-09 and checklist item K-14). Each section is one packet in the
shape of the others in this directory: a question, options with consequences and
cost, a recommended answer, and what stays disabled until the owner answers. A
recommendation is not a decision, nothing here enables a row, and the review
record itself is a proposal whose independence is limited (K14 below). Where a
section differs from an earlier packet's recommendation it says so; once the
owner answers, the answer here governs.

| ID | Question | Recommended | Amends | Cost of the recommendation |
| --- | --- | --- | --- | --- |
| K14 | Does the review record count as independent? | A second reviewer in a separate session | OWNER-DOC-001 q2 | One more review run |
| F01 | How do the existing learners get in, and who runs it? | Two onboarding rows, school administrator as actor | OWNER-FILE-001 | 2 rows, 26 cells |
| F02 | Which subset, are two more controls in it, which receipt form? | Wide; the two controls stay covered by their rows; signed commit or PR approval | OWNER-DOC-001 q2, q4 | 216 control cells to approve |
| F03 | Authorize the reviewed case exclusions, and read 'partial' how? | Authorize now, strict reading | OWNER-DOC-001 | One authorization and one governed edit |
| F04 | What undoes a mis-recorded or dishonoured payment? | Enable `BP-PAYMENT-REVERSAL-001` | LB-07 | 1 row, 1 PENDING cell |
| F05 | Who ends the entitlement, and when? | A stated end date past observation plus exit; the operator restricts | OWNER-COMMERCIAL-001 | 0 rows |
| F06 | Which transition approves a fee version? | Amend `BP-FEE-ITEM-001` | LB-07 | 0 rows |
| F07 | Which topology shape? | Standalone: the root is the leaf | LB-04 | A wording change |
| F08 | Is MFA enabled, and what must the profile name? | Enable TOTP for operator and administrators | OWNER-IDENTITY-001 | 2 rows, 3 cells |
| F09 | What may the platform operator search or write? | Control-plane facts only | OWNER-OPS-001 | 0 rows |

Answer K14 first: the receipt that binds the record's digest cannot be issued
before it. F01 and F09 are one decision in two places and must be answered
together. The recommended answers are consistent with each other, so one reply
settles all ten once it adds F05's end date: "LB-06 review decisions: accept the
recommended answers K14, F01 to F09, end date _date_."

## LB-06-K14 — Does the review record count as independent?

| Field | Value |
| --- | --- |
| Decision IDs | Review checklist K-14; `PRODUCT_SPEC.md` lines 1773-1776; owner mandate D6 |
| Accountable | Product owner |
| Status | OPEN |
| Amends | OWNER-DOC-001 question 2 (the receipt binds the record's digest) |
| Needed by | Before any approval receipt binds the review record |

**Question.** The brief asks for a review by a different session. May the record
stand as the LB-06 independent review although preparer and reviewer share one
parent session?

**Facts.**
- The brief (line 6, lines 36-37) asks for a different session and says the
  reviewer "must not be the preparer (this documentation lane and its session)".
  `PRODUCT_SPEC.md` lines 1773-1776 say the implementer cannot certify their own
  independent review. D6 asks for an "independently reviewed" disposition.
- `git log` shows the same `Claude-Session` trailer on all ten commits of
  `origin/feature/release-profile` above `e75af030d` (preparer, trailer
  `Claude Opus 5.5`) and on the review's first commit (`Claude Sonnet 5.5`).
  The review is a different lane with a fresh subagent context, under one
  parent session.

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. A second reviewer in a separate session** | A fresh review from the brief and the checking script in section 8 of the record; the owner compares the two records and binds the one trusted, or both | One more review run |
| B. The owner accepts the shared parent session in writing | The receipt states the limit and the owner carries it: reviewed by a different lane and a fresh context under one session | None, but weaker than the brief asks |
| C. Reject the record | The review is redone | The largest |

**Recommendation.** Option A. The review is repeatable, the brief and the script
exist, and a second record also tests the first one's verdicts. Choose B only as
an explicit written waiver.

**Until decided.** No approval receipt binds the record's digest, the subset
cannot be approved under D6, and the profile stays an unapproved draft.

**How to answer.** "LB-06-K14: Option A" (or B, with the written waiver).

## LB-06-F01 — Onboarding the first school's existing learners

| Field | Value |
| --- | --- |
| Decision IDs | Review finding F-01 (blocks approval); checklist K-03 and K-09; profile section 9 |
| Accountable | Product, privacy and operations owners (counsel for the data path, LB-08) |
| Status | OPEN |
| Amends | OWNER-FILE-001 (queue row 13) |
| Needed by | Before the subset approval |

**Question.** No atomic row creates a learner record outside the admissions
chain, so the first school's roster cannot enter. Which new requirement closes
the gap, and who runs it?

**Facts.**
- "Authorized prerequisite" (`PRODUCT_SPEC.md:988`) is defined nowhere, and the
  three acceptance IDs attached to `BP-ENROLMENT-CREATE-001` presuppose an
  accepted offer, so an existing roster record is not one. The Blueprint span
  behind it (`BLUEPRINT.md` lines 1725-1730) allows "other approved enrolment
  authority", but none is named.
- OWNER-FILE-001 option A has the operator run the onboarding batch. The profile
  (section 2) and `PRODUCT_SPEC.md:227` say the operator has no routine access to
  school content, and F09 recommends leaving `BP-SUPPORT-EXCEPTIONAL-ACCESS-001`
  disabled. These cannot all stand.

| Option | Consequence | Cost |
| --- | --- | --- |
| **Path 1. Two onboarding rows, school administrator as actor** | A single-record row and a bounded batch row (at most 1,500 items, per-item outcome list, restartable), a prerequisite definition on `BP-ENROLMENT-CREATE-001` and a qualification of AC 0470-R04. Entry through a portal screen, typed or pasted, with no file upload | 2 rows, 26 cells; AC-008 and AC-009 apply to the batch screen; F09 stays at 0 rows. A variant of OWNER-FILE-001 options A and B that the packet does not list |
| Path 2. The same rows, operator-run batch (OWNER-FILE-001 option A) | The operator writes tenant content, so `BP-SUPPORT-EXCEPTIONAL-ACCESS-001` is enabled as well and its wording (cross-tenant reads and export) extended to an elevated write | 3 rows, 39 cells; BrightPath staff receive and load the roster themselves, through a channel the agreement must cover (LB-08) |
| Path 3. The minimal path | Name one approved enrolment authority inside `BP-ENROLMENT-CREATE-001` and map a batch operation to it | No new row, but it weakens the admissions invariant that three acceptance IDs state and mixes two outcomes in one row |
| File variant (OWNER-FILE-001 option C) | Path 1 with a roster CSV upload through the D3-FILE lifecycle | Needs D3-FILE ingestion and a scanner provider; a later profile |

**Recommendation.** Path 1. It keeps the operator out of school content, needs no
file handling and no support-access row, and keeps the admissions invariant for
every later profile.

**Until decided.** No learner can enter, so attendance, grades and invoices have
no subjects; the profile cannot be approved; OWNER-FILE-001 stays open.

**How to answer.** "LB-06-F01: Path 1" (or 2, 3).

## LB-06-F02 — The subset reading, two further controls and the receipt form

| Field | Value |
| --- | --- |
| Decision IDs | Review finding F-02 (blocks approval); checklist K-01, K-02 and K-11 |
| Accountable | Product owner |
| Status | OPEN |
| Amends | OWNER-DOC-001 questions 2 and 4 (queue row 4), which stay the place to answer the first and third sub-questions |
| Needed by | Before the subset approval |

**Question.** Does D6's "every requirement row its release profile enables"
cover the 46 enabled rows only, or the control prerequisites they depend on too;
do two further controls the review found join the subject; and what receipt form
settles an N/A cell?

**Facts.**
- D6 read literally favours narrow ("rows the profile does not enable stay
  disabled and unclaimed"; the profile calls the controls "referenced, never
  enabled"). The plan reads wide: `PRODUCT_SPEC.md` lines 721, 1768 and
  1857-1859 and `DELIVERY_PLAN.md` R0.
- The review covers the wide subject (288 cells: 186 APPLICABLE, 84
  NOT_APPLICABLE, 18 BLOCKED), so it serves either answer; narrow is its first
  72 cells (65 / 7 / 0).
- Two full-scope controls that list A acceptance IDs name are outside the 216
  control cells: `BP-BLUEPRINT-0381-BFF-001` (same-origin BFF routing) and
  `BP-LEGACY-CREDENTIAL-RETIREMENT-001`. Each has 13 cells, 12 PENDING.

| Sub-question | Option | Consequence and cost |
| --- | --- | --- |
| Reading | **W. Wide: list A plus the 27 referenced pilot controls** | 288 cells settled. The reading the plan already assumes and the one that avoids rework at activation; 216 more cells, most of them the same eight criteria applied to cross-cutting obligations |
| Reading | N. Narrow: list A only | 72 cells settled; the controls' cells stay PENDING while the rows that depend on them are released. Needs a governed clarification of `PRODUCT_SPEC.md` lines 721 and 1857 that the text does not contain |
| Two controls | **a. Covered by their dependent rows' own acceptance IDs and ADR-005; the profile cites the BFF control** | No new cells |
| Two controls | b. Bring both into the subject | 24 more PENDING cells; no values are proposed in the record |
| Receipt form | **An owner-signed commit or PR approval recording the exact digests, one receipt per receipt group of section 4.7 of the record** | After K14. Re-issued under the ADR-007 key registry once it exists |

**Recommendation.** W, a, and the signed commit or PR approval.

**Until decided.** N/A cells stay PENDING and the profile stays unapproved.

**How to answer.** "LB-06-F02: W, controls a, receipts as proposed" (or N, b).

## LB-06-F03 — Authorize the reviewed case exclusions, and how to read "partial"

| Field | Value |
| --- | --- |
| Decision IDs | Review findings F-03 and F-18 (block approval); checklist K-10 |
| Accountable | Product owner |
| Status | OPEN |
| Amends | OWNER-DOC-001 (add the reading beside question 4) |
| Needed by | Before the subset approval |

**Question.** Many acceptance IDs attached to the enabled rows cannot be fully
satisfied in this profile. Does the owner authorize the reviewed exclusion list
and the removal of the IDs that fit nowhere, and does "partial" in
`BP-DONE-AC-001` keep a row out of the release claim?

**Facts.**
- Of 263 list A acceptance IDs, 137 fit, 94 fit in part (a clause has no
  subject here), 31 fit nowhere and 1 is a process directive; of 141 control
  attachments 101 fit, 30 fit in part and 10 fit nowhere. `BP-PLATFORM-AC-003`
  and `BP-RELEASE-AC-002` provide for a reviewed reason and approver per
  inapplicable case.
- `BP-DONE-AC-001` (`PRODUCT_SPEC.md` lines 1857-1859) lists "partial" among the
  links that keep a requirement out of the release claim.
- Offline and native exclusions are conditional. The portal still ships a
  generic offline queue (profile section 6, census LB-18): `useGradeEntry` and
  `MarkAttendance` queue saves through `useOfflineSync`, so clauses such as "no
  queued draft may publish a grade" have a live subject until LB-18 is evidenced.

| Option | Consequence | Cost |
| --- | --- | --- |
| **Strict reading** | All 125 list A non-fits (94 and 31) block approval until the list is authorized and the 31 are removed; the control attachments add 40 | One authorization and one governed edit; nothing is left to the evidence stage |
| Looser reading | Only the 31 removals block approval (10 for controls); the 94 exclusions become receipts at the evidence stage | Less now; each exclusion is settled when its journey's evidence is accepted, which can re-open approval |

In both readings the offline and native exclusions are void until their
condition is evidenced (LB-18; the RG-C6 conditions) and carry re-open
conditions, and eight safety-relevant clauses stay in their rows as absence
tests.

**Recommendation.** Authorize the list and the removals now (the same decision
under either reading) and record the strict reading: it costs nothing extra once
the list is authorized and keeps the release claim from resting on a clause
nobody has excluded in writing.

**Until decided.** Under the strict reading every row with a PARTIAL or MISFIT
acceptance ID stays outside the release claim; under the looser one, every row
with a MISFIT ID.

**How to answer.** "LB-06-F03: authorize; strict reading" (or looser).

## LB-06-F04 — A mis-recorded or dishonoured payment

| Field | Value |
| --- | --- |
| Decision IDs | Review finding F-04 (blocks approval); checklist K-04 |
| Accountable | The school's finance policy owner and the product owner |
| Status | OPEN |
| Amends | LB-07 (queue row 12): the accepted payment methods |
| Needed by | With LB-07 |

**Question.** Manual settlement is enabled; the transition that reverses one is
not. What undoes a cheque that bounces or a transfer entered against the wrong
learner?

**Facts.** `BP-FIN-ADJUSTMENT-001` (`PRODUCT_SPEC.md:1092`) makes refund,
reversal, dispute, write-off and correction distinct transitions. List A has
`BP-FIN-CORRECTION-001` but not `BP-PAYMENT-REVERSAL-001`; the profile recommends
reversal only "if the school accepts bank transfers", while LB-07 lists cash,
bank transfer and cheque.

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Move `BP-PAYMENT-REVERSAL-001` into list A** | A governed undo for any non-cash instrument | 1 row, 2 acceptance IDs, 1 PENDING cell (pre-disposed in section 4.5 of the record) |
| B. Cash only, and state that `BP-FIN-CORRECTION-001` is the reversal mechanism | No new row | A governed clarification of the specification; bank transfers and cheques are not accepted in the window |

**Recommendation.** A.

**Until decided.** A settlement error has no governed undo.

**How to answer.** "LB-06-F04: Option A" (or B).

## LB-06-F05 — Who ends the entitlement, and when

| Field | Value |
| --- | --- |
| Decision IDs | Review finding F-05 (blocks approval); checklist K-05 |
| Accountable | Product and commercial owners |
| Status | OPEN |
| Amends | OWNER-COMMERCIAL-001 (queue row 6): the "fixed term" |
| Needed by | Before provisioning |

**Question.** Only activation is enabled. What happens when the activated term
ends inside the four-week observation window or the exit period?

**Facts.** `SubscriptionGuard` answers 402 for expired, cancelled, suspended and
missing subscriptions on every authenticated tenant-scoped route that is not
marked public or skip-subscription (`backend/src/common/guards/subscription.guard.ts`),
so a lapsed term locks the school out, including any data-return path.
`BP-SAAS-RENEW-001`, `-SUSPEND-001` and `-CANCEL-001` are disabled.

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. State an end date after observation plus data return, and that the operator ends access with `BP-TENANT-RESTRICT-001`** | The agreement and the profile carry the date; restriction is the one lever (F-10 asks that its outcome says "restrict and lift") | 0 rows. Re-open if the term is shorter than observation plus exit |
| B. Enable `BP-SAAS-SUSPEND-001` and `BP-SAAS-CANCEL-001` | A governed lifecycle for the end | 2 rows, 3 acceptance IDs, 2 PENDING cells |

**Recommendation.** A.

**Until decided.** A lapsed term locks the school out with no recovery path.

**How to answer.** "LB-06-F05: Option A, end date _date_" (or B).

## LB-06-F06 — Which transition approves a fee version

| Field | Value |
| --- | --- |
| Decision IDs | Review finding F-06 (blocks approval); checklist K-06 |
| Accountable | The school's finance policy owner and the product owner |
| Status | OPEN |
| Amends | LB-07 (queue row 12): the finance policy |
| Needed by | With LB-07 |

**Question.** Invoices are issued "from an approved fee version", but the
transition that approves one is not enabled. How is a fee version approved?

**Facts.** `BP-INVOICE-ISSUE-001` needs an approved fee version. The Blueprint
(`BLUEPRINT.md` line 2062) makes publication "a distinct authorized publish
transition", whose atomic rows are `BP-FEE-POLICY-DRAFT-001` and
`BP-FEE-POLICY-PUBLISH-001` (full scope, disabled). `BP-FEE-ITEM-001` reads
"create/supersede one fee item".

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Amend `BP-FEE-ITEM-001` to include a separately authorized draft-to-published transition** | No new row; separation of duties through two capabilities (LB-07) | A governed row-text edit |
| B. Enable the two fee-policy rows | The full transitions | 2 rows, 1 acceptance ID each, 13 cells each (12 PENDING in the full-scope register) |

**Recommendation.** A.

**Until decided.** No fee version can be approved, so no invoice can be issued.

**How to answer.** "LB-06-F06: Option A" (or B).

## LB-06-F07 — Which topology shape

| Field | Value |
| --- | --- |
| Decision IDs | Review finding F-07 (blocks approval); checklist K-07 |
| Accountable | Product and technical owners |
| Status | OPEN |
| Amends | LB-04 (queue row 1): option A's wording |
| Needed by | Before LB-19 and LB-21 specify their evidence |

**Question.** The profile says "one group root and one leaf school (standalone)";
ADR-006 says a standalone tenant's root is itself the leaf. Which shape is built?

**Facts.** ADR-006 decision 4: "A standalone tenant's root organization is itself
the leaf." `BP-TENANT-PROVISION-001` requires a "required group root, one
leaf/school pair" and AC 0038-R01 tests "standalone one-leaf topology". The two
shapes are different data (one organization row, or two) with different
provisioning and isolation tests.

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Standalone: the root organization is the leaf** | ADR-006 already defines it; fewer rows to isolate | A wording change in LB-04 and the row text |
| B. Group of one: a group root and one leaf | Matches the current profile text; the shape a later network profile needs | A wording change; one more organization row and its isolation tests |

**Recommendation.** A; keep B for a later network profile.

**Until decided.** Provisioning evidence cannot be specified.

**How to answer.** "LB-06-F07: standalone" (or group of one).

## LB-06-F08 — MFA, and what the profile must name

| Field | Value |
| --- | --- |
| Decision IDs | Review finding F-08 (blocks approval if MFA is enabled); checklist K-08 |
| Accountable | Product and security owners |
| Status | OPEN |
| Amends | OWNER-IDENTITY-001 (queue row 5) and OWNER-INVITE-001 |
| Needed by | Before LB-16 starts |

**Question.** Is TOTP MFA enabled for the operator and school administrators,
and what else must the profile say if it is?

**Facts.** OWNER-IDENTITY-001 option A recommends it. `PRODUCT_SPEC.md` section
8.1 bullet 1 still says `BP-IDENTITY-MFA-001` waits for the BrightPath-owned TOTP
recipe to be superseded, but `SECURITY_SPEC.md` section 1.6 is already
"Provider-Owned Authentication Factors", so the bullet is stale. What still
gates the row is an accepted identity decision and a profile that names factor
types, provider configuration, the recovery ceremony, assurance mapping, the
support owner and evidence. OWNER-INVITE-001 option A says acceptance "enrols MFA
for administrator roles", which holds only if the MFA row is enabled.
`MfaPolicyGuard` denies a tenant with `require_mfa` unless a BFF MFA path exists.

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Enable `BP-IDENTITY-MFA-001` and `BP-SESSION-ELEVATE-001` for operator and administrators** | A password-only compromise no longer exposes the school; the stale bullet is fixed in the governed edit | 2 rows, 13 acceptance IDs, 3 cells |
| B. MFA off for the tenant, in writing | Fastest; the owner accepts the risk with compensating controls | 0 rows; reword OWNER-INVITE-001 option A |

**Recommendation.** A, with the factor details named in the profile.

**Until decided.** `MfaPolicyGuard` denies a tenant with `require_mfa` until a BFF
MFA path exists.

**How to answer.** "LB-06-F08: Option A" (or B, accepting the risk in writing).

## LB-06-F09 — What the platform operator may search or write

| Field | Value |
| --- | --- |
| Decision IDs | Review finding F-09 (blocks approval); checklist K-09; profile section 2 |
| Accountable | Product, security and operations owners |
| Status | OPEN |
| Amends | OWNER-OPS-001 (queue row 18) and the profile's actor table |
| Needed by | Before the subset approval, together with F01 |

**Question.** The profile lets the operator "search audit facts for incidents"
and also says the operator has "no routine access to school content". Which
holds?

**Facts.** `PRODUCT_SPEC.md:227` allows operator access to tenant content only
as an explicit, time-bound, least-privilege, audited exception. AC 0079-R01
(attached to `BP-AUDIT-SEARCH-001`) requires "exact purpose, approved target scope
and unexpired elevation" to read across tenants, and that mechanism is
`BP-SUPPORT-EXCEPTIONAL-ACCESS-001` (full scope, disabled). An operator-run
onboarding batch (F01, Path 2) needs the same elevation.

| Option | Consequence | Cost |
| --- | --- | --- |
| **A. Scope the operator's audit search to platform control-plane facts** (provisioning, restriction, activation, session operations); school administrators search their own school's facts | The operator never reads school content; F01 Path 1 follows | 0 rows |
| B. Enable `BP-SUPPORT-EXCEPTIONAL-ACCESS-001` | The operator can investigate a tenant incident and, with F01 Path 2, run the batch, each under purpose, scope and expiry | 1 row, 13 cells (12 PENDING in the full-scope register); 3 rows and 39 cells with F01 Path 2 |

**Recommendation.** A, answered together with F01 Path 1.

**Until decided.** The operator has no governed way to investigate a tenant
incident.

**How to answer.** "LB-06-F09: Option A" (or B).
