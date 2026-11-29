# Release profile FIRST_SCHOOL_PORTAL_V1 — DRAFT

> **Status: DRAFT, unapproved.** This document is a proposal. It confers no
> authority, enables nothing, is not a release manifest and assigns no
> `catalogue_operation_id`. Its activation state is `NOT_LISTED` (no manifest
> exists). It becomes a profile only when the owner approves it after the
> independent subset review (census LB-06), and it becomes `ENABLED` only
> through the ADR-007 runtime envelope and the owner's trust decisions
> (`INV-AUTHZ-028`, `BP-RELEASE-ACTIVATION-001`). Every choice that needs the
> owner is marked **OWNER-DECISION** and links to its packet.

| Field | Value |
| --- | --- |
| Profile ID | `FIRST_SCHOOL_PORTAL_V1` (proposed) |
| Posture | Controlled first-school release before C1, under owner mandate decisions D3 and D6 of 2026-10-07 ([record](../DELIVERY_PLAN.md#recorded-owner-direction-d3-and-d6)) |
| Surface | Web portal only (React/Vite/MUI) through the same-origin `/api` BFF of ADR-005 |
| Prepared | 2026-10-07 by the LANE-PROFILE documentation lane, against `PRODUCT_REQUIREMENT_REGISTER.csv` SHA-256 `9c2aaefe6aea6df6b2abf9ed3d1a1f0b2614907fef591b866090445149d5f35e` |
| Subset review brief | [`FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md`](FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md) |
| Owner decisions | [`../owner-decisions/OWNER_DECISION_QUEUE.md`](../owner-decisions/OWNER_DECISION_QUEUE.md) |
| Allowed release claim | "Controlled first-school release (portal)", with the profile ID and exact artifact. Never `CODE-CONVERGED`, unqualified `RELEASE-READY`, `PRODUCTION-COMPLETE`, general availability or any multi-school, multi-country or native claim. The ladder wording is open ([OWNER-DOC-001](../owner-decisions/OWNER-DOC-001.md)) |

## 1. Cohort

| Item | Proposal | Owner |
| --- | --- | --- |
| Schools | Exactly one school, school-agnostic until onboarding: v1 ships with no school identity, locale or currency built in or configured before shipping. The first school's legal name, country, locale and currency are captured at tenant onboarding by the platform operator and the school administrator (C-1, OWNER-2026-11-07-B) | [LB-04](../owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md) as an **onboarding input**, not a pre-ship input |
| Country and jurisdiction | The onboarded school's country only; no other country is supported or claimed (`BP-COUNTRY-PROFILE-EVIDENCE-001`). ADR-009 precondition 2 counsel is evaluated when that country is known and must clear before that school's real data is entered; until then production holds synthetic data only | [LB-04](../owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md) as an **onboarding input**; legal matrix [LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md) |
| Topology | One tenant, one ADR-006 group root and one leaf school (standalone). No network, no sibling schools in production | **OWNER-DECISION** [LB-04](../owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md) |
| Institution type | One primary or secondary day school (recommended). Pre-primary, university, college, polytechnic and TVET are out of this profile | **OWNER-DECISION** [LB-04](../owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md) |
| Commercial terms | One written controlled-release agreement with the school; no public plan, price, free tier or trial | **OWNER-DECISION** [OWNER-COMMERCIAL-001](../owner-decisions/OWNER-COMMERCIAL-001.md) |

Pre-release isolation evidence still uses two tenants and at least two sibling
leaves in test (`BP-AUTHORITY-AC-002`); one production school never stands in
for that evidence.

## 2. Actors

Proposed: school staff only. **OWNER-DECISION** [LB-04](../owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md).

| Actor | In V1 | Outcomes |
| --- | --- | --- |
| Platform operator (BrightPath) | Yes | Provision the tenant, activate the agreed entitlement, contain (restrict) the tenant, search audit facts for incidents. No routine access to school content |
| School administrator / principal | Yes | Configure the school, invite staff, issue and revoke grants, end a departing staff member's sessions at staff exit (row 9), approve and publish grades, view reports |
| Teacher | Yes | Capture, commit and correct attendance for assigned cohorts; draft and submit grades |
| Finance preparer and finance approver | Yes | Fee items, invoices, manual payment records, allocations and corrections, with separation of duties set by [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| Exam officer / head of department | If the school's policy names one | Grade moderation or approval per [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| Parent / guardian, student, applicant, external payer | No | Planned for a later profile; needs guardian identity, custody and consent decisions ([LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md)) |
| Clinician, counsellor, safeguarding and other specialist staff, external auditor | No | Separate workflows, out of this profile |
| Public visitor | Marketing site only | Product information; lead capture only if [LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md) approves it (row `BP-LEAD-CAPTURE-001`, list B) |

With no learner or guardian access, grade publication (`BP-GRADE-PUBLISH-001`)
publishes to the school's authorized staff audience only.

## 3. Requirement rows

Rows come from `PRODUCT_REQUIREMENT_REGISTER.csv` (all `ATOMIC_REQUIREMENT`,
profile `PILOT_TEMPLATE_UNAPPROVED`). The three lists partition all 141
pilot-template atomic rows: 46 + 45 + 50. This profile enables 55 rows: the 46,
four promoted from list B, and five that have no row in that partition
(fee-policy draft and publish, the two learner-onboarding rows, and the
enrolment batch row, row 55, which carries `BP-ENROLMENT-BATCH-001`); list B keeps 41
rows, 2 of them refused outright by O-7. The register holds 617
`FULL_SCOPE_PROPOSAL_UNAPPROVED` rows; five of them are enabled here as list A
rows 48 to 51 and 55, and the other 612 stay disabled. Every row's
`catalogue_operation_id` set is **assigned by
LB-09** (the release-authority lane keys off list A); none exists today. Each
row's register disposition `APPROVED_REQUIREMENT` is a preparer's label, not
approval: D6 requires the independent subset review and owner approval.

Grade rows (list A rows 20 and 29 to 35) stay enabled. The six grade
workflow operations that `loadSignedAcademicPolicy` gates (draft, submit,
review/approve, publish, withdraw and correct: rows 30 to 35) are refused per
tenant and school until that school signs its own academic and assessment
policy. `BP-ASSESSMENT-POLICY-001` (row 20) and `BP-ASSESSMENT-DEFINE-001`
(row 29) are how a school authors and signs that policy and defines its
assessments; that gate does not refuse them. There is no ship-date replacement
condition (C-4; basis: the 2026-11-20 delegated grade-row decision recorded in
PROFILE-R1 receipt section 7, "Grade rows (8)" entry, and its 2026-11-20
delegation note, owner words "for my decisions waiting, use advisor and jev to
make them"). Case exclusions
and MISFIT removals do not stand until a per-ID classification by an independent
second classifier has run (C-10); no exclusion receipt may rely on this list.

### A. Proposed ENABLED (55)

| # | Row | Outcome in this profile | Depends on |
| --- | --- | --- | --- |
| 1 | `BP-TENANT-PROVISION-001` | Operator provisions the one tenant, group root, leaf school and bootstrap owner | [LB-04](../owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md) |
| 2 | `BP-TENANT-RESTRICT-001` | Operator restricts the tenant for containment without deleting records | [OWNER-OPS-001](../owner-decisions/OWNER-OPS-001.md) |
| 3 | `BP-SAAS-ACTIVATE-001` | Operator activates the one agreed subscription from approved terms (otherwise `SubscriptionGuard` answers 402) | [OWNER-COMMERCIAL-001](../owner-decisions/OWNER-COMMERCIAL-001.md) |
| 4 | `BP-PRINCIPAL-BIND-001` | Bind a verified provider subject to one principal through an enabled ceremony | [OWNER-IDENTITY-001](../owner-decisions/OWNER-IDENTITY-001.md) |
| 5 | `BP-IDENTITY-PASSWORD-001` | Password sign-in through the BFF | [OWNER-IDENTITY-001](../owner-decisions/OWNER-IDENTITY-001.md) |
| 6 | `BP-IDENTITY-RECOVERY-001` | Identity-opaque recovery and initial password setup | [OWNER-IDENTITY-001](../owner-decisions/OWNER-IDENTITY-001.md), [OWNER-PROVIDER-001](../owner-decisions/OWNER-PROVIDER-001.md) |
| 7 | `BP-SESSION-CREATE-001` | BFF session after an enabled ceremony | ADR-005 (D3-SESSION) |
| 8 | `BP-SESSION-REFRESH-001` | Single-owner session refresh | ADR-005 (D3-SESSION) |
| 9 | `BP-SESSION-REVOKE-001` | Revoke one or all sessions. Ending another principal's sessions is done by the school or tenant administrator acting inside their own tenant, as staff exit with row 14; a platform operator does it only through its own governed operation (decision Q1, 2026-11-28, `RECLASS_COMPARISON_20261128.md`). The reason and the audit fact come from the staff-exit path (`backend/src/staff/staff-offboarding.helper.ts`); the bare `POST security/sessions/:userId/revoke-all` takes no reason and writes no audit row of its own | ADR-005 (D3-SESSION), [OWNER-OPS-001](../owner-decisions/OWNER-OPS-001.md) |
| 10 | `BP-INVITATION-ISSUE-001` | Administrator invites a staff member within their delegation ceiling | [OWNER-INVITE-001](../owner-decisions/OWNER-INVITE-001.md) |
| 11 | `BP-INVITATION-ACCEPT-001` | Invited staff member accepts through the enabled ceremony | [OWNER-INVITE-001](../owner-decisions/OWNER-INVITE-001.md) |
| 12 | `BP-INVITATION-REVOKE-001` | Revoke an unused invitation (recovery for a wrong invitation) | [OWNER-INVITE-001](../owner-decisions/OWNER-INVITE-001.md) |
| 13 | `BP-GRANT-ISSUE-001` | Issue one effective-dated role/capability grant | [OWNER-GRANT-001](../owner-decisions/OWNER-GRANT-001.md) |
| 14 | `BP-GRANT-REVOKE-001` | Revoke one grant; with row 9, this is staff exit | [OWNER-GRANT-001](../owner-decisions/OWNER-GRANT-001.md) |
| 15 | `BP-ACADEMIC-CALENDAR-001` | Academic year and term calendar | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 16 | `BP-ACADEMIC-LEVEL-001` | Grade/level structure | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 17 | `BP-ACADEMIC-SUBJECT-001` | Subject definitions | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 18 | `BP-ACADEMIC-COHORT-001` | Classes/cohorts per period | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 19 | `BP-ACADEMIC-ASSIGNMENT-001` | Staff assignment to subject/cohort/period | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 20 | `BP-ASSESSMENT-POLICY-001` | Grading/assessment rule version | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 21 | `BP-ENROLMENT-CREATE-001` | Enrol a learner in a school period and cohort (see the spec gap in section 9) | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md), [OWNER-FILE-001](../owner-decisions/OWNER-FILE-001.md) |
| 22 | `BP-PROGRESSION-WITHDRAW-001` | End an enrolment when a learner leaves, so attendance rosters stay correct | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 23 | `BP-ATTENDANCE-POLICY-001` | Session kinds, statuses, completeness and correction rules | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 24 | `BP-ATTENDANCE-SESSION-001` | Open or select one configured session | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 25 | `BP-ATTENDANCE-CAPTURE-001` | Mark each learner deliberately from `UNMARKED` | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 26 | `BP-ATTENDANCE-COMMIT-001` | Commit one complete session with zero-or-one effect (online retries only) | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md), [OWNER-API-001](../owner-decisions/OWNER-API-001.md) |
| 27 | `BP-ATTENDANCE-CORRECT-001` | Append a reasoned superseding version | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 28 | `BP-ATTENDANCE-PROJECTION-001` | Attendance views with explicit numerator and denominator | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 29 | `BP-ASSESSMENT-DEFINE-001` | Define an assessment | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 30 | `BP-GRADE-DRAFT-001` | Save a grade draft | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 31 | `BP-GRADE-SUBMIT-001` | Submit for the configured next review state | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 32 | `BP-GRADE-APPROVE-001` | Approve or reject under separation of duties | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 33 | `BP-GRADE-PUBLISH-001` | Publish to the staff audience | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 34 | `BP-GRADE-CORRECT-001` | Append a reasoned correction | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 35 | `BP-GRADE-WITHDRAW-001` | Withdraw a published grade from the current view | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 36 | `BP-FEE-ITEM-001` | Fee item with one exact currency | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 37 | `BP-INVOICE-ISSUE-001` | Issue learner obligations from a fee version | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md), [OWNER-API-001](../owner-decisions/OWNER-API-001.md) |
| 38 | `BP-FIN-MANUAL-SETTLEMENT-001` | Record a cash or bank payment manually, with receipt/reference and evidence | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 39 | `BP-PAYMENT-ALLOCATE-001` | Allocate a manual settlement across obligations | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 40 | `BP-FIN-CORRECTION-001` | Append a balanced financial correction | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 41 | `BP-STATEMENT-VIEW-001` | View a learner's obligation/settlement statement | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 42 | `BP-FIN-VIEW-001` | Financial report views | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 43 | `BP-REPORT-VIEW-001` | Bounded report views with declared completeness | [OWNER-UX-001](../owner-decisions/OWNER-UX-001.md) |
| 44 | `BP-AUDIT-WRITE-001` | Required audit fact with each protected mutation | `BP-AUDIT-ATOMICITY-001` |
| 45 | `BP-AUDIT-SEARCH-001` | Authorized audit search (operator and school administrator) | [OWNER-OPS-001](../owner-decisions/OWNER-OPS-001.md) |
| 46 | `BP-OPS-SIGNAL-001` | Redacted operational signals for each enabled journey | [LB-26](../owner-decisions/LB-26-TELEMETRY.md), [OWNER-OPS-001](../owner-decisions/OWNER-OPS-001.md) |
| 47 | `BP-PAYMENT-REVERSAL-001` | Governed reversal of a mis-recorded manual payment or one the bank later returns or dishonours, approved by a finance approver who is not the preparer | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 48 | `BP-FEE-POLICY-DRAFT-001` | Draft a fee-policy version; the finance preparer drafts | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 49 | `BP-FEE-POLICY-PUBLISH-001` | Publish a fee-policy version; a finance approver other than the preparer publishes | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| 50 | `BP-LEARNER-ONBOARD-001` | School administrator creates one learner record, typed or pasted; no file reaches the server. Learner-only: it creates no membership; a learner enters a period and cohort only through `BP-ENROLMENT-CREATE-001` (O-3) | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md), [OWNER-FILE-001](../owner-decisions/OWNER-FILE-001.md) |
| 51 | `BP-LEARNER-ONBOARD-BATCH-001` | Learner-only bounded batch of at most 1,500 items with a per-item outcome list; validate then commit, idempotent and restartable; it creates learner records without memberships (O-3) | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md), [OWNER-FILE-001](../owner-decisions/OWNER-FILE-001.md) |
| 52 | `BP-IDENTITY-MFA-001` | TOTP MFA, mandatory at first sign-in, for platform-operator and school-administrator principals | [OWNER-IDENTITY-001](../owner-decisions/OWNER-IDENTITY-001.md) |
| 53 | `BP-SESSION-ELEVATE-001` | Fresh step-up ceremony (password plus TOTP, 15 minutes) before an authority-changing operation | [OWNER-IDENTITY-001](../owner-decisions/OWNER-IDENTITY-001.md) |
| 54 | `BP-CRASH-EVENT-001` | Scrubbed backend crash reports only, after the seeded-canary test; browser diagnostics absent | [LB-26](../owner-decisions/LB-26-TELEMETRY.md) |
| 55 | `BP-ENROLMENT-BATCH-001` | Bounded enrolment batch of already-onboarded learners into one period and cohort, through `BP-ENROLMENT-CREATE-001` semantics, restartable, at most 1,500 items (O-3, "a separate enrolment batch row" in [`OWNER_DECISIONS_2026-11-07-K14.md`](../owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md)). The ID is assigned by delegated decision 1 in [`ERRATA-2026-11-25.md`](../receipts/profile-r1/ERRATA-2026-11-25.md); its register row carries all 13 global acceptance cells `PENDING` | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |

### B. OWNER-DECISION candidates (41): disabled unless the packet enables them

| Rows | Packet | Recommended |
| --- | --- | --- |
| `BP-ACCOUNT-STATUS-001`, `BP-ACCOUNT-CONTACT-001` | [OWNER-IDENTITY-001](../owner-decisions/OWNER-IDENTITY-001.md) | Disabled; staff exit is grant revocation plus session revocation, and a contact change is a re-invitation |
| `BP-GRANT-NARROW-001` | [OWNER-GRANT-001](../owner-decisions/OWNER-GRANT-001.md) | Disabled; revoke and reissue instead |
| `BP-GRADE-MODERATE-001`, `BP-GRADE-APPEAL-001` | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) | Refused in v1: there is no appeal or moderation stage (O-7, C-5). Neither row is enabled, whatever the school's policy says |
| `BP-ATTENDANCE-BULK-001` | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) | Disabled |
| `BP-INVOICE-CREDIT-001`, `BP-PAYMENT-REFUND-001` | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) | Credits and refunds disabled. `BP-PAYMENT-REVERSAL-001` is enabled in list A (row 47); a reversal covers a returned transfer or a bounced cheque, recorded manually |
| `BP-REPORT-CARD-ISSUE-001`, `BP-REPORT-CARD-REISSUE-001` | [OWNER-EXPORT-001](../owner-decisions/OWNER-EXPORT-001.md), [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) | Disabled unless a term ends inside the observation window |
| `BP-EXPORT-GENERATE-001`, `BP-EXPORT-RETRIEVE-001`, `BP-FIN-EXPORT-001` | [OWNER-EXPORT-001](../owner-decisions/OWNER-EXPORT-001.md) | Disabled |
| `BP-TIMETABLE-DRAFT-001`, `BP-TIMETABLE-PUBLISH-001`, `BP-TIMETABLE-WITHDRAW-001`, `BP-TIMETABLE-VIEW-001` | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) | Deferred; attendance sessions do not need a timetable |
| `BP-APPLICATION-SUBMIT-001`, `BP-ADMISSION-DECIDE-001`, `BP-OFFER-RESPOND-001` | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) | Disabled; see the onboarding gap in section 9 |
| `BP-GUARDIAN-LINK-001` | [LB-04](../owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md), [LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md) | Disabled (staff-only cohort) |
| `BP-MESSAGE-DIRECT-001`, `BP-MESSAGE-GROUP-001`, `BP-MESSAGE-CLASS-001`, `BP-ANNOUNCEMENT-001` | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) (`OWNER-COMMS-001`) | Disabled |
| `BP-LEAD-CAPTURE-001`, `BP-LEAD-FOLLOWUP-001` | [LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md), [OWNER-COMMERCIAL-001](../owner-decisions/OWNER-COMMERCIAL-001.md) | Enable only after LB-08 sets lead purpose and retention. Today the site both lists an email address and keeps the pre-existing `/contact` form, which posts leads to `POST /contact` and is where the main calls to action point. Once `ReleaseAdmissionGuard` deploys, that route answers 503. Whether to pause the form before then is the LB-08 interim question (recommended: pause it and point the calls to action at the email address) |
| `BP-INCIDENT-MANAGE-001` | [LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md), [OWNER-OPS-001](../owner-decisions/OWNER-OPS-001.md) | Run as a manual, rehearsed runbook; no product operation |
| `BP-RIGHTS-INTAKE-001`, `BP-RIGHTS-ACCESS-001`, `BP-RIGHTS-CORRECT-001`, `BP-RIGHTS-RESTRICT-001`, `BP-RIGHTS-ERASE-001` | [LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md) | Handled manually through the school as controller, if counsel accepts that |
| `BP-FILE-RESERVE-001`, `BP-FILE-CONFIRM-001`, `BP-FILE-SCAN-001`, `BP-FILE-READ-001`, `BP-FILE-ATTACH-001`, `BP-FILE-CLEANUP-001`, `BP-FILE-TRANSFER-001` | [OWNER-FILE-001](../owner-decisions/OWNER-FILE-001.md) | Disabled; no uploads |
| `BP-TENANT-DELETE-001` | [LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md) | Defined by the agreement's end-of-pilot data return and deletion terms |

### C. Disabled in this profile (50)

Identity and accounts: `BP-ACCOUNT-AGE-TRANSITION-001`, `BP-ACCOUNT-MULTITENANT-001`,
`BP-IDENTITY-LINK-001`, `BP-IDENTITY-OAUTH-001`, `BP-IDENTITY-PASSKEY-001`,
`BP-IDENTITY-UNLINK-001`. Subscription lifecycle beyond activation:
`BP-SAAS-CANCEL-001`, `BP-SAAS-CATALOG-001`, `BP-SAAS-PAST-DUE-001`,
`BP-SAAS-REACTIVATE-001`, `BP-SAAS-RENEW-001`, `BP-SAAS-SUSPEND-001`,
`BP-SAAS-TRIAL-001`, `BP-TENANT-ARCHIVE-001`, `BP-TENANT-CANCEL-001`. Academic
movement: `BP-PROGRESSION-GRADUATE-001`, `BP-PROGRESSION-PROMOTE-001`,
`BP-PROGRESSION-REENTER-001`, `BP-PROGRESSION-REPEAT-001`,
`BP-TRANSFER-EXTERNAL-IN-001`, `BP-TRANSFER-EXTERNAL-OUT-001`,
`BP-TRANSFER-INTERNAL-001`. Payment providers, aid and debt:
`BP-PAYMENT-INITIATE-001`, `BP-PAYMENT-CALLBACK-001`, `BP-PAYMENT-RECONCILE-001`,
`BP-PAYMENT-DISPUTE-001`, `BP-DEBT-WRITEOFF-001`, `BP-PAYER-LINK-001`,
`BP-AID-POLICY-001`, `BP-AID-APPLICATION-001`, `BP-AID-DECISION-001`,
`BP-AID-CREDIT-001`, `BP-AID-APPEAL-001`. Communication and events:
`BP-COMMS-PROVIDER-CHANNEL-001`, `BP-COMMS-READ-ACK-001`, `BP-COMMS-PREFERENCE-001`,
`BP-COMMS-BLOCK-001`, `BP-COMMS-REPORT-001`, `BP-COMMS-EMERGENCY-001`,
`BP-EVENT-FEED-READ-001`, `BP-PUSH-WAKE-001`. Offline: `BP-OFFLINE-PRELOAD-001`,
`BP-OFFLINE-INTENT-001`, `BP-OFFLINE-PULL-001`, `BP-OFFLINE-SEND-001`,
`BP-OFFLINE-CONFLICT-001`, `BP-OFFLINE-REPAIR-001`. Analytics and replay:
`BP-ANALYTICS-EVENT-001`, `BP-SESSION-REPLAY-CAPTURE-001`. Audit export:
`BP-AUDIT-EXPORT-001`.

A disabled row has no reachable success path in this profile
(`BP-RELEASE-AC-001`): its routes, navigation and jobs are absent or denied at
the server, and knowing a URL does not bypass that.

### Control prerequisites referenced, never enabled

`BP-IDENTIFIER-CONTRACT-001`, `BP-ERROR-CONTRACT-001`, `BP-REVOCATION-001`,
`BP-PAGE-COMPLETENESS-001`, `BP-AUDIT-ATOMICITY-001`, `BP-AUDIT-INTEGRITY-001`,
`BP-OPS-TELEMETRY-001`, `BP-CRASH-DIAGNOSTICS-001`, `BP-PRODUCT-ANALYTICS-001`
(kept off), `BP-SESSION-REPLAY-001` (kept off), `BP-PRIVACY-RIGHTS-001`,
`BP-PRIVACY-INCIDENT-001`, `BP-LEAD-001`, `BP-INT-PROVIDER-001`,
`BP-LEGAL-001`, `BP-OPS-READINESS-001`, the `BP-RELEASE-*` controls
(`ACTIVATION`, `MANIFEST`, `ARTIFACT`, `OPERATIONS`, `TRUST`, `TCB`,
`COEXISTENCE`, `RECOVERY`), and, only if list B enables exports or files,
`BP-EXPORT-001`, `BP-EXPORT-DOWNLOAD-001`, `BP-FILE-CAPABILITY-CUSTODY-001` and
`BP-FILE-REVOCATION-BOUNDARY-001`. The native controls
(`BP-NATIVE-TRANSPORT-TRUST-001`, `BP-NATIVE-LOCAL-AUTH-001`,
`BP-NATIVE-DISTRIBUTION-001`) take RG-C6, worded to ADR-007-A7(i): a
Bearer-authenticated request is denied at stage two and LB-34 tests a direct
Bearer call to an enabled operation. RG-C6 is listed only once that test passes
on `dev` and while section 2 admits no native-Bearer operation; each control
still needs its own decision receipt.

These 31 controls carry 239 `PENDING` cells (groups C1 to C5 in the
[subset review brief](FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md#the-control-prerequisites-and-their-pending-cells)).
Whether they belong to the D6 subset is open
([OWNER-DOC-001](../owner-decisions/OWNER-DOC-001.md) question 4). The
recommended wide reading puts 216 of those cells into the LB-06 review beside
list A's 72, and 23 more if list B enables files or exports. The pilot outcome
hypothesis `BP-PILOT-OUTCOME-001` (`ROADMAP_CANDIDATE`) is not referenced,
because this release claims no outcome.

## 4. Surface

- **Portal only.** Staff use the web portal in a browser. Native apps are not
  part of this profile (D3.6). The marketing site stays public information.
- **Interim exception: attendance in the portal.** **OWNER-DECISION**
  [OWNER-UX-001](../owner-decisions/OWNER-UX-001.md) question 2. The surface
  table in `CLAUDE.md` routes daily attendance to the native app, and
  `docs/architecture/ROUTE_CLASSIFICATION.md` classes `/teacher/attendance` as
  `APP` (phone app, mobile-first and offline-capable). Proposed: for this cohort
  only, attendance runs in the portal, online-only. The basis is the
  "profile-approved supplemental access when native apps are unavailable" that
  `CLAUDE.md` gives the portal, here used in a browser with PWA mode off
  (section 6). Mandate D3.6 makes the cohort portal-only; it does not by itself
  decide that attendance ships in the portal rather than waiting for the app.
  The native app stays the target surface for daily attendance.
- **Navigation.** Portal navigation and discovery show only list A operations;
  every other module is absent and its deep links are denied by the server
  (census LB-12).
- **Session.** ADR-005 BFF cookie only; no provider token in browser
  JavaScript. The transitional browser Supabase session is a release blocker.
- **MFA guard.** `MfaPolicyGuard` denies tenants with `require_mfa` unless a BFF
  MFA path exists. The tenant's setting follows
  [OWNER-IDENTITY-001](../owner-decisions/OWNER-IDENTITY-001.md): either the BFF
  MFA ceremony ships, or the profile sets MFA off for this tenant in writing.

## 5. Data classes

Minimum fields are set by the legal matrix
([LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md)); this table is the proposal
counsel reviews.

| Class | Proposed fields | Not collected in V1 |
| --- | --- | --- |
| Staff account | Name, work email, role grants, school assignment. Passwords stay with the identity provider | Personal phone, national ID, HR records |
| Learner record | Name, school learner number, enrolment period and cohort, enrolment status; date of birth and sex only if the matrix requires them | National ID, health, disability, safeguarding, discipline, photo, biometrics, religion or ethnicity, home address |
| Guardian | None | All guardian data (staff-only cohort) |
| Academic | Calendar, levels, subjects, cohorts, staff assignments, assessment policy and definitions, grades with provenance | Transcripts, GPA, competency records |
| Attendance | Session aggregates, marks, corrections and reasons | Inferred absence, risk or truancy labels |
| Finance | Fee items, obligations, manual settlement records (payer name as written, receipt or bank reference, amount, currency, date, method), allocations, corrections | Card or mobile-money data, bank account numbers, provider payloads |
| Security and audit | Audit facts; BFF session records (opaque handle hashes and encrypted provider credentials, a secret-bearing class under ADR-005) | Raw tokens in logs |
| Operations | Redacted operational signals ([LB-26](../owner-decisions/LB-26-TELEMETRY.md)) | Product analytics, session replay, AI prompts |

## 6. Offline boundary

**Online-only.** No enabled journey has an offline portion (`CLAUDE.md` rule 6).

- The portal's generic offline mutation queue
  (`apps/portal/src/lib/offline/queue-manager.ts`, `useOffline.ts`,
  `offline-replay.ts`) must be disabled and its stored entries purged, and the
  stale `apps/portal/public/service-worker.js` removed, before activation
  (census LB-18). It stores request headers and replays them with a provider
  Bearer token, which the BFF boundary forbids.
- PWA mode is off for this profile: no service worker and no IndexedDB or
  localStorage business data. An asset-only service worker is an alternative
  under [OWNER-UX-001](../owner-decisions/OWNER-UX-001.md).
- On lost connectivity the portal shows an explicit offline state and saves
  nothing locally. An attendance commit whose response is lost retries online
  with the same `intent_id` and reconciles to one outcome
  (`BP-ATTENDANCE-COMMIT-001`).
- Recovery point: the server holds every acknowledged commit. Unsaved form input
  on a device is lost when the device or tab is lost, and the UI says so.

## 7. Locales, devices and networks

| Item | Proposal | Owner |
| --- | --- | --- |
| UI language | English only | **OWNER-DECISION** [OWNER-UX-001](../owner-decisions/OWNER-UX-001.md) |
| Time | The school's timezone and calendar from LB-04 (`BP-GLOBAL-AC-006`) | [LB-04](../owner-decisions/LB-04-FIRST-SCHOOL-TOPOLOGY.md) |
| Currency | Exactly one: the school's local currency, exact minor units | [LB-07](../owner-decisions/LB-07-SCHOOL-POLICY.md) |
| Names and formats | Long and multi-part names, local number and date formats (`BP-GLOBAL-AC-009` fixtures) | — |
| Desktop | Current Chrome or Edge on Windows 10/11 laptops | **OWNER-DECISION** [OWNER-UX-001](../owner-decisions/OWNER-UX-001.md) |
| Phone | Current Chrome on a current, obtainable low-end Android phone, measured (`CLAUDE.md` rule 7) | **OWNER-DECISION** [OWNER-UX-001](../owner-decisions/OWNER-UX-001.md) |
| Networks | School connection plus one constrained mobile profile; thresholds come from measurement, not from this draft | **OWNER-DECISION** [OWNER-UX-001](../owner-decisions/OWNER-UX-001.md) |
| Accessibility | WCAG 2.2 AA on every enabled screen (`BP-GLOBAL-AC-008`) | — |

## 8. Providers

| Provider role | In V1 | Owner |
| --- | --- | --- |
| Hosting | Vercel (portal, backend, marketing) and Supabase (PostgreSQL, Auth) | [LB-28](../owner-decisions/LB-28-HOSTING.md), [LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md) |
| Identity | Supabase Auth behind the BFF: password, recovery, invitation acceptance; no OAuth or passkey | [OWNER-IDENTITY-001](../owner-decisions/OWNER-IDENTITY-001.md) |
| Transactional email | One provider, for invitation and recovery messages only | **OWNER-DECISION** [OWNER-PROVIDER-001](../owner-decisions/OWNER-PROVIDER-001.md) |
| Payments | **None.** Manual cash and bank recording only. No M-Pesa, MTN MoMo, Airtel Money, Stripe or any provider settlement, and no claim of one (`PRODUCT_SPEC.md` tranche item 8) | [OWNER-PROVIDER-001](../owner-decisions/OWNER-PROVIDER-001.md) |
| SMS, WhatsApp, push | None | — |
| AI | Off for this tenant; no school content goes to a model provider | [LB-08](../owner-decisions/LB-08-LEGAL-PRIVACY.md) |
| Error diagnostics | Per [LB-26](../owner-decisions/LB-26-TELEMETRY.md) (recommended: backend only, scrubbed) | **OWNER-DECISION** |
| Product analytics | None (PostHog off) | [LB-26](../owner-decisions/LB-26-TELEMETRY.md) |

## 9. Limits and known gaps

| Limit | Proposal (capacity planning only; LB-33 and LB-34 calibrate) |
| --- | --- |
| Tenants and schools | 1 and 1 |
| Active enrolments | Up to 1,500 |
| Staff accounts | Up to 150 |
| List page size | At most 100 rows per page |
| Currencies | 1 |
| Uploads and exports | None, unless [OWNER-FILE-001](../owner-decisions/OWNER-FILE-001.md) or [OWNER-EXPORT-001](../owner-decisions/OWNER-EXPORT-001.md) enables them |
| Rate limits | Today's defaults are provisional; calibrate for a school behind one shared NAT (LB-34) |

**Spec gap: onboarding existing learners.** No atomic row creates a learner
record outside the admissions chain (`BP-APPLICATION-SUBMIT-001` →
`BP-ADMISSION-DECIDE-001` → `BP-OFFER-RESPOND-001` →
`BP-ENROLMENT-CREATE-001`), and no row covers bulk import. A first school
arrives with an existing roster. The independent review must decide whether an
existing roster record is an "authorized prerequisite" for
`BP-ENROLMENT-CREATE-001`, or whether a new atomic onboarding row is needed
(single entry and, under [OWNER-FILE-001](../owner-decisions/OWNER-FILE-001.md),
a file import). Until that is settled, learners can only enter through the
disabled admissions chain, so this gap blocks the profile.

## 10. Before this profile can be ENABLED

Each item is a census blocker with its own owner or lane:

1. Owner approval of this profile after the independent subset review (LB-06),
   with every `PENDING` cell in the review subject settled, and the subset
   reading and the ladder wording decided
   ([OWNER-DOC-001](../owner-decisions/OWNER-DOC-001.md) questions 3 and 4).
   Before any list B row's own cells, the subject holds 288 cells under the
   recommended wide reading (list A plus the referenced control prerequisites),
   311 if list B enables files or exports, and 72 under the narrow reading
   (list A only). Each list B row the owner enables adds its own cells.
2. The legal matrix and agreement (LB-08). School policy values (LB-07) and
   the first school (LB-04) are onboarding inputs rather than pre-ship facts
   (C-1): v1 ships school-agnostic, and school policy values belong to a named
   school, so LB-07 follows LB-04 to onboarding. The grade workflow operations
   that `loadSignedAcademicPolicy` gates stay refused for a school until its
   own policy is signed.
3. The ADR-007 runtime envelope and operation catalogue (LB-09), the trust
   decisions ([LB-10](../owner-decisions/LB-10-RELEASE-TRUST.md), written by
   the release-authority lane), identifiers and errors (LB-11), profile-driven
   discovery (LB-12).
4. BFF session switch (D3-SESSION) and the ceremonies in list A (LB-16), email
   delivery (LB-17), the online-only portal (LB-18).
5. Journey evidence for every list A row: provisioning (LB-19), people and
   access (LB-20), isolation with two tenants and two sibling leaves (LB-21),
   school journeys (LB-22), finance and reports (LB-23), each with a scenario
   suite (`BP-RELEASE-AC-002`).
6. UX state specs, accessibility and measured budgets (LB-24), type-check debt
   in shipped files (LB-25), telemetry configuration (LB-26), public claims
   (LB-27).
7. Hosting (LB-28), domain (LB-29), staging (LB-30), Supabase cutover (LB-31),
   backup and restore (LB-32), operational readiness (LB-33), security
   assessment (LB-34), release runbook (LB-35).
