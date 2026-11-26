# PROFILE-R1 / PROFILE-R2 owner-approval receipt: FIRST_SCHOOL_PORTAL_V1 (PROFILE-R1 SIGNED; PROFILE-R2 open)

Status: SIGNED: PROFILE-R1 APPROVED (design approval of the amended profile; it enables nothing).
Signer: Milton Adina (accountable owner, OWNER-DOC-001).
Signature: this section's introducing commit, SSH-signed with the owner's registered signing key (GitHub Verified).
Provenance: in chat on 2026-11-25 at 6:50 PM CST the owner answered "Yes, sign for me" to the CTO agent's request to sign PROFILE-R1 on their behalf, the same way as TRUST-R1/R2. That request quoted the digests below. The agent made this commit under that instruction; the owner did not type it.
- The section-9 rulings and the other delegated entries are **delegated advisor decisions**, made under the owner's 2026-11-20 and 2026-11-25 delegations (section 7 notes).
- **They are not an owner review of the text.**
- Signed over source commit `8117ab9dad7d6c97f41a906bed60c055c3ece72a`.

The original drafting banner below is kept for provenance. Section 7 now carries the owner entries.


> **Status: UNSIGNED. Drafted for the owner's review by a worker session. It approves nothing, enables nothing and
> confers no authority.** Every owner field below is blank or `PENDING`. Merging this file is not approval; only the
> owner's own entries in section 7 (and section 5 for R2), made in an owner-authored signed commit or PR approval, are.
> Receipt form: OWNER-DOC-001 question 2 (`docs/product/owner-decisions/OWNER-DOC-001.md:14-18`, recommendation line 50
> "Owner-signed commit or PR approval with exact digests"). Whether question 2 was answered is not stated in the sources read
> here; see conflict C-12.
> Drafted 2026-11-20 against `origin/dev` `eb8799ac9f09c9cc6d937fbeccbe0c4c76be95cd`.

Source key: `E` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`; `P` = `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md`; line numbers are at the base commit above.

## 1. What the owner approves

PROFILE-R1 is the owner's approval of the release profile **FIRST_SCHOOL_PORTAL_V1 "as amended by the decisions in this record"**,
together with the N/A receipt groups (E:27, E:59). Approval "takes effect only when the owner signs" (E:59). Effect of the N/A
receipts: they "take effect only once TRUST-R2 has landed" (E:116, E:414).

| Field | Value | Source |
| --- | --- | --- |
| Profile ID | `FIRST_SCHOOL_PORTAL_V1` (the profile file itself still says "(proposed)") | P:11 |
| Profile file state | "DRAFT, unapproved"; activation state `NOT_LISTED`; no manifest | P:3-9 |
| Profile version | No version field exists in the profile. Version: **to be bound by the governed rebind** (E:232-246 item 2, which adds the `FIRST_SCHOOL_PORTAL_V1` register rows and amends the profile) | E:238 |
| Content digest (as-drafted profile file) | SHA-256 `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2`, computed with `shasum -a 256 docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` at the base commit; equals the digest recorded in the reconciliation (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:9`) | computed |
| Digest of the **amended** profile (the thing actually approved) | **To be bound**: no tool exists that produces it until the governed rebind lands. Owner re-computes with `shasum -a 256` on the rebound file at signing and enters it in section 7 | E:238 |
| Other digests OWNER-DOC-001 Q2 says a receipt must record | PRODUCT_SPEC.md, the register, the independent review record(s); values in section 8 | OWNER-DOC-001.md:14-18 |
| Release claim allowed | "Controlled first-school release (portal)" with the profile ID and exact artifact digest; never CODE-CONVERGED, unqualified RELEASE-READY, PRODUCTION-COMPLETE or general availability | E:59, P:15 |
| Surface | Web portal only through the ADR-005 same-origin BFF; native apps not part of this profile | P:191-195 |
| Limits (capacity planning only) | 1 tenant and school, 1,500 enrolments, 150 staff, pages of at most 100 rows, 1 currency, no uploads or exports | E:59, P:279-289 |
| Offline boundary | Online-only; no enabled journey has an offline portion | P:233-236, E:224 |
| Providers | No payment provider (manual cash and bank recording only); no SMS, WhatsApp or push; AI off; product analytics off | P:266-277 |
| Signer | Milton Adina (accountable owner; N/A receipt approver) | OWNER-DOC-001.md:13-14, 50, 69 (recommended answer), E:110 |

ADR-007 requires a profile manifest to bind: profile-manifest ID/digest, the complete enabled `catalogue_operation_id` set,
requirement/acceptance/evidence bindings, issuer and approval receipt (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md:176-190`).
ADR-007 is **Proposed** (ADR-007:3); no manifest, `catalogue_operation_id` or signing key exists yet. This receipt is a decision
receipt under OWNER-DOC-001 Q2, not an ADR-007 manifest or key signature (E:360: "Decision receipts are distinct from ADR-007 keys";
re-issue under the ADR-007 registry once it exists).

## 2. Enabled operation list

### 2a. List A as drafted in the profile (46 rows)

Exactly the rows of `P` section 3.A (heading `P:64`). Row number, row ID, source line:

| # | Row | Source |
| --- | --- | --- |
| 1 | `BP-TENANT-PROVISION-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:68 |
| 2 | `BP-TENANT-RESTRICT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:69 |
| 3 | `BP-SAAS-ACTIVATE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:70 |
| 4 | `BP-PRINCIPAL-BIND-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:71 |
| 5 | `BP-IDENTITY-PASSWORD-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:72 |
| 6 | `BP-IDENTITY-RECOVERY-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:73 |
| 7 | `BP-SESSION-CREATE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:74 |
| 8 | `BP-SESSION-REFRESH-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:75 |
| 9 | `BP-SESSION-REVOKE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:76 |
| 10 | `BP-INVITATION-ISSUE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:77 |
| 11 | `BP-INVITATION-ACCEPT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:78 |
| 12 | `BP-INVITATION-REVOKE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:79 |
| 13 | `BP-GRANT-ISSUE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:80 |
| 14 | `BP-GRANT-REVOKE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:81 |
| 15 | `BP-ACADEMIC-CALENDAR-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:82 |
| 16 | `BP-ACADEMIC-LEVEL-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:83 |
| 17 | `BP-ACADEMIC-SUBJECT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:84 |
| 18 | `BP-ACADEMIC-COHORT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:85 |
| 19 | `BP-ACADEMIC-ASSIGNMENT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:86 |
| 20 | `BP-ASSESSMENT-POLICY-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:87 |
| 21 | `BP-ENROLMENT-CREATE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:88 |
| 22 | `BP-PROGRESSION-WITHDRAW-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:89 |
| 23 | `BP-ATTENDANCE-POLICY-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:90 |
| 24 | `BP-ATTENDANCE-SESSION-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:91 |
| 25 | `BP-ATTENDANCE-CAPTURE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:92 |
| 26 | `BP-ATTENDANCE-COMMIT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:93 |
| 27 | `BP-ATTENDANCE-CORRECT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:94 |
| 28 | `BP-ATTENDANCE-PROJECTION-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:95 |
| 29 | `BP-ASSESSMENT-DEFINE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:96 |
| 30 | `BP-GRADE-DRAFT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:97 |
| 31 | `BP-GRADE-SUBMIT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:98 |
| 32 | `BP-GRADE-APPROVE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:99 |
| 33 | `BP-GRADE-PUBLISH-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:100 |
| 34 | `BP-GRADE-CORRECT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:101 |
| 35 | `BP-GRADE-WITHDRAW-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:102 |
| 36 | `BP-FEE-ITEM-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:103 |
| 37 | `BP-INVOICE-ISSUE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:104 |
| 38 | `BP-FIN-MANUAL-SETTLEMENT-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:105 |
| 39 | `BP-PAYMENT-ALLOCATE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:106 |
| 40 | `BP-FIN-CORRECTION-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:107 |
| 41 | `BP-STATEMENT-VIEW-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:108 |
| 42 | `BP-FIN-VIEW-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:109 |
| 43 | `BP-REPORT-VIEW-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:110 |
| 44 | `BP-AUDIT-WRITE-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:111 |
| 45 | `BP-AUDIT-SEARCH-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:112 |
| 46 | `BP-OPS-SIGNAL-001` | docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:113 |

### 2b. Additions named by the owner decision (E:59, "Operation set named now")

The decision names the set as the 46 list A rows plus the following, "= 54 rows":

| Added row | Reason (as written in E:59) |
| --- | --- |
| `BP-PAYMENT-REVERSAL-001` | F04 |
| `BP-FEE-POLICY-DRAFT-001`, `BP-FEE-POLICY-PUBLISH-001` | F06 |
| `BP-LEARNER-ONBOARD-001`, `BP-LEARNER-ONBOARD-BATCH-001` | F01 Path 1 |
| `BP-IDENTITY-MFA-001`, `BP-SESSION-ELEVATE-001` | F08 A |
| `BP-CRASH-EVENT-001` | LB-26 A |

Row-count outcome per later rulings: J-C25 allows "54 rows, or 55 if enrolment is split into a third batch row" (E:68, E:598);
the owner then answered O-3 "Split into 55 rows. Learner-only onboarding rows, plus a separate enrolment batch row"
(`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md`, row O-3). **The third row's ID is not assigned in any source read.**
Ruling (delegated advisor decision 2026-11-25): the set is 55 rows and the third row's ID remains an open item that must be assigned before binding (section 9, C-3).
Register state of the added rows: `BP-PAYMENT-REVERSAL-001`, `BP-FEE-POLICY-DRAFT-001`/`-PUBLISH-001`, `BP-IDENTITY-MFA-001`,
`BP-SESSION-ELEVATE-001` and `BP-CRASH-EVENT-001` exist in `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv`; the two onboarding rows are "not in
register" (`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:83-84`). Row text amendments are listed in the
governed rebind (E:238, item 3).

### 2c. Conditional and removable rows

- E:59: conditional on the school's written policy: `BP-GRADE-MODERATE-001`, `BP-GRADE-APPEAL-001`. Owner answer O-7: "No appeal stage in v1.
  BP-GRADE-APPEAL-001 and BP-GRADE-MODERATE-001 stay out." (OWNER_DECISIONS_2026-11-07-K14.md, O-7). Treated here as **not enabled**.
- E:59: the eight grade rows (`BP-ASSESSMENT-POLICY-001`, `BP-ASSESSMENT-DEFINE-001`, `BP-GRADE-DRAFT-001`, `BP-GRADE-SUBMIT-001`,
  `BP-GRADE-APPROVE-001`, `BP-GRADE-PUBLISH-001`, `BP-GRADE-CORRECT-001`, `BP-GRADE-WITHDRAW-001`; list A #20, #29-#35) "leave the list if the
  academic policy is not supplied by 2026-11-06 (then 46 rows)". Whether the policy was supplied is **not recorded in the sources read**: owner
  to state in section 7 (`grade rows: KEPT / REMOVED`).
  Ruling (delegated advisor decision 2026-11-25): the rows stay enabled; the six grade workflow operations that `loadSignedAcademicPolicy` gates (list A #30-#35) are refused per school until that school signs its own policy, while `BP-ASSESSMENT-POLICY-001` (#20) and `BP-ASSESSMENT-DEFINE-001` (#29), by which the school authors and signs that policy, are not refused by that gate; the section 7 tick stays blank (section 9, C-4).
- E:59: a later change that only removes rows is pre-authorized by a one-line signed narrowing receipt; any addition needs review.

### 2d. J-C21 carve-out (applied)

**PROFILE-R1 excludes the two `BP-PRIVACY-RIGHTS-001` screen cells, AC-008 and AC-009** (E:67, E:117, E:566). They move to an addendum
receipt "signed after counsel's draft matrix (2026-11-13) and before PROFILE-R2 (2026-11-20)", or PROFILE-R1's latest date moves to 2026-11-16 if
the owner prefers one signature (E:566). Until then the cells stay PENDING and **block activation** (E:117, E:566; O-12 in OWNER_DECISIONS_2026-11-07-K14.md).
The planning branch is "rights requests are handled manually through the school" (E:110), "a planning assumption, not a legal conclusion" (E:566).
Owner choice in section 7: separate addendum / single signature. The `BP-RIGHTS-*` rows remain list B, disabled unless enabled (P:115-137).
The same addendum table (E:29) names a second one-line receipt, the backup-contact line (LB-10-D10-6), due 2026-11-06; it is a TRUST item, not part of this receipt (E:360).

## 3. Explicit exclusions and N/A items

| Item | Status | Source |
| --- | --- | --- |
| Report cards, exports, files, messaging, timetable, admissions, guardian link, payment providers, offline and native rows | Disabled | E:59 |
| Rest of list B (41 rows): the 45 list B rows less the four named in 2b and enabled there (`BP-IDENTITY-MFA-001`, `BP-SESSION-ELEVATE-001`, `BP-PAYMENT-REVERSAL-001`, `BP-CRASH-EVENT-001`) | Disabled unless a packet enables them | P:115-137 |
| List C (50 rows) | Disabled; a disabled row has no reachable success path | P:138-164 |
| N/A receipt groups RG-A1, RG-A2, RG-C1, RG-C2, RG-C3, RG-C4, RG-C5, RG-C6 | Approved as proposed by K11; each needs reason, approver Milton Adina, evidence, re-open condition; stay PENDING until their receipt exists; take effect only after TRUST-R2 | E:110, E:116 |
| RG-C7 (7 cells, LB-26 A and the LB-08 interim form pause) and RG-B1 (1 cell) | Issued for those branches | E:110 |
| RG-C8 (file and export controls) | Not issued: files and exports stay disabled | E:110 |
| RG-C6 native controls (BP-NATIVE-TRANSPORT-TRUST-001, BP-NATIVE-LOCAL-AUTH-001, BP-NATIVE-DISTRIBUTION-001) | N/A, worded to ADR-007-A7(i): a Bearer-authenticated request is denied at stage two and tested in LB-34. O-11: N/A for 24 PENDING cells; the 15 inherited cells (AC-007, AC-010 to AC-013) stay APPLIES | E:110, E:116, K14-decisions O-11 |
| `BP-LEGACY-CREDENTIAL-RETIREMENT-001` | N/A by construction (J-C05); `BP-BLUEPRINT-0381-BFF-001` kept | K14-decisions O-10 |
| Case exclusions and MISFIT removals (LB-06-F03) | **Do not stand yet.** Binding only where both independent records classify the acceptance ID PARTIAL/MISFIT; O-9 requires a per-ID classification by an independent second classifier before any exclusion receipt; offline and native exclusions void until LB-18 and RG-C6 conditions are evidenced | E:119-127, K14-decisions O-9 |
| O-9 second classification (2026-11-25) | Run: `docs/audit/PROFILE_R1_O9_CLASSIFICATION_20261125.md` classified 407 subject acceptance IDs. **96** are PARTIAL/MISFIT in both the first record and the second classifier, so only those are eligible for an exclusion receipt. The **97** IDs listed on that file's last line are disagreements, and no exclusion stands for them. Offline and native exclusions stay void until LB-18 and RG-C6 are evidenced. | K14-decisions O-9, LB-06-F03 |
| Offline: portal queue disabled and purged, PWA/offline env flags false, retirement worker only | Online-only | E:224 |
| Payments | Manual reversal only; card and provider dispute wording removed | K14-decisions O-6 |
| Tenant restriction lift | In BP-TENANT-RESTRICT-001's AC as a second transition; no new row | K14-decisions O-4, E:170 |
| Suspend and cancel rows | Not enabled; restrict and lift only | K14-decisions O-5, E:145 |
| Exit, return, retention | Retain-and-restrict fallback; no return or deletion promise (J-C09) | K14-decisions O-16 |
| Crash events | Backend scrubbed reports only; browser diagnostics off | K14-decisions O-14 |
| Native apps, App Store | Out of v1 | OWNER_DECISIONS_2026-11-07.md (OWNER-2026-11-07-A item 3) |
| Register label for rows of the unapproved profile | `PENDING_OWNER_DECISION` until their receipts exist | K14-decisions O-13 |

`K14-decisions` = `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md` (OWNER-2026-11-07-D, "approve K14 recs", which "authorize governed
edits; they do not themselves issue any receipt").

## 4. Blockers and open owner items: covered / not covered by this approval

| Item | Covered by PROFILE-R1? | Source |
| --- | --- | --- |
| Precondition 1: second independent review landed and reconciled (LB-06-K14) | Precondition of the signature. Record exists; owner accepted it with its disclosure (O-1). Reconciliation file is "proposals only". | E:59, E:86, K14-decisions O-1, SUBSET_RECONCILIATION.md:3 |
| Precondition 2: school named, cohort fields filled (LB-04-FACTS) | **Conflict C-1**: owner later decided "v1 ships school-agnostic"; school identity captured at onboarding | E:59 vs OWNER_DECISIONS_2026-11-07.md (OWNER-2026-11-07-B) |
| Precondition 3: amendment patch set drafted and reviewed | Corresponds to the governed rebind (E:232-246). The 2026-11-25 rulings are drafted as `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch`; it is not applied and no independent review of it is recorded here. Not yet landed per the profile file state (P:3). | E:59, E:238 |
| LB-07 school policy values (attendance, grades, fees; list A rows 15-42 bind to them) | **Not covered.** LB-07 status OPEN, needs LB-04; "Not owner-alone" (principal, finance lead, safeguarding lead). Approval does not supply any policy value | `docs/product/owner-decisions/LB-07-SCHOOL-POLICY.md:3-7`, P:67-113 |
| Privacy-rights cells AC-008, AC-009 | **Not covered** (J-C21 carve-out); block activation | E:117, E:566 |
| TRUST-R1 / TRUST-R2 (ADR-007 ratification and acceptance) | **Not covered.** Separate receipts; N/A receipts here take effect only after TRUST-R2. ADR-007 is Proposed | E:25-26, E:116, E:360-366, ADR-007:3 |
| Reversal condition for approval | "TRUST-R2 not signed by 2026-11-16" (replaces the 2026-11-15 ADR-007 condition) | E:61, E:65 |
| Other reversal conditions | Second review returns an unclosable S1; counsel requires guardian access, uploads or a missing screen; LB-09 sizing shows the set cannot be admitted by 2026-11-28 (then narrow, never weaken a gate) | E:61 |
| Both reversal dates, as landed | TRUST-R2 landed 2026-11-24 (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md`, signature date 2026-11-24), after the recorded 2026-11-16 reversal date; the date did not lapse with the calendar, and the signature re-affirms it. The 2026-11-28 admission condition is recorded the same way, as a standing condition that only a signature-bound narrowing may move; the signature re-affirms both | ADR007_TRUST_R2_RECEIPT.md:3, ADR007_TRUST_R2_RECEIPT.md:7, E:61, E:65, ruling 2026-11-25 (C-2) |
| Activation (ENABLED) | **Not covered.** Needs ADR-007 runtime envelope, owner trust decisions and a separate activation receipt; P is "Draft... confers no authority" until then | P:3-9, P:302-331, E:360 |
| Hosting / deploy target | **Not covered.** Deferred; release evidence needing the real host waits | OWNER_DECISIONS_2026-11-07.md (OWNER-2026-11-07-C) |
| In-country hosting counsel (ADR-009 precondition 2) | **Not covered**; must clear before the school's real data is entered | OWNER_DECISIONS_2026-11-07.md (OWNER-2026-11-07-B) |
| Legal matrix, agreement (LB-08), commercial terms | **Not covered.** LB-08 stays a pre-enable blocker in section 10 item 2; the amendment patch does not move it to onboarding (C-1) | P:314-315 (section 10 item 2), P:302-331 |
| Portal transitional Supabase browser session | Known release blocker, not an accepted design | CLAUDE.md rule 3 (CLAUDE.md:88), P:209-210 |
| Sections 10 items 3-7 of the profile (catalogue, BFF switch, journey evidence, UX, hosting, runbook) | **Not covered**: evidence work, not approval | P:302-331 |

**C-8 drift disclosure (2026-11-25).** `docs/audit/PROFILE_R1_C8_DELTA_REVIEW_20261125.md` reviewed the `PRODUCT_SPEC.md` changes between the reviewed bytes (`fd62df7961`, sha256 `34bd6adf…`) and dev (`04193ec0…`). Its verdict is `NO_VERDICT_AFFECTED`. One cited criterion widened: `BP-BLUEPRINT-0154-R01-AC-001` (BP-SESSION-REVOKE-001, row 9) now lets a separately authorized security actor revoke. Row 9 stays ACCEPT_WITH_CHANGES, and that actor's revoke is not an enabled operation unless section 2 lists it. The `BLUEPRINT_RECONCILIATION.json` change is a digest rebind only.

## 5. PROFILE-R2

- **What it is:** the owner's "confirmation after the governed rebind lands" (E:28). J-C02 names it "post-rebind confirmation" (E:414).
- **Trigger:** the governed rebind (batched edit of PRODUCT_SPEC/SHIPPING_SCOPE posture patches, new `FIRST_SCHOOL_PORTAL_V1` register rows, row-text
  amendments, new onboarding rows, ladder wording) is "executed once after R1 (target 2026-11-13), followed by R2 (2026-11-20)" (E:238).
  The document-control row "Approved release profile" "changes only at R2" (E:238); gate [41] and document-control tightening ride T2 (2026-11-18..21), after TRUST-R2 (E:244).
- **Date as recorded:** by Fri 2026-11-20 (E:28). The privacy-rights addendum must be signed before R2 (E:566).
- **What R2 confirms (checkable list, owner to tick at signing, none pre-ticked):**
  1. The rebound profile file digest equals the digest entered in section 7: ______
  2. The register rows for the final enabled set (54 or 55 plus enabled list B rows, plus 29 controls) carry APPLIES or N/A with receipt references.
  3. The enabled operation set in the rebound profile equals section 2 as finally decided.
  4. The privacy-rights addendum (AC-008, AC-009) is signed, or the cells remain PENDING and activation stays blocked.
  5. TRUST-R2 is landed (so the N/A receipts are in effect).
- **R2 does not** open the activation lock or enable anything (cf. E:360 on the analogous TRUST-R2).

| R2 field | Entry |
| --- | --- |
| Rebind commit SHA | |
| Rebound profile SHA-256 | |
| PRODUCT_SPEC.md SHA-256 after rebind | |
| Register SHA-256 after rebind | |
| TRUST-R2 receipt reference | |
| Privacy-rights addendum reference | |
| Owner name | Milton Adina |
| Date | 2026-11-25 (America/Chicago) |
| Decision (CONFIRM / CONFIRM WITH CHANGES / REJECT) | |
| Signature (owner-authored signed commit or PR approval) | This file's PROFILE-R1 signing commit (SSH-signed; see the header provenance) |

## 6. Dates as recorded (for the owner, not asserted as current)

PROFILE-R1 "latest Fri 2026-11-06, on a day other than the day of TRUST-R1" (E:27); TRUST-R1 by 2026-10-30 (E:25); TRUST-R2 no later than 2026-11-16 (E:26);
PROFILE-R2 by 2026-11-20 (E:28). The 2026-11-07 re-plan states the R1/R2 receipts are issued for owner approval at M4, target 2026-11-28
(`docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_PLAN_2026-11-07.md`, M4). See conflict C-2.

## 7. Owner decision block: PROFILE-R1 (delegated decisions recorded 2026-11-20 and 2026-11-25; every owner entry blank)

| Field | Entry |
| --- | --- |
| Profile ID | `FIRST_SCHOOL_PORTAL_V1` |
| Amended profile file path and SHA-256 | PROFILE-R1 binds the PRE-rebind digests: the base profile `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` (`44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2`) plus the amendment patch `docs/product/pending-bound-edits/FIRST_SCHOOL_PORTAL_V1_AMENDMENT_2026-11-25.patch` (`9324b4650bc6e2d81e13df0cbe5076ba38b7fda86223436869c35d3fac1e9e2e`). The governed rebind executes after R1 and applies that patch to that base; the expected result is `f91b1cf54dfed7f221f387424a2c7d28349889e0f62badf1be49df72eca4e75d`, which PROFILE-R2 binds as the post-rebind digest. |
| Receipt form (OWNER-DOC-001-Q2) | One receipt file per receipt group plus the acknowledgement with the pre-rebind digests: `docs/product/receipts/profile-r1/ACKNOWLEDGEMENT.md` |
| Final enabled row count (54 / 55 / other) and list of rows | 55: the rows listed in the amended profile's list A table (rows 1-55). The third O-3 row's ID is `UNASSIGNED` and must be assigned before the rebind binds the profile (C-3). |
| Grade rows (8): KEPT / REMOVED | KEPT (delegated decision D1, 2026-11-20). The grade workflow operations gated by `loadSignedAcademicPolicy` stay refused for a school until it signs its own policy. |
| Privacy-rights cells: separate addendum / single signature | Separate addendum (J-C21). AC-008 and AC-009 stay PENDING and block activation until counsel's addendum (LB-08) is signed. |
| N/A receipt groups approved (RG-A1, A2, C1-C6, C7, B1) | RG-A1, RG-A2, RG-C1 to RG-C5, RG-C7 and RG-B1, as worded in section 3. RG-C6 is conditional: it takes effect only once the LB-34 Bearer-denial test passes on dev and section 2 admits no native-Bearer operation (C-6). All take effect after TRUST-R2, which landed 2026-11-24. |
| Preconditions confirmed (K14 reconciled; school-agnostic ruling C-1 accepted or school named; rebind drafted and reviewed) | K14 reconciled: O-1, and `k14-tools/reconcile.py --check` CHECK OK on 2026-11-25. C-1 school-agnostic is accepted. The rebind patch is drafted and independently reviewed (`docs/audit/PROFILE_R1_AMENDMENT_REVIEW_20261125.md`; all 10 findings fixed). The C-8 delta review found no verdict affected, and the O-9 second classification is done. The reversal dates in section 4 (TRUST-R2 after 2026-11-16; the 2026-11-28 admission condition) are re-affirmed by this signature. |
| Changes requested (if APPROVE WITH CHANGES) | None |
| Owner name | |
| Date | |
| Decision (APPROVE / APPROVE WITH CHANGES / REJECT) | APPROVE |
| Signature (owner-authored signed commit or PR approval) | |

> **Delegation note (2026-11-20).** The owner wrote in the working session: "for my decisions waiting, use advisor and jev to make them". The CTO decided the grade-row question and the approval direction after an advisor review and Jev typed judgments. Those two entries were written into the owner fields above and are now moved out of section 7: every field above is a blank owner entry, the grade-row decision is carried by the amendment patch in `docs/product/pending-bound-edits/`, and no approval direction is recorded at all. ADR-007 production trust decisions stay with the owner, and this receipt still admits nothing until the ADR-007 verifier exists.

> **Delegation note (2026-11-25).** The owner wrote in chat at 16:06 CST on 2026-11-25, verbatim: "use advosor to make all those decisions, you have jev too". Delegation scope: those 16:06 CST words cover the nine-item owner list the owner gave at 16:04 CST on 2026-11-25, and nothing else. The text of that nine-item list is not reproduced in any repository source, so the owner restates the nine items at signing; the rulings are recorded in section 9 as "delegated advisor decision 2026-11-25" and in the amendment patch. These are delegated decisions: not an owner review, not an owner signature and not an owner approval. Every field above stays blank, no digest is entered, and the owner may reverse any ruling. Section 4 records the TRUST-R2 landing and the standing 2026-11-28 condition that the signature re-affirms.

## 8. Digests of the inputs (shasum -a 256; re-compute at signing)

The second value column was computed on 2026-11-25 with `shasum -a 256` on this
tree (branch `docs/profile-r1-receipt-20261120`, commit `916c03b235`). The base
values are kept unchanged.

| File | SHA-256 (base commit, as recorded) | SHA-256 at 2026-11-25 | Changed since base? | Matches reconciliation record? |
| --- | --- | --- | --- | --- |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` | `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2` | `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2` | no (the amendment is a pending patch, not an applied edit) | yes |
| `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` | `5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3` | `5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3` | no | yes |
| `docs/product/PRODUCT_SPEC.md` | `04193ec098f1e8f5c3773596fa8ed0f18870873adf18d07e7d00dbce00b2a5c9` | `04193ec098f1e8f5c3773596fa8ed0f18870873adf18d07e7d00dbce00b2a5c9` | no | **no** (reconciliation: `34bd6adf9b2470617b2b06a28718eac0a449432e771cd4138cc54f79e86957a2`) |
| `docs/architecture/BLUEPRINT_RECONCILIATION.json` | `d468ad48cb91adc1ec60a1b82ad5478badc612de69c563056a00a8b9a3cd860d` | `ed38510dbefb9d7e50b1fe0a466f24fe28d660e420eb007ae796fc2339fd250d` | **changed (C-8)** | **no** (reconciliation: `af1b87eb724b477db0b87cd6c159dd40190887514761581ed2f51d4ae40b26a4`) |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json` (first record) | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` | `af5dec61dff0bc9e6607c0db0b6543d149787d367e095c46d86d855d8613ea1d` | no | n/a |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json` (blind record) | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` | `35f7a939f48217e68a2187b5659636a13e2eab70c68707aae92e3fea6723ec45` | no | n/a |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json` | `bce8c6d57b746b00a2f6818539e609c8cbb576774957ec28e39b4e724793d104` | `bce8c6d57b746b00a2f6818539e609c8cbb576774957ec28e39b4e724793d104` | no | n/a |
| `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_V2.md` | `a459a9191302245ce7b81d828151d0a1c174f5cb80a381a0e9c218438817233d` | `a459a9191302245ce7b81d828151d0a1c174f5cb80a381a0e9c218438817233d` | no | n/a |

One file changed since the base commit: `docs/architecture/BLUEPRINT_RECONCILIATION.json`
(C-8). Applying the pending profile amendment will change the profile digest too;
the delta review must cover that change, and the owner enters the amended digest
at signing.

The reconciliation tool is `docs/product/release-profiles/k14-tools/reconcile.py` (`--check` detects drift). No tool in the sources computes the
amended-profile digest; that is bound by the governed rebind and the owner's recomputation.

## 9. Conflicts between sources (listed; each carries its 2026-11-25 delegated ruling)

- **C-1 School named vs school-agnostic.** E:59 precondition 2 and reversal "school is not named by 2026-10-23" vs OWNER-2026-11-07-B "v1 ships school-agnostic ... LB-04 moves from a pre-ship input to an onboarding input".
  - **Ruling (delegated advisor decision 2026-11-25):** School-agnostic: v1 ships with no school identity, locale or currency built in. LB-04 and LB-07 become onboarding inputs, and ADR-009 precondition 2 counsel clears before that school's real data is entered. LB-07 follows LB-04 because v1 ships school-agnostic and school policy values belong to a named school, so they cannot exist before that school does. The legal matrix and agreement (LB-08) is not reclassified: it stays a pre-enable blocker in profile section 10 item 2 (section 4). Basis: OWNER-2026-11-07-B.
- **C-2 Dates.** E:27-28 (R1 latest 2026-11-06 / 2026-11-16 single-signature option; R2 by 2026-11-20) vs the 2026-11-07 re-plan (receipts issued at M4, 2026-11-28, M5 not before 2026-12-01). The calendar rows E:21 (Stage A, 2026-11-09) and E:33 (T0 2026-12-12) are also from the 10-07 record, which OWNER-2026-11-07-A item 4 says has "lapsed".
  - **Ruling (delegated advisor decision 2026-11-25):** The 2026-11-07 re-plan governs the schedule, and the recorded dates did not lapse with the calendar. TRUST-R2 landed 2026-11-24, after the recorded 2026-11-16 reversal date; the 2026-11-28 admission condition is recorded the same way. The signature re-affirms both (section 4). Basis: OWNER-2026-11-07-A item 4.
- **C-3 Row count.** Profile file lists 46 (P:64); E:59 says 54 (or 46 if grade policy not supplied by 2026-11-06); J-C25 says 54 or 55 (E:598); O-3 says 55; third row ID unassigned.
  - **Ruling (delegated advisor decision 2026-11-25):** 55 rows: the 46 list A rows, four promoted from list B, four further named rows, and the enrolment batch row. The third row's operation ID is unassigned in every source read; it must be assigned before binding and is an open item, recorded as `UNASSIGNED` in the amendment patch and not invented. Basis: O-3.
- **C-4 Grade-policy rows.** E:59 makes the eight grade rows depend on a school policy by 2026-11-06; the school-agnostic ruling (C-1) means no school policy exists pre-ship (LB-07 is OPEN). Unresolved in sources.
  - **Ruling (delegated advisor decision 2026-11-25):** Grade rows kept. The ship-date cut-off is gone. The grade workflow operations that `loadSignedAcademicPolicy` gates (draft, submit, review/approve, publish, withdraw and correct; list A #30-#35: `backend/src/academic-publication/grade-draft.service.ts:60`, `grade-submission.service.ts:45`, `grade-review.service.ts:44,66`, `grade-publication.service.ts:44,123`, `grade-correction.service.ts:37`) are refused per tenant and school until that school signs its own academic and assessment policy. `BP-ASSESSMENT-POLICY-001` (#20) and `BP-ASSESSMENT-DEFINE-001` (#29) are how a school authors and signs that policy and defines its assessments, and are not refused by that gate. Basis: the 2026-11-20 delegated grade-row decision, recorded at the section 7 "Grade rows (8)" entry and its 2026-11-20 delegation note (owner words: "for my decisions waiting, use advisor and jev to make them"); applied in the amendment patch.
- **C-5 Appeals/moderation.** E:59 "conditional on the school's written policy" vs O-7 "No appeal stage in v1".
  - **Ruling (delegated advisor decision 2026-11-25):** No appeals or moderation stage in v1: `BP-GRADE-APPEAL-001` and `BP-GRADE-MODERATE-001` stay out whatever the school's policy says. Basis: O-7.
- **C-6 RG-C6 wording.** E:110 "recorded limit" wording vs J-C02 (E:116) "no longer applies".
  - **Ruling (delegated advisor decision 2026-11-25):** The J-C02 wording governs: RG-C6 is worded to ADR-007-A7(i) (a Bearer-authenticated request is denied at stage two, and LB-34 tests a direct Bearer call to an enabled operation), and it is listed only once that test passes on `dev` and while no native-Bearer operation is admitted. The stale "no Flutter artifact" reason is not used. Basis: judge amendments govern (J-C02).
- **C-7 Hosting.** E:444-448 / LB-28 and the 2026-11-07 free-hosting decision vs OWNER-2026-11-07-C suspending it (hosting is outside this receipt either way).
  - **Ruling (delegated advisor decision 2026-11-25):** Hosting is outside this receipt. OWNER-2026-11-07-C leaves the production target open, and nothing here chooses a host or a provider. Basis: OWNER-2026-11-07-C.
- **C-8 Input digests drifted.** PRODUCT_SPEC.md and BLUEPRINT_RECONCILIATION.json no longer match the digests the reconciliation recorded (section 8); the reviews were run on earlier bytes, and E:86 says digests change if verdicts change.
  - **Ruling (delegated advisor decision 2026-11-25):** Evidence, not a ruling. The digests are recomputed at 2026-11-25 in section 8: `docs/architecture/BLUEPRINT_RECONCILIATION.json` changed (base `d468ad48…`, now `ed38510d…`) and the other seven are unchanged since the base commit; `PRODUCT_SPEC.md` still differs from the digest the reconciliation recorded, as this conflict states. A delta review of that change is still required before signing. Basis: C-8 evidence instruction.
- **C-9 K14 validity.** K14 record is "COMPLETE_WITH_DISCLOSED_EXPOSURE (record may be void ... owner ruling needed)" (`..._SUBSET_REVIEW_RESULT_K14.md:3`) vs owner O-1 "Accept it with its disclosure". The first record states its own independence is LIMITED (`..._SUBSET_REVIEW_RESULT.md:8`).
  - **Ruling (delegated advisor decision 2026-11-25):** The K14 record stands with its disclosed exposure, and the first record's LIMITED independence is recorded, not corrected. No re-review is ordered here. Basis: O-1.
- **C-10 Exclusions.** E:119-127 (F03: authorize list by digest, one receipt) vs O-9 (no exclusion stands until an independent second classifier acts).
  - **Ruling (delegated advisor decision 2026-11-25):** No exclusion and no MISFIT removal stands until the O-9 second classifier has run, per acceptance ID; offline and native exclusions stay void until LB-18 and RG-C6 are evidenced. No exclusion may be relied on for this receipt. Basis: O-9.
- **C-11 Profile status text.** The profile file is "DRAFT ... (proposed)" and its section 10 item 1 predates the 54/55-row subject; amendments exist only in decision records until the rebind.
  - **Ruling (delegated advisor decision 2026-11-25):** Fixed by this amendment set: the pending patch replaces the stale row counts, the conditional grade wording, the appeal and moderation candidates and the RG-C6 reason, and leaves the status text DRAFT. Basis: none in the ruling table; the amendment set is the fix.
- **C-12 Receipt form.** OWNER-DOC-001 header Status is "OPEN" (OWNER-DOC-001.md:7) while E:59 and E:360 treat Q2's signed-commit form as decided; no answer entry for Q2 was found in E.
  - **Ruling (delegated advisor decision 2026-11-25):** Receipt form is the owner's signed commit carrying the exact digests. No owner entry is made here and no digest is entered in section 7. Basis: OWNER-DOC-001 Q2 recommendation; the signature stays with the owner. At signing (2026-11-25) section 7 was completed and the decided Q2 form applied: per-group receipt files and `profile-r1/ACKNOWLEDGEMENT.md` carry the pre-rebind digests.
