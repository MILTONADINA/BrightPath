# FIRST_SCHOOL_PORTAL_V1 — subset review brief v2 (census LB-06, blind review K14)

> **Preparation only.** This brief prepares the second, blind semantic review that
> LB-06-K14 requires ([decision](../owner-decisions/OWNER_DECISIONS_2026-10-07.md#lb-06-k14)).
> It records no verdict, settles no cell and approves nothing. A separate session
> runs the review on the inputs in section 5 only.

Brief v2 replaces [SUBSET_REVIEW.md](FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md) (v1) for the K14 review. Changes from v1:

- Subject: 54 list A rows (55 if the reviewer splits the learner batch, J-C25), the enabled or conditional list B rows in section 4, and 29 control prerequisites (v1's 27 plus 2 from LB-06-F02). Reading W is decided.
- Digests re-bound to the current tree (179e3ebdb). v1's digests are for e75af030d and no longer match. Regenerated counts are unchanged: 72, 288 and 311.
- Spec line references moved: CONTROL_PREREQUISITE rule line 724, dependent-row rule line 1771, BP-DONE-AC-001 line 1853.
- v1's sentence reporting an earlier review's cell count is removed; v1 is not an input.
- v1's list B appendix is replaced by the disabled rule in section 4.

## 1. What the review decides

Under D6 ([record](../DELIVERY_PLAN.md#recorded-owner-direction-d3-and-d6)) the controlled release needs an independently reviewed, owner-approved semantic disposition of every requirement row its profile enables and every `PENDING` applicability cell that blocks them (`PRODUCT_SPEC.md` `BP-DONE-AC-001`, line 1853). Reading W is decided ([OWNER_DECISIONS](../owner-decisions/OWNER_DECISIONS_2026-10-07.md#owner-doc-001-q4)): the subject is the enabled rows plus the referenced control prerequisites. Support: a CONTROL_PREREQUISITE "must be satisfied by dependent rows" (line 724); "Any missing/duplicate/stale row or `PENDING` cell blocks the affected requirement" (line 1771); `BP-DONE-AC-001` keeps out of the release claim any requirement whose chain has a `PENDING` or owner-gated link (line 1853).

The reviewer must not be the preparer and must not read the first record (section 5). The reviewer proposes verdicts and cell values only; it writes no receipt.

## 2. Subject counts (register cells at 179e3ebdb, before review)

| Part | Rows | Register `PENDING` cells |
| --- | --- | --- |
| List A (v1 rows) | 46 | 72 (AC-005 43, AC-006 25, AC-008 2, AC-009 2) |
| Added list A rows with register cells (3.4, 3.6, 3.8, 3.25) | 6 | 30 (PAYMENT-REVERSAL 1, MFA 2, ELEVATE 1, CRASH-EVENT 2, FEE-DRAFT 12, FEE-PUBLISH 12) |
| Added list A rows with no register cells | 2 | not in register; the review creates the cells (ONBOARD, ONBOARD-BATCH) |
| Conditional grade rows (3.22) | 2 | 4 (MODERATE 2, APPEAL 2) |
| Controls C1 to C4 | 27 | 216 |
| Controls added by LB-06-F02 | 2 | 24 (BFF-0381 12, LEGACY-CREDENTIAL 12) |
| Controls C5 | 0 | 23 excluded: no file or export row is enabled |

Known total: 72 + 30 + 4 + 216 + 24 = 346, plus the two onboarding rows. The narrow reading would stop at list A (72). C6 (BP-PILOT-OUTCOME-001) is not referenced. If the academic policy is not supplied (3.22), the eight grade rows leave the subject; the reviewer recomputes the counts from the register.

## 3. Decided amendments folded into this subject

Each entry gives the governing anchor in [OWNER_DECISIONS_2026-10-07.md](../owner-decisions/OWNER_DECISIONS_2026-10-07.md), then the rows it adds (+), removes (-) or re-scopes (~). Where a judge amendment (J-*) is listed, its resolution governs over the entry text.

- **3.1 LB-06-F01** (#lb-06-f01; #j-c25). Path 1: + BP-LEARNER-ONBOARD-001 (single record) and + BP-LEARNER-ONBOARD-BATCH-001 (bounded batch, at most 1,500 items, per-item outcome list, restartable). The school administrator is the only actor, typed or pasted, with no file. The per-item effect creates or reconciles the learner and then the membership through BP-ENROLMENT-CREATE-001 (composite outcome). Validate, then commit; the school learner number is the unique key; a name-only match never merges; minimum data only; nothing historical is imported. ~ BP-ENROLMENT-CREATE-001 prerequisite (PENDING-BOUND-EDITS item 3). Subject default: the composite outcome (54 rows). The reviewer rules once: keep the composite, or split enrolment into a third batch row (55 rows, +13 cells).
- **3.2 LB-06-F02** (#lb-06-f02; #j-c25). W. + BP-BLUEPRINT-0381-BFF-001 and + BP-LEGACY-CREDENTIAL-RETIREMENT-001 as controls. Receipts as in OWNER-DOC-001-Q2, one per receipt group, issued after K14.
- **3.3 LB-06-F03** (#lb-06-f03). Strict reading: a `PARTIAL` or `MISFIT` acceptance ID keeps its row out of the release claim until each exclusion has a receipt. Removals stand only for IDs that both independent records classify `PARTIAL` or `MISFIT`; where they differ the clause stays attached. The eight safety clauses 0185-R01, 0317-R01, 0317-R02, 0317-R03, 0154-R01, 0104-R01, 0104-R02 and 0123-R01 stay in their rows as absence tests. Offline and native exclusions stay void until LB-18 and RG-C6 are evidenced. **Open conflict:** LB-06-F11 (3.11) also moves AC 0154-R01 to case exclusions. The record does not resolve it. The reviewer proposes; the owner decides.
- **3.4 LB-06-F04** (#lb-06-f04). + BP-PAYMENT-REVERSAL-001 to list A: a governed reversal of a mis-recorded payment, or one later returned or charged back; approved by a finance approver who is not the preparer.
- **3.5 LB-06-F05** (#lb-06-f05; #j-c01, #j-c03). No row change. Agreement end 2027-04-30; entitlement expiry 2027-06-30; no suspend or cancel row. Cohort manifest validity is the lesser of 90 days and the entitlement expiry.
- **3.6 LB-06-F06** (#lb-06-f06). + BP-FEE-POLICY-DRAFT-001 and + BP-FEE-POLICY-PUBLISH-001 to list A. BP-FEE-ITEM-001 is unchanged. ~ BP-INVOICE-ISSUE-001 issues only from a published fee-policy version. The finance preparer drafts; a different finance approver publishes.
- **3.7 LB-06-F07** (#lb-06-f07; #j-c17). No row change. ~ BP-TENANT-PROVISION-001 text: "one tenant root organization that is itself the leaf, with one school profile".
- **3.8 LB-06-F08** (#lb-06-f08; #j-c11). + BP-IDENTITY-MFA-001 and + BP-SESSION-ELEVATE-001 to list A: TOTP only; step-up for authority, factor and tenant-lifecycle operations; principal-scoped enforcement. ~ stale PRODUCT_SPEC section 8.1 bullet 1 (PENDING-BOUND-EDITS item 6).
- **3.9 LB-06-F09** (#lb-06-f09). No row added. BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled (0 rows). The operator's audit search covers control-plane facts only. LB-21 must prove the operator is denied every school-content operation.
- **3.10 LB-06-F10** (#lb-06-f10). ~ BP-TENANT-RESTRICT-001 becomes restrict and lift: two separately catalogued transitions of one restriction state. No new row. BP-TENANT-RESTRICT-LIFT-001 is added only if the reviewer rules lift a distinct outcome.
- **3.11 LB-06-F11** (#lb-06-f11). ~ BP-SESSION-REVOKE-001 scope: (a) the caller's current session; (b) all sessions of one named principal. No per-session list; BP-SESSION-LIST-001 stays disabled. AC 0154-R01 and the event-poll, push-registration and offline-replay clauses go under case exclusions (see 3.3).
- **3.12 LB-06-F12** (#lb-06-f12; #j-c01, #j-c03, #j-c09). No row at launch. BP-TENANT-DELETE-001 and all export rows stay disabled. Exit operations arrive by a later revision of this profile ID with its own cells, PROFILE receipt and dwell; that revision is not in this subject.
- **3.13 LB-06-F13** (#lb-06-f13; #j-c01). No row change. None of the PROMOTE, REPEAT, REENTER or GRADUATE rows is enabled. Clocks start at S3.
- **3.14 LB-06-F14**: no decision heading exists in the decisions file. It is named only as "folds LB-06 F-14" in #lb-10-accept. No subject effect is assumed. **Open question** for the owner.
- **3.15 LB-06-F15** (#lb-06-f15). No row change. A disabled row's operations are ABSENT from the production artifact (not registered, not in OpenAPI, not in navigation or catalogue), not "absent or denied". The guard still denies compiled-but-disabled operations.
- **3.16 LB-06-F16** (#lb-06-f16; #owner-ux-001-q2). Daily attendance (list A rows 23 to 28) runs in the portal as a profile-approved exception: online-only, measured on the named low-end Android phone and on desktop. It ends for this cohort when the native app ships to the school.
- **3.17 LB-06-F17** (#lb-06-f17). No marketing operation in release 1. POST /contact is paused and removed from the release build (LB-08 interim Option A); BP-LEAD-CAPTURE-001 stays disabled; the web-vitals beacon is removed (LB-26).
- **3.18 LB-06-F19** (#lb-06-f19). Wording only. Obligations bind the learner; the payer is as written on the settlement; receipts are the school's paper receipts.
- **3.19 LB-06-F20** (#lb-06-f20; #j-c08). Wording only. The recovery point is the most recent verified daily backup (target 24 h); paper registers cover the first four weeks; the PITR trigger is recorded.
- **3.20 LB-06-ACCOUNT-STATUS** (#lb-06-account-status). BP-ACCOUNT-STATUS-001 stays disabled. The residual risk is a proposal until the OWNER-DOC-001 receipt; its conditions (1) to (3) apply.
- **3.21 LB-06-K11** (#lb-06-k11; #j-c02, #j-c21). K11 decides approval of receipt groups RG-A1, RG-A2 and RG-C1 to RG-C6, each signed by receipt; RG-C7 and RG-B1 are for their conditional branches; RG-C8 is not issued. RG-C6 (native controls): N/A, with Bearer reachability closed by ADR-007-A7(i) (Bearer denied at stage two, tested in LB-34). N/A receipts signed in PROFILE-R1 take effect only after TRUST-R2. The two BP-PRIVACY-RIGHTS-001 screen cells (AC-008, AC-009) take the planning branch "rights requests are handled manually through the school" under RG-C3. That is a planning assumption, not a legal conclusion. The cells stay `PENDING` and block activation until the addendum receipt (#j-c21).
- **3.22 LB-05** (#lb-05; #j-c02, #j-c11, #j-c21, #j-c25). Operation set: the 46 list A rows, + BP-PAYMENT-REVERSAL-001, + BP-FEE-POLICY-DRAFT-001, + BP-FEE-POLICY-PUBLISH-001, + BP-LEARNER-ONBOARD-001, + BP-LEARNER-ONBOARD-BATCH-001, + BP-IDENTITY-MFA-001, + BP-SESSION-ELEVATE-001 and + BP-CRASH-EVENT-001: 54 rows. Conditional on the school's written policy: BP-GRADE-MODERATE-001 and BP-GRADE-APPEAL-001. The eight grade rows (BP-ASSESSMENT-POLICY-001 and BP-ASSESSMENT-DEFINE, -GRADE-DRAFT, -GRADE-SUBMIT, -GRADE-APPROVE, -GRADE-PUBLISH, -GRADE-CORRECT, -GRADE-WITHDRAW) leave the list if the academic policy is not supplied by 2026-11-06 ("then 46 rows"). Limits: 1 tenant and school, 1,500 enrolments, 150 staff, pages of at most 100 rows, 1 currency, no uploads or exports.
- **3.23 OWNER-DOC-001-Q4** (#owner-doc-001-q4). Option W. Group C5 gets no rows; C6 is not referenced.
- **3.24 PENDING-BOUND-EDITS** (#pending-bound-edits; #j-c04, #j-c25). The governed rebind carries the row-text amendments and new rows in 3.1 to 3.22. Its item (5), the removal, is governed by 3.3 and not by any count in that entry.
- **3.25 LB-26** (#lb-26; #j-c12, #j-c13). BP-CRASH-EVENT-001 is enabled as scrubbed backend error reports, only after a seeded-canary test. Allowed signals: Vercel logs and metrics, scrubbed backend error reports, and synthetic probe and heartbeat results. Production logs omit the client IP. Control BP-CRASH-DIAGNOSTICS-001 stays in the subject (C2).
- **3.26 LB-18 and OWNER-FILE-001** (#lb-18; #owner-file-001; #j-c23). No offline or queued journey; only the retirement worker. No BP-FILE-* row is enabled, so C5 is not in the subject.
- **3.27 Judge amendments with no row change** (each applies as cited): J-C01 (#j-c01) technical transitions at T0, clocks from S3. J-C02 (#j-c02) receipts PROFILE-R1/R2 and TRUST-R1/R2; A1 to A5 and A7(i) decided, A6 not adopted. J-C03 (#j-c03) Q-A expiry 2027-06-30; cohort-manifest cap. J-C04 (#j-c04) two owner windows, T1 and T2. J-C05 (#j-c05) migrations-built projects; the legacy-credential receipt is "N/A by construction", applying only if the contingency fires. J-C06 (#j-c06) one region, default eu-west-2. J-C07 (#j-c07) naming dates. J-C08 (#j-c08) RTO/RPO wording; paper until PITR. J-C09 (#j-c09) exit only via the F12 increment; a signed-URL export makes AC-008 mandatory first. J-C10 (#j-c10) BFF-native lockout only; no provider hook, so AC-009 stays N/A. J-C12 (#j-c12) staging-only echo for client-address measurement. J-C13 (#j-c13) one telemetry stance and provider list. J-C14 (#j-c14) one MFA rule for trust-path accounts. J-C15 (#j-c15) backup contact with one stop-only credential. J-C16 (#j-c16) Edge none deployed; N/A receipt. J-C17 (#j-c17) staging seed: tenants A, B, S and X. J-C18 (#j-c18) evidence identity is the git tree hash plus the catalogue digest. J-C19 (#j-c19) DAST carries the staging bypass. J-C20 (#j-c20) one cost figure set. J-C21 (#j-c21) privacy-rights screen cells move to an addendum receipt. J-C22 (#j-c22) login throttle and lockout defined once. J-C23 (#j-c23) retirement worker only. J-C24 (#j-c24) abort X3 stops the cohort manifest. J-U01 (#j-u01) public pages reduced to a placeholder by Stage A. J-U02 (#j-u02) old project deleted only on an owner line. J-U03 (#j-u03) 24-hour admission dwell for manifests that add an operation.

## 4. Rows and controls in the subject

List A, 46 rows (`n. requirement (acceptance IDs) | PENDING global cells`). The reviewer confirms or disputes each inherited `APPLIES` cell for this profile.

1. BP-TENANT-PROVISION-001 (8) | AC-005, AC-006 — 2. BP-TENANT-RESTRICT-001 (3) | AC-005, AC-006
3. BP-SAAS-ACTIVATE-001 (4) | AC-005 — 4. BP-PRINCIPAL-BIND-001 (10) | AC-005, AC-006
5. BP-IDENTITY-PASSWORD-001 (8) | AC-005, AC-006 — 6. BP-IDENTITY-RECOVERY-001 (8) | AC-005, AC-006
7. BP-SESSION-CREATE-001 (6) | AC-005 — 8. BP-SESSION-REFRESH-001 (7) | AC-005
9. BP-SESSION-REVOKE-001 (10) | AC-005 — 10. BP-INVITATION-ISSUE-001 (4) | AC-005
11. BP-INVITATION-ACCEPT-001 (3) | AC-005 — 12. BP-INVITATION-REVOKE-001 (2) | AC-005
13. BP-GRANT-ISSUE-001 (6) | AC-005, AC-006 — 14. BP-GRANT-REVOKE-001 (5) | AC-005, AC-006
15. BP-ACADEMIC-CALENDAR-001 (4) | AC-005 — 16. BP-ACADEMIC-LEVEL-001 (2) | AC-005, AC-006
17. BP-ACADEMIC-SUBJECT-001 (2) | AC-005, AC-006 — 18. BP-ACADEMIC-COHORT-001 (2) | AC-005, AC-006
19. BP-ACADEMIC-ASSIGNMENT-001 (5) | AC-005, AC-006 — 20. BP-ASSESSMENT-POLICY-001 (4) | AC-005, AC-006
21. BP-ENROLMENT-CREATE-001 (8) | AC-005, AC-006 — 22. BP-PROGRESSION-WITHDRAW-001 (6) | AC-005, AC-006
23. BP-ATTENDANCE-POLICY-001 (4) | AC-005 — 24. BP-ATTENDANCE-SESSION-001 (4) | AC-005
25. BP-ATTENDANCE-CAPTURE-001 (7) | none — 26. BP-ATTENDANCE-COMMIT-001 (7) | none
27. BP-ATTENDANCE-CORRECT-001 (5) | AC-005 — 28. BP-ATTENDANCE-PROJECTION-001 (9) | AC-005
29. BP-ASSESSMENT-DEFINE-001 (3) | AC-005, AC-006 — 30. BP-GRADE-DRAFT-001 (8) | AC-006
31. BP-GRADE-SUBMIT-001 (7) | AC-005, AC-006 — 32. BP-GRADE-APPROVE-001 (5) | AC-005, AC-006
33. BP-GRADE-PUBLISH-001 (7) | AC-005, AC-006 — 34. BP-GRADE-CORRECT-001 (7) | AC-005, AC-006
35. BP-GRADE-WITHDRAW-001 (6) | AC-005, AC-006 — 36. BP-FEE-ITEM-001 (3) | AC-005
37. BP-INVOICE-ISSUE-001 (8) | AC-005 — 38. BP-FIN-MANUAL-SETTLEMENT-001 (7) | AC-005
39. BP-PAYMENT-ALLOCATE-001 (7) | AC-005 — 40. BP-FIN-CORRECTION-001 (6) | AC-005
41. BP-STATEMENT-VIEW-001 (5) | AC-005 — 42. BP-FIN-VIEW-001 (5) | AC-005
43. BP-REPORT-VIEW-001 (5) | AC-005, AC-006 — 44. BP-AUDIT-WRITE-001 (6) | AC-005, AC-006, AC-008, AC-009
45. BP-AUDIT-SEARCH-001 (3) | AC-005, AC-006 — 46. BP-OPS-SIGNAL-001 (12) | AC-005, AC-006, AC-008, AC-009

Added rows with register cells (cells under the register profile shown):
+ BP-PAYMENT-REVERSAL-001 | AC-005 (PILOT_TEMPLATE_UNAPPROVED)
+ BP-IDENTITY-MFA-001 | AC-005, AC-006 (PILOT_TEMPLATE_UNAPPROVED)
+ BP-SESSION-ELEVATE-001 | AC-005 (PILOT_TEMPLATE_UNAPPROVED)
+ BP-CRASH-EVENT-001 | AC-005, AC-006 (PILOT_TEMPLATE_UNAPPROVED); source class CONFLICT_OR_PRIVACY_RISK_DERIVED_PENDING_RECONCILIATION
+ BP-FEE-POLICY-DRAFT-001 and + BP-FEE-POLICY-PUBLISH-001 | AC-001 to AC-012 (FULL_SCOPE_PROPOSAL_UNAPPROVED)
+ BP-LEARNER-ONBOARD-001 and + BP-LEARNER-ONBOARD-BATCH-001 | not in the register; the review creates the cells
Conditional: BP-GRADE-MODERATE-001 | AC-005, AC-006; BP-GRADE-APPEAL-001 | AC-005, AC-006. Disabled, and outside the subject: every other list B row, including BP-ACCOUNT-STATUS-001, BP-SESSION-LIST-001, BP-SUPPORT-EXCEPTIONAL-ACCESS-001, BP-TENANT-DELETE-001, all BP-EXPORT-*, BP-FIN-EXPORT-001, BP-FILE-*, BP-REPORT-CARD-*, BP-TIMETABLE-*, BP-APPLICATION-*, BP-ADMISSION-*, BP-MESSAGE-*, BP-LEAD-CAPTURE-001 and BP-LEAD-FOLLOWUP-001.

Controls, 29 (`PRODUCT_SPEC.md` line where defined; each has the criteria in its group):
- C1, 20 controls, 160 cells (AC-001 to AC-006, AC-008, AC-009): BP-IDENTIFIER-CONTRACT-001 291; BP-ERROR-CONTRACT-001 318; BP-REVOCATION-001 245; BP-PAGE-COMPLETENESS-001 1285; BP-AUDIT-ATOMICITY-001 1323; BP-AUDIT-INTEGRITY-001 1335; BP-OPS-TELEMETRY-001 1401; BP-PRIVACY-RIGHTS-001 1381; BP-PRIVACY-INCIDENT-001 1392; BP-INT-PROVIDER-001 1702; BP-LEGAL-001 1708; BP-OPS-READINESS-001 1714; BP-RELEASE-ACTIVATION-001 471; BP-RELEASE-MANIFEST-001 494; BP-RELEASE-ARTIFACT-001 506; BP-RELEASE-OPERATIONS-001 519; BP-RELEASE-TRUST-001 538; BP-RELEASE-TCB-001 551; BP-RELEASE-COEXISTENCE-001 565; BP-RELEASE-RECOVERY-001 574.
- C2, 2 controls, 16 cells: BP-CRASH-DIAGNOSTICS-001 1419; BP-LEAD-001 1371.
- C3, kept off, 2 controls, 16 cells: BP-PRODUCT-ANALYTICS-001 1411; BP-SESSION-REPLAY-001 1426.
- C4, native (N/A candidates), 3 controls, 24 cells: BP-NATIVE-TRANSPORT-TRUST-001 1505; BP-NATIVE-LOCAL-AUTH-001 1514; BP-NATIVE-DISTRIBUTION-001 1523.
- Added by LB-06-F02, full scope, 12 cells each: BP-BLUEPRINT-0381-BFF-001 (heading at line 2439); BP-LEGACY-CREDENTIAL-RETIREMENT-001 (heading at line 6927).
- Not in the subject: C5 (BP-EXPORT-001 1298, BP-EXPORT-DOWNLOAD-001 1310, BP-FILE-CAPABILITY-CUSTODY-001 383, BP-FILE-REVOCATION-BOUNDARY-001 406; 23 cells), which enters only if a file or export row is enabled; and C6 (BP-PILOT-OUTCOME-001 115).

## 5. The reviewer's inputs

Only these may be read. Digests are SHA-256 at 179e3ebdb; the reviewer checks them with `shasum -a 256` and reports any mismatch.

- R1 docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md — 44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2
- R2 docs/product/PRODUCT_SPEC.md — 34bd6adf9b2470617b2b06a28718eac0a449432e771cd4138cc54f79e86957a2 (sections 6, 7.1.1 to 7.7.1, section 13, the definitions in section 4, and lines 2439 and 6927)
- R3 docs/product/PRODUCT_REQUIREMENT_REGISTER.csv — 5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3 (only the rows named in section 4)
- R4 docs/architecture/BLUEPRINT_RECONCILIATION.json — af1b87eb724b477db0b87cd6c159dd40190887514761581ed2f51d4ae40b26a4 (source spans for each named row)
- R5 docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md — 3b2d97ff89d3b38acb46936ad92ddf0fdeb22eb6e7317b5c285c2ca6faaf9b95, and only these parts: "Calendar vocabulary" and "How to read this record"; for each anchor in section 3, its Status, Decision, Reverses-if and Judge-amendment blocks; the resolution paragraph of each judge entry cited (#j-c01 to #j-c25, #j-u01 to #j-u03); and the anchors LB-06-K14, LB-06-F14 and OWNER-DOC-001-Q4. No other entry.
- R6 this brief (its own digest is recorded in the commit message that adds it).

Forbidden (blindness). A reviewer that opens any of these must say so in the record, which is then void:

- docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.md and .json (the first record), and any other review record or review-branch artifact.
- docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md (v1; it reports the first review's counts).
- In the decisions file: every "Rationale" paragraph and every "Problem found" paragraph; "Start here", "Contents", "Mandate" and "Judge's finding"; the LB-06-F01 sentences that refer to "the review's draft rows" or "the draft batch row"; and the counts in the LB-06-F03 Decision and in PENDING-BOUND-EDITS item (5).
- Any repository file that describes the first record's verdicts, findings or cell values.

If the R2 or R3 digest differs when the review starts, regenerate the counts with section 10 and review the new bytes.

## 6. Preparer's notes on the PENDING criteria

These are inputs, not settlements. A cell is exactly `APPLIES`, `PENDING` or `N/A:<decision-receipt-ref>`; a bare `N/A` fails traceability.

- **AC-005 (offline and degraded states), 43 list A cells.** The profile is online-only (LB-18: no queued journey; J-C23). Local intent does not exist, so the local-intent and restart clauses have nothing to act on. The degraded-network half still applies: lost responses, timeouts and indeterminate outcomes must stay visible and must never become success. The inherited `APPLIES` cells of BP-ATTENDANCE-CAPTURE-001, BP-ATTENDANCE-COMMIT-001 and BP-GRADE-DRAFT-001 were written for an offline native journey; LB-06-F16 makes attendance an online portal exception. Propose `APPLIES` with the online boundary as the evidence target, or a reasoned `N/A` receipt per row.
- **AC-006 (school timezone and calendar; exact money), 25 cells.** Rows with school-local dates or periods look like `APPLIES`. Identity and audit rows that carry only UTC instants may justify a receipt, but expiry windows and effective times need a stated clock (K11: session lifetimes are server-clock durations).
- **Control rows, AC-001 to AC-004.** Each control in C1 to C4 and each LB-06-F02 control has `PENDING` cells for these criteria. Read each against the control's own definition: for BP-RELEASE-ACTIVATION-001 the "interface" is the activation path.
- **AC-008 (accessibility) and AC-009 (locale fixtures).** Two cells each on BP-AUDIT-WRITE-001 and BP-OPS-SIGNAL-001. Neither has its own screen; check where the obligation lands (BP-AUDIT-SEARCH-001, operational dashboards). The two BP-PRIVACY-RIGHTS-001 screen cells follow 3.21 and J-C21.
- **Known N/A bases.** AC-009 (provider callbacks): ADR-007-A1 with J-C10. AC-008 (byte capabilities): ADR-007-A1 with J-C09, since no file or export row is enabled. Native controls: RG-C6 with ADR-007-A7(i). Edge: J-C16. Legacy-credential retirement: "N/A by construction", applying only if the J-C05 contingency fires. N/A receipts take effect only after TRUST-R2 (J-C02).

## 7. Questions the review must answer

1. **Fit.** Does each row's outcome and full acceptance set express the right outcome for a staff-only, single-school, online-only cohort? Flag Blueprint ACs attached to rows they do not fit. Worked example: `BP-BLUEPRINT-0050-R01-AC-001`, `-R02-AC-001` and `-R03-AC-001` share one seat-capacity race text across BP-ACADEMIC-CALENDAR-001, BP-ACADEMIC-COHORT-001 and BP-ACADEMIC-ASSIGNMENT-001.
2. **Safety completeness.** Confirm or reject each decided sufficiency: manual settlement with BP-PAYMENT-REVERSAL-001 (3.4); grade publication with BP-GRADE-APPEAL-001 only if conditional rows are enabled (3.22); no suspend or cancel row (3.5; restriction via BP-TENANT-RESTRICT-001); provisioning without BP-TENANT-DELETE-001 (3.12); invitations without BP-ACCOUNT-STATUS-001 (3.20).
3. **Onboarding.** Is the composite learner-batch outcome (54 rows) or the third row (55) the right structure? Rule once (J-C25). Confirm the fit of the two rows and the BP-ENROLMENT-CREATE-001 prerequisite.
4. **Staff-only publication.** Does BP-GRADE-PUBLISH-001, with an audience of authorized staff by capability (PENDING-BOUND-EDITS item 3), satisfy its AC, whose cases include learner and guardian relationship changes?
5. **Native controls (C4).** Confirm or reject the N/A receipts for the three native controls in a portal-only profile, on the A7(i) basis.
6. **Sources.** For each row, confirm its source spans in R4. Note the source class of BP-CRASH-EVENT-001. D6 replaces global Blueprint admission for these rows only; it does not make `BLUEPRINT_DERIVED_PENDING_RECONCILIATION` terminal for anything else.
7. **Labels.** Every row's register disposition is `APPROVED_REQUIREMENT`, a preparer's label. Record a fresh verdict; do not inherit the label.
8. **Subset scope.** For each row, name the control prerequisites it depends on. Propose a value for every `PENDING` cell in the 29 controls and the added rows. Say whether the two LB-06-F02 controls add anything beyond the dependent rows' own criteria and ADR-005; LB-06-F02 reverses on that.
9. **Conflict.** Rule on the 0154-R01 conflict (3.3 and 3.11): propose which decision governs and why. Do not decide it.

## 8. Output contract

The reviewer writes two files at the root of its checkout: `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` and `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.md`. The JSON uses the same top-level fields as the first record, in this order: schema, profile_id, census_item, status, approves, settles_register_cells, statement, date, reviewer, preparer, independence, inputs, scope, vocabulary, regenerated_counts, tallies, findings, contradiction_index, questions, rows, controls, list_b_conditional, list_b_cost, cells, ac_fit_list_a, ac_fit_controls, siblings, sibling_class_meaning, inherited_list_a, receipt_groups, owner_checklist.

Shape notes. `reviewer` holds role, kind, model, lane, workspace, branch, session_trailer, received, co_authored_by and `first_record_read`, which is `false`. `preparer` names the brief v2 commit and its digest, not the reviewer. `approves` and `settles_register_cells` must be empty arrays. `inputs` lists each file read with its SHA-256. The `vocabulary` block defines the terms used. Cell values are `APPLIES`, `PENDING` or `N/A:<decision-receipt-ref>`. Row verdicts are `ACCEPT`, `ACCEPT_WITH_CHANGES` or `REJECT`. The Markdown record gives the same content in prose with the same identifiers. Keep the raw output. Write no receipt, approval or owner decision.

## 9. Reviewer prompt

```text
You are a blind semantic reviewer for a release profile. You are not the preparer of
the brief, and you have no prior review of this subject.

TASK. Review the subject in docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_V2.md
and write a record. You give verdicts and proposals only. You approve nothing, settle
no register cell and write no receipt.

INPUTS. Read only the files and parts named in section 5 of the brief. Verify each
digest with shasum -a 256 and report it.

DO NOT OPEN. Any FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT file, the v1 brief, any
other review record, any Rationale or Problem-found paragraph, or any decision entry
the brief does not name. If you open a forbidden file, say so in the record; the record is then void.

FOR EACH ROW AND CONTROL in section 4: give a verdict (ACCEPT, ACCEPT_WITH_CHANGES or
REJECT), objections, and a proposed cell value with a reason for every PENDING cell
and every inherited APPLIES cell you dispute. Cell values are APPLIES, PENDING or
N/A:<decision-receipt-ref>; a bare N/A is a failure. Answer the questions in section 7,
including item 9. Rule once on the learner batch row (item 3).

OUTPUT. Write the JSON and Markdown files named in section 8 of the brief, with the
top-level fields listed there in that order. Set reviewer.first_record_read to false.
Leave approves and settles_register_cells empty. Report the digests of every input you read.

Be concrete: cite the spec line, the anchor or the register row for each objection.
Where two readings are possible, say so and propose the more conservative one.
```

## 10. Regenerating the counts

Run from the repository root (Python 3, standard library). The script checks that groups C1 to C6 partition the pilot controls. Run it when the R2 or R3 digest changes, and before the review starts. Do not hand-edit counts.

```sh
python3 - <<'PY'
import csv, hashlib
reg, spec = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv", "docs/product/PRODUCT_SPEC.md"
print("register sha256", hashlib.sha256(open(reg, "rb").read()).hexdigest())
print("spec sha256", hashlib.sha256(open(spec, "rb").read()).hexdigest())
rows = {r["requirement_id"]: r for r in csv.DictReader(open(reg))}
acs = [k for k in next(iter(rows.values())) if k.startswith("BP_GLOBAL")]
pending = lambda rid: ["AC-" + k[-3:] for k in acs if rows[rid][k] == "PENDING"]
list_a = """BP-TENANT-PROVISION-001 BP-TENANT-RESTRICT-001 BP-SAAS-ACTIVATE-001 BP-PRINCIPAL-BIND-001
BP-IDENTITY-PASSWORD-001 BP-IDENTITY-RECOVERY-001 BP-SESSION-CREATE-001 BP-SESSION-REFRESH-001
BP-SESSION-REVOKE-001 BP-INVITATION-ISSUE-001 BP-INVITATION-ACCEPT-001 BP-INVITATION-REVOKE-001
BP-GRANT-ISSUE-001 BP-GRANT-REVOKE-001 BP-ACADEMIC-CALENDAR-001 BP-ACADEMIC-LEVEL-001
BP-ACADEMIC-SUBJECT-001 BP-ACADEMIC-COHORT-001 BP-ACADEMIC-ASSIGNMENT-001 BP-ASSESSMENT-POLICY-001
BP-ENROLMENT-CREATE-001 BP-PROGRESSION-WITHDRAW-001 BP-ATTENDANCE-POLICY-001 BP-ATTENDANCE-SESSION-001
BP-ATTENDANCE-CAPTURE-001 BP-ATTENDANCE-COMMIT-001 BP-ATTENDANCE-CORRECT-001 BP-ATTENDANCE-PROJECTION-001
BP-ASSESSMENT-DEFINE-001 BP-GRADE-DRAFT-001 BP-GRADE-SUBMIT-001 BP-GRADE-APPROVE-001
BP-GRADE-PUBLISH-001 BP-GRADE-CORRECT-001 BP-GRADE-WITHDRAW-001 BP-FEE-ITEM-001
BP-INVOICE-ISSUE-001 BP-FIN-MANUAL-SETTLEMENT-001 BP-PAYMENT-ALLOCATE-001 BP-FIN-CORRECTION-001
BP-STATEMENT-VIEW-001 BP-FIN-VIEW-001 BP-REPORT-VIEW-001 BP-AUDIT-WRITE-001
BP-AUDIT-SEARCH-001 BP-OPS-SIGNAL-001""".split()
groups = {
 "C1": """BP-IDENTIFIER-CONTRACT-001 BP-ERROR-CONTRACT-001 BP-REVOCATION-001 BP-PAGE-COMPLETENESS-001
   BP-AUDIT-ATOMICITY-001 BP-AUDIT-INTEGRITY-001 BP-OPS-TELEMETRY-001 BP-PRIVACY-RIGHTS-001
   BP-PRIVACY-INCIDENT-001 BP-INT-PROVIDER-001 BP-LEGAL-001 BP-OPS-READINESS-001
   BP-RELEASE-ACTIVATION-001 BP-RELEASE-MANIFEST-001 BP-RELEASE-ARTIFACT-001 BP-RELEASE-OPERATIONS-001
   BP-RELEASE-TRUST-001 BP-RELEASE-TCB-001 BP-RELEASE-COEXISTENCE-001 BP-RELEASE-RECOVERY-001""".split(),
 "C2": "BP-CRASH-DIAGNOSTICS-001 BP-LEAD-001".split(),
 "C3": "BP-PRODUCT-ANALYTICS-001 BP-SESSION-REPLAY-001".split(),
 "C4": "BP-NATIVE-TRANSPORT-TRUST-001 BP-NATIVE-LOCAL-AUTH-001 BP-NATIVE-DISTRIBUTION-001".split(),
 "C5": "BP-EXPORT-001 BP-EXPORT-DOWNLOAD-001 BP-FILE-CAPABILITY-CUSTODY-001 BP-FILE-REVOCATION-BOUNDARY-001".split(),
 "C6": ["BP-PILOT-OUTCOME-001"],
}
controls = {k for k, r in rows.items() if r["record_kind"] == "CONTROL_PREREQUISITE" and r["profile_id"] == "PILOT_TEMPLATE_UNAPPROVED"}
assert sorted(sum(groups.values(), [])) == sorted(controls), "groups must partition the pilot controls"
assert all(rows[r]["record_kind"] == "ATOMIC_REQUIREMENT" for r in list_a) and len(list_a) == 46
cells = {g: sum(len(pending(r)) for r in ids) for g, ids in groups.items()}
a = sum(len(pending(r)) for r in list_a)
print(f"list A: {len(list_a)} rows, {a} PENDING cells")
for g, ids in groups.items():
    print(f"{g}: {len(ids)} rows, {cells[g]} PENDING cells")
print(f"narrow {a}; wide {a + sum(cells[g] for g in ('C1', 'C2', 'C3', 'C4'))}; wide with C5 {a + sum(cells[g] for g in ('C1', 'C2', 'C3', 'C4', 'C5'))}")
PY
```
