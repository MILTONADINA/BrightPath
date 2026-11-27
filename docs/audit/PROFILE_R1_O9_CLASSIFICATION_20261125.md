# PROFILE-R1 — O-9 independent per-ID classification of acceptance IDs (2026-11-25)

Owner decision O-9 (`docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md`):
"Require a per-ID classification by an independent second classifier before any
exclusion receipt. No exclusion stands until then." LB-06-F03
(`docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`) binds an
exclusion or MISFIT removal only where **both** independent records classify the
acceptance ID PARTIAL or MISFIT; where they differ the clause stays attached.

This file is that per-ID classification by a fresh, independent classifier. It
proposes verdicts only: it approves nothing, settles no register cell, issues no receipt.

## 1. How the candidate exclusion set was found (blind pass)

- Inputs read before opening any review record or the reconciliation:
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md` (SHA-256 44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2),
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_V2.md` (a459a9191302245ce7b81d828151d0a1c174f5cb80a381a0e9c218438817233d),
  `docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` (5d5cc38b321122a88fe48114a43cd90746714522386263fa872e7c3e145185d3),
  `docs/product/PRODUCT_SPEC.md` (04193ec098f1e8f5c3773596fa8ed0f18870873adf18d07e7d00dbce00b2a5c9), and
  `docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07-K14.md` plus the R5 extract
  `OWNER_DECISIONS_2026-10-07.K14-EXTRACT.md`.
- Candidate set: the union of the `acceptance_ids` cells in
  `PRODUCT_REQUIREMENT_REGISTER.csv` for every subject row named in brief §4
  (46 list A rows + 6 added list A rows + 29 control prerequisites, per
  OWNER-DOC-001-Q4 option W; the two onboarding rows carry no register acceptance
  IDs; the eight grade rows are kept in the subject but flagged ⊘ because LB-05/O-7
  can drop them). Result: 415 row-ID pairs, 407 unique acceptance IDs, each with its
  acceptance text from `PRODUCT_SPEC.md`.
- Every ID was classified FIT / PARTIAL / MISFIT against the profile's enabled
  operation set: staff-only, one tenant and school, portal-only, online-only
  (LB-18), one currency, no files/uploads/exports, no payment providers, no
  messaging/timetable/admissions/native, TOTP-only MFA (LB-06-F08), manual
  settlement only. PARTIAL = at least one clause of the ID has no subject in this
  profile; MISFIT = no clause of the ID has a subject here. The classification was
  fixed in this session before step 3; no entry was changed after reading the
  first record (differences are recorded, not resolved).
- **Blindness disclosure.** `docs/product/owner-decisions/LB-06-REVIEW-DECISIONS.md`
  (an owner decision packet, not a review record) was opened after deriving the
  candidate set and before finalising the table. Its F03 paragraph carries the
  first review's aggregate counts (137/94/31 list A; 101/30/10 controls) but no
  per-ID values, and no classification depends on it. The
  `*_SUBSET_REVIEW_RESULT*` files and the reconciliation were opened only in step 3.

## 2. Step-3 findings about the two existing records

- The first record (`FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json`) carries a
  per-ID class in `ac_fit_list_a` + `ac_fit_controls` (263 + 141 entries; 165
  PARTIAL/MISFIT overall). Within this 407-ID subject it lists 385 IDs.
- The K14 second record (`FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT_K14.json`)
  gives **no per-ID classes**: its `ac_fit_list_a` / `ac_fit_controls` are
  per-criterion (BP-GLOBAL-AC-001..013) summaries, and the strings PARTIAL and
  MISFIT occur nowhere in the file. The reconciliation confirms this at O-9:
  "K14: Per-criterion summaries only; no per-ID classes."
- Consequence: LB-06-F03's "both independent records classify PARTIAL or MISFIT"
  cannot be satisfied per-ID by those two records as they stand. This file supplies
  the missing per-ID classification. In the table, R1 is the first record's class;
  Agree=YES means the first record and this classifier both say PARTIAL/MISFIT —
  the only exclusions that can stand under LB-06-F03 once this record is accepted.
- 22 subject IDs are absent from the first record's fit lists (the MFA /
  SESSION-ELEVATE / PAYMENT-REVERSAL / CRASH-EVENT additions and the two
  LB-06-F02 controls' own ACs among them); they show R1="-", and where classified
  non-fit here they count as disagreement (no joint non-fit without two labels).

## 3. Per-ID table (407 acceptance IDs)

Class = this classifier (blind). R1 = first record (step 3). ⊘ = attached only to
grade rows LB-05/O-7 may drop; classification given, but no live exclusion rides it.

| Acceptance ID | Row(s) | Class | One-line reason | R1 | Agree |
| --- | --- | --- | --- | --- | --- |
| `BP-ACADEMIC-ASSIGNMENT-AC-001` | `BP-ACADEMIC-ASSIGNMENT-001` | FIT | All legs live. | FIT | no |
| `BP-ACADEMIC-CALENDAR-AC-001` | `BP-ACADEMIC-CALENDAR-001` | FIT | All legs live. | FIT | no |
| `BP-ACADEMIC-COHORT-AC-001` | `BP-ACADEMIC-COHORT-001` | FIT | All legs live. | FIT | no |
| `BP-ACADEMIC-LEVEL-AC-001` | `BP-ACADEMIC-LEVEL-001` | FIT | All legs live. | FIT | no |
| `BP-ACADEMIC-SUBJECT-AC-001` | `BP-ACADEMIC-SUBJECT-001` | FIT | All legs live. | FIT | no |
| `BP-ANALYTICS-EVENT-AC-001` | `BP-PRODUCT-ANALYTICS-001` | MISFIT | Analytics-event capture matrix (offline/retry/provider-outage device cases) attached to BP-PRODUCT-ANALYTICS-001, kept off; no event emitter ships. | PARTIAL | YES |
| `BP-ASSESSMENT-DEFINE-AC-001` ⊘ | `BP-ASSESSMENT-DEFINE-001` | FIT | All legs live. | FIT | no |
| `BP-ASSESSMENT-POLICY-AC-001` ⊘ | `BP-ASSESSMENT-POLICY-001` | FIT | All legs live. | FIT | no |
| `BP-ATTENDANCE-CAPTURE-AC-001` | `BP-ATTENDANCE-CAPTURE-001` | FIT | All legs live. | FIT | no |
| `BP-ATTENDANCE-COMMIT-AC-001` | `BP-ATTENDANCE-COMMIT-001` | PARTIAL | Offline-replay clause has no subject (queue retired); lost-response/process-restart legs stay live as online retries per profile section 6. | PARTIAL | YES |
| `BP-ATTENDANCE-CORRECT-AC-001` | `BP-ATTENDANCE-CORRECT-001` | FIT | All legs live. | PARTIAL | no |
| `BP-ATTENDANCE-POLICY-AC-001` | `BP-ATTENDANCE-POLICY-001` | FIT | All legs live. | FIT | no |
| `BP-ATTENDANCE-PROJECTION-AC-001` | `BP-ATTENDANCE-PROJECTION-001` | FIT | All legs live. | FIT | no |
| `BP-ATTENDANCE-SESSION-AC-001` | `BP-ATTENDANCE-SESSION-001` | FIT | All legs live. | FIT | no |
| `BP-AUDIT-EXPORT-AC-001` | `BP-AUDIT-INTEGRITY-001` | MISFIT | Whole AC is the BP-AUDIT-EXPORT-001 lifecycle (cohort/redaction/checkpoints survive restore); that row is disabled and C5 is out of the subject. | PARTIAL | YES |
| `BP-AUDIT-SEARCH-AC-001` | `BP-AUDIT-SEARCH-001` | FIT | All legs live. | PARTIAL | no |
| `BP-AUDIT-WRITE-AC-001` | `BP-AUDIT-WRITE-001`, `BP-AUDIT-ATOMICITY-001` | FIT | All legs live. | FIT | no |
| `BP-AUTHORITY-AC-001` | `BP-REVOCATION-001` | PARTIAL | Mutable-authority mutation discipline lives for enabled operations; 'external effect began / reconciliation' legs have no enabled provider effect. | FIT | no |
| `BP-BLUEPRINT-0004-R01-AC-001` | `BP-RELEASE-COEXISTENCE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0005-R01-AC-001` | `BP-RELEASE-ARTIFACT-001` | FIT | 'Admission' here is artifact admission; release artifact substitution is a live control test. | FIT | no |
| `BP-BLUEPRINT-0007-R01-AC-001` | `BP-RELEASE-ARTIFACT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0012-R01-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0013-R01-AC-001` | `BP-RELEASE-ARTIFACT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0013-R02-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0014-R01-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0014-R02-AC-001` | `BP-LEGAL-001` | MISFIT | Multi-region or dedicated-tenant topology gate; the profile is one region, one standalone tenant. | PARTIAL | YES |
| `BP-BLUEPRINT-0015-R01-AC-001` | `BP-AUDIT-ATOMICITY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0015-R02-AC-001` | `BP-IDENTIFIER-CONTRACT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0019-R01-AC-001` | `BP-INT-PROVIDER-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0020-R01-AC-001` | `BP-RELEASE-OPERATIONS-001` | FIT | Catalogue-mapping deletion rejects admission — live release-catalogue control. | FIT | no |
| `BP-BLUEPRINT-0020-R02-AC-001` | `BP-RELEASE-MANIFEST-001` | FIT | Same 0020 manifest/root rule; live. | FIT | no |
| `BP-BLUEPRINT-0020-R03-AC-001` | `BP-RELEASE-TCB-001` | FIT | Same 0020 rule on TCB; live bootstrap/root control. | FIT | no |
| `BP-BLUEPRINT-0021-R01-AC-001` | `BP-IDENTIFIER-CONTRACT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0025-R01-AC-001` | `BP-RELEASE-TRUST-001` | FIT | Merge-ancestry/branch-name provenance admission matches the canonical branching rules; live. | FIT | no |
| `BP-BLUEPRINT-0026-R01-AC-001` | `BP-RELEASE-ARTIFACT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0027-R01-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0027-R02-AC-001` | `BP-OPS-SIGNAL-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0028-R01-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0028-R02-AC-001` | `BP-NATIVE-DISTRIBUTION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0034-R01-AC-001` | `BP-PROGRESSION-WITHDRAW-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0034-R02-AC-001` | `BP-FIN-CORRECTION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0038-R01-AC-001` | `BP-TENANT-PROVISION-001` | FIT | Explicitly includes standalone one-leaf topology — matches LB-06-F07. | FIT | no |
| `BP-BLUEPRINT-0040-R01-AC-001` | `BP-TENANT-PROVISION-001` | FIT | Tenant-creation retry and cross-tenant support denial are live isolation tests. | PARTIAL | no |
| `BP-BLUEPRINT-0041-R01-AC-001` | `BP-PRINCIPAL-BIND-001` | PARTIAL | Contact-reuse merge guard is testable only for staff records; the applicant and payer record legs have no enabled subject. | PARTIAL | YES |
| `BP-BLUEPRINT-0042-R01-AC-001` | `BP-IDENTITY-PASSWORD-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0043-R02-AC-001` | `BP-PRINCIPAL-BIND-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0045-R01-AC-001` | `BP-GRANT-ISSUE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0045-R03-AC-001` | `BP-GRANT-REVOKE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0047-R01-AC-001` | `BP-INVITATION-ISSUE-001` | FIT | Invitation accept-vs-revoke race is live. | FIT | no |
| `BP-BLUEPRINT-0047-R02-AC-001` | `BP-INVITATION-ACCEPT-001` | FIT | Same 0047 race rule on INVITATION-ACCEPT; live. | FIT | no |
| `BP-BLUEPRINT-0050-R01-AC-001` | `BP-ACADEMIC-CALENDAR-001` | MISFIT | Seat-capacity reservation race attached to BP-ACADEMIC-CALENDAR-001; calendar configuration has no seat capacity to race (brief §7.1 worked example). | PARTIAL | YES |
| `BP-BLUEPRINT-0050-R02-AC-001` | `BP-ACADEMIC-COHORT-001` | FIT | Seat-capacity race fits BP-ACADEMIC-COHORT-001, which owns cohort capacity. | FIT | no |
| `BP-BLUEPRINT-0050-R03-AC-001` | `BP-ACADEMIC-ASSIGNMENT-001` | MISFIT | Same seat-capacity text attached to BP-ACADEMIC-ASSIGNMENT-001; staff assignment has no seat reservation to race. | PARTIAL | YES |
| `BP-BLUEPRINT-0051-R01-AC-001` | `BP-ENROLMENT-CREATE-001` | PARTIAL | Enrolment-from-accepted-offer premise is replaced by the F01 onboarding prerequisite; the no-guardian-grant/no-invoice absence legs and 'no future promotion' leg remain testable, transfer leg has no subject. | PARTIAL | YES |
| `BP-BLUEPRINT-0053-R01-AC-001` | `BP-ATTENDANCE-SESSION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0053-R02-AC-001` | `BP-ATTENDANCE-POLICY-001` | FIT | Two configured sessions distinctness and UNMARKED roster init are pure online attendance behaviour. | FIT | no |
| `BP-BLUEPRINT-0054-R01-AC-001` | `BP-ATTENDANCE-COMMIT-001` | MISFIT | Opens and hinges on replaying an offline aggregate; the online denominator/correction half is carried by sibling ACs, so no clause has a live subject once the queue is retired. | PARTIAL | YES |
| `BP-BLUEPRINT-0054-R02-AC-001` | `BP-ATTENDANCE-CORRECT-001` | MISFIT | Same offline-aggregate-replay carrier attached to ATTENDANCE-CORRECT; no offline subject in the profile. | PARTIAL | YES |
| `BP-BLUEPRINT-0054-R03-AC-001` | `BP-ATTENDANCE-PROJECTION-001` | MISFIT | Same offline-aggregate-replay carrier attached to ATTENDANCE-PROJECTION; no offline subject in the profile. | PARTIAL | YES |
| `BP-BLUEPRINT-0055-R01-AC-001` ⊘ | `BP-GRADE-DRAFT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0055-R02-AC-001` ⊘ | `BP-GRADE-SUBMIT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0055-R04-AC-001` ⊘ | `BP-GRADE-APPROVE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0055-R05-AC-001` ⊘ | `BP-GRADE-PUBLISH-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0055-R06-AC-001` ⊘ | `BP-GRADE-CORRECT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0055-R07-AC-001` ⊘ | `BP-GRADE-WITHDRAW-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0057-R01-AC-001` | `BP-FIN-MANUAL-SETTLEMENT-001` | FIT | Invoice creation implies no settlement/refund approval and per-amount currency provenance — all legs exercise enabled manual finance rows. | FIT | no |
| `BP-BLUEPRINT-0058-R04-AC-001` | `BP-PAYMENT-ALLOCATE-001` | MISFIT | Refund/allocation race against a late authenticated provider callback; neither refund rows nor provider callbacks are enabled. | MISFIT | YES |
| `BP-BLUEPRINT-0066-R01-AC-001` | `BP-IDENTIFIER-CONTRACT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0067-R01-AC-001` | `BP-IDENTIFIER-CONTRACT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0067-R02-AC-001` | `BP-AUDIT-ATOMICITY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0068-R01-AC-001` | `BP-AUDIT-ATOMICITY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0068-R02-AC-001` | `BP-AUDIT-INTEGRITY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0068-R03-AC-001` | `BP-AUDIT-WRITE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0071-R01-AC-001` | `BP-RELEASE-ACTIVATION-001` | PARTIAL | Specialist-prototype dependency enumeration has few enabled prototypes (sync/job/export legs dead); the family-label-cannot-authorize rule stays testable on the enabled catalogue. | FIT | no |
| `BP-BLUEPRINT-0072-R01-AC-001` | `BP-RELEASE-COEXISTENCE-001` | FIT | Expand/backfill/contract coexistence and rollback admission are live release controls. | FIT | no |
| `BP-BLUEPRINT-0073-R01-AC-001` | `BP-RELEASE-COEXISTENCE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0075-R01-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0079-R01-AC-001` | `BP-AUDIT-SEARCH-001` | PARTIAL | Cross-tenant support-read denial leg is live as an absence test; 'expiry during export stops disclosure' leg has no export. | PARTIAL | YES |
| `BP-BLUEPRINT-0082-R01-AC-001` | `BP-PAGE-COMPLETENESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0082-R02-AC-001` | `BP-REPORT-VIEW-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0084-R01-AC-001` | `BP-TENANT-PROVISION-001` | FIT | Failure injection across provisioning writes is live. | FIT | no |
| `BP-BLUEPRINT-0085-R01-AC-001` | `BP-TENANT-PROVISION-001` | FIT | Duplicate-bootstrap race and custom-domain non-authentication are live. | PARTIAL | no |
| `BP-BLUEPRINT-0086-R03-AC-001` | `BP-SAAS-ACTIVATE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0087-R01-AC-001` | `BP-ACADEMIC-ASSIGNMENT-001` | PARTIAL | Cross-leaf move refusal is exercisable only on the group-shaped isolation seed; rename/archive leg live. | PARTIAL | YES |
| `BP-BLUEPRINT-0088-R01-AC-001` | `BP-REPORT-VIEW-001` | PARTIAL | Minimum-aggregate rule is testable on the isolation-seed group shape (J-C17 tenants A/B); clinical/guardian resource legs have no enabled module. | FIT | no |
| `BP-BLUEPRINT-0089-R01-AC-001` | `BP-RELEASE-ACTIVATION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0091-R02-AC-001` | `BP-TENANT-RESTRICT-001` | PARTIAL | Restrict-stops-new-effects core is live; dispute/export/reconciliation path legs have no provider effect or export subject (manual settlement only). | PARTIAL | YES |
| `BP-BLUEPRINT-0091-R03-AC-001` | `BP-REVOCATION-001` | PARTIAL | Same 0091 text on REVOCATION; same dead provider-effect legs. | PARTIAL | YES |
| `BP-BLUEPRINT-0092-R01-AC-001` | `BP-TENANT-RESTRICT-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0094-R01-AC-001` | `BP-LEGAL-001` | PARTIAL | Residency-claim/contract legs live against counsel's matrix; data_region switch with no migration is moot at one region (J-C06). | FIT | no |
| `BP-BLUEPRINT-0094-R02-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0095-R01-AC-001` | `BP-LEGAL-001` | MISFIT | Regional replica / cross-border expansion evidence gate; single region, single tenant (J-C06), no network expansion in this profile. | PARTIAL | YES |
| `BP-BLUEPRINT-0096-R01-AC-001` | `BP-REVOCATION-001` | FIT | Two-instance revocation-vs-positive-cache is live (pages of at most 100 rows against multi-instance backend evidence). | FIT | no |
| `BP-BLUEPRINT-0097-R01-AC-001` | `BP-REVOCATION-001` | FIT | Capability/provider revalidation on revoke is exercised by the enabled grant/session paths. | PARTIAL | no |
| `BP-BLUEPRINT-0099-R01-AC-001` | `BP-OPS-SIGNAL-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0101-R03-AC-001` | `BP-IDENTITY-MFA-001` | MISFIT | Browser OAuth state/PKCE swap and WebAuthn-route presence; OAuth and passkey identity rows are disabled (profile section 8) so no such routes exist to probe. | - | no |
| `BP-BLUEPRINT-0102-R01-AC-001` | `BP-IDENTITY-PASSWORD-001` | PARTIAL | Ceremony-disable denial and replay/expiry/outage legs live; 'without falling back to SMS' and the provider-outage leg reference disabled SMS and provider channels. | FIT | no |
| `BP-BLUEPRINT-0102-R04-AC-001` | `BP-IDENTITY-MFA-001` | PARTIAL | Same 0102 text on IDENTITY-MFA; same dead SMS-fallback leg. | - | no |
| `BP-BLUEPRINT-0102-R05-AC-001` | `BP-IDENTITY-RECOVERY-001` | PARTIAL | Same 0102 text on IDENTITY-RECOVERY; same dead SMS-fallback leg. | FIT | no |
| `BP-BLUEPRINT-0103-R01-AC-001` | `BP-TENANT-PROVISION-001` | FIT | Registration interrupt/recovery is live on the bind path. | FIT | no |
| `BP-BLUEPRINT-0103-R02-AC-001` | `BP-PRINCIPAL-BIND-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0104-R01-AC-001` | `BP-IDENTITY-PASSWORD-001` | PARTIAL | Identity-opaque outcomes leg is live (safety clause kept per LB-06-F03); 'native provider ceremony not listed as NestJS HTTP operation' leg has no native ceremonies. | PARTIAL | YES |
| `BP-BLUEPRINT-0104-R02-AC-001` | `BP-PRINCIPAL-BIND-001` | PARTIAL | Same 0104 text on IDENTITY-PASSWORD; same native-ceremony leg dead. | PARTIAL | YES |
| `BP-BLUEPRINT-0105-R01-AC-001` | `BP-TENANT-PROVISION-001` | FIT | Provisioning validation of country/institution/legal acknowledgement — live on the single-tenant provisioning path. | FIT | no |
| `BP-BLUEPRINT-0106-R01-AC-001` | `BP-SAAS-ACTIVATE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0107-R01-AC-001` | `BP-SESSION-CREATE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0108-R01-AC-001` | `BP-INVITATION-ISSUE-001` | PARTIAL | Above-ceiling/conflicting-duty rejection legs live; 'sibling-school scope' request leg has no sibling school in the cohort. | FIT | no |
| `BP-BLUEPRINT-0109-R02-AC-001` | `BP-PRINCIPAL-BIND-001` | FIT | Absence assertion: saving a prospective contact creates no principal/guardian/payer/tenant membership — live test on the invitation/bind path. | MISFIT | no |
| `BP-BLUEPRINT-0113-R01-AC-001` | `BP-IDENTITY-RECOVERY-001` | FIT | Recovery ceremony distributed-attack budgeting is live. | FIT | no |
| `BP-BLUEPRINT-0113-R02-AC-001` | `BP-IDENTITY-PASSWORD-001` | FIT | Shared-NAT lockout isolation is live (J-C22). | FIT | no |
| `BP-BLUEPRINT-0115-R01-AC-001` | `BP-PRINCIPAL-BIND-001` | FIT | Principal-bind ceremony adverse cases are live. | PARTIAL | no |
| `BP-BLUEPRINT-0116-R01-AC-001` | `BP-IDENTITY-RECOVERY-001` | FIT | Recovery flow adverse cases are live. | FIT | no |
| `BP-BLUEPRINT-0117-R01-AC-001` | `BP-SESSION-CREATE-001` | PARTIAL | Browser-state/HttpOnly/CSRF/provider-token audit is live; the offline leg of the login/refresh/logout sweep has no distinct subject. | FIT | no |
| `BP-BLUEPRINT-0118-R01-AC-001` | `BP-SESSION-ELEVATE-001` | FIT | All legs live. | - | no |
| `BP-BLUEPRINT-0119-R01-AC-001` | `BP-SESSION-REFRESH-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0119-R02-AC-001` | `BP-SESSION-REVOKE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0120-R01-AC-001` | `BP-SESSION-REFRESH-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0121-R01-AC-001` | `BP-SESSION-CREATE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0123-R01-AC-001` | `BP-SESSION-REFRESH-001` | PARTIAL | BFF CAS-refresh race and no-raw-fallback clauses live; 'native SDK refresh' leg has no native app (safety clause kept attached per LB-06-F03). | PARTIAL | YES |
| `BP-BLUEPRINT-0124-R01-AC-001` | `BP-SESSION-REVOKE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0125-R01-AC-001` | `BP-SESSION-REVOKE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0126-R01-AC-001` | `BP-SESSION-REFRESH-001` | FIT | Provider outage/partial storage/concurrent rotation/response-loss cases all exercise the BFF-held provider session in this profile. | FIT | no |
| `BP-BLUEPRINT-0126-R02-AC-001` | `BP-SESSION-REVOKE-001` | FIT | Same 0126 shared text on SESSION-REFRESH; every leg acts on the BFF session chain. | FIT | no |
| `BP-BLUEPRINT-0129-R01-AC-001` | `BP-RELEASE-OPERATIONS-001` | FIT | Catalogue entry purpose/scope/duties admission is live (LB-09 catalogue). | FIT | no |
| `BP-BLUEPRINT-0130-R03-AC-001` | `BP-ACADEMIC-ASSIGNMENT-001` | PARTIAL | Post-expiry teacher denial and support-access fencing legs live; 'payer requests pickup/clinical data' leg has no payer actor or clinical module. | PARTIAL | YES |
| `BP-BLUEPRINT-0131-R01-AC-001` | `BP-GRANT-ISSUE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0132-R01-AC-001` | `BP-GRANT-ISSUE-001` | FIT | Assignment issue idempotency race is live on GRANT-ISSUE. | FIT | no |
| `BP-BLUEPRINT-0133-R01-AC-001` | `BP-GRANT-ISSUE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0136-R01-AC-001` | `BP-SESSION-CREATE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0137-R01-AC-001` | `BP-RELEASE-OPERATIONS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0137-R02-AC-001` | `BP-RELEASE-ACTIVATION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0139-R01-AC-001` | `BP-REVOCATION-001` | PARTIAL | Queue-vs-provider-initiation windows largely reference disabled provider effects; the revoke-before-effect/audit ordering leg lives. | PARTIAL | YES |
| `BP-BLUEPRINT-0140-R01-AC-001` | `BP-AUDIT-WRITE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0140-R02-AC-001` | `BP-AUDIT-INTEGRITY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0141-R02-AC-001` | `BP-RELEASE-OPERATIONS-001` | MISFIT | Forged provider webhook callback denial; no callback/webhook operation is enabled or catalogued (profile: no provider payments). | PARTIAL | YES |
| `BP-BLUEPRINT-0143-R01-AC-001` | `BP-IDENTITY-PASSWORD-001` | FIT | BFF-mediated auth with no secret material in writes is live. | FIT | no |
| `BP-BLUEPRINT-0143-R02-AC-001` | `BP-IDENTITY-RECOVERY-001` | FIT | Same 0143 family on recovery; live. | FIT | no |
| `BP-BLUEPRINT-0144-R01-AC-001` | `BP-IDENTITY-PASSWORD-001` | PARTIAL | Credential-column inventory/rehearsal discipline lives in evidence form, but the legacy-column removal has no subject on a migrations-built project (J-C05 N/A-by-construction contingency). | PARTIAL | YES |
| `BP-BLUEPRINT-0144-R02-AC-001` | `BP-IDENTITY-MFA-001` | PARTIAL | Same 0144 contingency family; N/A-by-construction per J-C05 unless the contingency fires. | - | no |
| `BP-BLUEPRINT-0145-R01-AC-001` | `BP-IDENTITY-PASSWORD-001` | FIT | Password policy paste/Unicode/length testing is live. | FIT | no |
| `BP-BLUEPRINT-0146-R01-AC-001` | `BP-IDENTITY-RECOVERY-001` | FIT | Recovery token handling is live. | FIT | no |
| `BP-BLUEPRINT-0147-R01-AC-001` | `BP-IDENTITY-RECOVERY-001` | FIT | Recovery/setup ceremony is live. | FIT | no |
| `BP-BLUEPRINT-0147-R02-AC-001` | `BP-SESSION-REVOKE-001` | FIT | Same 0147 family on REVOKE; live. | FIT | no |
| `BP-BLUEPRINT-0148-R01-AC-001` | `BP-IDENTITY-MFA-001` | FIT | All legs live. | - | no |
| `BP-BLUEPRINT-0149-R01-AC-001` | `BP-IDENTITY-MFA-001` | PARTIAL | No-automatically-weaker-elevation rule lives (TOTP-only, F08); the SMS/email-fallback-request leg has no SMS channel. | - | no |
| `BP-BLUEPRINT-0149-R02-AC-001` | `BP-SESSION-ELEVATE-001` | PARTIAL | Same 0149 text on SESSION-ELEVATE; same dead SMS-fallback leg. | - | no |
| `BP-BLUEPRINT-0150-R01-AC-001` | `BP-IDENTITY-MFA-001` | FIT | All legs live. | - | no |
| `BP-BLUEPRINT-0150-R02-AC-001` | `BP-SESSION-ELEVATE-001` | FIT | All legs live. | - | no |
| `BP-BLUEPRINT-0151-R01-AC-001` | `BP-IDENTITY-MFA-001` | FIT | All legs live. | - | no |
| `BP-BLUEPRINT-0152-R01-AC-001` | `BP-IDENTITY-MFA-001` | FIT | All legs live. | - | no |
| `BP-BLUEPRINT-0154-R01-AC-001` | `BP-SESSION-REVOKE-001` | PARTIAL | Privacy-safe session list and security-actor revoke halves live; 'revoke during offline work / unsynced reconciliation' clause has no subject (kept as absence test per O-2). | PARTIAL | YES |
| `BP-BLUEPRINT-0155-R01-AC-001` | `BP-SESSION-REVOKE-001` | PARTIAL | Stolen-handle/fixation/clock-expiry clauses live; offline-replay clause has no subject after LB-18. | PARTIAL | YES |
| `BP-BLUEPRINT-0155-R02-AC-001` | `BP-REVOCATION-001` | PARTIAL | Same 0155 text on REVOCATION: online denial clauses live, offline-replay clause dead. | PARTIAL | YES |
| `BP-BLUEPRINT-0157-R01-AC-001` | `BP-OPS-SIGNAL-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0157-R02-AC-001` | `BP-LEGAL-001` | FIT | Login/recovery event field-scrubbing and retention schedule are live BFF/session behaviours. | FIT | no |
| `BP-BLUEPRINT-0158-R01-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0159-R01-AC-001` | `BP-AUDIT-WRITE-001` | FIT | Audit-failure injection across login/invite/recovery/factor/elevation is live on enabled ceremonies. | PARTIAL | no |
| `BP-BLUEPRINT-0159-R02-AC-001` | `BP-OPS-SIGNAL-001` | FIT | Same 0159 family on OPS-SIGNAL; live. | PARTIAL | no |
| `BP-BLUEPRINT-0169-R01-AC-001` | `BP-LEGAL-001` | MISFIT | Activity/clinic/library/boarding proposal gate; none of those modules is enabled, so no proposal exists to reject. | MISFIT | YES |
| `BP-BLUEPRINT-0170-R01-AC-001` | `BP-RELEASE-ACTIVATION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0173-R01-AC-001` | `BP-ACADEMIC-CALENDAR-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0174-R01-AC-001` ⊘ | `BP-ASSESSMENT-DEFINE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0174-R02-AC-001` ⊘ | `BP-ASSESSMENT-POLICY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0175-R01-AC-001` ⊘ | `BP-ASSESSMENT-POLICY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0176-R01-AC-001` ⊘ | `BP-GRADE-DRAFT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0176-R02-AC-001` ⊘ | `BP-ASSESSMENT-POLICY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0177-R01-AC-001` ⊘ | `BP-GRADE-SUBMIT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0177-R03-AC-001` ⊘ | `BP-GRADE-APPROVE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0177-R04-AC-001` ⊘ | `BP-GRADE-PUBLISH-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0177-R05-AC-001` ⊘ | `BP-GRADE-CORRECT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0177-R06-AC-001` ⊘ | `BP-GRADE-WITHDRAW-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0178-R01-AC-001` | `BP-ACADEMIC-ASSIGNMENT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0178-R02-AC-001` ⊘ | `BP-GRADE-DRAFT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0179-R01-AC-001` ⊘ | `BP-GRADE-APPROVE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0180-R01-AC-001` ⊘ | `BP-GRADE-SUBMIT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0180-R02-AC-001` ⊘ | `BP-ASSESSMENT-DEFINE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0181-R01-AC-001` ⊘ | `BP-GRADE-CORRECT-001` | PARTIAL | Append-version/fence-stale-projection clauses live; 'while guardian caches it' precondition has no guardian actor in a staff-only cohort. | PARTIAL | YES |
| `BP-BLUEPRINT-0181-R02-AC-001` ⊘ | `BP-GRADE-WITHDRAW-001` | PARTIAL | Same 0181 text on GRADE-WITHDRAW: guardian-cache leg dead, history/fence legs live. | PARTIAL | YES |
| `BP-BLUEPRINT-0182-R01-AC-001` ⊘ | `BP-GRADE-PUBLISH-001` | PARTIAL | Canary-absence probes across lists/aggregates are live; export/notifications/files/cached-offline legs have no enabled subject (still absence-verifiable but not exercisable paths). | FIT | no |
| `BP-BLUEPRINT-0182-R02-AC-001` ⊘ | `BP-GRADE-WITHDRAW-001` | PARTIAL | Same 0182 shared text on GRADE-WITHDRAW; dead legs identical to R01. | FIT | no |
| `BP-BLUEPRINT-0184-R01-AC-001` ⊘ | `BP-GRADE-DRAFT-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0184-R02-AC-001` ⊘ | `BP-GRADE-SUBMIT-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0185-R01-AC-001` ⊘ | `BP-GRADE-DRAFT-001` | PARTIAL | Restart-offline/reconnect version-conflict half has no subject; the 'no queued draft may publish' assertion survives as an absence test (safety clause per LB-06-F03). | PARTIAL | YES |
| `BP-BLUEPRINT-0186-R01-AC-001` | `BP-ATTENDANCE-CAPTURE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0186-R03-AC-001` | `BP-ATTENDANCE-PROJECTION-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0189-R01-AC-001` | `BP-OPS-SIGNAL-001` | PARTIAL | Decimal-oracle/rounding/self-approval legs live; offline restart/conflict, document reissue and publication legs have no subject. | FIT | no |
| `BP-BLUEPRINT-0191-R03-AC-001` | `BP-PRODUCT-ANALYTICS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0200-R04-AC-001` | `BP-AUDIT-ATOMICITY-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0201-R02-AC-001` | `BP-LEGAL-001` | PARTIAL | Religion/health/ethnicity field-absence legs live as onboarding minimum-data tests; scoring/reviewer-packet legs have no enabled module. | PARTIAL | YES |
| `BP-BLUEPRINT-0202-R01-AC-001` | `BP-INVOICE-ISSUE-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0203-R03-AC-001` | `BP-AUDIT-ATOMICITY-001` | PARTIAL | Revoke-vs-audit-failure ordering leg lives; dispute/narrow and queued-disclosure legs reference disabled dispute/disclosure flows. | PARTIAL | YES |
| `BP-BLUEPRINT-0204-R01-AC-001` | `BP-ENROLMENT-CREATE-001` | FIT | Enrolment concurrency is live. | PARTIAL | no |
| `BP-BLUEPRINT-0205-R01-AC-001` | `BP-ENROLMENT-CREATE-001` | FIT | Pure absence assertions ('emits no guardian/payer grant, invoice, transport, school email, marketing consent') — exactly the negative tests a staff-only, no-file profile must pass. | FIT | no |
| `BP-BLUEPRINT-0207-R02-AC-001` | `BP-LEGAL-001` | MISFIT | Handover packet and debt/library clearance; no handover workflow or library module enabled. | MISFIT | YES |
| `BP-BLUEPRINT-0210-R04-AC-001` | `BP-PROGRESSION-WITHDRAW-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0213-R01-AC-001` | `BP-PROGRESSION-WITHDRAW-001` | PARTIAL | Minimal-reason voluntary-withdrawal legs live; property/health/financial-workflow legs reference disabled modules. | PARTIAL | YES |
| `BP-BLUEPRINT-0214-R05-AC-001` | `BP-LEGAL-001` | PARTIAL | Document-field purpose/retention legs dead (no uploads — OWNER-FILE-001); the reject-unknown-fields discipline lives on typed intake. | PARTIAL | YES |
| `BP-BLUEPRINT-0215-R02-AC-001` | `BP-ENROLMENT-CREATE-001` | FIT | Enrolment idempotency race is live. | META | no |
| `BP-BLUEPRINT-0217-R01-AC-001` | `BP-LEGAL-001` | MISFIT | Employer/country contract rule constants (leave, tax, notice); no HR/payroll module in the enabled set. | MISFIT | YES |
| `BP-BLUEPRINT-0218-R01-AC-001` | `BP-PRINCIPAL-BIND-001` | MISFIT | HR recruitment-merge scenario (two applicants, payee/bank destination); no applicant or payroll actor/row is enabled. | MISFIT | YES |
| `BP-BLUEPRINT-0220-R01-AC-001` | `BP-GRANT-ISSUE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0220-R02-AC-001` | `BP-GRANT-REVOKE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0224-R01-AC-001` | `BP-LEGAL-001` | PARTIAL | Protected-trait intake screening rule partially lives in minimum-data onboarding; credit/social-media reviewer-packet legs have no subject. | MISFIT | YES |
| `BP-BLUEPRINT-0233-R01-AC-001` | `BP-LEGAL-001` | MISFIT | Payroll-run provenance gate; payroll is not part of this profile. | MISFIT | YES |
| `BP-BLUEPRINT-0243-R01-AC-001` | `BP-SESSION-REVOKE-001` | PARTIAL | Exit-revokes-at-boundary leg lives with GRANT-REVOKE/SESSION-REVOKE; payslip and payroll-recovery legs have no payroll subject. | MISFIT | YES |
| `BP-BLUEPRINT-0243-R02-AC-001` | `BP-GRANT-REVOKE-001` | PARTIAL | Same 0243 text on GRANT-REVOKE; same dead payroll legs. | MISFIT | YES |
| `BP-BLUEPRINT-0245-R01-AC-001` | `BP-OPS-SIGNAL-001` | MISFIT | Payroll/payslip and partial bank export protected-field fixtures; payroll and export rows are not part of this profile. | MISFIT | YES |
| `BP-BLUEPRINT-0247-R01-AC-001` | `BP-RELEASE-OPERATIONS-001` | FIT | Declared finance parent/installed SDK must not enable operations — live build-absence test under F-15. | FIT | no |
| `BP-BLUEPRINT-0247-R02-AC-001` | `BP-FIN-MANUAL-SETTLEMENT-001` | FIT | Same 0247 rule attached to FIN-MANUAL-SETTLEMENT; live. | FIT | no |
| `BP-BLUEPRINT-0248-R01-AC-001` | `BP-FIN-CORRECTION-001` | PARTIAL | Invoice-policy-change history legs live; the 'process a refund' leg has no enabled BP-PAYMENT-REFUND-001 (correction rows cover reversal). | PARTIAL | YES |
| `BP-BLUEPRINT-0248-R02-AC-001` | `BP-STATEMENT-VIEW-001` | PARTIAL | Same 0248 text on STATEMENT-VIEW; same dead refund leg. | PARTIAL | YES |
| `BP-BLUEPRINT-0249-R01-AC-001` | `BP-STATEMENT-VIEW-001` | PARTIAL | As-of currency-grouped projection and paging legs live (rendered for staff); 'payer' recipient role and dispute-state legs have no subject (no payer links, no provider disputes). | PARTIAL | YES |
| `BP-BLUEPRINT-0249-R02-AC-001` | `BP-FIN-VIEW-001` | PARTIAL | Same 0249 text on FIN-VIEW; same dead payer-role and dispute legs. | PARTIAL | YES |
| `BP-BLUEPRINT-0249-R03-AC-001` | `BP-PAGE-COMPLETENESS-001` | PARTIAL | Same 0249 text on PAGE-COMPLETENESS; same dead legs. | PARTIAL | YES |
| `BP-BLUEPRINT-0250-R01-AC-001` | `BP-FEE-ITEM-001` | PARTIAL | Sibling-school dual-currency policy scenario is exercisable only on the isolation seed (J-C17), never production (one school, one currency). | PARTIAL | YES |
| `BP-BLUEPRINT-0251-R01-AC-001` | `BP-FEE-ITEM-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0251-R02-AC-001` | `BP-INVOICE-ISSUE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0252-R01-AC-001` | `BP-INVOICE-ISSUE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0253-R01-AC-001` | `BP-INVOICE-ISSUE-001` | PARTIAL | Per-item refusal and no-default legs live; 'duplicate payer linkage' leg has no payer entity (LB-06-F19 records payer as text). | PARTIAL | YES |
| `BP-BLUEPRINT-0254-R01-AC-001` | `BP-INVOICE-ISSUE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0255-R01-AC-001` | `BP-INVOICE-ISSUE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0256-R02-AC-001` | `BP-FIN-CORRECTION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0258-R01-AC-001` | `BP-FIN-MANUAL-SETTLEMENT-001` | FIT | Cash/bank reference namespaces, no provider-success state, wrong school/payer/currency rejection — this is precisely the enabled manual settlement path. | FIT | no |
| `BP-BLUEPRINT-0259-R01-AC-001` | `BP-FIN-MANUAL-SETTLEMENT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0259-R02-AC-001` | `BP-PAYMENT-ALLOCATE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0260-R01-AC-001` | `BP-INT-PROVIDER-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0261-R02-AC-001` | `BP-PAYMENT-ALLOCATE-001` | MISFIT | Concurrent provider payment initiation quota races; BP-PAYMENT-INITIATE-001 and all provider payment rows are disabled. | MISFIT | YES |
| `BP-BLUEPRINT-0265-R01-AC-001` | `BP-PAYMENT-ALLOCATE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0266-R01-AC-001` | `BP-REVOCATION-001` | PARTIAL | Profile/subscription/role revocation ordering is live; 'new payments denied while service reconciles' provider-effect leg has no enabled payment. | MISFIT | YES |
| `BP-BLUEPRINT-0267-R01-AC-001` | `BP-STATEMENT-VIEW-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0268-R01-AC-001` | `BP-PAYMENT-ALLOCATE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0269-R02-AC-001` | `BP-PAYMENT-REVERSAL-001` | PARTIAL | Reversal-vs-credit headroom race legs live via BP-PAYMENT-REVERSAL-001 and BP-FIN-CORRECTION-001; provider-refund timeout leg has no provider. | - | no |
| `BP-BLUEPRINT-0269-R06-AC-001` | `BP-FIN-CORRECTION-001` | PARTIAL | Same 0269 text on FIN-CORRECTION; same provider-refund leg dead. | PARTIAL | YES |
| `BP-BLUEPRINT-0274-R01-AC-001` | `BP-FIN-VIEW-001` | PARTIAL | View/export agreement legs: view and currency-consistency legs live, export leg has no subject. | PARTIAL | YES |
| `BP-BLUEPRINT-0274-R03-AC-001` | `BP-STATEMENT-VIEW-001` | PARTIAL | Same 0274 text on STATEMENT-VIEW; same dead export leg. | PARTIAL | YES |
| `BP-BLUEPRINT-0274-R04-AC-001` | `BP-PAGE-COMPLETENESS-001` | PARTIAL | Same 0274 text on PAGE-COMPLETENESS; same dead export leg. | PARTIAL | YES |
| `BP-BLUEPRINT-0275-R01-AC-001` | `BP-FIN-VIEW-001` | MISFIT | Sibling-school payer history plus direct-byte capability/proxy recall; no multi-school production cohort, no payer actor, no byte capabilities (all BP-FILE-* disabled). | PARTIAL | YES |
| `BP-BLUEPRINT-0280-R01-AC-001` | `BP-OPS-SIGNAL-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0280-R02-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0289-R02-AC-001` | `BP-INT-PROVIDER-001` | PARTIAL | Email admitted-contract leg live (one transactional email provider); SMS-account pricing leg dead — no SMS provider in V1. | PARTIAL | YES |
| `BP-BLUEPRINT-0301-R01-AC-001` | `BP-AUDIT-ATOMICITY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0314-R02-AC-001` | `BP-ERROR-CONTRACT-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0316-R01-AC-001` | `BP-ATTENDANCE-CAPTURE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0316-R03-AC-001` | `BP-ATTENDANCE-COMMIT-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0317-R01-AC-001` ⊘ | `BP-GRADE-DRAFT-001` | PARTIAL | Device-draft offline conflict has no subject; the negative 'offline controls cannot moderate/publish' clause survives as absence test. | PARTIAL | YES |
| `BP-BLUEPRINT-0317-R02-AC-001` ⊘ | `BP-GRADE-SUBMIT-001` | PARTIAL | Same 0317 shared text on GRADE-SUBMIT: offline half no subject, absence-test half live. | PARTIAL | YES |
| `BP-BLUEPRINT-0317-R03-AC-001` ⊘ | `BP-GRADE-PUBLISH-001` | PARTIAL | Same 0317 shared text on GRADE-PUBLISH: offline half no subject, absence-test half live. | PARTIAL | YES |
| `BP-BLUEPRINT-0321-R01-AC-001` | `BP-RELEASE-OPERATIONS-001` | FIT | Absence assertion: an offline-timetable documentation row must not appear as a supported operation — directly testable against the timetable rows this profile disables (BP-RELEASE-AC-005 catalogue). | PARTIAL | no |
| `BP-BLUEPRINT-0334-R01-AC-001` | `BP-RELEASE-MANIFEST-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0334-R02-AC-001` | `BP-RELEASE-TRUST-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0336-R01-AC-001` | `BP-RELEASE-ACTIVATION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0336-R02-AC-001` | `BP-RELEASE-OPERATIONS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0336-R03-AC-001` | `BP-RELEASE-RECOVERY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0343-R01-AC-001` | `BP-INT-PROVIDER-001` | MISFIT | M-Pesa/MTN sandbox-vs-live provider authority; all payment providers are disabled (profile section 8). | PARTIAL | YES |
| `BP-BLUEPRINT-0344-R01-AC-001` | `BP-FIN-MANUAL-SETTLEMENT-001` | FIT | Absence assertions that SMS/STK/USSD/browser-redirect cannot mark settlement — live tests given manual-only settlement. | PARTIAL | no |
| `BP-BLUEPRINT-0348-R01-AC-001` | `BP-LEGAL-001` | FIT | Actual controller/purpose/retention decisions gate activation — live under LB-08 for the enabled classes. | FIT | no |
| `BP-BLUEPRINT-0351-R01-AC-001` | `BP-ACADEMIC-LEVEL-001` | PARTIAL | Calendar-version selection discipline lives; the 'does not configure unrelated tertiary/TVET institution' leg has no second institution type in the profile. | FIT | no |
| `BP-BLUEPRINT-0351-R02-AC-001` | `BP-ACADEMIC-SUBJECT-001` | PARTIAL | Same 0351 text on ACADEMIC-SUBJECT; same dead TVET leg. | FIT | no |
| `BP-BLUEPRINT-0351-R03-AC-001` | `BP-ACADEMIC-CALENDAR-001` | PARTIAL | Same 0351 text on ATTENDANCE-POLICY; same dead TVET leg. | FIT | no |
| `BP-BLUEPRINT-0356-R01-AC-001` | `BP-RELEASE-OPERATIONS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0360-R01-AC-001` | `BP-RELEASE-OPERATIONS-001` | PARTIAL | Deep-link/server-read denial and hidden-navigation clauses live; offline-replay clause has no subject. | PARTIAL | YES |
| `BP-BLUEPRINT-0360-R02-AC-001` | `BP-GRANT-REVOKE-001` | PARTIAL | Same 0360 text on GRANT-REVOKE: online denial clauses live, offline-replay clause dead. | PARTIAL | YES |
| `BP-BLUEPRINT-0361-R02-AC-001` | `BP-PRINCIPAL-BIND-001` | FIT | Bind/enrol boundary is live on staff onboarding. | MISFIT | no |
| `BP-BLUEPRINT-0364-R01-AC-001` | `BP-ERROR-CONTRACT-001` | PARTIAL | Unauthorized/revoked/disabled/unsupported-version rendering legs live; push and provider-acceptance reachability legs have no enabled subject. | PARTIAL | YES |
| `BP-BLUEPRINT-0366-R01-AC-001` | `BP-ATTENDANCE-CAPTURE-001` | PARTIAL | Teacher walkthrough legs live; 'bulk mark' leg has no enabled BP-ATTENDANCE-BULK-001 and the guardian-message clause is absence-only. | PARTIAL | YES |
| `BP-BLUEPRINT-0366-R03-AC-001` | `BP-ATTENDANCE-COMMIT-001` | PARTIAL | Same 0366 text on ATTENDANCE-COMMIT; same dead legs. | PARTIAL | YES |
| `BP-BLUEPRINT-0366-R04-AC-001` | `BP-ATTENDANCE-CORRECT-001` | PARTIAL | Same 0366 text on ATTENDANCE-CORRECT; same dead legs. | PARTIAL | YES |
| `BP-BLUEPRINT-0371-R01-AC-001` | `BP-ERROR-CONTRACT-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0379-R01-AC-001` | `BP-OPS-READINESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0381-BFF-AC-001` | `BP-BLUEPRINT-0381-BFF-001` | FIT | All legs live. | - | no |
| `BP-BLUEPRINT-0381-R01-AC-001` | `BP-SESSION-CREATE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0381-R02-AC-001` | `BP-SESSION-REFRESH-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0381-R03-AC-001` | `BP-SESSION-REVOKE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0384-R01-AC-001` | `BP-RELEASE-TCB-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0384-R02-AC-001` | `BP-RELEASE-TRUST-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0385-R01-AC-001` | `BP-RELEASE-OPERATIONS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0385-R02-AC-001` | `BP-RELEASE-ACTIVATION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0386-R01-AC-001` | `BP-RELEASE-OPERATIONS-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0386-R02-AC-001` | `BP-RELEASE-RECOVERY-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0388-AC-001` | `BP-ERROR-CONTRACT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0389-AC-001` | `BP-ERROR-CONTRACT-001` | FIT | Error contract status/code matrix including provider-degraded is exercised by the BFF-mediated provider legs enabled here. | FIT | no |
| `BP-BLUEPRINT-0390-AC-001` | `BP-ERROR-CONTRACT-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0394-AC-001` | `BP-PAGE-COMPLETENESS-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0419-FRESH006-AC-002` | `BP-SESSION-REFRESH-001` | FIT | Refresh token-rotation race on the BFF is live. | PARTIAL | no |
| `BP-BLUEPRINT-0426-AC-001` | `BP-NATIVE-TRANSPORT-TRUST-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0431-AC-001` | `BP-AUDIT-WRITE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0432-R01-AC-001` | `BP-AUDIT-SEARCH-001` | PARTIAL | Tamper-detection and read-path denial live; the export disclosure path has no enabled subject. | PARTIAL | YES |
| `BP-BLUEPRINT-0433-FRESH028-AC-001` | `BP-OPS-SIGNAL-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0433-R01-AC-001` | `BP-OPS-TELEMETRY-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0433-R03-AC-001` | `BP-CRASH-EVENT-001` | FIT | All legs live. | - | no |
| `BP-BLUEPRINT-0441-AC-001` | `BP-INT-PROVIDER-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0442-AC-001` | `BP-INT-PROVIDER-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0443-R01-AC-001` | `BP-INT-PROVIDER-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0443-R02-AC-001` | `BP-RELEASE-ACTIVATION-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0448-AC-001` | `BP-INT-PROVIDER-001` | MISFIT | Provider collection approval across Airtel/MTN/card/payout; no provider settlement exists in this profile. | PARTIAL | YES |
| `BP-BLUEPRINT-0454-R03-AC-001` | `BP-IDENTITY-RECOVERY-001` | FIT | Recovery ceremony boundary is live. | PARTIAL | no |
| `BP-BLUEPRINT-0455-R02-AC-001` | `BP-CRASH-EVENT-001` | MISFIT | Analytics-consent withdrawal with device-queued SDK events replay; no analytics SDK and no queue ships (LB-26 Option A). | - | no |
| `BP-BLUEPRINT-0455-R03-AC-001` | `BP-OPS-SIGNAL-001` | MISFIT | Same 0455 text on OPS-SIGNAL; queued-device SDK replay has no subject. | MISFIT | YES |
| `BP-BLUEPRINT-0456-R02-AC-001` | `BP-CRASH-EVENT-001` | PARTIAL | Canary-denial in crash payload is live via the seeded-canary test; the replay half and 'stops queued replay' clause have no subject. | - | no |
| `BP-BLUEPRINT-0463-AC-001` | `BP-OPS-SIGNAL-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0467-R01-AC-001` | `BP-TENANT-PROVISION-001` | FIT | Provisioning race and privilege-injection failure are live. | FIT | no |
| `BP-BLUEPRINT-0467-R02-AC-001` | `BP-PRINCIPAL-BIND-001` | FIT | Same 0467 family on PRINCIPAL-BIND; live. | FIT | no |
| `BP-BLUEPRINT-0468-R03-AC-001` | `BP-SAAS-ACTIVATE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0469-R01-AC-001` | `BP-INVITATION-ISSUE-001` | FIT | Expired/swapped invitation replay denial is live. | FIT | no |
| `BP-BLUEPRINT-0469-R02-AC-001` | `BP-INVITATION-ACCEPT-001` | FIT | Same 0469 rule on ACCEPT; live. | FIT | no |
| `BP-BLUEPRINT-0469-R03-AC-001` | `BP-INVITATION-REVOKE-001` | FIT | Same 0469 rule on REVOKE; live. | FIT | no |
| `BP-BLUEPRINT-0470-R04-AC-001` | `BP-ENROLMENT-CREATE-001` | FIT | Qualification of the enrolment prerequisite is expressly re-binded by LB-06-F01/PENDING-BOUND-EDITS. | PARTIAL | no |
| `BP-BLUEPRINT-0471-R01-AC-001` | `BP-ENROLMENT-CREATE-001` | MISFIT | Inter-school learner transfer with debt/conduct records; BP-TRANSFER-* rows are disabled and no second school exists in the cohort. | MISFIT | YES |
| `BP-BLUEPRINT-0473-R01-AC-001` | `BP-ATTENDANCE-SESSION-001` | PARTIAL | Offline-replay roster-conflict half has no subject (queue retired), but the online roster-change conflict half is testable. | PARTIAL | YES |
| `BP-BLUEPRINT-0473-R02-AC-001` | `BP-ATTENDANCE-CAPTURE-001` | PARTIAL | Offline marks replay half has no subject; typed roster-conflict-on-change is online-testable. | PARTIAL | YES |
| `BP-BLUEPRINT-0473-R04-AC-001` | `BP-ATTENDANCE-COMMIT-001` | PARTIAL | Offline marks replay half has no subject; typed roster-conflict-on-change is online-testable. | PARTIAL | YES |
| `BP-BLUEPRINT-0473-R05-AC-001` | `BP-ATTENDANCE-CORRECT-001` | PARTIAL | Offline marks replay half has no subject; typed roster-conflict-on-change is online-testable. | PARTIAL | YES |
| `BP-BLUEPRINT-0474-R01-AC-001` ⊘ | `BP-GRADE-DRAFT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0474-R02-AC-001` ⊘ | `BP-GRADE-SUBMIT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0474-R04-AC-001` ⊘ | `BP-GRADE-APPROVE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0474-R05-AC-001` ⊘ | `BP-GRADE-PUBLISH-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0474-R06-AC-001` ⊘ | `BP-GRADE-CORRECT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0474-R07-AC-001` ⊘ | `BP-GRADE-WITHDRAW-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0476-FRESH012-AC-001` | `BP-FIN-VIEW-001` | PARTIAL | Fee-version→invoice→manual settlement→allocation→correction pipeline legs live; the 'record distinct authenticated settlement' and refund legs reference disabled provider payment/refund rows. | PARTIAL | YES |
| `BP-BLUEPRINT-0476-R01-AC-001` | `BP-INVOICE-ISSUE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0476-R03-AC-001` | `BP-PAYMENT-ALLOCATE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0489-R03-AC-001` | `BP-FIN-CORRECTION-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0492-AC-001` | `BP-OPS-SIGNAL-001` | FIT | Indeterminate-workflow ageing alert is live for manual settlement/invoice states. | FIT | no |
| `BP-BLUEPRINT-0501-FRESH013-AC-001` | `BP-REPORT-VIEW-001` | PARTIAL | Two-school network projection legs run only against the isolation seed (J-C17), not the production cohort; multi-currency total leg exceeds the one-currency limit. | MISFIT | YES |
| `BP-BLUEPRINT-0511-REPORT-AC-001` | `BP-REPORT-VIEW-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0518-R01-AC-001` | `BP-ATTENDANCE-POLICY-001` | MISFIT | Course-session capture approval criteria (course-enrolment/evidence-source); the course/tertiary session model is not enabled in this profile. | MISFIT | YES |
| `BP-BLUEPRINT-0518-R02-AC-001` | `BP-ATTENDANCE-SESSION-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0518-R03-AC-001` | `BP-ATTENDANCE-CAPTURE-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0518-R05-AC-001` | `BP-ATTENDANCE-COMMIT-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0518-R06-AC-001` | `BP-ATTENDANCE-CORRECT-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0518-R07-AC-001` | `BP-ATTENDANCE-PROJECTION-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0524-R01-AC-001` | `BP-ATTENDANCE-CAPTURE-001` | MISFIT | Entire AC is offline aggregate-commit/native-course-capture custody; profile is online-only with no native app (LB-18, LB-06-F16). | MISFIT | YES |
| `BP-BLUEPRINT-0524-R02-AC-001` | `BP-ATTENDANCE-COMMIT-001` | MISFIT | Same offline-queue/native custody text as 0524-R01; no offline subject exists in this profile. | MISFIT | YES |
| `BP-BLUEPRINT-0529-R01-AC-001` | `BP-ATTENDANCE-POLICY-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0529-R02-AC-001` | `BP-ATTENDANCE-PROJECTION-001` | FIT | All legs live. | PARTIAL | no |
| `BP-BLUEPRINT-0534-R01-AC-001` | `BP-ATTENDANCE-PROJECTION-001` | MISFIT | Attendance register export generation/retrieval with byte-object grant checks; no export row is enabled (OWNER-EXPORT-001 disabled). | PARTIAL | YES |
| `BP-BLUEPRINT-0535-AC-001` | `BP-ATTENDANCE-PROJECTION-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0536-AC-001` | `BP-ATTENDANCE-PROJECTION-001` | MISFIT | Lecturer/course register statistics and export with separate retrieval capability; tertiary course model and exports both absent. | MISFIT | YES |
| `BP-BLUEPRINT-0537-AC-001` | `BP-ATTENDANCE-PROJECTION-001` | MISFIT | Institution-level attendance suppression and cross-semester trend exports; institution/network scope and export absent in a one-school profile. | PARTIAL | YES |
| `BP-BLUEPRINT-0545-R04-AC-001` | `BP-ENROLMENT-CREATE-001` | MISFIT | Tertiary application reusing school admission endpoints; admissions rows are disabled and no tertiary surface is in the profile. | MISFIT | YES |
| `BP-BLUEPRINT-0548-R04-AC-001` | `BP-PROGRESSION-WITHDRAW-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0557-AC-001` | `BP-PROGRESSION-WITHDRAW-001` | MISFIT | Library/hostel obligation retention and partial-transcript issuance on withdrawal; none of those modules or transcript rows are enabled. | PARTIAL | YES |
| `BP-BLUEPRINT-0592-R02-AC-001` ⊘ | `BP-GRADE-CORRECT-001` | MISFIT | Appeal-stage correction during transcript publication with independent reviewer; O-7 removes the appeal stage and no transcript row exists. | MISFIT | YES |
| `BP-BLUEPRINT-0593-R01-AC-001` | `BP-AUDIT-WRITE-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0593-R02-AC-001` ⊘ | `BP-GRADE-CORRECT-001` | FIT | All legs live. | FIT | no |
| `BP-BLUEPRINT-0659-R02-AC-001` ⊘ | `BP-GRADE-PUBLISH-001` | FIT | All legs live. | MISFIT | no |
| `BP-BLUEPRINT-0710-R03-AC-001` | `BP-FIN-MANUAL-SETTLEMENT-001` | FIT | All legs live. | MISFIT | no |
| `BP-CRASH-EVENT-AC-001` | `BP-CRASH-EVENT-001`, `BP-CRASH-DIAGNOSTICS-001` | FIT | All legs live. | FIT | no |
| `BP-ENROLMENT-CREATE-AC-001` | `BP-ENROLMENT-CREATE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-ERROR-CONTRACT-AC-001` | `BP-ERROR-CONTRACT-001` | FIT | All legs live. | PARTIAL | no |
| `BP-FEE-ITEM-AC-001` | `BP-FEE-ITEM-001` | FIT | All legs live. | FIT | no |
| `BP-FEE-POLICY-DRAFT-AC-001` | `BP-FEE-POLICY-DRAFT-001` | FIT | All legs live. | - | no |
| `BP-FEE-POLICY-PUBLISH-AC-001` | `BP-FEE-POLICY-PUBLISH-001` | FIT | All legs live. | - | no |
| `BP-FIN-CORRECTION-AC-001` | `BP-FIN-CORRECTION-001` | FIT | All legs live. | FIT | no |
| `BP-FIN-MANUAL-SETTLEMENT-AC-001` | `BP-FIN-MANUAL-SETTLEMENT-001` | FIT | Explicitly states a manual settlement has no provider callback or provider-success state — the enabled path itself. | PARTIAL | no |
| `BP-FIN-VIEW-AC-001` | `BP-FIN-VIEW-001` | FIT | All legs live. | FIT | no |
| `BP-GATE-AC-001` | `BP-INT-PROVIDER-001`, `BP-LEGAL-001`, `BP-OPS-READINESS-001` | PARTIAL | Legal/ops evidence gate legs live for the enabled provider set (email, hosting); sandbox provider-effect legs have no payment provider. | FIT | no |
| `BP-GRADE-APPROVE-AC-001` ⊘ | `BP-GRADE-APPROVE-001` | FIT | All legs live. | FIT | no |
| `BP-GRADE-CORRECT-AC-001` ⊘ | `BP-GRADE-CORRECT-001` | FIT | All legs live. | FIT | no |
| `BP-GRADE-DRAFT-AC-001` ⊘ | `BP-GRADE-DRAFT-001` | PARTIAL | Offline-replay clause has no subject; range/wrong-target/concurrent-edit/lost-response legs are live. | PARTIAL | YES |
| `BP-GRADE-PUBLISH-AC-001` ⊘ | `BP-GRADE-PUBLISH-001` | PARTIAL | Learner/guardian relationship-change leg has no guardian actor; the other leak/omission legs are live. | PARTIAL | YES |
| `BP-GRADE-SUBMIT-AC-001` ⊘ | `BP-GRADE-SUBMIT-001` | FIT | All legs live. | FIT | no |
| `BP-GRADE-WITHDRAW-AC-001` ⊘ | `BP-GRADE-WITHDRAW-001` | PARTIAL | Cached/offline-projection and appeal-notice legs have no subject; authorization/reason/evidence legs are live. | PARTIAL | YES |
| `BP-GRANT-ISSUE-AC-001` | `BP-GRANT-ISSUE-001` | FIT | All legs live. | FIT | no |
| `BP-GRANT-REVOKE-AC-001` | `BP-GRANT-REVOKE-001` | PARTIAL | Offline-replay and job/event/file-path halves have no subject; direct-invocation/stale-token/reinstatement-race halves are live BFF tests. | PARTIAL | YES |
| `BP-IDENTIFIER-CONTRACT-AC-001` | `BP-IDENTIFIER-CONTRACT-001` | FIT | All legs live. | FIT | no |
| `BP-IDENTITY-MFA-AC-001` | `BP-IDENTITY-MFA-001` | FIT | All legs live. | - | no |
| `BP-IDENTITY-PASSWORD-AC-001` | `BP-IDENTITY-PASSWORD-001` | FIT | All legs live. | FIT | no |
| `BP-IDENTITY-RECOVERY-AC-001` | `BP-IDENTITY-RECOVERY-001` | FIT | All legs live. | FIT | no |
| `BP-INCIDENT-MANAGE-AC-001` | `BP-PRIVACY-INCIDENT-001` | FIT | All legs live. | FIT | no |
| `BP-INVITATION-ACCEPT-AC-001` | `BP-INVITATION-ACCEPT-001` | FIT | All legs live. | FIT | no |
| `BP-INVITATION-ISSUE-AC-001` | `BP-INVITATION-ISSUE-001` | FIT | All legs live. | FIT | no |
| `BP-INVITATION-REVOKE-AC-001` | `BP-INVITATION-REVOKE-001` | FIT | All legs live. | FIT | no |
| `BP-INVOICE-ISSUE-AC-001` | `BP-INVOICE-ISSUE-001` | FIT | All legs live. | FIT | no |
| `BP-LEAD-CAPTURE-AC-001` | `BP-LEAD-001` | FIT | All legs live. | FIT | no |
| `BP-LEAD-FOLLOWUP-AC-001` | `BP-LEAD-001` | FIT | All legs live. | FIT | no |
| `BP-LEGACY-CREDENTIAL-RETIREMENT-AC-001` | `BP-LEGACY-CREDENTIAL-RETIREMENT-001` | FIT | All legs live. | - | no |
| `BP-NATIVE-SECURITY-AC-001` | `BP-NATIVE-TRANSPORT-TRUST-001`, `BP-NATIVE-LOCAL-AUTH-001`, `BP-NATIVE-DISTRIBUTION-001` | MISFIT | Android/iOS target-artifact, biometric, store and root/jailbreak testing; no native artifact exists in a portal-only profile (RG-C6 basis). | FIT | no |
| `BP-OPS-SIGNAL-AC-001` | `BP-OPS-SIGNAL-001`, `BP-OPS-TELEMETRY-001` | FIT | All legs live. | FIT | no |
| `BP-PAGE-COMPLETENESS-AC-001` | `BP-PAGE-COMPLETENESS-001` | PARTIAL | Live-traversal page-consistency legs are testable; 'complete-report/export traversal' leg has no enabled export. | FIT | no |
| `BP-PAYMENT-ALLOCATE-AC-001` | `BP-PAYMENT-ALLOCATE-001` | PARTIAL | Wrong-payer leg has no payer entity (LB-06-F19 records payer as text); learner/currency/headroom legs are live. | PARTIAL | YES |
| `BP-PAYMENT-REVERSAL-AC-001` | `BP-PAYMENT-REVERSAL-001` | FIT | All legs live. | - | no |
| `BP-PRINCIPAL-BIND-AC-001` | `BP-PRINCIPAL-BIND-001` | FIT | All legs live. | FIT | no |
| `BP-PROGRESSION-WITHDRAW-AC-001` | `BP-PROGRESSION-WITHDRAW-001` | FIT | All legs live. | PARTIAL | no |
| `BP-RELEASE-AC-003` | `BP-RELEASE-ACTIVATION-001`, `BP-RELEASE-MANIFEST-001` | FIT | All legs live. | FIT | no |
| `BP-RELEASE-AC-004` | `BP-RELEASE-ARTIFACT-001` | PARTIAL | Native-version mismatch leg has no native artifact; web artifact substitution legs are live. | PARTIAL | YES |
| `BP-RELEASE-AC-005` | `BP-RELEASE-OPERATIONS-001` | PARTIAL | Callback/export operation-class legs have no enabled operations; the remaining classes and admission-rejection legs are live. | FIT | no |
| `BP-RELEASE-AC-006` | `BP-RELEASE-TRUST-001` | FIT | All legs live. | FIT | no |
| `BP-RELEASE-AC-007` | `BP-RELEASE-TCB-001` | FIT | All legs live. | FIT | no |
| `BP-RELEASE-AC-008` | `BP-RELEASE-ACTIVATION-001` | FIT | All legs live. | FIT | no |
| `BP-RELEASE-AC-009` | `BP-RELEASE-COEXISTENCE-001` | PARTIAL | Native-client and device-returning-offline legs have no subject; web old/new coexistence and rollback legs are live. | PARTIAL | YES |
| `BP-RELEASE-AC-010` | `BP-RELEASE-RECOVERY-001` | FIT | All legs live. | FIT | no |
| `BP-REPORT-VIEW-AC-001` | `BP-REPORT-VIEW-001` | FIT | All legs live. | FIT | no |
| `BP-RIGHTS-ACCESS-AC-001` | `BP-PRIVACY-RIGHTS-001` | MISFIT | Subject-access export/delivery mechanics per BP-EXPORT-001 lifecycle; rights are handled manually through the school (LB-06-K11) and no export row is enabled. | PARTIAL | YES |
| `BP-RIGHTS-CORRECT-AC-001` | `BP-PRIVACY-RIGHTS-001` | FIT | All legs live. | FIT | no |
| `BP-RIGHTS-ERASE-AC-001` | `BP-PRIVACY-RIGHTS-001` | FIT | All legs live. | FIT | no |
| `BP-RIGHTS-INTAKE-AC-001` | `BP-PRIVACY-RIGHTS-001` | MISFIT | Product rights-intake case identity with guardian/agent authority; BP-RIGHTS-INTAKE-001 is disabled and no guardian subject exists. | FIT | no |
| `BP-RIGHTS-RESTRICT-AC-001` | `BP-PRIVACY-RIGHTS-001` | FIT | All legs live. | FIT | no |
| `BP-SAAS-ACTIVATE-AC-001` | `BP-SAAS-ACTIVATE-001` | FIT | All legs live. | PARTIAL | no |
| `BP-SESSION-CREATE-AC-001` | `BP-SESSION-CREATE-001` | FIT | All legs live. | FIT | no |
| `BP-SESSION-ELEVATE-AC-001` | `BP-SESSION-ELEVATE-001` | FIT | All legs live. | - | no |
| `BP-SESSION-REFRESH-AC-001` | `BP-SESSION-REFRESH-001` | FIT | All legs live. | FIT | no |
| `BP-SESSION-REPLAY-CAPTURE-AC-001` | `BP-SESSION-REPLAY-001` | FIT | All legs live. | FIT | no |
| `BP-SESSION-REVOKE-AC-001` | `BP-SESSION-REVOKE-001` | PARTIAL | Refresh races and revocation observation are live; event-poll, push-registration and offline-replay clauses have no subject (LB-06-F11 case exclusions). | PARTIAL | YES |
| `BP-STATEMENT-VIEW-AC-001` | `BP-STATEMENT-VIEW-001` | FIT | All legs live. | FIT | no |
| `BP-TENANT-PROVISION-AC-001` | `BP-TENANT-PROVISION-001` | FIT | All legs live. | FIT | no |
| `BP-TENANT-RESTRICT-AC-001` | `BP-TENANT-RESTRICT-001` | PARTIAL | New-effect stop at boundary is live; configured dispute/export/reconciliation path legs have no enabled subject. | FIT | no |

## 4. Summary

- Unique subject acceptance IDs classified: 407
- This classifier: FIT 283, PARTIAL 87, MISFIT 37.
- First record over the same IDs: FIT 219, PARTIAL 124, MISFIT 41, META 1, unlisted 22.
- Identical label on 273 of 407 IDs.
- Both records PARTIAL/MISFIT (exclusion eligible to stand): 96.
- Disagreement (exactly one record non-fit, or unlisted): 97 IDs, listed on the final line.
- The eight LB-06-F03 safety clauses (0185-R01, 0317-R01, 0317-R02, 0317-R03,
  0154-R01, 0104-R01, 0104-R02, 0123-R01) are classified PARTIAL here — live
  absence-test half, dead subject half — consistent with O-2 attaching them as
  absence tests rather than excluding them.
- Offline and native exclusions stay void until LB-18 and RG-C6 are evidenced
  (LB-06-F03), independently of the classes above.

O9: CLASSIFIED=407 AGREE_BOTH=96 DISAGREE=BP-ATTENDANCE-CORRECT-AC-001,BP-AUDIT-SEARCH-AC-001,BP-AUTHORITY-AC-001,BP-BLUEPRINT-0004-R01-AC-001,BP-BLUEPRINT-0014-R01-AC-001,BP-BLUEPRINT-0040-R01-AC-001,BP-BLUEPRINT-0043-R02-AC-001,BP-BLUEPRINT-0071-R01-AC-001,BP-BLUEPRINT-0085-R01-AC-001,BP-BLUEPRINT-0088-R01-AC-001,BP-BLUEPRINT-0092-R01-AC-001,BP-BLUEPRINT-0094-R01-AC-001,BP-BLUEPRINT-0097-R01-AC-001,BP-BLUEPRINT-0099-R01-AC-001,BP-BLUEPRINT-0101-R03-AC-001,BP-BLUEPRINT-0102-R01-AC-001,BP-BLUEPRINT-0102-R04-AC-001,BP-BLUEPRINT-0102-R05-AC-001,BP-BLUEPRINT-0108-R01-AC-001,BP-BLUEPRINT-0109-R02-AC-001,BP-BLUEPRINT-0115-R01-AC-001,BP-BLUEPRINT-0117-R01-AC-001,BP-BLUEPRINT-0124-R01-AC-001,BP-BLUEPRINT-0133-R01-AC-001,BP-BLUEPRINT-0144-R02-AC-001,BP-BLUEPRINT-0149-R01-AC-001,BP-BLUEPRINT-0149-R02-AC-001,BP-BLUEPRINT-0159-R01-AC-001,BP-BLUEPRINT-0159-R02-AC-001,BP-BLUEPRINT-0173-R01-AC-001,BP-BLUEPRINT-0182-R01-AC-001,BP-BLUEPRINT-0182-R02-AC-001,BP-BLUEPRINT-0184-R01-AC-001,BP-BLUEPRINT-0184-R02-AC-001,BP-BLUEPRINT-0186-R01-AC-001,BP-BLUEPRINT-0186-R03-AC-001,BP-BLUEPRINT-0189-R01-AC-001,BP-BLUEPRINT-0200-R04-AC-001,BP-BLUEPRINT-0202-R01-AC-001,BP-BLUEPRINT-0204-R01-AC-001,BP-BLUEPRINT-0210-R04-AC-001,BP-BLUEPRINT-0220-R01-AC-001,BP-BLUEPRINT-0220-R02-AC-001,BP-BLUEPRINT-0251-R01-AC-001,BP-BLUEPRINT-0251-R02-AC-001,BP-BLUEPRINT-0255-R01-AC-001,BP-BLUEPRINT-0260-R01-AC-001,BP-BLUEPRINT-0265-R01-AC-001,BP-BLUEPRINT-0267-R01-AC-001,BP-BLUEPRINT-0269-R02-AC-001,BP-BLUEPRINT-0280-R01-AC-001,BP-BLUEPRINT-0280-R02-AC-001,BP-BLUEPRINT-0314-R02-AC-001,BP-BLUEPRINT-0316-R01-AC-001,BP-BLUEPRINT-0316-R03-AC-001,BP-BLUEPRINT-0321-R01-AC-001,BP-BLUEPRINT-0344-R01-AC-001,BP-BLUEPRINT-0351-R01-AC-001,BP-BLUEPRINT-0351-R02-AC-001,BP-BLUEPRINT-0351-R03-AC-001,BP-BLUEPRINT-0361-R02-AC-001,BP-BLUEPRINT-0371-R01-AC-001,BP-BLUEPRINT-0386-R01-AC-001,BP-BLUEPRINT-0386-R02-AC-001,BP-BLUEPRINT-0390-AC-001,BP-BLUEPRINT-0419-FRESH006-AC-002,BP-BLUEPRINT-0454-R03-AC-001,BP-BLUEPRINT-0455-R02-AC-001,BP-BLUEPRINT-0456-R02-AC-001,BP-BLUEPRINT-0463-AC-001,BP-BLUEPRINT-0470-R04-AC-001,BP-BLUEPRINT-0476-R01-AC-001,BP-BLUEPRINT-0476-R03-AC-001,BP-BLUEPRINT-0489-R03-AC-001,BP-BLUEPRINT-0511-REPORT-AC-001,BP-BLUEPRINT-0518-R02-AC-001,BP-BLUEPRINT-0518-R03-AC-001,BP-BLUEPRINT-0518-R05-AC-001,BP-BLUEPRINT-0518-R06-AC-001,BP-BLUEPRINT-0518-R07-AC-001,BP-BLUEPRINT-0529-R01-AC-001,BP-BLUEPRINT-0529-R02-AC-001,BP-BLUEPRINT-0535-AC-001,BP-BLUEPRINT-0548-R04-AC-001,BP-BLUEPRINT-0659-R02-AC-001,BP-BLUEPRINT-0710-R03-AC-001,BP-ENROLMENT-CREATE-AC-001,BP-ERROR-CONTRACT-AC-001,BP-FIN-MANUAL-SETTLEMENT-AC-001,BP-GATE-AC-001,BP-NATIVE-SECURITY-AC-001,BP-PAGE-COMPLETENESS-AC-001,BP-PROGRESSION-WITHDRAW-AC-001,BP-RELEASE-AC-005,BP-RIGHTS-INTAKE-AC-001,BP-SAAS-ACTIVATE-AC-001,BP-TENANT-RESTRICT-AC-001
