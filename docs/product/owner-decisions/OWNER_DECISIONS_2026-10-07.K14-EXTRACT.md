# OWNER_DECISIONS_2026-10-07.md — K14 redacted extract (R5)

Built mechanically by k14_redact.py from the full record. It contains only the parts brief v2 section 5 allows.
Rationale, Problem found and Owner action paragraphs, the Start here, Mandate, Contents and judge Problem-found text,
the LB-06-F01 draft-row sentences, the counts in the LB-06-F03 Decision and PENDING-BOUND-EDITS item (5) are removed.

## How to read this record

- Each entry keeps its decider's text verbatim: decision, rationale, what would reverse it, and the owner action with its date. Options, sources and dependencies are in the JSON.
- **Status.** DECIDED: no judge involvement. DECIDED, AMENDED: the judge's resolution (J-C) names this entry; the amendment block at the end of the entry says what it changes here. DECIDED, CORRECTED: the judge found the entry unsound (J-U) and the correction text is operative.
- **Precedence.** A judge amendment or correction governs wherever it differs from the decider text above it. The full resolution texts are in [Judge resolutions and corrections](#judge-resolutions-and-corrections).
- **Struck-through text** appears only in the three CORRECTED entries. It is decider text that the operative correction printed under the decision replaces; it stays visible, and in the JSON under `superseded_spans`, so the change can be audited.
- **First person.** Where a rationale says 'I', it is the deciding agent of that domain, not the owner.
- **Receipt names (J-C02).** Older decider text says R1 and R2. In product entries read them as PROFILE-R1 and PROFILE-R2; in release-trust entries read them as TRUST-R1 and TRUST-R2.
- Several entries use a planning default for an unnamed school (a standalone, staff-only, English-medium, fee-charging day school). The country and legal name are the owner's one fact ([LB-04-FACTS](#lb-04-facts)); no legal period in this record is more than a planning value for counsel to set.

## Calendar vocabulary

| Term | Date | Meaning |
| --- | --- | --- |
| Stage A | 2026-11-09 (target; latest 2026-11-27) | The carrier with the release guard lands on main; production answers 503 on product routes until activation. |
| T1 | 2026-11-04..06 | First owner-attended signed maintenance window (J-C04). |
| T2 | 2026-11-18..21 (hard latest 2026-11-24) | Second and last signed maintenance window (J-C04). |
| ADR-007 checkpoint | 2026-11-15 (a Sunday; hold Fri 2026-11-13 or Mon 2026-11-16) | Prices stage two, A7(i), F-15 and the notice sender and confirms or moves the dates. It decides nothing new (J-C02). |
| TRUST-R1 | by Fri 2026-10-30 | Owner's ratification of LB-10 D10-1..D10-9, ADR-007 amendments A1-A5 and A7(i), the non-adoption of A6 and LB-06-F15. |
| TRUST-R2 | no later than Mon 2026-11-16 | Owner's acceptance of ADR-007 (Proposed to Accepted) after the independent review of the ADR edit. |
| PROFILE-R1 | latest Fri 2026-11-06, on a day other than the day of TRUST-R1 | Owner's approval of FIRST_SCHOOL_PORTAL_V1 as amended, with the N/A receipt groups. |
| PROFILE-R2 | by Fri 2026-11-20 | Owner's confirmation after the governed rebind lands. |
| Addenda | rights cells: after 2026-11-13 and before PROFILE-R2; backup contact: by 2026-11-06 | One-line receipts: the two privacy-rights screen cells (J-C21) and the backup-contact line (LB-10-D10-6). |
| Freezes | 2026-11-20; 2026-11-25; 2026-12-10 | Features and dependency bumps frozen 2026-11-20; from 2026-11-25 only P0/P1 fixes; the ops C-8 merge freeze runs 2026-12-10 to T0+24h. |
| S-day | 2026-11-28 | Staging baseline ENABLED and cohort STAGED; the stage opens. |
| Stage-complete | 2026-12-07 (Mon) | All staging receipts are in; go/no-go. |
| T0 | 2026-12-12 (Sat) | Technical cutover: production baseline ENABLED, first-school cohort STAGED at T0+15 min, entitlement activated by the operator. |
| S3 | first qualifying teaching day on or after 2026-12-14 (planning 2027-01-11) | Go-live for the school. The rule: at least the second teaching day of a term, with at least 15 teaching days in the next 28. |
| Observation | S3 to S3+28 (planning about 2027-02-08) | 28-day observation, paper dual-running, the RPO/RTO claim window and the exit review. |
| Agreement end | 2027-04-30 | End of the controlled-release agreement; the operator then restricts the tenant. |
| Entitlement expiry and Q-A sunset | 2027-06-30 | SubscriptionGuard answers 402 after expiry; the single-signer quorum lapses (J-C03). |

### LB-06-F07

**LB-06-F07: standalone (root is the leaf) vs group root plus leaf (amends LB-04)**

Status: **DECIDED, AMENDED by [J-C17](#j-c17)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-F07: standalone. The tenant's root organization is itself the leaf (ADR-006 decision 4): one organization row with one school profile. The group-of-one shape is kept for a later network profile. The row text of BP-TENANT-PROVISION-001 ('required group root, one leaf/school pair') is amended to 'one tenant root organization that is itself the leaf, with one school profile'; AC 0038-R01 already tests 'standalone one-leaf topology'. Evidence design for LB-19 and LB-21: production uses the standalone shape; isolation tests use both shapes (a group tenant with two sibling leaves and a standalone tenant).

**Reverses if.** The new operator provisioning flow (LB-19) cannot satisfy BP-TENANT-PROVISION-AC-001 or SCHOOL-SCOPE-AC-002 for a root-is-leaf organization without a group root, or the first school joins a network before the profile ends.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C17](#j-c17)**, Staging: S-day, stage-complete, one seed, freezes. Isolation evidence uses the one seed: tenants A and B (group shape), S (standalone, the production shape) and X (outside the cohort).

### LB-05

**LB-05: approve profile FIRST_SCHOOL_PORTAL_V1 (46 list A rows, limits, providers, offline boundary)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C11](#j-c11), [J-C21](#j-c21), [J-C25](#j-c25)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Approve FIRST_SCHOOL_PORTAL_V1 as amended by the decisions in this record; the narrower list and reject-and-redraft are not chosen. Approval takes effect only when the owner signs receipt R1 (form in OWNER-DOC-001-Q2) after three preconditions are true: the second independent review record has landed and been reconciled (LB-06-K14); the school is named and the cohort fields are filled (LB-04-FACTS); the amendment patch set is drafted and reviewed. Operation set named now (row freeze 2026-10-24 so LB-09 can bind catalogue operations): the 46 list A rows + BP-PAYMENT-REVERSAL-001 (F04) + BP-FEE-POLICY-DRAFT-001 and BP-FEE-POLICY-PUBLISH-001 (F06) + BP-LEARNER-ONBOARD-001 and BP-LEARNER-ONBOARD-BATCH-001 (F01 Path 1) + BP-IDENTITY-MFA-001 and BP-SESSION-ELEVATE-001 (F08 A) + BP-CRASH-EVENT-001 (LB-26 A) = 54 rows. Conditional on the school's written policy: BP-GRADE-MODERATE-001 and BP-GRADE-APPEAL-001. The eight grade rows (BP-ASSESSMENT-POLICY-001 and BP-ASSESSMENT-DEFINE/GRADE-DRAFT/-SUBMIT/-APPROVE/-PUBLISH/-CORRECT/-WITHDRAW) leave the list if the academic policy is not supplied by 2026-11-06 (then 46 rows). Report cards, exports, files, messaging, timetable, admissions, guardian link, payment providers, offline and native rows stay disabled. Limits unchanged and capacity-planning only: 1 tenant and school, 1,500 enrolments, 150 staff, pages of at most 100 rows, 1 currency, no uploads or exports; LB-33/LB-34 calibrate and nothing is raised without a new review. A later change that only removes rows is pre-authorized by a one-line signed narrowing receipt; any addition needs review. Allowed claim: 'Controlled first-school release (portal)' with the profile ID and exact artifact digest.

**Reverses if.** The second review returns an S1 finding that an amendment cannot close; counsel (LB-08) requires guardian access, uploads or a screen the profile lacks; the school is not named by 2026-10-23; LB-09 sizing shows the operation set cannot be admitted by 2026-11-28 (then narrow, never weaken a gate); ADR-007 is not accepted at the 2026-11-15 checkpoint.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read R1 as PROFILE-R1. Replace the reversal condition 'ADR-007 is not accepted at the 2026-11-15 checkpoint' with 'TRUST-R2 not signed by 2026-11-16'.
- **[J-C11](#j-c11)**, Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline. LB-05 names the PUBLICATION set, including the PRE_PRINCIPAL class, at the 2026-10-24 row freeze, and LB-06 classifies each operation.
- **[J-C21](#j-c21)**, Privacy-rights screen cells carved out of PROFILE-R1. PROFILE-R1 excludes the two privacy-rights screen cells (see the addendum receipt in J-C21).
- **[J-C25](#j-c25)**, Learner batch row: the independent reviewer rules once. The 2026-10-24 row freeze uses the reviewer's ruling: 54 rows, or 55 if enrolment is split into a third batch row.

### OWNER-DOC-001-Q4

**OWNER-DOC-001 q4: D6 subset: list A only, or list A plus referenced controls**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option W (wide). The D6 subset is list A, every enabled list B row, and the referenced control prerequisites: the 27 pilot-template controls (groups C1 to C4) and, per LB-06-F02, the two full-scope controls BP-BLUEPRINT-0381-BFF-001 and BP-LEGACY-CREDENTIAL-RETIREMENT-001. Group C5 (file and export controls) gets no rows because files and exports stay disabled; C6 (BP-PILOT-OUTCOME-001) is not referenced.

**Reverses if.** A governed clarification of lines 721 and 1857 (never a silent reading) makes control cells non-links of their dependents and the wide subject proves to be the date long pole.

### LB-06-K14

**LB-06-K14: is the review record independent (preparer and reviewer share one parent session)?**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-K14: Option A. A second reviewer in a separate session produces a second, blind review record. The existing record is not accepted as the independent review, and the written waiver (Option B) is not taken. The new review must be a new conversation (not --resume, not a subagent of an existing session) started from a clean checkout of origin/feature/release-profile-review with only the brief's listed inputs, using brief v2 (amended subject: 54 rows and 29 controls, including the drafted onboarding rows), and it must not read the first record. Its record must carry a different Claude-Session trailer; use a model different from the preparer (Opus 5.5) and the first reviewer (Sonnet 5.5) where one is available. Reconciliation rule: where the two records agree the result stands; where they differ the more conservative outcome stays until decided (APPLICABLE over NOT_APPLICABLE, FIT over PARTIAL/MISFIT, the stricter row verdict); any new S1 finding comes back as a new decision. Every receipt (Q2, K11, F03, LB-05) sequences after the new record lands, and if it changes verdicts the digests change.

**Reverses if.** The owner personally and in writing accepts the shared parent session, knowing the limit (Option B); or a human or organisationally independent reviewer becomes available (use that reviewer in addition).

### LB-06-F02

**LB-06-F02 (K-01, K-02): subset reading, two more full-scope controls, receipt form**

Status: **DECIDED, AMENDED by [J-C25](#j-c25)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** LB-06-F02: W; the two full-scope controls BP-BLUEPRINT-0381-BFF-001 and BP-LEGACY-CREDENTIAL-RETIREMENT-001 join the subject (option b, not a); receipts as in OWNER-DOC-001-Q2, one per receipt group, issued after K14.

**Reverses if.** The second reviewer shows the two controls' cells add nothing that the dependent rows' own acceptance IDs and ADR-005 do not already prove and the owner accepts (a) in writing; or the 24 cells prove to be the date long pole.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C25](#j-c25)**, Learner batch row: the independent reviewer rules once. Read with J-C25.

### LB-06-K11

**LB-06-K11: approve N/A receipt groups RG-A1, A2, C1..C6 (C7, C8, B1 conditional)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C21](#j-c21)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Approve the N/A receipt groups RG-A1, RG-A2, RG-C1, RG-C2, RG-C3, RG-C4, RG-C5 and RG-C6 as proposed (reason, approver Milton Adina, evidence, re-open condition). Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. RG-A1's reason must state the clock (UTC instants; session lifetimes are server-clock durations). RG-C6 (native controls): N/A because no Flutter artifact exists and no native-only operation is catalogued; 'portal-only' is a property of the enabled operation set; Bearer reachability of enabled HTTP operations is a recorded limit in the profile and in the receipt unless closed by ADR-007 A7 option (i), and LB-34 tests a direct Bearer call to an enabled operation. RG-C7 (7 cells under LB-26 A and the LB-08 interim form pause) and RG-B1 (1 cell) are issued for those branches; RG-C8 is not issued because files and exports stay disabled. The two BP-PRIVACY-RIGHTS-001 screen cells (AC-008, AC-009) take the planning branch 'rights requests are handled manually through the school' under RG-C3, with re-open if counsel's matrix requires a BrightPath rights-intake screen. Every N/A stays PENDING until its receipt exists.

**Reverses if.** A Flutter artifact or any native-Bearer operation is admitted; LB-26 chooses B or C; the contact form is kept; counsel's matrix requires a rights-intake screen; the second record disputes a group's membership; or ADR-007 A7 is decided so that the recorded Bearer limit is unacceptable.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read R1 as PROFILE-R1. N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. Word RG-C6 to ADR-007-A7(i): a Bearer-authenticated request is denied at stage two and tested in LB-34; the 'recorded limit' wording no longer applies.
- **[J-C21](#j-c21)**, Privacy-rights screen cells carved out of PROFILE-R1. The two BP-PRIVACY-RIGHTS-001 screen cells (AC-008, AC-009) move out of PROFILE-R1 into an addendum receipt signed after counsel's draft matrix (2026-11-13) and before PROFILE-R2 (2026-11-20), or PROFILE-R1's latest date moves to 2026-11-16 if the owner prefers one signature. Until then the cells stay PENDING and block activation.

### LB-06-F03

**LB-06-F03 (K-10, F-18): authorize case exclusions and MISFIT removals; read 'partial'**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-F03: authorize; strict reading. 'Partial' in BP-DONE-AC-001 keeps a row out of the release claim until each exclusion has a receipt, so all [count redacted] list A non-fits ([count redacted] PARTIAL and [count redacted] MISFIT) and the [count redacted] control attachments block approval until authorized. Authorization binds the reconciled exclusion list: an exclusion or MISFIT removal stands only where both independent records classify the acceptance ID as PARTIAL or MISFIT; where they differ the clause stays attached. Offline and native exclusions stay void until the LB-18 and RG-C6 conditions are evidenced. The eight safety clauses (0185-R01, 0317-R01, 0317-R02, 0317-R03, 0154-R01, 0104-R01, 0104-R02, 0123-R01) stay in their rows as absence tests. One receipt for the list (by its digest) and one governed edit for the removals.

**Reverses if.** The second record shows an ID classed PARTIAL or MISFIT does have a subject in the profile (it stays attached); the owner adopts the looser reading by a governed clarification; or LB-18 evidence fails (the offline exclusions stay void).

### LB-06-F04

**LB-06-F04 (K-04): undo for a mis-recorded or dishonoured payment (amends LB-07)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-F04: Option A. BP-PAYMENT-REVERSAL-001 moves into list A: a governed reversal for a mis-recorded payment or one later returned or charged back by the bank, approved by a finance approver who is not the preparer.

**Reverses if.** The school's signed finance policy accepts cash only and the second reviewer finds FIN-CORRECTION sufficient under a governed clarification (then Option B); or the second record rejects the row's fit.

### LB-06-F05

**LB-06-F05 (K-05): who ends the entitlement and when (amends OWNER-COMMERCIAL-001)**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-C03](#j-c03)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-F05: Option A with concrete dates. Agreement end 2027-04-30. Entitlement expiry (the end date loaded when the operator activates the subscription under BP-SAAS-ACTIVATE-001) 2027-06-30, so SubscriptionGuard's 402 can never be the exit mechanism. The operator ends access at the agreement end with BP-TENANT-RESTRICT-001 (restrict, and lift for data return, per F10); no suspend or cancel row is enabled. If S3 (go-live, see LB-06-F13) is later than 2027-02-05, both dates move by the same number of days.

**Reverses if.** The named school's calendar or counsel's exit period moves S3 or the exit period (recompute: agreement end at least S3 + 84 days, entitlement expiry at least agreement end + 60 days); the observation clock restarts after a failed exit criterion; or the owner prefers governed suspend and cancel rows (Option B, 2 rows).

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. The dates are unchanged (agreement end 2027-04-30; entitlement expiry 2027-06-30). The observation clock it refers to starts at S3.
- **[J-C03](#j-c03)**, Q-A sunset and manifest validity against the pilot and exit term. The dates are unchanged. The cohort manifest is no longer capped at the agreement end (2027-04-30): the cap is the lesser of 90 days and the entitlement expiry (2027-06-30), so restrict and lift, export and delete stay enabled during the exit window.

### LB-06-F06

**LB-06-F06 (K-06): which transition approves a fee version (amends LB-07)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** LB-06-F06: Option B. Enable BP-FEE-POLICY-DRAFT-001 and BP-FEE-POLICY-PUBLISH-001 as list A rows. BP-FEE-ITEM-001 keeps its single outcome ('create or supersede one fee item') and is not amended. BP-INVOICE-ISSUE-001 issues only from a published fee-policy version. Capabilities: the finance preparer drafts; a different finance approver publishes (PUBLISH-AC-001: a caller holding draft-edit authority alone cannot publish).

**Reverses if.** The second reviewer finds DRAFT-AC-001 or PUBLISH-AC-001 do not fit a staff-only manual-invoice cohort and a hybrid is the only fit; or the existing finance code cannot express draft and publish as separate catalogued operations without rework that moves the 2026-11-28 staging date (then re-decide with the engineering estimate).

### LB-06-F10

**LB-06-F10: BP-TENANT-RESTRICT-001 should say 'restrict and lift'**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Amend the outcome of BP-TENANT-RESTRICT-001 to: restrict or suspend one tenant at an explicit effective time, and lift the restriction at an explicit effective time, without deleting retained records. Restrict and lift are two separately catalogued transitions of one tenant restriction state, each with its own operation ID, reason and audit fact, operator-only authority. Wording change; no new row.

**Reverses if.** The second reviewer finds that lift is a distinct outcome that must be its own atomic row (then add BP-TENANT-RESTRICT-LIFT-001 to the subset).

### LB-06-F13

**LB-06-F13: does a school-year/term boundary or holiday fall inside the cutover window?**

Status: **DECIDED, AMENDED by [J-C01](#j-c01)**. Kind: needs-owner-fact. Departs from the packet recommendation: no.

**Decision.** LB-06-F13: choose the observation window by the school's calendar, use the onboarding path for the new period, enable none of the PROMOTE/REPEAT/REENTER/GRADUATE rows, and do not move the technical cutover. The technical production cutover stays Saturday 2026-12-12. The 28-day observation clock (OWNER-OPS-001) and go-live day S3 start at the earliest teaching day on or after 2026-12-14 that is at least the second teaching day of a term and whose next 28 days contain at least 15 teaching days; planning default S3 = on or after 2027-01-11. Learners for the new period enter through the F01 onboarding rows and BP-ENROLMENT-CREATE-001; a class change is withdraw plus enrol. Opening balances, prior-period arrears, prior grades and attendance stay on paper. The single owner fact is the school's term and holiday dates for 2026-12-01 to 2027-04-30, which is already requested under LB-04-FACTS.

**Reverses if.** The school's calendar shows teaching days inside 2026-12-14 to 2027-01-08 (S3 moves earlier, to the first qualifying day); a year-end or term-boundary promotion falls inside the agreement term (enable the progression rows by a reviewed profile revision); or the owner wants the first school staged for real on 2026-12-12.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. Add the rule for the time between T0 and S3: invitations, MFA enrolment, sign-in checks and staff training only, no school data entry; roster onboarding runs on the morning of S3 (or the last non-teaching day) with the owner present.

### LB-06-F16

**LB-06-F16: portal-attendance exception wording (profile switches off the PWA row it rests on)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Record an explicit profile-approved exception to the surface table instead of resting attendance on the PWA-fallback row. Profile wording: for this cohort only, daily attendance capture and commit run in the web portal (online-only, PWA mode off, measured on the named low-end Android phone) as a profile-approved exception to the BP-SURFACE-001 surface table and to ROUTE_CLASSIFICATION '/teacher/attendance = APP'. The exception ends for this cohort when the native app ships to the school, and it does not make the portal the mobile strategy. The ROUTE_CLASSIFICATION entry is annotated in the governed edit.

**Reverses if.** OWNER-UX-001-Q2 is changed to Option N (attendance leaves list A); or the native app ships to the school (the exception ends).

### LB-06-F19

**LB-06-F19: 'payer' and receipts wording the profile cannot back**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** State in the profile and the row text: obligations bind to the learner; the payer is text as written on the settlement; receipts are the school's paper receipts, and the settlement row records the school's paper receipt number as its receipt/reference (unique per tenant, a duplicate is refused). BrightPath generates no receipts and has no payer links in V1.

**Reverses if.** The school needs system-generated receipts or payer links (add a row in a later profile revision); or counsel says a paper receipt does not meet the jurisdiction's duty.

### OWNER-UX-001-Q2

**OWNER-UX-001 q2: does daily attendance run in the portal for this cohort?**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option P. Daily attendance (list A rows 23 to 28) ships in the portal as a profile-approved exception, online-only, measured on the named low-end Android phone and on desktop; the exception is worded as in LB-06-F16 and ends for this cohort when the native app ships to the school. Gate: if the first measurement on the named phone over the constrained profile cannot complete a register commit for a 50-learner class end to end, the attendance rows are withdrawn by narrowing receipt (desktop-only use at the school, or no attendance in BrightPath) rather than shipped unmeasured; once measured, p95 thresholds are frozen from the measurement.

**Reverses if.** Measurement fails the functional gate on the named phone; the school's staff cannot use phones or laptops for attendance (rows withdrawn by narrowing); or the native app ships to the school sooner (the exception ends).

### LB-18

**LB-18: portal offline write queue (replays Bearer-token requests): online-only vs allowlisted records**

Status: **DECIDED, AMENDED by [J-C23](#j-c23)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Online-only. Disable the portal's queued-write path (the generic offline mutation queue that stores request headers and replays them with a provider Bearer token), purge stored queue entries from IndexedDB, set VITE_ENABLE_PWA and VITE_ENABLE_OFFLINE_MODE to false, and retire the stale service worker. Retirement must also unregister any worker already installed in browsers: ship a self-unregistering worker at the old path that clears caches and stays for at least the longest session lifetime plus 30 days, and run the purge routine on load. Replacement with allowlisted operation records is not in V1. On lost connectivity the portal shows an explicit offline state and saves nothing locally; unsaved input on the device is lost and the UI says so. Evidence: a test that no business data is written to IndexedDB or localStorage, no service worker registers, queued entries are purged, and an attendance commit with a lost response retries online with the same intent_id and reconciles to one outcome.

**Reverses if.** A later profile enables an offline-capable portal journey (then replace with allowlisted operation records and a separate review); or the LB-18 evidence cannot be produced (the offline exclusions in F03 stay void and the profile is not approved).

**Judge amendments (these govern where they differ from the text above).**

- **[J-C23](#j-c23)**, Service-worker wording: only the retirement worker. The test reads: a fresh profile registers no service worker, and an old-profile registration is removed within one visit.

### PENDING-BOUND-EDITS

**Governed rebind of PRODUCT_SPEC/SHIPPING_SCOPE posture patches and register rows (K-15)**

Status: **DECIDED, AMENDED by [J-C04](#j-c04), [J-C25](#j-c25)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** One batched, governed rebind, executed once after R1 (target 2026-11-13), followed by R2 (2026-11-20). Contents (exhaustive): (1) the PRODUCT_SPEC and SHIPPING_SCOPE posture patches, updated for these decisions, including the document-control rows (accountable owner named; approval receipt referenced; 'Approved release profile' changes only at R2) and the ladder wording of OWNER-DOC-001-Q3 in sections 2 and 5; (2) new FIRST_SCHOOL_PORTAL_V1 register rows for the 54 list A rows (46 if grades are deferred), every enabled list B row, and the 29 controls, each cell APPLIES or N/A with a receipt reference; (3) row-text amendments: BP-TENANT-PROVISION-001 (standalone), BP-TENANT-RESTRICT-001 (restrict and lift), BP-SESSION-REVOKE-001 (self logout plus revoke-all; no per-device list), BP-ATTENDANCE-CAPTURE-001 and -COMMIT-001 (online-only wording), BP-GRADE-PUBLISH-001 (authorized staff audience by capability), BP-INVOICE-ISSUE-001 (learner-bound obligations; published fee-policy version), BP-ENROLMENT-CREATE-001 (prerequisite definition and the qualification of AC 0470-R04), and the profile's 'absent, not denied' build rule; (4) the new rows BP-LEARNER-ONBOARD-001 and BP-LEARNER-ONBOARD-BATCH-001; (5) [redacted for K14 blindness] (6) the stale section 8.1 MFA bullet; (7) the OWNER-UX-001 option N text, the ROUTE_CLASSIFICATION attendance annotation, and the profile wording fixes F-15, F-16, F-19 and F-20. Readiness check: the phrase 'confers no authority' lands in the 'Draft release profile' row as proposed; the release-authority lane tightens check-release-authority-readiness (gate 41) to that exact document-control row and to the approval receipt and activation lock, not to the owner's name, and changes the gate and the row together at R2. Early exception: if gate 41 blocks the landing chain (LB-13/LB-15) before 2026-11-13, apply the two posture patches alone as a mini-batch; they approve nothing.

**Reverses if.** Gate 41 or the landing chain needs the posture patches earlier (mini-batch above); the second review adds rows or amendments after the batch is built (rebuild before R1, never after); the release-authority lane shows the tightened check cannot be expressed on the document row (then keep the substring and add a structural test).

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. The gate \[41\] and document-control tightening ride T2 (2026-11-18..21), after TRUST-R2.
- **[J-C25](#j-c25)**, Learner batch row: the independent reviewer rules once. The rebind list uses the reviewer's ruling on the batch row (the two onboarding rows, or three).

### LB-06-F08

**LB-06-F08 (K-08): TOTP MFA for operator and administrators (amends OWNER-IDENTITY-001, -INVITE-001)**

Status: **DECIDED, AMENDED by [J-C11](#j-c11)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. Enable BP-IDENTITY-MFA-001 and BP-SESSION-ELEVATE-001 (2 rows, 3 cells) for the MFA population of OWNER-IDENTITY-001, and name in the profile: FACTORS: TOTP only (RFC 6238, provider-owned Supabase Auth MFA); phone/SMS, WebAuthn/passkey, email OTP and any automatic weaker fallback stay disabled. ENROLMENT: mandatory at first sign-in after setup, with two verified TOTP factors on two devices or apps (Supabase issues no recovery codes; a second enrolled factor is its documented recovery path, up to 10 per user); no protected operation until the session is aal2. ASSURANCE: the BFF derives aal2 from the provider session it holds, re-derives it on every refresh and on any factor change, and ends all sessions of a principal whose factor is removed or replaced; missing, stale or ambiguous assurance fails closed. STEP-UP: for operations that issue, widen or revoke authority (grants, invitations, revoke-all for another principal), change factors or the password, or change tenant lifecycle (provision, activate, restrict/lift), a fresh ceremony (current password plus a fresh TOTP challenge) valid 15 minutes (the existing re-authentication window) and bound to that purpose. RECOVERY: (1) the second enrolled factor; (2) otherwise an operator-assisted reset after out-of-band verification (call-back to the number in the signed agreement and, where a second administrator exists, their independent confirmation), performed by the owner through the provider admin surface, revoking all sessions, forcing re-enrolment, notifying the principal and the second administrator, and recorded in the evidence folder until a catalogued operation exists. Password recovery never resets or bypasses the second factor; there is no SMS or email fallback. SUPPORT OWNER: the platform operator (the owner) in school hours per OWNER-OPS-001. EVIDENCE: SEC-AUTH-AC-001 to 003 and BP-IDENTITY-MFA-AC-001, including factor-secret canaries absent from logs, telemetry, queues and URLs. Governed edits: correct the stale PRODUCT_SPEC section 8.1 bullet 1 and retire the BrightPath-owned factor store (BP-BLUEPRINT-0144-R02-AC-001). Enforcement is principal-scoped; if that cannot be proven in time the fallback is tenant-wide require_mfa, never MFA-off.

**Reverses if.** SEC-AUTH-AC-002 shows the BFF cannot mediate enrolment or challenge without exposing a provider token to browser JavaScript; Supabase withdraws or charges for TOTP; staging usability on the target devices shows administrators cannot complete enrolment (the owner may then choose B, only as a written risk acceptance bound by an OWNER-DOC-001 receipt); the operator-assisted reset is needed more than once in the observation window (build the catalogued reset operation in the next profile).

**Judge amendments (these govern where they differ from the text above).**

- **[J-C11](#j-c11)**, Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline. Named by the judge because the MFA ceremonies sit beside the pre-principal set. The identity decider's own assumption is that MFA enrolment, challenge and step-up run after session creation, so they are not PRE_PRINCIPAL operations and are not in the publication baseline. The resolution text governs.

### LB-06-F01

**LB-06-F01 (K-03): how existing learners get in and who runs it (amends OWNER-FILE-001; with LB-06-F09)**

Status: **DECIDED, AMENDED by [J-C25](#j-c25)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Path 1: two new onboarding rows (a single-record row and a bounded batch row of at most 1,500 items with a per-item outcome list, restartable), the school administrator as the only actor, entered by typing or pasting rows in a portal screen; no file reaches the server. Its per-item effect creates or reconciles the learner record and then the membership through BP-ENROLMENT-CREATE-001, whose prerequisite is defined as 'an accepted offer, or an existing learner record of this school whose status permits a membership in the period'. The same prerequisite covers a class change or mistaken enrolment as withdraw then re-enrol. Three constraints: (2) validate then commit - a no-effect validation pass reports duplicates and format errors per item, commit carries the batch intent id and is idempotent and restartable, the unique key is the school learner number and a name-only match never merges; (3) minimum data only - name, school learner number, period, cohort, status, and date of birth or sex only if the LB-08 matrix requires them; no national ID, health, photo, address, guardian, payer, login or notification; (4) nothing historical is imported - no prior attendance, grades, balances or arrears; the school keeps paper for earlier periods and the agreement says so. Operating rule: the roster is never sent to BrightPath by email or messaging; the operator refuses one and points the administrator to the screen. The existing validate/preflight/idempotency/recovery pieces in backend/src/import may be reused; the generic multi-entity importer stays absent from the release. A CSV file upload is the later file variant.

**Reverses if.** The school's roster exceeds 1,500 or its administrators cannot enter data by paste (the CSV variant moves up and needs D3-FILE ingestion plus a scanner decision); counsel bars the minimum data above; the school insists on BrightPath-run entry (that is Path 2 and enables BP-SUPPORT-EXCEPTIONAL-ACCESS-001, which would also reverse LB-06-F09).

**Judge amendments (these govern where they differ from the text above).**

- **[J-C25](#j-c25)**, Learner batch row: the independent reviewer rules once. Brief v2 (due 2026-10-13) carries the composite batch outcome or a third row (55 rows, +13 cells) so the independent reviewer rules once. If the records disagree, PRODUCT_SPEC's atomic-row rule (one independently deniable actor and outcome per row) decides.

### LB-06-F09

**LB-06-F09 (K-09): what the operator may search or write (amends OWNER-OPS-001; with LB-06-F01)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A, answered together with F01 Path 1. The platform operator's audit search covers platform control-plane facts only (tenant provisioning, activation, restriction and lift, invitation, grant and session operations on the administrator path) and never school content; school administrators search their own school's audit facts. BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled (0 rows). The profile and agreement state honestly that BrightPath retains database-level technical ability: they claim no routine access and no product operation for content access, not technical impossibility. Any direct database read during an incident is a break-glass act of the owner, recorded in the incident record (who, why, when, what was read), disclosed to the school as the agreement provides, and worded with counsel (LB-08). Tenant-incident triage otherwise uses control-plane facts, request ids, platform logs and the school administrator's own searches.

**Reverses if.** The LB-33 incident tabletop shows control-plane facts cannot support triage (enable the exceptional-access row in a later profile); counsel requires a governed support-access operation; F01 is changed to Path 2.

### LB-06-F11

**LB-06-F11: BP-SESSION-REVOKE-001 scope without a session list**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Scope BP-SESSION-REVOKE-001 to (a) the caller's current session (logout) and (b) all sessions of one named principal, by an authorized operator or by a school administrator within their school (staff exit and suspected compromise). No per-session or per-device list and no selective revoke; BP-SESSION-LIST-001 stays disabled; a portal-only release has no device registrations. Governed wording change: AC 0154-R01 and the event-poll, push-registration and offline-replay clauses go under case exclusions that re-open when LB-18 or a native surface changes. A user who needs to end their own other sessions does so by changing the password or by recovery, both of which end every other session.

**Reverses if.** Staging usability or an incident shows users must end one specific device, or AUTH-WEB-AC-009 operator tooling needs per-session granularity (then enable BP-SESSION-LIST-001).

### LB-06-ACCOUNT-STATUS

**LB-06 4.8: accept in writing that BP-ACCOUNT-STATUS-001 stays disabled (residual risk)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Accept: BP-ACCOUNT-STATUS-001 stays disabled in release 1, and the residual risk (a still-valid provider credential for a person who has left) is accepted. This is decided under the owner's 2026-10-07 delegation (D7); it becomes the owner's written acceptance only when the owner's OWNER-DOC-001 receipt (an owner-signed commit or PR approval) binds this record's digest together with the LB-06 subset approval, and it is then carried into the profile text and the staff-exit runbook. Conditions: (1) LB-21 proves, on every list A operation, that a principal with no live grant and no live session obtains no authority and no tenant content even though the provider password still works; (2) the staff-exit runbook has three steps: revoke grants, revoke all sessions, and the operator disables the provider account on request within one business day (immediately on suspected compromise); (3) re-open if any list A authority path is found that does not derive from live grants, if a second tenant, guardians or students join, or at the end-of-window review.

**Reverses if.** LB-21 cannot prove condition (1), any grant-independent authority path is found, or an incident involves a departed staff member's surviving credential: enable BP-ACCOUNT-STATUS-001 before activation. The owner declines to bind the record in the subset-approval receipt.

### OWNER-FILE-001

**OWNER-FILE-001: uploads in release 1 and how the roster gets in (queue row 13)**

Status: **DECIDED, AMENDED by [J-C09](#j-c09)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** No private file operations in release 1: no uploads, downloads, attachments or exports, and every BP-FILE-\* row stays disabled and absent from the build. The existing roster enters by LB-06-F01 Path 1 (school administrator, typed or pasted, no file), not by an operator-run batch and not by CSV. Option C (a roster CSV through the D3-FILE lifecycle) is a later profile and starts only when a scanner/malware policy is named (see D3-FILE-FORMATS) and D3-FILE ingestion is finished. 'Evidence' and provenance fields on enabled rows, for example on manual settlement, are typed reference fields and not attachments.

**Reverses if.** The school cannot enter its roster by paste, or counsel or the school require attachments such as proof-of-payment images: open a new profile with D3-FILE ingestion and a named scanner policy. The independent LB-06 review rejects F01 Path 1.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C09](#j-c09)**, Exit return and deletion only through the F12 increment; the AC-008 consequence. Reword to: none at launch; exit return and deletion arrive only through the F12 increment.

### LB-26

**OWNER-TELEMETRY-001 / LB-26: which signals may leave, retention, kill switch, log fields (queue row 15) \[folds LB-26-LOG-FIELDS\]**

Status: **DECIDED, AMENDED by [J-C12](#j-c12), [J-C13](#j-c13)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. Allowed signals: Vercel runtime logs and metrics (platform retention, 1 day on Pro, no drain and no export), and scrubbed backend error reports (BP-CRASH-EVENT-001) only after a seeded-canary test passes in the production artifact (credentials, content, emails, IPs and exception text absent; events carry exception class, stack, route template, release SHA and opaque ids only); otherwise SENTRY_DSN stays unset. Portal: no Sentry, no PostHog, no replay, no LogRocket, Datadog or Bugsnag. VITE_SENTRY_DSN, VITE_POSTHOG_KEY and VITE_ANALYTICS_ENDPOINT are unset in every release environment; telemetry-decision.ts is recorded as DECIDED with permitted \[\] so the CSP drops the provider hosts; the dead and optional initializers are deleted. The web-vitals beacon is removed: no backend endpoint exists for it on the reviewed branches, so it could only transmit to an owner-set URL, and it needs no catalogue entry; performance is measured in staging on the named low-end phone as LB-24 evidence. Request-log fields (LB-26-LOG-FIELDS): keep requestId, method, route template, status code, duration, release SHA and opaque tenantId and userId (identifiers only, never metric labels, never exported, inside the platform's 1-day retention); drop the client IP and the raw error message from the line and log a stable error code or class instead. Kill switch per provider: remove its environment key and redeploy. Retention beyond the platform default follows counsel (LB-08), with a planning ceiling of 30 days for backend error reports; audit facts and BFF session events are database records under the LB-08 schedule, not telemetry.

**Reverses if.** The observation window shows browser-only failures that server evidence cannot explain (then enable portal Sentry without replay or breadcrumbs by a new decision, Option B); counsel requires a longer or shorter log retention or objects to opaque ids in logs (drop them); the scrub proof fails (Sentry stays unset).

**Judge amendments (these govern where they differ from the text above).**

- **[J-C12](#j-c12)**, Client-address measurement: a staging-only echo, not the production log. Production logs omit the client IP, as decided. The forwarding measurement uses the staging-only echo, not the production log.
- **[J-C13](#j-c13)**, One telemetry stance and one provider list for counsel. One stance: the allowed outbound signals are Vercel logs and metrics (1 day, no drain), scrubbed backend Sentry (only after the canary test) and probe and heartbeat results from a synthetic identity (no personal data, route templates only); nothing else.

### LB-06-F17

**LB-06-F17: 'marketing outside the operation set' vs ADR-007 (amends OWNER-ARTIFACT-001)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Reword the packet: only static content pages are outside the product operation set. Marketing has no executable operation in release 1: POST /contact is paused and removed from the release build (LB-08 interim Option A; BP-LEAD-CAPTURE-001 stays disabled) and the web-vitals beacon is removed (LB-26), so no marketing catalogue entry exists. If a later profile enables lead capture, POST /contact becomes a normal catalogue entry then, and if the form is instead kept it must be catalogued before the release guard deploys. 'Static' means no route handler, server action, form post, beacon or API route in the marketing app.

**Reverses if.** LB-08 chooses to keep the contact form (Option B or C) or a later profile adds lead capture: then POST /contact needs its catalogue entry, purpose and retention before it is reachable.

### LB-06-F15

**LB-06-F15: disabled rows 'absent or denied' vs 'absent' (build-time exclusion), BP-RELEASE-AC-001/ADR-007**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Correct the profile wording now, not at the checkpoint: a disabled row's operations are ABSENT from the production artifact, not 'absent or denied'. Absent means: not registered in the router (an unreleased route answers 404 before any guard), not in the artifact's OpenAPI or generated-client publication, not in its discovery projection or portal navigation, not in its executable catalogue. Acceptance: in the deployed artifact the registered route set and the OpenAPI path set equal the release allowlist exactly. The mechanism (a profile-driven release build) is LB-09's and LB-12's to design; the repository inventory gate stays total (A2). The guard still denies compiled-but-not-enabled operations as defence in depth. LANE-RELEASE prices build-time exclusion, which is not in the plan's 25-42 engineer-day NEXT range, by 2026-10-30 so the 2026-11-15 checkpoint decides the dates with a number. If it does not fit, the dates move; it is never downgraded to runtime denial for production, and staging uses the same mechanism because a rehearsal must run what production runs. Stage A (the carrier's first merge, which only contains) is unaffected. LB-09 and LB-12 are told today.

**Reverses if.** Only a new owner decision that adds an ADR-007 amendment permitting compiled-but-denied operations for a stated profile, with compensating controls. Sizing alone moves dates and does not reverse this.

### LB-10-ACCEPT

**ADR-007 acceptance and the receipt record for the LB-10 decisions (G-37; folds LB-06 F-14)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C04](#j-c04)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Use the packet's template. One ratification receipt, R1, covers D10-1..D10-9, the adopted amendments A1-A5 and A7(i), the non-adoption of A6, and LB-06-F15 (and so folds LB-06 F-14): an owner-authored Verified signed commit containing, for each ID, the chosen option, date, exact text and signer, generated by LANE-RELEASE from this record and left unsigned until the owner signs. Decision receipts are distinct from ADR-007 keys: no boot-root or approver key signs them (OWNER-DOC-001 Q2 owner-signed commit; re-issued under the ADR-007 registry once it exists, not before). R1 does not wait for a merge: the signed commit is pushed to a feature/\* branch and its SHA plus the SHA-256 of the receipt file are copied into the first boot-policy PR and the release receipt, which makes it immutable by digest; the merge to dev follows LB-13 (G-06 ruleset, G-08, G-15) and does not gate AC-012. R1 ratifies the emergency-suspend role with the planning default 'none'; naming the backup contact is a one-line addendum receipt by 2026-11-06 (D10-6), required before staging (cutover B-4). A second receipt, R2, accepts ADR-007 (Proposed -&gt; Accepted) after the reviewed ADR edit that incorporates A1-A5, A7, the A2 two-totality text, the F-15 definition of absent, the role matrix, the cooling-off, sunset and validity cap, and the statement that runtime-signed registry entries can only reduce authority, and after an independent review in a separate session (LB-06-K14 option A). R2 does not open the activation lock; that is a separate reviewed source change. Activation receipts follow D10-8. The 2026-11-15 checkpoint stops deciding amendments and prices stage two, A7(i) and F-15 for the dates.

**Reverses if.** If the independent review of the ADR edit finds an amendment unsound, R2 waits and that amendment returns to the owner; R1 stays valid for the others.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read R1 as TRUST-R1 and R2 as TRUST-R2. TRUST-R2 moves from Fri 2026-11-20 to no later than Mon 2026-11-16. The 2026-11-15 checkpoint decides nothing new: it prices stage two, A7(i), F-15 and the notice sender and confirms or moves the dates.
- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. The lock-opening readiness update (scripts/check-release-authority-readiness.mjs) rides T2, after TRUST-R2.

### LB-06-F20

**LB-06-F20: profile says every acknowledged commit is held; OWNER-OPS-001 sets a 24 h recovery point**

Status: **DECIDED, AMENDED by [J-C08](#j-c08), [J-C20](#j-c20)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Reword the profile; do not buy PITR before go-live. Replace the recovery-point sentence of FIRST_SCHOOL_PORTAL_V1 section 6 ('the server holds every acknowledged commit') with: 'Acknowledged commits are durable in the primary database. After a database loss the recovery point is the most recent verified daily backup (target 24 hours, claimed only while the backup heartbeat is green and a real-artifact restore receipt is no older than 35 days); records entered since then are recovered from the school's paper registers and receipt books, which the school keeps for the first four weeks. Unsaved form input on a device is lost with the device or tab.' Record the PITR trigger beside it: buy point-in-time recovery when paper registers stop, or when the first month of real fee receipts exists without a paper copy, whichever comes first. The profile lane makes the edit in the governed batch edit and it is part of what the owner approves under OWNER-DOC-001.

**Reverses if.** PITR is bought (reword to minutes with the add-on's retention); counsel requires a shorter recovery point in the data-processing agreement.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C08](#j-c08)**, RTO and RPO wording in the agreement; paper until PITR is live. In the reworded profile sentence, 'which the school keeps for the first four weeks' reads 'which the school keeps until point-in-time recovery is live'.
- **[J-C20](#j-c20)**, One cost figure set for the owner. PITR (about USD 100 per month plus compute, from S3+28 if paper stops) is inside the J-C20 figure set.

### LB-06-F12

**LB-06-F12: exit terms: data return/deletion have no enabled product operation**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-C03](#j-c03), [J-C09](#j-c09)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Split the exit into two catalogued, audited operations and enable neither at launch. (a) DELETION: a catalogued operator operation in the control plane, tenant-scoped, dry-run first with per-table counts, writing a deletion tombstone to a platform-level ledger that every restore runbook replays before a restored database opens, with backup age-out or purge covered per counsel's matrix; the operator deletes without reading school content, consistent with LB-06-F09 Option A. (b) RETURN: a school-administrator-run export using the existing list-B export rows (BP-EXPORT-GENERATE-001, BP-EXPORT-RETRIEVE-001, BP-FIN-EXPORT-001, and report cards if the school wants them), so the operator still never reads school content, consistent with LB-06-F01 Path 1. BP-TENANT-DELETE-001 and all export rows stay disabled in FIRST_SCHOOL_PORTAL_V1, and the profile text is corrected to say so through the pending-bound-edits route. Both operations are built, reviewed (their LB-06 cells settled), rehearsed on staging with two tenants (deleting A leaves B untouched) and enabled by a profile increment no later than the end of the observation window, 2027-01-09. The agreement promises outcomes only, never product features: return of the school's data in the documented export formats, then deletion after the school confirms receipt, each within periods counsel sets; and if an exit is requested before the operations are enabled, the tenant is restricted (BP-TENANT-RESTRICT-001, enabled) and its data is held restricted under the data-processing agreement until delivery. No ad hoc SQL export or deletion on production, ever.

**Reverses if.** Counsel requires a return or deletion capability at signature (then pull the increment before activation and accept the date cost); the school exits before the operations exist and counsel finds 'held restricted' unacceptable; or LB-06-F09 flips to Option B (operator exceptional access), which would allow an operator-run return.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. The exit-operations deadline moves from 2027-01-09 to S3+28 (planning about 2027-02-08); J-C09 gives the latest date.
- **[J-C03](#j-c03)**, Q-A sunset and manifest validity against the pilot and exit term. The F12 increment is a revision of FIRST_SCHOOL_PORTAL_V1 under the same profile ID, not 'another profile'. It needs its own PROFILE receipt, LB-06 cells and the admission dwell.
- **[J-C09](#j-c09)**, Exit return and deletion only through the F12 increment; the AC-008 consequence. F12 governs the mechanism. The increment (school-administrator export plus operator deletion) is due by S3+28 (planning about 2027-02-08), at the latest 2027-03-01 or before any exit request. If export bytes travel through a storage capability or signed URL, the AC-008 suite (plan: 3-5 engineer-days, low confidence), the G-23 eTag check on the production bucket and D10-4's declared bounds become mandatory first and A1's AC-008 N/A is dropped for that environment; the preferred design returns bounded inline response bodies so the N/A stays valid. Until then the fallback is retain-and-restrict, and the agreement promises outcomes, not features.

#### J-C01

**Technical transitions at T0, every clock from S3**

Affects: [LB-06-F13](#lb-06-f13), [LB-06-F05](#lb-06-f05), [OWNER-COMMERCIAL-001](#owner-commercial-001), [OWNER-OPS-001-JOURNEYS](#owner-ops-001-journeys), [OWNER-OPS-001-TARGETS](#owner-ops-001-targets), [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall), [LB-35](#lb-35), [LB-06-F12](#lb-06-f12), [LB-10-D10-8](#lb-10-d10-8), [LB-10-D10-5](#lb-10-d10-5).

**Resolution (governs).** Split technical transitions from clocks. Technical transitions stay on T0 = Sat 2026-12-12: production baseline ENABLED, first-school cohort STAGED at T0+15 (D10-8), entitlement activated by the operator. Every clock starts at S3, the first qualifying teaching day under the LB-06-F13 rule (planning 2027-01-11): 28-day observation, exit review (planning about 2027-02-08), paper dual-running, the RPO/RTO claim window, the LB-06-F05 derivations (unchanged: agreement end 2027-04-30, entitlement expiry 2027-06-30) and the F12 exit-operations deadline, which moves from 2027-01-09 to S3+28. Between T0 and S3: invitations, MFA enrolment, sign-in checks and staff training only, no school data entry; roster onboarding runs on S3 morning (or the last non-teaching day) with the owner present. Drop the product record's 'stage the cohort the day before S3'. Edit the runbook rows 'T0+1 school day' and 'T0+28 d' to S3 and S3+28; LB-35's 'about five weeks' (Stage A to T0) then stands.

#### J-C02

**ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2**

Affects: [ADR-007-A1](#adr-007-a1), [ADR-007-A2](#adr-007-a2), [ADR-007-A3](#adr-007-a3), [ADR-007-A4](#adr-007-a4), [ADR-007-A5](#adr-007-a5), [ADR-007-A6](#adr-007-a6), [ADR-007-A7](#adr-007-a7), [LB-10-ACCEPT](#lb-10-accept), [LB-06-K11](#lb-06-k11), [LB-05](#lb-05), [OWNER-DOC-001-Q2](#owner-doc-001-q2), [OWNER-ARTIFACT-001](#owner-artifact-001).

**Resolution (governs).** Release-trust governs: A1-A5 and A7(i) are decided now, A6 is not adopted, the ADR text changes only at TRUST-R2, and the 11-15 checkpoint decides nothing new: it prices stage two, A7(i), F-15 and the notice sender and confirms or moves the dates. Rename the receipts PROFILE-R1/PROFILE-R2 (subset approval; post-rebind confirmation) and TRUST-R1/TRUST-R2 (ratification of D10-1..9 and the amendments; ADR-007 Accepted). N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. Word RG-C6 to A7(i) (Bearer denied at stage two, tested in LB-34). Replace the product reversal condition with 'TRUST-R2 not signed by 2026-11-16'. Move TRUST-R2 from 11-20 to no later than Mon 2026-11-16 (see the windows conflict).

#### J-C03

**Q-A sunset and manifest validity against the pilot and exit term**

Affects: [LB-10-D10-1](#lb-10-d10-1), [ADR-007-A5](#adr-007-a5), [LB-06-F05](#lb-06-f05), [OWNER-COMMERCIAL-001](#owner-commercial-001), [LB-06-F12](#lb-06-f12), [LB-10-D10-3](#lb-10-d10-3), [LB-10-D10-8](#lb-10-d10-8).

**Resolution (governs).** Set the Q-A expires_at (and the ADR-007-A5 text) to the entitlement expiry, 2027-06-30; keep the second-tenant and other-profile triggers. Cap cohort-manifest validity at min(90 days, entitlement expiry) rather than the agreement end. State that a revision of FIRST_SCHOOL_PORTAL_V1 under the same profile ID (the F12 operations) is not 'another profile' but needs its own PROFILE receipt, LB-06 cells and the dwell in the D10-1 correction. Put the two successor-manifest receipts (about 2027-03-08 and 2027-06-03) in the release calendar. A forced earlier review belongs in the agreement, not in a date that disables hotfix signing.

#### J-C04

**Signed maintenance route: exactly two owner-attended windows, T1 and T2**

Affects: [G-08](#g-08), [LB-13](#lb-13), [DEPS-PACKET-1](#deps-packet-1), [DEPS-PACKET-2](#deps-packet-2), [DEPS-PACKET-3](#deps-packet-3), [DEPS-PACKET-6](#deps-packet-6), [G-28](#g-28), [G-06](#g-06), [G-07](#g-07), [LB-10-D10-2](#lb-10-d10-2), [LB-10-ACCEPT](#lb-10-accept), [PENDING-BOUND-EDITS](#pending-bound-edits), [OPS-BACKUP-002](#ops-backup-002), [LB-35](#lb-35).

**Resolution (governs).** Exactly two owner-attended windows (each at most 3,600 s, each followed by the same-day main-to-dev reconcile). T1 on 2026-11-04..06, after the ruleset is final (S2 and the governance token by 11-02): everything frozen by 11-02, including the attestation workflow (written against repository variables for the AWS role created by 11-06), the backup and staging-smoke workflows, INV-VERIFY-060 and gate \[61\], the release-authority, D3, auth and portal clauses and gate floors, the CI change, the ledger-anchoring change and the manifest edits. The deps-security protected commits ride T2 by default (legal's measured rehearsal is a mandatory input to LANE-MERGE's local intermediate-state experiment; T1 only if that experiment overturns it); the red-but-closed main-push e2e job in the gap is accepted. T2 on 2026-11-18..21, hard latest 11-24, after TRUST-R2 (moved to no later than 11-16): the lock-opening readiness update, the gate \[41\] and document-control tightening and the leftover deps batch; then reconcile main to dev so the Git-connected staging projects carry it before the 11-25 STAGED transition. No third window before launch: a protected change that misses T2 waits or is re-decided by the owner. Amend runbook A-1 to 'T1 done'. Verified for G-10: origin/main is exactly 1 commit ahead of dev and dev is 0 ahead (99a57b27b vs cc8ea7137), so the empty-tree reconcile ordering holds.

#### J-C05

**Database plan: new projects built from migrations (Option C is the one plan)**

Affects: [OPS-BACKUP-001](#ops-backup-001), [G-18](#g-18), [LB-31](#lb-31), [DEPS-PACKET-5](#deps-packet-5), [OWNER-IDENTITY-001](#owner-identity-001), [ADR-007-A4](#adr-007-a4), [D3-FILE-BACKFILL](#d3-file-backfill).

**Resolution (governs).** Ops wins: Option C is the one plan. Production (like staging) is a new Supabase project built from the repository migrations replayed to ledger head 20260726140338 and then the queue, quarantine before any schema, no dump data in any hosted project. Identity's legacy-account retirement, DEPS-PACKET-5's ban and account query, and the role-ambiguity query become 'N/A by construction' receipts that apply only if the contingency fires (see the OPS-BACKUP-001 correction); ADR-007-A4's Edge N/A cites the empty inventory of the new projects; the D3-FILE legacy-row count is zero by construction. Reword G-18 so the contingency is the only resume carve-out. If replaying the migrations does not reproduce the applied schema in the local rehearsal, the only permitted alternative is a schema-only extract with ACLs stripped and the ledger rows verified, never data. The missing part (allowlist contents and provisioning defaults) is listed under missing.

#### J-C06

**Supabase and Vercel project calendar; one region, chosen once**

Affects: [G-18](#g-18), [LB-28](#lb-28), [OPS-STAGING-001](#ops-staging-001), [LB-08-SUBPROCESSORS](#lb-08-subprocessors), [LB-08](#lb-08), [DEPS-PACKET-5](#deps-packet-5), [LB-10-D10-4](#lb-10-d10-4), [OPS-BACKUP-001](#ops-backup-001), [LB-31](#lb-31).

**Resolution (governs).** The ops calendar governs: staging project 11-16, production project 11-23 (created, quarantined, left empty), production queue 12-05..09 after the staging receipts, `supabase link` at the creation of each project. Record G-18 as an owner-delegated amendment of D3.3's literal text (project creation earlier than the stage; stage dates unchanged) in TRUST-R1/PROFILE-R1. One region, chosen once by 11-14 from counsel's draft transfer analysis, default eu-west-2 with Vercel lhr1 (verified: Supabase lists 17 specific regions and none in Africa); if counsel's final matrix rejects it, recreate the still-empty production project and nothing else moves. D10-4's latency premise uses the chosen region. The 12-04 deadline guards only the abandoned old project; the contingency decision point moves to 2026-11-27.

#### J-C07

**Naming dates: country by 2026-10-16, school identity by 2026-10-23**

Affects: [LB-04-FACTS](#lb-04-facts), [LB-08](#lb-08), [LB-07](#lb-07), [OWNER-COMMERCIAL-001](#owner-commercial-001).

**Resolution (governs).** Two facts, two dates: the school's country by Fri 2026-10-16 (counsel RFQ and region analysis) and its full identity (legal name, principal) by Fri 2026-10-23 (engagement letter; LB-07 questionnaire within one working day). The term sheet goes to counsel with the RFQ on 10-16, not 10-30. If the country is not known by 10-16 or counsel is not engaged by 10-24, move the cutover to the first non-school Saturday at least 8 days after the agreement signature (legal's rule); each week of slip moves 12-12 by about a week.

#### J-C08

**RTO and RPO wording in the agreement; paper until PITR is live**

Affects: [OWNER-COMMERCIAL-001](#owner-commercial-001), [OWNER-OPS-001-TARGETS](#owner-ops-001-targets), [LB-06-F20](#lb-06-f20), [LB-08](#lb-08).

**Resolution (governs).** The agreement states RTO/RPO only as targets that apply from the date the evidence exists and only while the heartbeat is green, a restore receipt is at most 35 days old and the school keeps paper registers and receipt books; it is not signed before the first production restore receipt exists, otherwise the figures are omitted. Decide now: paper is required until PITR is live, and the owner buys PITR at S3+28 (planning about USD 100 per month plus a compute add-on, budgeted) if the school wants to stop paper.

#### J-C09

**Exit return and deletion only through the F12 increment; the AC-008 consequence**

Affects: [LB-06-F12](#lb-06-f12), [OWNER-EXPORT-001](#owner-export-001), [OWNER-FILE-001](#owner-file-001), [ADR-007-A1](#adr-007-a1), [LB-10-D10-4](#lb-10-d10-4), [G-23](#g-23).

**Resolution (governs).** F12 governs the mechanism; reword OWNER-EXPORT-001 and OWNER-FILE-001 to 'none at launch; exit return and deletion arrive only through the F12 increment'. The increment is a revision of FIRST_SCHOOL_PORTAL_V1 under the same profile ID with its own LB-06 cells, PROFILE receipt and admission dwell, due by S3+28 (planning 2027-02-08), at the latest 2027-03-01 or before any exit request. Design rule: if export bytes travel through a storage capability or signed URL, the AC-008 suite (plan: 3-5 engineer-days, low confidence), the G-23 eTag check on the production bucket and D10-4's declared byte and time bounds become mandatory first and A1's AC-008 N/A is dropped for that environment; the preferred design returns bounded inline response bodies so the N/A stays valid. Until then the fallback is retain-and-restrict (BP-TENANT-RESTRICT-001) and the agreement promises outcomes, not features.

#### J-C10

**Account lockout: BFF-native only in V1; no provider hook by default**

Affects: [G-25](#g-25), [ADR-007-A1](#adr-007-a1), [LB-10-D10-9](#lb-10-d10-9), [OWNER-IDENTITY-001](#owner-identity-001).

**Resolution (governs).** V1 ships the BFF-native lockout only (a failure counts only on a provider 400/401/403, account-keyed, temporary, identity-opaque, never blocks recovery or a valid session). The hook is configured in no environment unless, by the 11-15 checkpoint, LB-09 has admitted it as its own catalogued secret-attested operation with forged, replayed and wrong-project callback evidence and A1's AC-009 N/A is dropped for that environment (then it is priced with the rest). Default: no hook, and the owner countersigns one residual-risk line in the first receipt (direct provider password guessing bypasses the lockout), with these compensating controls: HIBP on, TOTP for privileged accounts, per-identifier BFF throttle, Supabase per-IP limits, Bearer denied at stage two (A7(i)). GET /security/settings reports 'bff' coverage only.

#### J-C11

**Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline**

Affects: [LB-10-D10-9](#lb-10-d10-9), [ADR-007-A6](#adr-007-a6), [OWNER-IDENTITY-001](#owner-identity-001), [OWNER-INVITE-001](#owner-invite-001), [AUTH-CEREMONY-LIFETIMES](#auth-ceremony-lifetimes), [LB-05](#lb-05), [LB-06-F08](#lb-06-f08).

**Resolution (governs).** Decide now: create a PRE_PRINCIPAL authentication class inside PUBLICATION scope for exactly these operations (recovery request/complete, setup complete, invitation preview/accept) plus sign-in, refresh, revoke and version check, admitted in the cohort-free baseline. Restate the baseline constraint as: no caller-supplied tenant, school, grant or account identifier selects anything; the tenant or grant effect derives only from the server-held single-use token (keyed hash bound to email, tenant, school and grant); responses are opaque; per-identifier plus coarse per-address budgets apply; no list or search. LB-05 names this set at the 10-24 row freeze and LB-06 classifies each operation. A6 (2-4 engineer-days, schema change, AC-004 tests) is the fallback only if the LB-06 reviewer rejects the class; recommend the class first because A6 costs dates.

#### J-C12

**Client-address measurement: a staging-only echo, not the production log**

Affects: [LB-26](#lb-26), [D3-SESSION-FORWARDING](#d3-session-forwarding), [D3-SESSION-NAT-BUDGETS](#d3-session-nat-budgets).

**Resolution (governs).** Production logs omit the client IP as LB-26 decides. The forwarding measurement uses a staging-only echo (an environment-gated route or log field that exists only in the staging projects) that records the observed address and the single Cookie and Origin header for the owner's two networks; it is absent from the production artifact (F-15 absence). Abuse response uses the platform firewall's own source view, not application logs. Until the measurement is recorded no control may depend on the client address (as the ops record already says).

#### J-C13

**One telemetry stance and one provider list for counsel**

Affects: [LB-26](#lb-26), [OPS-ALERTING-001](#ops-alerting-001), [OPS-BACKUP-002](#ops-backup-002), [LB-29](#lb-29), [LB-10-D10-2](#lb-10-d10-2), [LB-08-SUBPROCESSORS](#lb-08-subprocessors), [LB-08-RIGHTS-INCIDENT](#lb-08-rights-incident).

**Resolution (governs).** One stance: allowed outbound signals are Vercel logs and metrics (1 day, no drain), scrubbed backend Sentry (only after the canary test), and probe and heartbeat results from a synthetic identity (no personal data, route templates only); nothing else. Counsel's brief lists every provider on any path (Vercel, Supabase, Resend, GitHub, Sentry, Google while Gmail is the mailbox, Cloudflare, AWS, Checkly, Pushover, the heartbeat service) with what each can see (nothing personal by design for AWS, Checkly, Pushover) and the United States locations (owner's Mac, operator access). Incident scoping relies on database audit facts (authorization denials; session, grant and tenant-lifecycle events with opaque ids) whose retention counsel sets; the breach tabletop must show scoping from those records alone.

#### J-C14

**One MFA rule for every trust-path account**

Affects: [LB-10-D10-2](#lb-10-d10-2), [LB-10-D10-7](#lb-10-d10-7), [OPS-KEYS-001-CUSTODY](#ops-keys-001-custody), [LB-29](#lb-29), [LB-01-COPY](#lb-01-copy).

**Resolution (governs).** One list, the union: GitHub, Vercel, AWS, Supabase, Cloudflare (registrar, DNS, email routing), Resend, Checkly, the owner's email account and the password manager. Each needs a hardware security key or passkey as a sufficient login factor; TOTP is only an additional recovery factor with sealed codes, never the sole factor. Add two FIDO2 account keys plus spares to the purchase list if missing. LB-01-COPY: read the keychain item in Keychain Access or a plain Terminal outside any agent session, hand-write it, clear scrollback; the second ciphertext copy and the paper never travel or are stored together.

#### J-C15

**Backup contact: named by 2026-11-06, one stop-only credential**

Affects: [LB-10-D10-6](#lb-10-d10-6), [OPS-ALERTING-001](#ops-alerting-001), [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall), [OPS-ROLLBACK-001](#ops-rollback-001).

**Resolution (governs).** 2026-11-06 governs. The contact may hold exactly one credential, the stop-only emergency-suspend token (no promotion right, no Vercel, GitHub or Supabase role); amend OPS-ALERTING-001, OPS-ROLLBACK-001 and the cutover and readiness texts to say so. If nobody is named by 11-06 the addendum records 'none' and there is no go-live during a planned owner absence.

#### J-C16

**Edge: none deployed; N/A with an empty-inventory receipt**

Affects: [OWNER-ARTIFACT-001](#owner-artifact-001), [LB-31](#lb-31), [ADR-007-A4](#adr-007-a4).

**Resolution (governs).** Edge is N/A in the artifact manifest, with the receipt being the empty function list of each new project plus a negative probe of the 67 source names. The artifact set lists 'Edge: none deployed'. The 67 source entrypoints stay behind release-contained-serve in source.

#### J-C17

**Staging: S-day, stage-complete, one seed, freezes**

Affects: [LB-31](#lb-31), [OPS-STAGING-001](#ops-staging-001), [LB-10-D10-3](#lb-10-d10-3), [LB-10-D10-7](#lb-10-d10-7), [LB-34-SCANS](#lb-34-scans), [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall), [DEPS-PACKET-6](#deps-packet-6), [LB-06-F07](#lb-06-f07).

**Resolution (governs).** S-day = 2026-11-28 (staging baseline ENABLED, cohort STAGED, the stage opens); stage-complete = 2026-12-07 (all receipts, go/no-go that Monday). One seed, a superset: tenants A and B (group root plus two sibling leaves each, both in the staged cohort), tenant S (standalone, root is the leaf, in the cohort: the production shape) and tenant X (outside the cohort). Freezes: features and dependency bumps frozen 2026-11-20; from 11-25 only P0/P1 fixes, each restarting the 7-day canary and the same-tree receipts; the ops C-8 merge freeze 12-10 to T0+24h is unchanged and the D10-8 transitions are the scheduled exceptions inside it.

#### J-C18

**Evidence identity is the git tree hash plus the catalogue digest**

Affects: [LB-34-SCANS](#lb-34-scans), [LB-10-D10-3](#lb-10-d10-3), [LB-10-D10-8](#lb-10-d10-8), [OWNER-ARTIFACT-001](#owner-artifact-001).

**Resolution (governs).** Evidence identity is the git tree hash plus the catalogue digest; each environment records its own commit. Production receipts require `git rev-parse <staged>^{tree}` to equal `<main merge>^{tree}`, checked before the TRUST activation receipt. LB-34 pass-2 and post-merge-scan receipts are bound to that tree, not to a SHA.

#### J-C19

**DAST must carry the staging bypass and prove coverage**

Affects: [LB-34-SCANS](#lb-34-scans), [OPS-STAGING-001](#ops-staging-001).

**Resolution (governs).** The DAST workflows carry the protection-bypass header from the owner-approved, origin-pinned 'staging' GitHub environment, like the smoke job. Every scan receipt must prove coverage (application routes and /api JSON actually exercised, request counts per route class); a scan that only saw the login wall is recorded as NOT RUN. The workstation-run authz/IDOR suite uses the same bypass.

#### J-C20

**One cost figure set for the owner**

Affects: [LB-28](#lb-28), [OWNER-PROVIDER-001](#owner-provider-001), [LB-10-D10-2](#lb-10-d10-2), [G-16](#g-16), [OPS-ALERTING-001](#ops-alerting-001), [LB-29](#lb-29), [OWNER-UX-001-Q1](#owner-ux-001-q1), [OWNER-OPS-001-TARGETS](#owner-ops-001-targets), [LB-06-F20](#lb-06-f20).

**Resolution (governs).** Tell the owner one figure set (vendor prices to be verified at purchase): fixed run-rate about USD 100 per month (Vercel 20, Supabase 35, Checkly about 24, Resend 20, KMS about 2) plus usage-based GitHub Actions and Vercel overage (alerts at 40 each, not hard caps); one-offs about USD 275-375 for five tokens (55-75 more per extra token or sixth emergency-suspend token), up to 150 for the Android phone, about 5 Pushover, about 11 per year for the domain, Checkly possibly billed annually (about 288 upfront); PITR about 100 per month plus compute from S3+28 if paper stops; counsel fees are unquoted and likely the largest item.

#### J-C21

**Privacy-rights screen cells carved out of PROFILE-R1**

Affects: [LB-06-K11](#lb-06-k11), [LB-08-RIGHTS-INCIDENT](#lb-08-rights-incident), [LB-08](#lb-08), [LB-05](#lb-05).

**Resolution (governs).** Carve the two cells out of PROFILE-R1 into an addendum receipt signed after counsel's draft matrix (11-13) and before PROFILE-R2 (11-20), or move PROFILE-R1's latest date to 11-16 if the owner prefers one signature. Until then the cells stay PENDING and block activation; the manual-rights branch remains a planning assumption, not a legal conclusion.

#### J-C22

**Login throttle and account lockout defined once**

Affects: [D3-SESSION-NAT-BUDGETS](#d3-session-nat-budgets), [G-25](#g-25), [AUTH-CEREMONY-LIFETIMES](#auth-ceremony-lifetimes), [OPS-KEYS-001](#ops-keys-001).

**Resolution (governs).** Define once: the route budget is stateless throttling that returns 429 and keeps no account state; the lockout is account state from the tenant policy with automatic unlock; the stricter applies and the UI shows one message. Give the ceremony routes the same per-identifier plus coarse per-address configuration, sized by LB-34's invitation-wave test (three waves, up to 60 acceptances behind one NAT). The A05 canary (every 5 minutes, 3 logins per 15 minutes) stays inside the budget.

#### J-C23

**Service-worker wording: only the retirement worker**

Affects: [OWNER-UX-001-Q1](#owner-ux-001-q1), [LB-18](#lb-18).

**Resolution (governs).** Reword to: no caching or intercepting service worker; the retirement worker is the single permitted script, caches nothing and unregisters itself. The test is: a fresh profile registers none, and an old-profile registration is removed within one visit.

#### J-C24

**Abort criterion X3: stop the cohort manifest, not a journey**

Affects: [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall), [LB-10-D10-6](#lb-10-d10-6).

**Resolution (governs).** X3 action becomes: STAGED to DISABLED on the cohort manifest (emergency-suspend or emergency-disable key), school to paper, then stage the pre-admitted read-only fallback manifest by approver signature if read access is wanted. Amend OPERATIONAL_READINESS section 6.2 and the cutover abort table, and rehearse it in staging (cutover 9.7).

#### J-C25

**Learner batch row: the independent reviewer rules once**

Affects: [LB-06-F01](#lb-06-f01), [LB-05](#lb-05), [PENDING-BOUND-EDITS](#pending-bound-edits), [LB-06-F02](#lb-06-f02).

**Resolution (governs).** Brief v2 (due 10-13) carries the composite batch outcome or a third row (55 rows, +13 cells) so the independent reviewer rules once; the 10-24 row freeze and the rebind list use that ruling. If the records disagree, PRODUCT_SPEC's atomic-row rule (one independently deniable actor and outcome per row) decides.

#### J-U01

**Public privacy and terms pages: strip to a placeholder no later than Stage A**

Affects: [LB-08-PUBLIC-TEXT](#lb-08-public-text).

**Corrected decision (operative).** Keep option A (counsel rewrites), but strip both page bodies to a non-legal 'This page is being updated; contact &lt;listed address&gt;' placeholder in the same marketing PR that pauses the contact form (LB-08-INTERIM), landing no later than Stage A (2026-11-09). This removes claims; it does not draft legal text. If the owner wants it sooner, ship it as a hotfix/\* PR once Actions work (10-15). Counsel's interim notice replaces the placeholder, and the rewritten pages follow the matrix.

#### J-U02

**Old production project: deletion only on an explicit owner line; no resume contingency**

Affects: [OPS-BACKUP-001](#ops-backup-001).

**Corrected decision (operative).** Keep Option C. Delete the old project only after (a) both encrypted copies of the 2026-09-11 dump are verified, (b) the new production project has its first real-artifact restore receipt, and (c) the owner signs one explicit line that the old project holds no real school data; silence means keep it paused. Drop the resume contingency. If the owner affirms that real data exists after 2026-09-11, run a separately decided, owner-attended resume with Edge deletion, legacy-account ban, quarantine and the G-22 inventory in one session, decided by 2026-11-27.

#### J-U03

**Single-signer control 2 becomes an admission dwell**

Affects: [LB-10-D10-1](#lb-10-d10-1).

**Corrected decision (operative).** Redefine control 2 (and the A5 text) as a dwell of at least 24 hours between admission (the admission receipt timestamp) and the first selectable transition, for any manifest that adds an operation relative to its predecessor: DISABLED to STAGED for cohort manifests, STAGED to ENABLED for baselines. Same-set re-binds to a new commit stay exempt (still attested, receipted and noticed). Schedule it: admit the baseline by 12-09 for the 12-10 STAGED step and the cohort manifest by 12-11 for T0+15 on 12-12; plan the F12 increment's day the same way.

