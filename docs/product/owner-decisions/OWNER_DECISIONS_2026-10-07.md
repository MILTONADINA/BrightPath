# Owner decisions of 2026-10-07, decided under the owner's delegation

> **Status.** Every decision in this record was decided by the Claude Code session under the owner's 2026-10-07 delegation. None is approved by the owner, by counsel, by a school or by an independent reviewer. Each becomes the owner's own only when the owner signs the receipts named in this record (PROFILE-R1, PROFILE-R2, TRUST-R1, TRUST-R2 and the addenda).
>
> The deciders, the judge and the recorder are agents of the same parent Claude Code session (https://claude.ai/code/session_017XCGtKz4w83Z85s6ZKKV7D). The judge pass checked consistency between the five domains; it is not an independent review and cannot serve as the LB-06-K14 record.

Recorded 2026-10-09 on branch `feature/owner-decisions-2026-10-07`. Machine-readable twin: [`OWNER_DECISIONS_2026-10-07.json`](OWNER_DECISIONS_2026-10-07.json) (it also carries each entry's sources, options, packet recommendation and dependencies, the judge output in full, and the domain-level assumptions).

> **Editor's note, 2026-10-18 (does not change any decision).** Decisions G-06, G-08, G-09, G-28, DEPS-PACKET-3 and DEPS-PACKET-4 cite INV-SEC-029, the rule that test and tooling targets must not default to, or be redirectable to, a live system. That clause and its gates land on `dev` with PR #318 (feature/launch-landing-20261018). Until #318 merges, `dev` lists INV-SEC-029 as reserved for it, so these citations point forward to #318 and not to an active clause.

## Start here

**Time-critical, expires before anything else:** Sat 2026-10-10, before 21:17 CDT. Put a second copy of the encrypted 2026-09-11 dump (.gpg) on a drive kept in another building and check its SHA-256; hand-write the passphrase on sealed paper kept apart from the drive (read it in Keychain Access or a plain Terminal outside any agent session); prove the paper by decrypting a copy. After this time the Mac folder is the only copy. Digests and exact steps: [LB-01-COPY](#lb-01-copy).

- 116 items decided across five domains: Product 30, Identity and data 18, Release trust 18, Operations and infrastructure 33, Legal and security 17.
- Judge pass on the same session: 25 conflict resolutions (J-C01 to J-C25) and 3 corrections (J-U01 to J-U03) are attached to 80 entries; 36 entries are untouched. Entries marked CORRECTED are the three the judge found unsound.
- The judge also found 5 gaps that no decider decided ([open gaps](#open-gaps)). They are listed as gaps, not as decisions.
- Where a decider departed from its packet's recommended answer: [LB-06-F02](#lb-06-f02), [LB-06-F06](#lb-06-f06), [D3-FILE-BACKFILL](#d3-file-backfill), [LB-10-D10-1](#lb-10-d10-1), [LB-10-D10-2](#lb-10-d10-2), [LB-10-D10-3](#lb-10-d10-3), [LB-10-D10-6](#lb-10-d10-6), [LB-10-D10-8](#lb-10-d10-8), [ADR-007-A5](#adr-007-a5), [ADR-007-A7](#adr-007-a7), [LB-06-F15](#lb-06-f15), [OPS-BACKUP-001](#ops-backup-001), [G-18](#g-18), [LB-31](#lb-31), [G-10](#g-10), [LB-13](#lb-13), [LB-08-SUBPROCESSORS](#lb-08-subprocessors), [LB-06-F12](#lb-06-f12), [DEPS-PACKET-5](#deps-packet-5), [LB-34-SCANS](#lb-34-scans), [G-25](#g-25), [G-28](#g-28). (Some items had no packet recommendation; the flag is the decider's.)
- What the owner has to do, ordered by date: [Owner actions](#owner-actions-only-physical-payment-legal-or-fact-items), the last section.

## Mandate and authority

- 2026-10-07, about 09:40 CDT, Milton Adina (owner): “for the things waiting on me, make all decisions.”
- 2026-10-07, about 00:00 CDT, earlier the same day (as recorded verbatim in OWNER_MANDATE_DECISIONS_2026-10-07.md), Milton Adina (owner): “for the decisions that move the dates most, i give you full powe and mandate to make those decisions, i need this asap. pc will be awake! plan and be as surguical as possible.” The full mandate for date-moving decisions. The 09:40 delegation above is recorded there as D7.

**Decisions already in force.** OWNER_MANDATE_DECISIONS_2026-10-07.md (in the handoff folder): D1 scheduler reorder; D2 graph packages; D3 launch posture (portal-only controlled first-school release before C1; Supabase staging at the launch-candidate stage about 2026-11-28; production cutover about 2026-12-12; ADR-007 unamended until the 2026-11-15 checkpoint unless decided otherwise now; portal-only first cohort; Android later); D5 Laya/Jev consult is advisory; D6 semantic approval of ENABLED rows only, and global BLUEPRINT-SEMANTICS gates general availability only. Two of them are amended by this record: D3.3 by G-18 (project creation is earlier than the stage; the stage dates are unchanged, J-C06) and D3.5 by ADR-007-A1 to A7 (decided now rather than at the checkpoint, J-C02). D7 is the delegation of 2026-10-07 about 09:40 CDT that this record executes; D8 (2026-10-08, receipt-less product precedence, a refinement of D1) is not touched here.

**Boundaries respected.**

- The deciders decide; they do not execute payments, sign contracts, engage counsel, merge pull requests, change repository rulesets or settings, deploy, or touch live Supabase. Where a decision needs such an act, everything decidable was decided and the owner's part is reduced to an exact, dated action.
- A fact only the owner knows (which real school pilots first) is not invented: the profile and a planning default are decided and the single fact needed is named (LB-04-FACTS).
- No security, privacy, fail-closed, tenant-isolation or verification control was weakened to save time, and no approval, evidence or legal conclusion was invented. Every legal period in this record is a planning value for counsel to set.
- Nothing in this record has been executed. No payment, contract, counsel engagement, merge, ruleset change, deployment or live Supabase action was performed by writing it.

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

## Contents

- [Product](#product) (30)
- [Identity and data](#identity-and-data) (18)
- [Release trust](#release-trust) (18)
- [Operations and infrastructure](#operations-and-infrastructure) (33)
- [Legal and security](#legal-and-security) (17)
- [Judge resolutions and corrections](#judge-resolutions-and-corrections)
- [Open gaps](#open-gaps)
- [Inventory notes](#inventory-notes)
- [Recorder notes](#recorder-notes)
- [Global assumptions](#global-assumptions)
- [Date impact](#date-impact)
- [Owner actions](#owner-actions-only-physical-payment-legal-or-fact-items)

## Product

- [LB-04](#lb-04): OWNER-TOPOLOGY-001 / LB-04: institution type, topology, actors (queue row 1). **DECIDED**
- [LB-04-FACTS](#lb-04-facts): LB-04: name the first school and its basic facts. **DECIDED, AMENDED** (J-C07)
- [LB-06-F07](#lb-06-f07): LB-06-F07: standalone (root is the leaf) vs group root plus leaf (amends LB-04). **DECIDED, AMENDED** (J-C17)
- [LB-05](#lb-05): LB-05: approve profile FIRST_SCHOOL_PORTAL_V1 (46 list A rows, limits, providers, offline boundary). **DECIDED, AMENDED** (J-C02, J-C11, J-C21, J-C25)
- [OWNER-DOC-001-Q1](#owner-doc-001-q1): OWNER-DOC-001 q1: accountable product owner (named human). **DECIDED**
- [OWNER-DOC-001-Q2](#owner-doc-001-q2): OWNER-DOC-001 q2: durable approval receipt form until the ADR-007 registry exists. **DECIDED, AMENDED** (J-C02)
- [OWNER-DOC-001-Q3](#owner-doc-001-q3): OWNER-DOC-001 q3: ladder name for a release that precedes code convergence. **DECIDED**
- [OWNER-DOC-001-Q4](#owner-doc-001-q4): OWNER-DOC-001 q4: D6 subset: list A only, or list A plus referenced controls. **DECIDED**
- [LB-06-K14](#lb-06-k14): LB-06-K14: is the review record independent (preparer and reviewer share one parent session)?. **DECIDED**
- [LB-06-F02](#lb-06-f02): LB-06-F02 (K-01, K-02): subset reading, two more full-scope controls, receipt form. **DECIDED, AMENDED** (J-C25)
- [LB-06-K11](#lb-06-k11): LB-06-K11: approve N/A receipt groups RG-A1, A2, C1..C6 (C7, C8, B1 conditional). **DECIDED, AMENDED** (J-C02, J-C21)
- [LB-06-F03](#lb-06-f03): LB-06-F03 (K-10, F-18): authorize case exclusions and MISFIT removals; read 'partial'. **DECIDED**
- [LB-06-F04](#lb-06-f04): LB-06-F04 (K-04): undo for a mis-recorded or dishonoured payment (amends LB-07). **DECIDED**
- [LB-06-F05](#lb-06-f05): LB-06-F05 (K-05): who ends the entitlement and when (amends OWNER-COMMERCIAL-001). **DECIDED, AMENDED** (J-C01, J-C03)
- [LB-06-F06](#lb-06-f06): LB-06-F06 (K-06): which transition approves a fee version (amends LB-07). **DECIDED**
- [LB-06-F10](#lb-06-f10): LB-06-F10: BP-TENANT-RESTRICT-001 should say 'restrict and lift'. **DECIDED**
- [LB-06-F13](#lb-06-f13): LB-06-F13: does a school-year/term boundary or holiday fall inside the cutover window?. **DECIDED, AMENDED** (J-C01)
- [LB-06-F16](#lb-06-f16): LB-06-F16: portal-attendance exception wording (profile switches off the PWA row it rests on). **DECIDED**
- [LB-06-F19](#lb-06-f19): LB-06-F19: 'payer' and receipts wording the profile cannot back. **DECIDED**
- [LB-07](#lb-07): LB-07: how school policy values are obtained (queue row 12). **DECIDED, AMENDED** (J-C07)
- [LB-07-ACADEMIC](#lb-07-academic): OWNER-ACADEMIC-001: academic policy values (calendar, scale, weights, stages, correction, appeal). **DECIDED**
- [LB-07-ATTENDANCE](#lb-07-attendance): OWNER-ATTENDANCE-001: attendance policy values (registers, statuses, completeness, correction). **DECIDED**
- [LB-07-FINANCE](#lb-07-finance): OWNER-FINANCE-001: finance policy values (fees, methods, receipts, corrections, refunds, tax). **DECIDED**
- [LB-07-COMMS](#lb-07-comms): OWNER-COMMS-001 / OWNER-EVENT-001: messaging, announcements, events, push stay disabled in V1 \[folds D3-FILE-MSG-ROLES\]. **DECIDED**
- [OWNER-COMMERCIAL-001](#owner-commercial-001): OWNER-COMMERCIAL-001: commercial terms for the first school and public pricing (queue row 6). **DECIDED, AMENDED** (J-C01, J-C03, J-C07, J-C08)
- [OWNER-UX-001-Q1](#owner-ux-001-q1): OWNER-UX-001 q1: screens, devices, networks, language, accessibility, service worker (queue row 16). **DECIDED, AMENDED** (J-C20, J-C23)
- [OWNER-UX-001-Q2](#owner-ux-001-q2): OWNER-UX-001 q2: does daily attendance run in the portal for this cohort?. **DECIDED**
- [LB-18](#lb-18): LB-18: portal offline write queue (replays Bearer-token requests): online-only vs allowlisted records. **DECIDED, AMENDED** (J-C23)
- [OWNER-OUTCOME-001](#owner-outcome-001): OWNER-OUTCOME-001: any value/efficacy/adoption claim by the controlled release?. **DECIDED**
- [PENDING-BOUND-EDITS](#pending-bound-edits): Governed rebind of PRODUCT_SPEC/SHIPPING_SCOPE posture patches and register rows (K-15). **DECIDED, AMENDED** (J-C04, J-C25)

### LB-04

**OWNER-TOPOLOGY-001 / LB-04: institution type, topology, actors (queue row 1)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. The first release serves one standalone primary or secondary day school, staff-only: platform operator, school administrator/principal, teachers, finance preparer and approver, and an exam officer only if the school's written policy names one. No guardian, learner or applicant logins. Planning default for the school: fee-charging private day school (no boarding, transport or clinic), English-medium administration, one local currency, about 300-800 learners and at most 60 staff (the profile's hard limits stay 1,500 learners and 150 staff). Isolation is still proved in test with two tenants and two sibling leaves.

**Rationale.** Follows the packet. Staff-only is the smallest identity and legal surface: one policy set (LB-07), one jurisdiction (LB-08), no guardian identity binding, no minors' own accounts, no parent-facing disclosure. It does not remove personal data of minors: staff still enter learner records, so LB-08 (counsel, agreement, notices) stays a hard gate before any real data, including in staging. The planning default is chosen so every enabled journey is exercised (fees only exist at a fee-charging school), the language matches the English-only UI decision (OWNER-UX-001), and the size keeps onboarding, paper dual-running and solo support manageable. Queue rows 4 and 13 are decided in their own packets, not fast-pathed by this one.

**Reverses if.** Counsel in the school's jurisdiction says staff-entered learner data needs consent or notice flows BrightPath cannot provide in V1; the only available first school is a network, is not English-medium, or needs guardian access (then Option B or C, or OWNER-UX-001 Option B, each with its own review and a later date); or the owner chooses B or C explicitly.

**Owner action.** None.

### LB-04-FACTS

**LB-04: name the first school and its basic facts**

Status: **DECIDED, AMENDED by [J-C07](#j-c07)**. Kind: needs-owner-fact. Departs from the packet recommendation: no.

**Decision.** Planning default fixed as in LB-04; nothing about the school is invented. The single fact only the owner can supply is the school's legal name and country. Timezone, currency, administration language, jurisdiction and everything else the LB-04 packet lists are derived from that or collected from the principal afterwards. Until it is supplied there is no production cohort, and LB-07, LB-08, LB-29, LB-19 and the profile's cohort fields cannot finish. Selection criteria for the owner's choice: (1) the principal will sign a no-charge controlled-release agreement and keep paper registers and receipt books for at least 4 weeks; (2) the school charges fees it collects itself in cash or by bank; (3) English-medium; (4) day school only; (5) staff have working internet at school and smartphones; (6) a term and holiday calendar for 2026-12 to 2027-04 can be supplied; (7) local counsel can be engaged within a week.

**Rationale.** The 2026-12-12 production date needs counsel engaged by about 2026-10-30 and the agreement, legal matrix and notices in place before real data (cutover precondition C-5). No source measures counsel lead time, so the last naming date that still leaves about seven weeks is 2026-10-23; the target is earlier because the owner asked for speed and every school-specific lane waits on it. Staging on 2026-11-28 uses synthetic data and does not need the school. The school's identity and country are facts only the owner has; deriving the rest from them keeps the ask to one line.

**Reverses if.** Not named by 2026-10-23: the production cutover is re-planned to the first suitable school day at least seven weeks after naming (staging stays 2026-11-28 on synthetic data). Counsel reports a lead time longer than seven weeks: same re-plan.

**Owner action.** Reply 'First school: &lt;legal name&gt;, &lt;country&gt;' (the type defaults to Option A). The principal's name and work email, timezone, currency, term and holiday dates for 2026-12-01 to 2027-04-30, support hours and staff and learner counts then follow from the principal within a week. **By.** 2026-10-12 (target); 2026-10-23 is the hard stop for the 2026-12-12 cutover to hold

**Judge amendments (these govern where they differ from the text above).**

- **[J-C07](#j-c07)**, Naming dates: country by 2026-10-16, school identity by 2026-10-23. Two facts, two dates: the school's country by Fri 2026-10-16 (counsel RFQ and region analysis) and its full identity (legal name, principal) by Fri 2026-10-23 (engagement letter; the LB-07 questionnaire follows within one working day). The 'target 2026-10-12' is replaced. If the country is not known by 2026-10-16 or counsel is not engaged by 2026-10-24, the cutover moves to the first non-school Saturday at least 8 days after the agreement signature; each week of slip moves 2026-12-12 by about a week.

### LB-06-F07

**LB-06-F07: standalone (root is the leaf) vs group root plus leaf (amends LB-04)**

Status: **DECIDED, AMENDED by [J-C17](#j-c17)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-F07: standalone. The tenant's root organization is itself the leaf (ADR-006 decision 4): one organization row with one school profile. The group-of-one shape is kept for a later network profile. The row text of BP-TENANT-PROVISION-001 ('required group root, one leaf/school pair') is amended to 'one tenant root organization that is itself the leaf, with one school profile'; AC 0038-R01 already tests 'standalone one-leaf topology'. Evidence design for LB-19 and LB-21: production uses the standalone shape; isolation tests use both shapes (a group tenant with two sibling leaves and a standalone tenant).

**Rationale.** Follows the packet, and I checked the cost claim in code. The standalone shape already exists: the signup RPC initialize_tenant_for_signup (migration 20260119000002) creates a tenant, ONE organization with a null parent and ONE schools row, and operationalSchoolWhere (INV-TENANCY-009) explicitly accepts a leaf whose parent_organization_id is null; createOwnerSchool and onboarding-group create group-root leaves only for group tenants, and createTenant creates no organization at all, so the operator flow (BP-TENANT-PROVISION-001) is new either way. Root-is-leaf has one fewer organization row to isolate, ADR-006 defines it, and the AC text already covers it. The cost is a later conversion (root becomes a leaf under a new group root) when a network profile arrives; that needs its own ADR-006 follow-up and is accepted.

**Reverses if.** The new operator provisioning flow (LB-19) cannot satisfy BP-TENANT-PROVISION-AC-001 or SCHOOL-SCOPE-AC-002 for a root-is-leaf organization without a group root, or the first school joins a network before the profile ends.

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C17](#j-c17)**, Staging: S-day, stage-complete, one seed, freezes. Isolation evidence uses the one seed: tenants A and B (group shape), S (standalone, the production shape) and X (outside the cohort).

### LB-05

**LB-05: approve profile FIRST_SCHOOL_PORTAL_V1 (46 list A rows, limits, providers, offline boundary)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C11](#j-c11), [J-C21](#j-c21), [J-C25](#j-c25)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Approve FIRST_SCHOOL_PORTAL_V1 as amended by the decisions in this record; the narrower list and reject-and-redraft are not chosen. Approval takes effect only when the owner signs receipt R1 (form in OWNER-DOC-001-Q2) after three preconditions are true: the second independent review record has landed and been reconciled (LB-06-K14); the school is named and the cohort fields are filled (LB-04-FACTS); the amendment patch set is drafted and reviewed. Operation set named now (row freeze 2026-10-24 so LB-09 can bind catalogue operations): the 46 list A rows + BP-PAYMENT-REVERSAL-001 (F04) + BP-FEE-POLICY-DRAFT-001 and BP-FEE-POLICY-PUBLISH-001 (F06) + BP-LEARNER-ONBOARD-001 and BP-LEARNER-ONBOARD-BATCH-001 (F01 Path 1) + BP-IDENTITY-MFA-001 and BP-SESSION-ELEVATE-001 (F08 A) + BP-CRASH-EVENT-001 (LB-26 A) = 54 rows. Conditional on the school's written policy: BP-GRADE-MODERATE-001 and BP-GRADE-APPEAL-001. The eight grade rows (BP-ASSESSMENT-POLICY-001 and BP-ASSESSMENT-DEFINE/GRADE-DRAFT/-SUBMIT/-APPROVE/-PUBLISH/-CORRECT/-WITHDRAW) leave the list if the academic policy is not supplied by 2026-11-06 (then 46 rows). Report cards, exports, files, messaging, timetable, admissions, guardian link, payment providers, offline and native rows stay disabled. Limits unchanged and capacity-planning only: 1 tenant and school, 1,500 enrolments, 150 staff, pages of at most 100 rows, 1 currency, no uploads or exports; LB-33/LB-34 calibrate and nothing is raised without a new review. A later change that only removes rows is pre-authorized by a one-line signed narrowing receipt; any addition needs review. Allowed claim: 'Controlled first-school release (portal)' with the profile ID and exact artifact digest.

**Rationale.** The packet says the profile stays a draft until the LB-06 decisions are answered and the record is bound, and that approval alone enables nothing (ADR-007). Those answers are now given, so the decision is to approve the amended profile and to name the preconditions precisely instead of leaving it open. The 8 added rows are the minimum that closes the S1 findings (no learner can enter; no undo for a payment; no way to approve a fee version; MFA for the accounts that issue grants; diagnostics for operating a solo release). The release-authority plan is feasible only if the operation set stays near 100-200 HTTP operations, so everything else in lists B and C stays off, and the narrowing rule lets scope shrink without re-review while preventing silent growth. No source of approval is invented: the signature is the owner's, after an independent record exists.

**Reverses if.** The second review returns an S1 finding that an amendment cannot close; counsel (LB-08) requires guardian access, uploads or a screen the profile lacks; the school is not named by 2026-10-23; LB-09 sizing shows the operation set cannot be admitted by 2026-11-28 (then narrow, never weaken a gate); ADR-007 is not accepted at the 2026-11-15 checkpoint.

**Owner action.** Sign receipt R1: one Verified commit that adds an acknowledgement file stating the receipt-bundle digest. The lane prepares the bundle and a one-page summary (row list, exclusions, receipt groups, open conditions); about one hour of reading and signing. **By.** 2026-11-06 (target 2026-10-30)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read R1 as PROFILE-R1. Replace the reversal condition 'ADR-007 is not accepted at the 2026-11-15 checkpoint' with 'TRUST-R2 not signed by 2026-11-16'.
- **[J-C11](#j-c11)**, Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline. LB-05 names the PUBLICATION set, including the PRE_PRINCIPAL class, at the 2026-10-24 row freeze, and LB-06 classifies each operation.
- **[J-C21](#j-c21)**, Privacy-rights screen cells carved out of PROFILE-R1. PROFILE-R1 excludes the two privacy-rights screen cells (see the addendum receipt in J-C21).
- **[J-C25](#j-c25)**, Learner batch row: the independent reviewer rules once. The 2026-10-24 row freeze uses the reviewer's ruling: 54 rows, or 55 if enrolment is split into a third batch row.

### OWNER-DOC-001-Q1

**OWNER-DOC-001 q1: accountable product owner (named human)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Milton Adina is the accountable product owner (the named human) for PRODUCT_SPEC.md, the requirement register and FIRST_SCHOOL_PORTAL_V1.

**Rationale.** Follows the packet. He is the sole owner and developer and the specification requires a named human. Naming him changes the document-control text only from 'named human ... PENDING' to named. The durable approval receipt (R1/R2) and any ENABLED authority (ADR-007 lock) stay pending, so the release-authority readiness check must key on the receipt and the activation lock, not on the name.

**Reverses if.** He names another human in writing, or a second accountable approver is added (ADR-007 quorum sunset to Q-B before general availability or a second school).

**Owner action.** None.

### OWNER-DOC-001-Q2

**OWNER-DOC-001 q2: durable approval receipt form until the ADR-007 registry exists**

Status: **DECIDED, AMENDED by [J-C02](#j-c02)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Receipt form until the ADR-007 registry exists: an owner-authored commit that GitHub shows as Verified (the owner's registered signing key, or created in the GitHub web editor while signed in as the owner) adding one receipt file per receipt group plus an acknowledgement file that states the SHA-256 of the profile, PRODUCT_SPEC.md, the register, each independent review record and the reconciliation table. A pull-request approval from the owner's account counts only if the PR was authored by a non-owner identity (GitHub bars self-approval). Two steps: R1 binds the pre-rebind spec and register digests and the review records; R2, after the governed rebind, binds the post-rebind spec and register digests and states that they implement R1 exactly. One receipt per receipt group (reason, approver, evidence, re-open condition). No receipt binds a review record before LB-06-K14 is closed. Re-issue under the ADR-007 key registry when it exists.

**Rationale.** The packet offers a signed commit or a PR approval. As far as the repository shows, the owner is the sole maintainer and pull requests are opened under his account, and GitHub does not let an author approve their own PR, so the commit is the form that works alone; it is also durable in git history, and the branch-governance route already treats GitHub-verified commits by a pinned maintainer as authentication. The two-step form removes a circularity in the packet: the register edit that records the approved cells changes the register digest, so a single receipt cannot bind the final digests. A Verified web-editor commit can be made from a phone.

**Reverses if.** The ADR-007 registry exists (re-issue there); GitHub signature verification fails for the owner's commits; or the second independent reviewer rejects this form.

**Owner action.** none now; the signing acts are listed under LB-05, LB-06-K11 and PENDING-BOUND-EDITS

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read R1 and R2 as PROFILE-R1 and PROFILE-R2 (subset approval; post-rebind confirmation). The ADR-007 ratification receipts are TRUST-R1 and TRUST-R2.

### OWNER-DOC-001-Q3

**OWNER-DOC-001 q3: ladder name for a release that precedes code convergence**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. The pre-convergence release is named 'RELEASE-READY (controlled profile FIRST_SCHOOL_PORTAL_V1)': every enabled row VERIFIED on the exact tree, plus the profile's own artifact, migration, configuration, security, recovery and operational evidence, the approved subset disposition (R1/R2) and the owner's activation receipt. The qualifier and the artifact digest are mandatory wherever the claim appears. It is never CODE-CONVERGED, unqualified RELEASE-READY, PRODUCTION-COMPLETE or generally available, and it is not used in marketing. PRODUCT_SPEC sections 2 and 5 are amended in the governed rebind; C1 and global Blueprint admission remain the gate for general availability. Decided now rather than at the 2026-11-15 checkpoint so the wording lands in the same rebind.

**Rationale.** Follows the packet. D3.1 deliberately places the controlled release before C1 and names the evidence it needs; Option B would re-create C1 for a subset (weeks) and Option C rewrites the shared workflow contract for one cohort. Option A adds no engineering, keeps every existing state, and lets the claim say exactly what was proved. The guard against misuse is the mandatory qualifier plus digest, with a docs check that no bare RELEASE-READY refers to this release.

**Reverses if.** Independent review of the sections 2 and 5 patch finds that the qualified name cannot satisfy BP-RELEASE-ACTIVATION-001 or INV-VERIFY-056 without weakening them; counsel or the school contract requires a stronger claim; or C1 completes before activation (then use the canonical unqualified states).

**Owner action.** None.

### OWNER-DOC-001-Q4

**OWNER-DOC-001 q4: D6 subset: list A only, or list A plus referenced controls**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option W (wide). The D6 subset is list A, every enabled list B row, and the referenced control prerequisites: the 27 pilot-template controls (groups C1 to C4) and, per LB-06-F02, the two full-scope controls BP-BLUEPRINT-0381-BFF-001 and BP-LEGACY-CREDENTIAL-RETIREMENT-001. Group C5 (file and export controls) gets no rows because files and exports stay disabled; C6 (BP-PILOT-OUTCOME-001) is not referenced.

**Rationale.** Follows the packet. PRODUCT_SPEC lines 721, 1768 and 1857-1859 require a control prerequisite to be satisfied by its dependent rows and keep any requirement with a PENDING link out of the release claim, so the narrow reading would leave 216 PENDING control cells in every list A chain and bring the conflict back at activation. The first review already covers the wide subject (288 cells: 186 applicable, 84 not applicable, 18 blocked), so the marginal review cost is small.

**Reverses if.** A governed clarification of lines 721 and 1857 (never a silent reading) makes control cells non-links of their dependents and the wide subject proves to be the date long pole.

**Owner action.** None.

### LB-06-K14

**LB-06-K14: is the review record independent (preparer and reviewer share one parent session)?**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-K14: Option A. A second reviewer in a separate session produces a second, blind review record. The existing record is not accepted as the independent review, and the written waiver (Option B) is not taken. The new review must be a new conversation (not --resume, not a subagent of an existing session) started from a clean checkout of origin/feature/release-profile-review with only the brief's listed inputs, using brief v2 (amended subject: 54 rows and 29 controls, including the drafted onboarding rows), and it must not read the first record. Its record must carry a different Claude-Session trailer; use a model different from the preparer (Opus 5.5) and the first reviewer (Sonnet 5.5) where one is available. Reconciliation rule: where the two records agree the result stands; where they differ the more conservative outcome stays until decided (APPLICABLE over NOT_APPLICABLE, FIT over PARTIAL/MISFIT, the stricter row verdict); any new S1 finding comes back as a new decision. Every receipt (Q2, K11, F03, LB-05) sequences after the new record lands, and if it changes verdicts the digests change.

**Rationale.** The review record's Claude-Session trailer (session_017XCGtKz4w83Z85s6ZKKV7D) is the same session in which these decisions are being made. A delegate in that session therefore cannot waive that session's own independence: that is the self-certification PRODUCT_SPEC lines 1773-1776 bar. Option A costs one more review run, and a second record also tests the first one's verdicts. Blindness matters: a reviewer who reads the first record is anchored by it.

**Reverses if.** The owner personally and in writing accepts the shared parent session, knowing the limit (Option B); or a human or organisationally independent reviewer becomes available (use that reviewer in addition).

**Owner action.** Start one new Claude Code conversation (not --resume) on a clean checkout and dispatch the review from brief v2 with only its listed inputs. The profile lane prepares brief v2 and the exact prompt by 2026-10-13. **By.** 2026-10-14 (record due 2026-10-20; reconciliation by 2026-10-23)

### LB-06-F02

**LB-06-F02 (K-01, K-02): subset reading, two more full-scope controls, receipt form**

Status: **DECIDED, AMENDED by [J-C25](#j-c25)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** LB-06-F02: W; the two full-scope controls BP-BLUEPRINT-0381-BFF-001 and BP-LEGACY-CREDENTIAL-RETIREMENT-001 join the subject (option b, not a); receipts as in OWNER-DOC-001-Q2, one per receipt group, issued after K14.

**Rationale.** Deviation from the packet's (a), for soundness. The wide reading's own rationale (line 721) applies to these two controls as much as to the 27. Leaving them 'covered by dependent rows' would give same-origin BFF routing and legacy-credential retirement, the two controls closest to the session and credential risk, no explicit cells, and an absent cell can be read as a missing link under BP-DONE-AC-001. Legacy-credential retirement is exactly the cutover hygiene that the leaked QA-admin password in git history calls for. The second review run is happening anyway, so the 24 extra PENDING cells cost little, and the owner's standing rule is best-quality first.

**Reverses if.** The second reviewer shows the two controls' cells add nothing that the dependent rows' own acceptance IDs and ADR-005 do not already prove and the owner accepts (a) in writing; or the 24 cells prove to be the date long pole.

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C25](#j-c25)**, Learner batch row: the independent reviewer rules once. Read with J-C25.

### LB-06-K11

**LB-06-K11: approve N/A receipt groups RG-A1, A2, C1..C6 (C7, C8, B1 conditional)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C21](#j-c21)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Approve the N/A receipt groups RG-A1, RG-A2, RG-C1, RG-C2, RG-C3, RG-C4, RG-C5 and RG-C6 as proposed (reason, approver Milton Adina, evidence, re-open condition). Membership is confirmed by the second record and extended to the two controls added under F02 only by the same reasons. RG-A1's reason must state the clock (UTC instants; session lifetimes are server-clock durations). RG-C6 (native controls): N/A because no Flutter artifact exists and no native-only operation is catalogued; 'portal-only' is a property of the enabled operation set; Bearer reachability of enabled HTTP operations is a recorded limit in the profile and in the receipt unless closed by ADR-007 A7 option (i), and LB-34 tests a direct Bearer call to an enabled operation. RG-C7 (7 cells under LB-26 A and the LB-08 interim form pause) and RG-B1 (1 cell) are issued for those branches; RG-C8 is not issued because files and exports stay disabled. The two BP-PRIVACY-RIGHTS-001 screen cells (AC-008, AC-009) take the planning branch 'rights requests are handled manually through the school' under RG-C3, with re-open if counsel's matrix requires a BrightPath rights-intake screen. Every N/A stays PENDING until its receipt exists.

**Rationale.** Follows the packet's grouping (107 cells in 10 groups), with three refinements. First, the packet's RG-C6 condition (3), that no enabled operation accepts a native Bearer client, may be unsatisfiable: ADR-005 keeps Bearer tokens valid for non-browser clients and the release-authority plan (section 5.2) says the envelope cannot refuse one. The native controls are N/A because there is no app; Bearer reachability is a separate property that is recorded honestly and either closed by A7(i) or accepted with compensating controls. Second, RG-C7, RG-C8 and RG-B1 follow from the LB-26 and LB-08-interim answers, which I assume (see assumptions) rather than decide. Third, settling the two rights-screen cells as a product-scope decision (no BrightPath screen in V1) lets approval proceed without waiting for counsel; it is not a legal conclusion, the legal gate still blocks real data, and counsel's contrary conclusion re-opens the cells.

**Reverses if.** A Flutter artifact or any native-Bearer operation is admitted; LB-26 chooses B or C; the contact form is kept; counsel's matrix requires a rights-intake screen; the second record disputes a group's membership; or ADR-007 A7 is decided so that the recorded Bearer limit is unacceptable.

**Owner action.** Sign the receipt bundle as part of R1 (the same commit as LB-05). **By.** 2026-11-06 (target 2026-10-30)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read R1 as PROFILE-R1. N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. Word RG-C6 to ADR-007-A7(i): a Bearer-authenticated request is denied at stage two and tested in LB-34; the 'recorded limit' wording no longer applies.
- **[J-C21](#j-c21)**, Privacy-rights screen cells carved out of PROFILE-R1. The two BP-PRIVACY-RIGHTS-001 screen cells (AC-008, AC-009) move out of PROFILE-R1 into an addendum receipt signed after counsel's draft matrix (2026-11-13) and before PROFILE-R2 (2026-11-20), or PROFILE-R1's latest date moves to 2026-11-16 if the owner prefers one signature. Until then the cells stay PENDING and block activation.

### LB-06-F03

**LB-06-F03 (K-10, F-18): authorize case exclusions and MISFIT removals; read 'partial'**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-F03: authorize; strict reading. 'Partial' in BP-DONE-AC-001 keeps a row out of the release claim until each exclusion has a receipt, so all 125 list A non-fits (94 PARTIAL and 31 MISFIT) and the 40 control attachments block approval until authorized. Authorization binds the reconciled exclusion list: an exclusion or MISFIT removal stands only where both independent records classify the acceptance ID as PARTIAL or MISFIT; where they differ the clause stays attached. Offline and native exclusions stay void until the LB-18 and RG-C6 conditions are evidenced. The eight safety clauses (0185-R01, 0317-R01, 0317-R02, 0317-R03, 0154-R01, 0104-R01, 0104-R02, 0123-R01) stay in their rows as absence tests. One receipt for the list (by its digest) and one governed edit for the removals.

**Rationale.** Follows the packet (authorize now, record the strict reading), with one soundness refinement. The list is one reviewer's judgment, and that review shares its parent session with the preparer (K14), so authorizing the list as it stands would rest a security-relevant exclusion on a record that is not yet independent. Binding the authorization to the clauses on which two independent records agree keeps the strict reading honest: a clause is dropped only when two reviewers agree it has no subject here, and doubt keeps it attached. Strict also keeps the release claim from resting on a clause nobody excluded in writing.

**Reverses if.** The second record shows an ID classed PARTIAL or MISFIT does have a subject in the profile (it stays attached); the owner adopts the looser reading by a governed clarification; or LB-18 evidence fails (the offline exclusions stay void).

**Owner action.** None.

### LB-06-F04

**LB-06-F04 (K-04): undo for a mis-recorded or dishonoured payment (amends LB-07)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-F04: Option A. BP-PAYMENT-REVERSAL-001 moves into list A: a governed reversal for a mis-recorded payment or one later returned or charged back by the bank, approved by a finance approver who is not the preparer.

**Rationale.** Follows the packet. The specification makes refund, reversal, dispute, write-off and correction distinct transitions (BP-FIN-ADJUSTMENT-001) and says a safety-complete lifecycle enables the sibling atomic row when enabling a subset would strand money. Manual settlement without a reversal strands a payment entered against the wrong learner or a transfer the bank later returns. The cost is one row, two acceptance IDs and one PENDING cell, already pre-disposed in the review (section 4.5). Option B would need a spec clarification that FIN-CORRECTION is the reversal mechanism and would force the school to cash only. Accepted methods are set in LB-07-FINANCE.

**Reverses if.** The school's signed finance policy accepts cash only and the second reviewer finds FIN-CORRECTION sufficient under a governed clarification (then Option B); or the second record rejects the row's fit.

**Owner action.** None.

### LB-06-F05

**LB-06-F05 (K-05): who ends the entitlement and when (amends OWNER-COMMERCIAL-001)**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-C03](#j-c03)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** LB-06-F05: Option A with concrete dates. Agreement end 2027-04-30. Entitlement expiry (the end date loaded when the operator activates the subscription under BP-SAAS-ACTIVATE-001) 2027-06-30, so SubscriptionGuard's 402 can never be the exit mechanism. The operator ends access at the agreement end with BP-TENANT-RESTRICT-001 (restrict, and lift for data return, per F10); no suspend or cancel row is enabled. If S3 (go-live, see LB-06-F13) is later than 2027-02-05, both dates move by the same number of days.

**Rationale.** Follows the packet's Option A and supplies the date it asks for. SubscriptionGuard answers 402 on every authenticated tenant route not marked public or skip-subscription, including any data-return path, so a lapsed term would lock the school out with no recovery. Derivation: observation is 28 days from S3 (planning default 2027-01-11) and ends about 2027-02-08; counsel's data-return and deletion period is assumed to be at most 60 days after the agreement end (2027-06-29); the entitlement expires the day after. The operator's restriction, a reversible audited lever, is then the only way access ends. One school term plus observation fits a controlled pilot for a solo operator; a longer free term would set expectations the support model cannot meet.

**Reverses if.** The named school's calendar or counsel's exit period moves S3 or the exit period (recompute: agreement end at least S3 + 84 days, entitlement expiry at least agreement end + 60 days); the observation clock restarts after a failed exit criterion; or the owner prefers governed suspend and cancel rows (Option B, 2 rows).

**Owner action.** none; the dates travel in the term sheet under OWNER-COMMERCIAL-001

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. The dates are unchanged (agreement end 2027-04-30; entitlement expiry 2027-06-30). The observation clock it refers to starts at S3.
- **[J-C03](#j-c03)**, Q-A sunset and manifest validity against the pilot and exit term. The dates are unchanged. The cohort manifest is no longer capped at the agreement end (2027-04-30): the cap is the lesser of 90 days and the entitlement expiry (2027-06-30), so restrict and lift, export and delete stay enabled during the exit window.

### LB-06-F06

**LB-06-F06 (K-06): which transition approves a fee version (amends LB-07)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** LB-06-F06: Option B. Enable BP-FEE-POLICY-DRAFT-001 and BP-FEE-POLICY-PUBLISH-001 as list A rows. BP-FEE-ITEM-001 keeps its single outcome ('create or supersede one fee item') and is not amended. BP-INVOICE-ISSUE-001 issues only from a published fee-policy version. Capabilities: the finance preparer drafts; a different finance approver publishes (PUBLISH-AC-001: a caller holding draft-edit authority alone cannot publish).

**Rationale.** Deviation from the packet's Option A, for soundness. PRODUCT_SPEC line 770 says each atomic row names one independently deniable actor/outcome boundary, and that a lifecycle needing several transitions enables the sibling atomic rows rather than folding them into one. Folding a separately authorized publish transition into BP-FEE-ITEM-001 puts two actors (preparer, approver) into one row, which is the same defect the review itself used (F-01) to split onboarding into two rows, and ADR-007 forbids family-level substitutes for atomic operations. The Blueprint already provides the distinct publish transition and its separation-of-duties test. Cost: two rows and about 26 cells in a review that is running anyway, and no more endpoints than the publish transition needs under either option.

**Reverses if.** The second reviewer finds DRAFT-AC-001 or PUBLISH-AC-001 do not fit a staff-only manual-invoice cohort and a hybrid is the only fit; or the existing finance code cannot express draft and publish as separate catalogued operations without rework that moves the 2026-11-28 staging date (then re-decide with the engineering estimate).

**Owner action.** None.

### LB-06-F10

**LB-06-F10: BP-TENANT-RESTRICT-001 should say 'restrict and lift'**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Amend the outcome of BP-TENANT-RESTRICT-001 to: restrict or suspend one tenant at an explicit effective time, and lift the restriction at an explicit effective time, without deleting retained records. Restrict and lift are two separately catalogued transitions of one tenant restriction state, each with its own operation ID, reason and audit fact, operator-only authority. Wording change; no new row.

**Rationale.** Follows the packet. A containment lever with no stated way back can strand a school, and acceptance ID 0092-R01 ('each allowed/forbidden edge') plus the Blueprint ('each lifecycle transition names recovery') already imply the way back is in scope. Naming both transitions as separately catalogued operations keeps the atomic-row rule (line 770: multiple transport operations may map to one atomic requirement, each with its own catalogue_operation_id). It also gives LB-06-F05's exit path (restrict, then lift for data return) a governed basis.

**Reverses if.** The second reviewer finds that lift is a distinct outcome that must be its own atomic row (then add BP-TENANT-RESTRICT-LIFT-001 to the subset).

**Owner action.** None.

### LB-06-F13

**LB-06-F13: does a school-year/term boundary or holiday fall inside the cutover window?**

Status: **DECIDED, AMENDED by [J-C01](#j-c01)**. Kind: needs-owner-fact. Departs from the packet recommendation: no.

**Decision.** LB-06-F13: choose the observation window by the school's calendar, use the onboarding path for the new period, enable none of the PROMOTE/REPEAT/REENTER/GRADUATE rows, and do not move the technical cutover. The technical production cutover stays Saturday 2026-12-12. The 28-day observation clock (OWNER-OPS-001) and go-live day S3 start at the earliest teaching day on or after 2026-12-14 that is at least the second teaching day of a term and whose next 28 days contain at least 15 teaching days; planning default S3 = on or after 2027-01-11. Learners for the new period enter through the F01 onboarding rows and BP-ENROLMENT-CREATE-001; a class change is withdraw plus enrol. Opening balances, prior-period arrears, prior grades and attendance stay on paper. The single owner fact is the school's term and holiday dates for 2026-12-01 to 2027-04-30, which is already requested under LB-04-FACTS.

**Rationale.** 2026-12-12 plus four weeks (to 2027-01-09) is an end-of-year break in nearly every candidate calendar (January-December systems close in early to mid December; September-July systems end the first term in mid December), so the window would observe no attendance, grade or fee activity, which is F-13's exact risk. Separating the technical cutover from the observation clock keeps the date the owner wants and makes the evidence real. The onboarding rows must exist anyway (F01), so a new period costs no extra row, and not enabling progression rows keeps the operation set small. The first year boundary falls after the entitlement expires (2027-06-30) for both common calendars. This matches the packet's option 'pick a window with school days; onboarding path for the new period' and applies it by decoupling the clock from the cutover.

**Reverses if.** The school's calendar shows teaching days inside 2026-12-14 to 2027-01-08 (S3 moves earlier, to the first qualifying day); a year-end or term-boundary promotion falls inside the agreement term (enable the progression rows by a reviewed profile revision); or the owner wants the first school staged for real on 2026-12-12.

**Owner action.** none beyond the term dates already requested under LB-04-FACTS **By.** 2026-10-30 (with the school facts)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. Add the rule for the time between T0 and S3: invitations, MFA enrolment, sign-in checks and staff training only, no school data entry; roster onboarding runs on the morning of S3 (or the last non-teaching day) with the owner present.

### LB-06-F16

**LB-06-F16: portal-attendance exception wording (profile switches off the PWA row it rests on)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Record an explicit profile-approved exception to the surface table instead of resting attendance on the PWA-fallback row. Profile wording: for this cohort only, daily attendance capture and commit run in the web portal (online-only, PWA mode off, measured on the named low-end Android phone) as a profile-approved exception to the BP-SURFACE-001 surface table and to ROUTE_CLASSIFICATION '/teacher/attendance = APP'. The exception ends for this cohort when the native app ships to the school, and it does not make the portal the mobile strategy. The ROUTE_CLASSIFICATION entry is annotated in the governed edit.

**Rationale.** Follows the packet. The current wording relies on the portal's PWA-fallback row while section 6 of the profile switches PWA mode off, so the claim has no spec basis; the surface table describes no 'plain-browser attendance on a phone' row. Stating the exception, its scope, its measurement and its end condition is honest and keeps CLAUDE.md's rule that the portal PWA is not a universal mobile promise.

**Reverses if.** OWNER-UX-001-Q2 is changed to Option N (attendance leaves list A); or the native app ships to the school (the exception ends).

**Owner action.** None.

### LB-06-F19

**LB-06-F19: 'payer' and receipts wording the profile cannot back**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** State in the profile and the row text: obligations bind to the learner; the payer is text as written on the settlement; receipts are the school's paper receipts, and the settlement row records the school's paper receipt number as its receipt/reference (unique per tenant, a duplicate is refused). BrightPath generates no receipts and has no payer links in V1.

**Rationale.** Follows the packet. Payer links are disabled and the profile records a payer name as written, so wording about a 'learner/payer obligation cohort' or a system-rendered receipt (acceptance ID 0267-R01) is a claim the profile cannot back. The settlement row already allows a receipt or reference, so recording the paper receipt number needs no new row. Because receipt numbers belong to the school's receipt book, the ops abort criterion X2 ('invoice or receipt number gap') applies to BrightPath-issued invoice numbers only.

**Reverses if.** The school needs system-generated receipts or payer links (add a row in a later profile revision); or counsel says a paper receipt does not meet the jurisdiction's duty.

**Owner action.** None.

### LB-07

**LB-07: how school policy values are obtained (queue row 12)**

Status: **DECIDED, AMENDED by [J-C07](#j-c07)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A with fallback C and fixed triggers. The school's own written policies are encoded as versioned policy configuration that the school signs off before use; BrightPath drafts no policy values (Option B is rejected). Product-safety defaults that are not school policy are fixed in the three sub-decisions below. Triggers: the questionnaire goes to the school the day it is named; the written assessment policy is due 2026-11-06 (if absent, Option C: the eight grade rows leave the profile before R1); attendance and finance policy documents are due 2026-11-13 (if either is absent by 2026-11-20, S3 slips day for day because those journeys cannot be configured or signed off). The school's policy contact is the principal together with the finance lead and the safeguarding lead; this is not owner-alone.

**Rationale.** Packet: A, with C as the fallback, made concrete because the real constraint is the school's pace. Policy values are data configured through list A rows (BP-ATTENDANCE-POLICY-001, BP-ASSESSMENT-POLICY-001), so engineering builds and tests the generic policy-driven code against synthetic fixtures and does not wait for the school; only configuration, sign-off and journey evidence do. With staff-only access and no report cards or exports in V1, grades are the least valuable of the three journeys, so deferring them costs little and removes the policy risk of scale, weights and rounding.

**Reverses if.** The school supplies all documents earlier (nothing changes); the school's competent authorities reject a product-safety default for a reason that does not weaken separation of duties (adjust by a reviewed profile change); no school can supply written policies at all (then no cohort exists and the release slips).

**Owner action.** Send the LB-07 questionnaire (the packet's 'Questions for the school') to the principal within one working day of naming the school, and ask the school to name its policy contact (principal, finance lead, safeguarding lead). **By.** within one working day of naming the school; latest 2026-10-26

**Judge amendments (these govern where they differ from the text above).**

- **[J-C07](#j-c07)**, Naming dates: country by 2026-10-16, school identity by 2026-10-23. The questionnaire is sent within one working day of the full identity (2026-10-23), that is by 2026-10-26.

### LB-07-ACADEMIC

**OWNER-ACADEMIC-001: academic policy values (calendar, scale, weights, stages, correction, appeal)**

Status: **DECIDED**. Kind: needs-owner-fact. Departs from the packet recommendation: no.

**Decision.** Product-safety defaults decided (not school policy): a grade's submitter cannot approve their own grade; publication is an explicit act; a published grade is corrected or withdrawn only by appending a reasoned version; publication is to the school's authorized staff only (an official internal record, no learner or guardian sees it through BrightPath); no scale, weight, rounding rule, pass mark or quorum is ever invented. Moderation and appeal rows are enabled only if the school's written policy has that stage (appeals are staff-recorded; otherwise 'appeals are outside BrightPath' goes in the agreement). Calendar, levels, subjects, cohorts and staff assignments are entered by the school's administrators through the enabled rows from the school's own calendar. Decision rule: if the written assessment policy is not supplied by 2026-11-06, Option C applies and the grade rows leave the profile before R1. The single owner fact: the school's written assessment and grading policy (scale, weights, rounding, pass marks, review and approval stages, correction and withdrawal, any appeal stage) and its academic calendar.

**Rationale.** The specification and the LB-07 packet forbid inventing institution values, so only the school can supply these. The defaults fixed here are separation-of-duties and honesty invariants rather than policy, and they make the policy configuration safe whatever the school writes. Setting the date at the R1 decision point means the register batch is built on the final row list and no re-approval is needed.

**Reverses if.** The school's policy lets a teacher approve their own grades (a reviewed profile change, never a silent default); the school has no written policy (grades deferred); or an appeal or moderation stage exists (enable that row and review its cells).

**Owner action.** Obtain from the school its written assessment and grading policy and its academic calendar, or confirm that none exists (grades are then deferred). **By.** 2026-11-06

### LB-07-ATTENDANCE

**OWNER-ATTENDANCE-001: attendance policy values (registers, statuses, completeness, correction)**

Status: **DECIDED**. Kind: needs-owner-fact. Departs from the packet recommendation: no.

**Decision.** Product-safety defaults decided (not school policy): no 'mark all present' and no default-present (every learner starts UNMARKED and is marked deliberately); a register commits only when complete (BP-ATTENDANCE-COMMIT-001); a correction appends a superseding version with a mandatory reason and never overwrites; the portal attendance journey is online-only. The school's values (register kinds: morning, per lesson or both; status codes; which statuses count as attended; who may correct a saved register and within what time) come only from the school's written practice, versioned and signed off by the school before use. The single owner fact: the school's written attendance rules, or a one-page description of its current register practice.

**Rationale.** Follows the packet (no default-present attendance, the school's written rules versioned and signed off). The completeness rule is already in the row text ('commit one complete session'); the append-only correction rule is in BP-ATTENDANCE-CORRECT-001. Deciding them here prevents the policy questionnaire from reopening settled safety behaviour.

**Reverses if.** The school's written practice cannot be expressed with deliberate marking and complete registers (for example it allows partial registers); that needs a reviewed row change, not a configuration default.

**Owner action.** Obtain from the school its written attendance rules or a one-page description of its current register practice. **By.** 2026-11-13

### LB-07-FINANCE

**OWNER-FINANCE-001: finance policy values (fees, methods, receipts, corrections, refunds, tax)**

Status: **DECIDED**. Kind: needs-owner-fact. Departs from the packet recommendation: no.

**Decision.** Product-safety defaults decided (not school policy): manual cash and bank recording only; one currency with exact minor units; the preparer of a fee-policy draft is not the approver who publishes it, and corrections and reversals need a finance approver who is not the preparer; allocation of a payment is an explicit act of the finance preparer (no automatic allocation rule unless the school's written policy states one); obligations bind to the learner and the payer is text on the settlement; the school's paper receipt number is recorded as the receipt/reference; a bank instrument or transfer is recorded only after funds are confirmed (no cheques at receipt); BrightPath computes no tax (fee amounts are as the school states them); refund, credit, waiver and discount rows stay disabled, and any such event goes through BP-FIN-CORRECTION-001 with a reason and approver or stays on paper. The school's values (fee items, amounts, due dates, accepted methods, receipt-book practice, roles) come only from its signed written policy. The single owner fact: the school's current fee schedule for the coming term with accepted payment methods and who prepares, approves and reverses.

**Rationale.** Follows the packet (the school's own written policy; separation of duties per OWNER-GRANT-001; manual cash and bank only). The defaults decided here close the questions the packet leaves as open lists without inventing school policy: they are structural safety rules (separation of duties, no unconfirmed funds, no invented tax or allocation logic). Excluding cheques at receipt and discount logic keeps the finance surface to what LB-06 F04, F06 and F19 enable.

**Reverses if.** The school's written policy needs cheques at receipt, automatic allocation, discounts or refunds during the window (enable the corresponding rows by a reviewed profile revision); or the school's finance lead cannot provide a separate approver (separation of duties cannot be waived; the finance journey does not ship).

**Owner action.** Obtain from the school its current fee schedule, accepted payment methods and the roles that prepare, approve and reverse. **By.** 2026-11-13

### LB-07-COMMS

**OWNER-COMMS-001 / OWNER-EVENT-001: messaging, announcements, events, push stay disabled in V1 \[folds D3-FILE-MSG-ROLES\]**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Confirm disabled: BP-MESSAGE-DIRECT/GROUP/CLASS-001, BP-ANNOUNCEMENT-001, the BP-COMMS-\* rows, BP-EVENT-FEED-READ-001 and BP-PUSH-WAKE-001 stay off, and emergency and paid channels stay off. These operations are absent from the build (not merely denied) in V1. Chat-upload roles (INV-AUTHZ-002 against INV-AUTHZ-030): moot while messaging is disabled; FILE_UPLOAD_ROLES is not widened in V1. When a later profile enables messaging, the messaging attachment route is aligned to the upload roles (a role that cannot reserve an upload cannot attach one), not the reverse, and the profile adds an explicit audience, consent, moderation and role matrix for messaging itself.

**Rationale.** Follows the packet (communication none in the first release). The D3-FILE checkpoint records that POST /messages admits every authenticated role (@SkipRoles) while driver and security roles cannot reserve the upload an attachment needs. Widening upload to roles with little need would enlarge a file-upload attack surface; restricting the attachment to upload-capable roles is the least-privilege direction. The unrestricted message route is a defect to fix in whichever profile enables messaging.

**Reverses if.** The school needs in-app staff messaging in the first window (a reviewed profile revision with audience, consent, moderation and provider decisions); or a later profile needs drivers or security staff to attach files (widen explicitly, with a role-reachability test).

**Owner action.** None.

### OWNER-COMMERCIAL-001

**OWNER-COMMERCIAL-001: commercial terms for the first school and public pricing (queue row 6)**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-C03](#j-c03), [J-C07](#j-c07), [J-C08](#j-c08)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A: a no-charge controlled-release agreement for a fixed term, drafted by counsel; no public prices (the site keeps saying pricing is agreed with each school; Option C is forbidden). Term sheet for counsel: staff-only, one school, portal only, the approved profile's row set; school as controller and BrightPath as processor; no guardian data and no special-category data; term from activation (planned the non-school day before S3) to 2027-04-30, entitlement expiry 2027-06-30 (LB-06-F05), either party may end on 30 days' notice and BrightPath may suspend immediately for a security reason; observation window 28 days from S3 with the school keeping paper registers and receipt books for at least four weeks; support in school hours plus 30 minutes, no uptime guarantee, recovery time 4 hours and recovery point 24 hours stated as targets and not guarantees; exit with data return and deletion within 60 days of the end by the mechanism LB-06-F12 and counsel set; no commitment about future pricing; no public reference without written consent.

**Rationale.** Follows the packet. Without an active entitlement SubscriptionGuard answers 402, and there is no catalogue, trial, renewal or payment operation, so a manual no-charge agreement is the only feasible commercial form; a paid pilot (Option B) would add BrightPath's own invoicing, tax and collection decisions. The solo-operator limits are stated to the school because the owner's absence is a real risk. The term follows LB-06-F05's derivation. I do not draft legal clauses: counsel does, and the term sheet is the owner's instruction.

**Reverses if.** Counsel advises a different instrument; the school insists on payment (Option B, with its own review); S3 slips past 2027-02-05 (dates move together); or the term is shorter than observation plus exit.

**Owner action.** Include this term sheet in the instruction to counsel with the LB-08 engagement, then sign the agreement once counsel has drafted it and the school has agreed. **By.** term sheet to counsel by 2026-10-30; agreement signed by 2026-12-04 (before any real data)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. The term runs from entitlement activation at T0 (2026-12-12), not from 'the non-school day before S3'. The 28-day observation window and the four weeks of paper count from S3.
- **[J-C03](#j-c03)**, Q-A sunset and manifest validity against the pilot and exit term. The dates are unchanged. The manifest cap is the lesser of 90 days and the entitlement expiry (2027-06-30), not the agreement end.
- **[J-C07](#j-c07)**, Naming dates: country by 2026-10-16, school identity by 2026-10-23. The term sheet goes to counsel with the RFQ on 2026-10-16, not on 2026-10-30.
- **[J-C08](#j-c08)**, RTO and RPO wording in the agreement; paper until PITR is live. The agreement states RTO and RPO only as targets that apply from the date the evidence exists and only while the heartbeat is green, a restore receipt is at most 35 days old and the school keeps paper registers and receipt books. It is not signed before the first production restore receipt exists; otherwise the figures are omitted.

### OWNER-UX-001-Q1

**OWNER-UX-001 q1: screens, devices, networks, language, accessibility, service worker (queue row 16)**

Status: **DECIDED, AMENDED by [J-C20](#j-c20), [J-C23](#j-c23)**. Kind: needs-payment. Departs from the packet recommendation: no.

**Decision.** Option A. Screens: only those that map to the approved row set, everything else absent. Desktop: current Chrome or Edge on Windows 10 and 11 laptops. Phone: current Chrome on one named low-end Android device. Networks: the school's own connection plus one constrained mobile profile; until the school's link is sampled, use a profile no better than Lighthouse 'Slow 4G' (about 1.6 Mbps, 150 ms round trip). Language: English only. Accessibility: WCAG 2.2 AA on every enabled screen. No service worker; repeat-load cost is handled with content-hashed, long-cache static assets. No numeric performance budget is set now: thresholds are frozen from measurement. Device decision: a new Android phone in production this year, sold in the school's country, at most 3 GB RAM (Android Go class or the cheapest tier on sale), bought by 2026-11-06 so the LB-24 measurements precede the 2026-11-28 staging candidate, with its full specification (make, model, RAM, storage, Android and Chrome versions) recorded with the results. If the principal names the phones staff actually carry, buy the lowest-spec among the top three. No SKU is chosen here; the choice depends on the school's country.

**Rationale.** Follows the packet. CLAUDE.md rule 7 requires measurement on a current, obtainable low-end Android device and an adverse network representative of the cohort, and UX_SPEC section 9 approves no fixed budget, so the decision is the matrix and the measurement method. Options B (second language), C (iOS Safari) and D (asset-only service worker) each add a test surface or a cache of business data risk that the online-only decision (LB-18) removes; none is needed unless the school's staff need it. The device is a payment under US$150, so it is the owner's act.

**Reverses if.** The named school is not English-medium (add Option B and its translation receipt, with a later date); staff devices are mainly iPhones (add Option C); measurement shows repeat loads on the constrained link are unusable without a service worker (consider Option D for assets only, never business data).

**Owner action.** Buy one new entry-level Android phone to the class above (budget cap about US$150) once the school's country is known; keep it dedicated and unmodified; send its model name to the profile lane. If the country is not known by 2026-10-30, buy any current entry-level Android with 2 to 3 GB RAM and record it as provisional. **By.** 2026-11-06

**Judge amendments (these govern where they differ from the text above).**

- **[J-C20](#j-c20)**, One cost figure set for the owner. The Android phone (up to USD 150) is inside the J-C20 figure set.
- **[J-C23](#j-c23)**, Service-worker wording: only the retirement worker. Reword 'No service worker' to: no caching or intercepting service worker; the retirement worker of LB-18 is the single permitted script, caches nothing and unregisters itself.

### OWNER-UX-001-Q2

**OWNER-UX-001 q2: does daily attendance run in the portal for this cohort?**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option P. Daily attendance (list A rows 23 to 28) ships in the portal as a profile-approved exception, online-only, measured on the named low-end Android phone and on desktop; the exception is worded as in LB-06-F16 and ends for this cohort when the native app ships to the school. Gate: if the first measurement on the named phone over the constrained profile cannot complete a register commit for a 50-learner class end to end, the attendance rows are withdrawn by narrowing receipt (desktop-only use at the school, or no attendance in BrightPath) rather than shipped unmeasured; once measured, p95 thresholds are frozen from the measurement.

**Rationale.** Follows the packet. Attendance is the daily journey the school needs most and the pilot's clearest measurement, and the first cohort is portal-only (D3.6) with the native app after launch, so Option N would leave the school without the main daily journey. Online-only plus paper dual-running for four weeks bounds the risk of a failed commit on a poor connection, and the explicit end condition keeps the exception from becoming the mobile strategy. The gate makes the exception conditional on evidence instead of on hope. The Option N text that cites BP-PILOT-OUTCOME-001 as a measurement instrument is removed in the governed edit (see OWNER-OUTCOME-001).

**Reverses if.** Measurement fails the functional gate on the named phone; the school's staff cannot use phones or laptops for attendance (rows withdrawn by narrowing); or the native app ships to the school sooner (the exception ends).

**Owner action.** None.

### LB-18

**LB-18: portal offline write queue (replays Bearer-token requests): online-only vs allowlisted records**

Status: **DECIDED, AMENDED by [J-C23](#j-c23)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Online-only. Disable the portal's queued-write path (the generic offline mutation queue that stores request headers and replays them with a provider Bearer token), purge stored queue entries from IndexedDB, set VITE_ENABLE_PWA and VITE_ENABLE_OFFLINE_MODE to false, and retire the stale service worker. Retirement must also unregister any worker already installed in browsers: ship a self-unregistering worker at the old path that clears caches and stays for at least the longest session lifetime plus 30 days, and run the purge routine on load. Replacement with allowlisted operation records is not in V1. On lost connectivity the portal shows an explicit offline state and saves nothing locally; unsaved input on the device is lost and the UI says so. Evidence: a test that no business data is written to IndexedDB or localStorage, no service worker registers, queued entries are purged, and an attendance commit with a lost response retries online with the same intent_id and reconciles to one outcome.

**Rationale.** Follows the packet (profile section 6). The queue replays Bearer-token requests, which the BFF boundary (ADR-005) forbids, and CLAUDE.md rule 6 says never to queue arbitrary HTTP mutations; the allowlisted replacement is large (L) and no enabled journey needs an offline portion. Deleting a service worker file alone does not remove workers already installed in browsers, so the kill-switch worker closes that gap. This is also what makes the offline and native exclusions in LB-06-F03 valid.

**Reverses if.** A later profile enables an offline-capable portal journey (then replace with allowlisted operation records and a separate review); or the LB-18 evidence cannot be produced (the offline exclusions in F03 stay void and the profile is not approved).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C23](#j-c23)**, Service-worker wording: only the retirement worker. The test reads: a fresh profile registers no service worker, and an old-profile registration is removed within one visit.

### OWNER-OUTCOME-001

**OWNER-OUTCOME-001: any value/efficacy/adoption claim by the controlled release?**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** No outcome claim in V1. BP-PILOT-OUTCOME-001 stays unreferenced (no register row, no cells, no measurement protocol). The release, the marketing site and school-facing material make no value, efficacy, adoption or time-saving claim; any testimonial or reference to the school needs its written consent. The stale reference to BP-PILOT-OUTCOME-001 as a measurement instrument in OWNER-UX-001 Option N is removed in the governed edit.

**Rationale.** Follows the packet: no packet exists because the draft profile references no outcome and the release claims none. An outcome claim needs an approved sample, baseline, metrics, targets and stop rule (OWNER-OUTCOME-001 in the specification), none of which exist, and BP-TRUTH-AC-001 forbids claims the product has not proved.

**Reverses if.** The owner wants to publish a value or efficacy claim from the pilot (then approve the sample, metrics and stop rule first, as a separate reviewed decision with its own 8 cells).

**Owner action.** None.

### PENDING-BOUND-EDITS

**Governed rebind of PRODUCT_SPEC/SHIPPING_SCOPE posture patches and register rows (K-15)**

Status: **DECIDED, AMENDED by [J-C04](#j-c04), [J-C25](#j-c25)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** One batched, governed rebind, executed once after R1 (target 2026-11-13), followed by R2 (2026-11-20). Contents (exhaustive): (1) the PRODUCT_SPEC and SHIPPING_SCOPE posture patches, updated for these decisions, including the document-control rows (accountable owner named; approval receipt referenced; 'Approved release profile' changes only at R2) and the ladder wording of OWNER-DOC-001-Q3 in sections 2 and 5; (2) new FIRST_SCHOOL_PORTAL_V1 register rows for the 54 list A rows (46 if grades are deferred), every enabled list B row, and the 29 controls, each cell APPLIES or N/A with a receipt reference; (3) row-text amendments: BP-TENANT-PROVISION-001 (standalone), BP-TENANT-RESTRICT-001 (restrict and lift), BP-SESSION-REVOKE-001 (self logout plus revoke-all; no per-device list), BP-ATTENDANCE-CAPTURE-001 and -COMMIT-001 (online-only wording), BP-GRADE-PUBLISH-001 (authorized staff audience by capability), BP-INVOICE-ISSUE-001 (learner-bound obligations; published fee-policy version), BP-ENROLMENT-CREATE-001 (prerequisite definition and the qualification of AC 0470-R04), and the profile's 'absent, not denied' build rule; (4) the new rows BP-LEARNER-ONBOARD-001 and BP-LEARNER-ONBOARD-BATCH-001; (5) removal of the 31 MISFIT acceptance IDs from list A rows and 10 from the controls, as authorized by LB-06-F03; (6) the stale section 8.1 MFA bullet; (7) the OWNER-UX-001 option N text, the ROUTE_CLASSIFICATION attendance annotation, and the profile wording fixes F-15, F-16, F-19 and F-20. Readiness check: the phrase 'confers no authority' lands in the 'Draft release profile' row as proposed; the release-authority lane tightens check-release-authority-readiness (gate 41) to that exact document-control row and to the approval receipt and activation lock, not to the owner's name, and changes the gate and the row together at R2. Early exception: if gate 41 blocks the landing chain (LB-13/LB-15) before 2026-11-13, apply the two posture patches alone as a mini-batch; they approve nothing.

**Rationale.** Follows the packet: governed and batched, not a hand edit (the manifest binds PRODUCT_SPEC 1,128 times, so each rebind is expensive and one is better than two). The packet left the readiness-check question open; deciding it removes a blocker. The phrase satisfies a substring test, not the check's intent ('Product owner authority must remain explicitly pending'), so the check is tightened to the facts that carry that intent. Because naming the owner (Q1) changes the 'named human pending' text and R2 changes 'Approved release profile None', the check and the document row must be updated together or gate 41 would fail for the wrong reason. Applying patches approves nothing; the owner's part is the receipts.

**Reverses if.** Gate 41 or the landing chain needs the posture patches earlier (mini-batch above); the second review adds rows or amendments after the batch is built (rebuild before R1, never after); the release-authority lane shows the tightened check cannot be expressed on the document row (then keep the substring and add a structural test).

**Owner action.** Sign receipt R2 (post-rebind confirmation: one Verified commit stating the post-rebind spec and register digests) after the rebind lands. **By.** 2026-11-20

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. The gate \[41\] and document-control tightening ride T2 (2026-11-18..21), after TRUST-R2.
- **[J-C25](#j-c25)**, Learner batch row: the independent reviewer rules once. The rebind list uses the reviewer's ruling on the batch row (the two onboarding rows, or three).

## Identity and data

- [OWNER-IDENTITY-001](#owner-identity-001): OWNER-IDENTITY-001: ceremonies in release 1 and who needs MFA (queue row 5; folds G-27). **DECIDED, AMENDED** (J-C05, J-C10, J-C11)
- [LB-06-F08](#lb-06-f08): LB-06-F08 (K-08): TOTP MFA for operator and administrators (amends OWNER-IDENTITY-001, -INVITE-001). **DECIDED, AMENDED** (J-C11)
- [AUTH-CEREMONY-LIFETIMES](#auth-ceremony-lifetimes): Approved lifetimes and budgets for BFF ceremonies (recovery/setup links, issuance, attempts). **DECIDED, AMENDED** (J-C11, J-C22)
- [OWNER-INVITE-001](#owner-invite-001): OWNER-INVITE-001: who invites whom, channel, expiry, binding (queue row 10). **DECIDED, AMENDED** (J-C11)
- [OWNER-GRANT-001](#owner-grant-001): OWNER-GRANT-001: role-to-capability catalogue (queue row 11). **DECIDED**
- [LB-06-F01](#lb-06-f01): LB-06-F01 (K-03): how existing learners get in and who runs it (amends OWNER-FILE-001; with LB-06-F09). **DECIDED, AMENDED** (J-C25)
- [LB-06-F09](#lb-06-f09): LB-06-F09 (K-09): what the operator may search or write (amends OWNER-OPS-001; with LB-06-F01). **DECIDED**
- [LB-06-F11](#lb-06-f11): LB-06-F11: BP-SESSION-REVOKE-001 scope without a session list. **DECIDED**
- [LB-06-ACCOUNT-STATUS](#lb-06-account-status): LB-06 4.8: accept in writing that BP-ACCOUNT-STATUS-001 stays disabled (residual risk). **DECIDED**
- [OWNER-FILE-001](#owner-file-001): OWNER-FILE-001: uploads in release 1 and how the roster gets in (queue row 13). **DECIDED, AMENDED** (J-C09)
- [D3-FILE-FORMATS](#d3-file-formats): D3-FILE: allowed upload formats and sizes (assignment, document categories) \[folds D3-FILE-SCANNER\]. **DECIDED**
- [D3-FILE-BACKFILL](#d3-file-backfill): D3-FILE: legacy file rows (legacy-preinspection-unscanned) and the pre-binding backfill migration. **DECIDED, AMENDED** (J-C05)
- [OWNER-EXPORT-001](#owner-export-001): OWNER-EXPORT-001: any file that leaves BrightPath in release 1 (queue row 17). **DECIDED, AMENDED** (J-C09)
- [OWNER-API-001](#owner-api-001): OWNER-API-001: identifier, error and pagination contract for list A (queue row 14). **DECIDED**
- [OWNER-PROVIDER-001](#owner-provider-001): OWNER-PROVIDER-001: external providers in release 1 (queue row 9; folds G-66). **DECIDED, AMENDED** (J-C20)
- [LB-26](#lb-26): OWNER-TELEMETRY-001 / LB-26: which signals may leave, retention, kill switch, log fields (queue row 15) \[folds LB-26-LOG-FIELDS\]. **DECIDED, AMENDED** (J-C12, J-C13)
- [OWNER-ARTIFACT-001](#owner-artifact-001): OWNER-ARTIFACT-001: exact artifact set, provenance, deploy order, rollback (queue row 19). **DECIDED, AMENDED** (J-C02, J-C16, J-C18)
- [LB-06-F17](#lb-06-f17): LB-06-F17: 'marketing outside the operation set' vs ADR-007 (amends OWNER-ARTIFACT-001). **DECIDED**

### OWNER-IDENTITY-001

**OWNER-IDENTITY-001: ceremonies in release 1 and who needs MFA (queue row 5; folds G-27)**

Status: **DECIDED, AMENDED by [J-C05](#j-c05), [J-C10](#j-c10), [J-C11](#j-c11)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A, with these edges. Release-1 ceremonies, all mediated by the ADR-005 BFF and each single-use, time-bounded and origin-bound: password sign-in; identity-opaque recovery by emailed link; account setup / initial password by emailed link; invitation acceptance; forced password change; step-up re-authentication; TOTP enrolment and challenge. MFA population: the platform-operator and school-administrator principals, defined by the live grants they hold (any grant that issues or revokes authority, or changes tenant lifecycle state), never by a role label. Teachers, finance preparers and approvers, and exam officers are password-only in release 1, with compensating controls: 12-character minimum (existing policy), provider leaked-password rejection (Supabase Pro), per-account issuance and verification budgets, revoke-all, idle expiry. Off in every path: self-service sign-up, OAuth (so no G-27 provider apps are needed), passkeys, magic links and OTP sign-in, identity link/unlink, account-status and contact transitions, age transition, multi-tenant switching. Staff exit = revoke grants + revoke sessions; a changed email address = revoke + re-invite. Cutover precondition, executed inside the LB-31 quarantine: every pre-existing password credential is retired so the first school's users exist only as new accounts created by invitation; the browser-QA admin account, whose password sits in git history, is disabled and its password treated as public; pre-existing pending invitations are cancelled; the legacy BrightPath-owned factor store is retired and never trusted.

**Rationale.** The packet's reason holds: operator and administrator accounts provision tenants and issue grants, so a password-only compromise exposes the whole school and defeats separation of duties (an administrator can grant an approver role to a colluding account). TOTP is a provider capability the BFF mediates and, per Supabase's docs, is free and on by default for every project, so it adds no subprocessor or recurring cost. Defining the population by live grants rather than role labels follows CLAUDE.md rule 10 and RBAC (rank never grants authority). Option B would keep LB-16 at size M instead of L, but LB-16 is not the long pole (LB-09 and the ADR-007 envelope are), so MFA does not move the launch date. Option C adds providers, apps and failure modes that a staff-only cohort does not need. Read in the code: the existing MfaPolicyGuard is tenant-wide and reads a BrightPath-owned factor store that SECURITY_SPEC 1.6 forbids, so the factor store is retired and the guard must read provider assurance. The preserved database still holds 70 test-era profiles and a QA admin whose password is in repository history; none of that may carry into a school's production.

**Reverses if.** Staging cannot prove a principal-scoped MFA path by 2026-11-28: do not fall back to MFA-off; fall back to tenant-wide require_mfa for all staff, or move the production date. The first school cannot give every administrator an authenticator-capable phone or laptop: the owner re-decides in writing (B only as an explicit written risk acceptance bound by an OWNER-DOC-001 receipt, never a silent fallback). Counsel, the school or an incident widens the population (add the finance approver first), or a teacher account is phished during the observation window (extend MFA to all staff).

**Owner action.** Inside the LB-31 quarantine receipt, as one action with the production resume (per D7): disable (ban, do not delete, so audit history keeps its principal references) every pre-existing auth user, including the browser-QA admin account, except the operator identity that will be re-credentialed by recovery link and enrolled in MFA before any provisioning; if no operator identity exists in the preserved data, create exactly one through the provider admin surface at cutover and credential it only by recovery link; cancel all pending legacy invitations. If production is rebuilt from migrations instead of resumed, the legacy retirement holds by construction and the receipt says so. **By.** 2026-12-04 (conservative restore deadline), and before BFF_CEREMONIES_ENABLED is set on any environment that holds production data

**Judge amendments (these govern where they differ from the text above).**

- **[J-C05](#j-c05)**, Database plan: new projects built from migrations (Option C is the one plan). The legacy-credential retirement inside the quarantine becomes an 'N/A by construction' receipt (new projects hold no legacy accounts) that applies only if the contingency fires.
- **[J-C10](#j-c10)**, Account lockout: BFF-native only in V1; no provider hook by default. Compensating controls for the missing provider hook are HIBP on, TOTP for privileged accounts, the per-identifier BFF throttle, Supabase per-IP limits and Bearer denied at stage two.
- **[J-C11](#j-c11)**, Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline. The ceremony operations named here are in the PRE_PRINCIPAL class of the publication baseline.

### LB-06-F08

**LB-06-F08 (K-08): TOTP MFA for operator and administrators (amends OWNER-IDENTITY-001, -INVITE-001)**

Status: **DECIDED, AMENDED by [J-C11](#j-c11)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. Enable BP-IDENTITY-MFA-001 and BP-SESSION-ELEVATE-001 (2 rows, 3 cells) for the MFA population of OWNER-IDENTITY-001, and name in the profile: FACTORS: TOTP only (RFC 6238, provider-owned Supabase Auth MFA); phone/SMS, WebAuthn/passkey, email OTP and any automatic weaker fallback stay disabled. ENROLMENT: mandatory at first sign-in after setup, with two verified TOTP factors on two devices or apps (Supabase issues no recovery codes; a second enrolled factor is its documented recovery path, up to 10 per user); no protected operation until the session is aal2. ASSURANCE: the BFF derives aal2 from the provider session it holds, re-derives it on every refresh and on any factor change, and ends all sessions of a principal whose factor is removed or replaced; missing, stale or ambiguous assurance fails closed. STEP-UP: for operations that issue, widen or revoke authority (grants, invitations, revoke-all for another principal), change factors or the password, or change tenant lifecycle (provision, activate, restrict/lift), a fresh ceremony (current password plus a fresh TOTP challenge) valid 15 minutes (the existing re-authentication window) and bound to that purpose. RECOVERY: (1) the second enrolled factor; (2) otherwise an operator-assisted reset after out-of-band verification (call-back to the number in the signed agreement and, where a second administrator exists, their independent confirmation), performed by the owner through the provider admin surface, revoking all sessions, forcing re-enrolment, notifying the principal and the second administrator, and recorded in the evidence folder until a catalogued operation exists. Password recovery never resets or bypasses the second factor; there is no SMS or email fallback. SUPPORT OWNER: the platform operator (the owner) in school hours per OWNER-OPS-001. EVIDENCE: SEC-AUTH-AC-001 to 003 and BP-IDENTITY-MFA-AC-001, including factor-secret canaries absent from logs, telemetry, queues and URLs. Governed edits: correct the stale PRODUCT_SPEC section 8.1 bullet 1 and retire the BrightPath-owned factor store (BP-BLUEPRINT-0144-R02-AC-001). Enforcement is principal-scoped; if that cannot be proven in time the fallback is tenant-wide require_mfa, never MFA-off.

**Rationale.** The specification fixes most of the design: SECURITY_SPEC 1.6 makes factors provider-owned and forbids a BrightPath verifier; BP-BLUEPRINT-0149 forbids an automatic weaker fallback; BP-IDENTITY-MFA-AC-001 requires factor removal to revoke elevation predictably. Supabase's docs (checked) say unenrolling lowers aal only after the token refresh interval, so the BFF must not wait for token lapse; TOTP is free and on by default; multiple factors per user are supported and recovery codes are not. Two factors at enrolment is the provider's own recommendation and spares a solo operator routine resets. The human-verified reset exists because losing every factor would otherwise lock a school out, and the reset is the weakest link of any MFA scheme, so it is verified out of band and recorded. Principal-scoped enforcement is needed because the current guard keys on a tenant-wide flag that would otherwise force MFA onto every teacher.

**Reverses if.** SEC-AUTH-AC-002 shows the BFF cannot mediate enrolment or challenge without exposing a provider token to browser JavaScript; Supabase withdraws or charges for TOTP; staging usability on the target devices shows administrators cannot complete enrolment (the owner may then choose B, only as a written risk acceptance bound by an OWNER-DOC-001 receipt); the operator-assisted reset is needed more than once in the observation window (build the catalogued reset operation in the next profile).

**Owner action.** Enrol your own operator account with two TOTP factors on two separate devices at the first staging sign-in, and confirm your Supabase dashboard account has a registered backup factor (Supabase states it cannot restore access if every factor is lost). **By.** 2026-11-28 (staging rehearsal)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C11](#j-c11)**, Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline. Named by the judge because the MFA ceremonies sit beside the pre-principal set. The identity decider's own assumption is that MFA enrolment, challenge and step-up run after session creation, so they are not PRE_PRINCIPAL operations and are not in the publication baseline. The resolution text governs.

### AUTH-CEREMONY-LIFETIMES

**Approved lifetimes and budgets for BFF ceremonies (recovery/setup links, issuance, attempts)**

Status: **DECIDED, AMENDED by [J-C11](#j-c11), [J-C22](#j-c22)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Enable the ceremonies (BFF_CEREMONIES_ENABLED=true) in staging and production only together with BFF_WEB_SESSION_ENABLED=true and a verified Resend sender; otherwise they stay false. Values, which are those already exercised by the two-instance real-PostgreSQL proof: BFF_RECOVERY_LINK_SECONDS=1800; BFF_SETUP_LINK_SECONDS=259200 (equal to the 72-hour invitation expiry so the two clocks never disagree); BFF_CEREMONY_ISSUE_WINDOW_SECONDS=3600 with BFF_CEREMONY_ISSUE_LIMIT=3 (per account, per purpose); BFF_CEREMONY_CLAIM_ATTEMPTS=3; BFF_VERIFICATION_WINDOW_SECONDS=900 with BFF_VERIFICATION_LIMIT=3. Staging may move only these, and only on measurements: recovery up to 3600 if p95 delivery time to Gmail, Outlook and the school's own mailboxes exceeds 10 minutes; claim attempts up to 5 if more than 5 percent of first-time setups burn a link on provider rejection; never setup above the invitation expiry; never verification above 5 per 15 minutes. The invitation's own expiry stays 72 hours. Final values are recorded as profile evidence with the staging measurements.

**Rationale.** Links are single-use, mailbox-bound, origin-bound and claimed by compare-and-swap, so a short life costs a retry while a long one widens the theft window; 30 minutes is inside Supabase's own guidance (OTP expiry of 1 hour or lower). Setup equals the invitation expiry for the same reason. Three issuances an hour per account and purpose caps what any one mailbox can be sent (72 a day) and, with the production Pro plan of OWNER-PROVIDER-001 and its send alert, keeps abuse of the anonymous recovery route survivable. The local password policy runs before a claim, so only provider rejections burn attempts and three is ample. The verification window matches the 15-minute re-authentication freshness. The bounds in .env.example are safety rails, not approved lifetimes; approving the values the proof already exercised closes the gap without inventing new ones.

**Reverses if.** Staging delivery or usability measurements fall outside the calibration triggers; an incident (mail-bombing, link replay, lockout of legitimate staff) shows a value is wrong; counsel or the school sets a maximum; the invitation expiry (OWNER-INVITE-001) changes.

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C11](#j-c11)**, Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline. Recovery and setup ceremonies are in the PRE_PRINCIPAL class of the publication baseline.
- **[J-C22](#j-c22)**, Login throttle and account lockout defined once. The ceremony routes use the same per-identifier plus coarse per-address configuration, sized by LB-34's invitation-wave test.

### OWNER-INVITE-001

**OWNER-INVITE-001: who invites whom, channel, expiry, binding (queue row 10)**

Status: **DECIDED, AMENDED by [J-C11](#j-c11)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. Staff-only email invitations. The platform operator invites only a school's administrators (the bootstrap administrator, and any later one; this is the only route to a second administrator). School administrators invite staff only into grants they may themselves issue (teacher, finance preparer, finance approver, exam officer), never another administrator or an operator. One mailbox per person: shared or role mailboxes are refused, and an address that already has an account anywhere in the deployment is refused (no multi-tenant accounts in release 1). Token: single-use, at least 128 bits of randomness, stored only as a keyed hash, bound to email, tenant, school and the intended grant; expiry 72 hours, fixed at issue; sent through the single mail operation; a delivery failure leaves no active account or grant. Re-send means revoke and re-issue (a delivered token is never extended). Acceptance sets the password through the BFF and, for the MFA population, forces two-factor enrolment before any protected operation. Revocation of an unused invitation is immediate. The bootstrap invitation goes only to the address written in the signed agreement and is confirmed by call-back before it is sent. Student and guardian invitations are not in release 1. At cutover every pre-existing pending invitation is cancelled and legacy plaintext tokens are erased.

**Rationale.** It matches the staff-only cohort and the one-provider email path, and the short expiry limits the life of a forwarded or stolen link; re-issue costs the operator nothing. Evidence from the code at the auth-ceremonies branch: invitations today store the emailed token unhashed (user_invitations_v2.invitation_token, looked up by the raw value) and 'resend' re-emails the same token while extending expiry by 7 days (invitations-management.service.ts). The spec row requires a hashed, scope-bound token, so LB-20 must change storage and replace resend with revoke-and-reissue; this is why the decision states them. Option B (7 days) would only match today's code and leaves a stolen link live longer. Option C needs guardian identity, custody and consent decisions (LB-04 B, LB-08) that release 1 deliberately avoids.

**Reverses if.** Staging shows staff cannot reliably receive and act on email within 72 hours (then B's 7 days is acceptable only with the hashed-token and revoke controls unchanged); counsel or the school require guardian access (a separate profile, not an amendment); LB-06-F08 is changed to B (drop the MFA sentence).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C11](#j-c11)**, Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline. Invitation preview and accept are in the PRE_PRINCIPAL class of the publication baseline.

### OWNER-GRANT-001

**OWNER-GRANT-001: role-to-capability catalogue (queue row 11)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A: exactly five roles in release 1 - platform operator (a global grant with no school scope, held only by BrightPath and never issued inside a school), school administrator, teacher, finance preparer, finance approver - plus an exam-officer role created only if LB-07 records a moderation or approval stage (it maps only to BP-GRADE-MODERATE-001 and grade approval, and is never made by widening teacher or administrator). Role names are labels: authority is per catalogued operation, scope and effective dates in each grant, with no wildcard or rank. Group-level mapping: OPERATOR - tenant provisioning, activation, restriction and lift, invitation and grant of administrators, revoke-all sessions, control-plane audit search, operational signals; no school-content capability of any kind. ADMINISTRATOR - invitations and grants for teacher, finance and exam-officer roles within the own school, revoke sessions of own-school staff, academic configuration, learner onboarding and enrolment/withdrawal, attendance policy, grade approval and publication if LB-07 assigns them, report and finance views, own-school audit search; no finance transitions. TEACHER - attendance capture, commit and correction and grade draft and submit, only for the cohorts and subjects they are assigned to (the assignment is the scope predicate). FINANCE PREPARER - fee items, invoice issue, manual settlement, allocation, correction requests, statements. FINANCE APPROVER - the approval transitions (fee-version publication, corrections) and views. Separation of duties: preparer and approver of one financial transition are different principals (enforced at the transition, not only by grants); no self-approval of grades; no self-grant or grant wider than the grantor's ceiling; a second administrator is granted only by the operator, and two administrators from day one are recommended. BP-GRANT-NARROW-001 stays disabled (narrowing = revoke and re-issue); revocation takes effect at the next protected boundary (BP-REVOCATION-001). The row-level matrix is generated from LB-07's written policy and reviewed cell by cell in the LB-06 subset.

**Rationale.** It is the smallest set that covers every list A operation with separation of duties and keeps LB-21's isolation proof bounded; every extra role is extra authorization surface to prove and extra navigation to hide. The operator holds no content capability, consistent with LB-06-F09 and the profile's no-routine-access rule. This needs enforcement, not just a statement: today platform_admin sits in the role-label allow-lists of content authorization (for example assessment-ownership.ts and assessment-read.helper.ts), so release 1 must remove that authority from every content operation and LB-21 must prove the operator is denied them. Making administrators the only inviters of staff, and the operator the only inviter of administrators, stops a single compromised school account from minting peers. Fixing the invariants here and deriving the row matrix mechanically from LB-07 avoids inventing school policy, which the specification forbids.

**Reverses if.** LB-07 reveals a duty the five roles cannot express without widening (for example a registrar clerk): add a narrowly scoped sixth role through the same governed edit. A school has no second person for finance: separation of duties is not waived without the owner's written decision with compensating controls.

**Owner action.** None.

### LB-06-F01

**LB-06-F01 (K-03): how existing learners get in and who runs it (amends OWNER-FILE-001; with LB-06-F09)**

Status: **DECIDED, AMENDED by [J-C25](#j-c25)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Path 1: two new onboarding rows (a single-record row and a bounded batch row of at most 1,500 items with a per-item outcome list, restartable), the school administrator as the only actor, entered by typing or pasting rows in a portal screen; no file reaches the server. One amendment to the review's draft rows is part of this decision, and it is material: (1) the batch must also enrol. Its per-item effect creates or reconciles the learner record and then the membership through BP-ENROLMENT-CREATE-001, whose prerequisite is defined as 'an accepted offer, or an existing learner record of this school whose status permits a membership in the period'. This amends the draft batch row's 'creates no membership', which would leave 1,500 unenrolled records and force 1,500 single enrolments; the independent LB-06 reviewer must either accept the composite outcome or split enrolment into a third batch row with the same actor (13 more cells), and in both cases a validated roster must be enrollable in one restartable batch. The same prerequisite covers a class change or mistaken enrolment as withdraw then re-enrol. Three constraints: (2) validate then commit - a no-effect validation pass reports duplicates and format errors per item, commit carries the batch intent id and is idempotent and restartable, the unique key is the school learner number and a name-only match never merges; (3) minimum data only - name, school learner number, period, cohort, status, and date of birth or sex only if the LB-08 matrix requires them; no national ID, health, photo, address, guardian, payer, login or notification; (4) nothing historical is imported - no prior attendance, grades, balances or arrears; the school keeps paper for earlier periods and the agreement says so. Operating rule: the roster is never sent to BrightPath by email or messaging; the operator refuses one and points the administrator to the screen. The existing validate/preflight/idempotency/recovery pieces in backend/src/import may be reused; the generic multi-entity importer stays absent from the release. A CSV file upload is the later file variant.

**Rationale.** As the packet says, Path 1 keeps the operator out of school content (consistent with LB-06-F09), needs no file handling and no support-access row, and preserves the admissions invariant for every later profile. Soundness concern with the draft: the batch creates learner records but no membership, while only a single-record enrolment row exists, so a 1,500-learner roster could not become attendance rosters without 1,500 separate catalogued calls. Moving enrolment into the batch's per-item effect keeps 2 rows and 26 cells and makes the path usable, at the price of reopening the review's 'two outcomes in one row' objection that it used against Path 3; that is why the reviewer, not this record, settles the row structure. Excluding history and keeping the roster inside the product limits the data-protection surface counsel must cover.

**Reverses if.** The school's roster exceeds 1,500 or its administrators cannot enter data by paste (the CSV variant moves up and needs D3-FILE ingestion plus a scanner decision); counsel bars the minimum data above; the school insists on BrightPath-run entry (that is Path 2 and enables BP-SUPPORT-EXCEPTIONAL-ACCESS-001, which would also reverse LB-06-F09).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C25](#j-c25)**, Learner batch row: the independent reviewer rules once. Brief v2 (due 2026-10-13) carries the composite batch outcome or a third row (55 rows, +13 cells) so the independent reviewer rules once. If the records disagree, PRODUCT_SPEC's atomic-row rule (one independently deniable actor and outcome per row) decides.

### LB-06-F09

**LB-06-F09 (K-09): what the operator may search or write (amends OWNER-OPS-001; with LB-06-F01)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A, answered together with F01 Path 1. The platform operator's audit search covers platform control-plane facts only (tenant provisioning, activation, restriction and lift, invitation, grant and session operations on the administrator path) and never school content; school administrators search their own school's audit facts. BP-SUPPORT-EXCEPTIONAL-ACCESS-001 stays disabled (0 rows). The profile and agreement state honestly that BrightPath retains database-level technical ability: they claim no routine access and no product operation for content access, not technical impossibility. Any direct database read during an incident is a break-glass act of the owner, recorded in the incident record (who, why, when, what was read), disclosed to the school as the agreement provides, and worded with counsel (LB-08). Tenant-incident triage otherwise uses control-plane facts, request ids, platform logs and the school administrator's own searches.

**Rationale.** F01 Path 1 and an operator-run batch cannot both stand; Path 1 removes the only reason to build an elevation mechanism for release 1. A governed support-access operation (purpose, scope, expiry, audit) is real work with 13 cells and no release-1 journey needs it. Stating the break-glass reality is required because the sole developer is also the Supabase project owner, and a claim of technical impossibility would be untrue. The scoping must also be enforced: today platform_admin appears in content-authorization allow-lists (for example assessment-ownership.ts), so LB-21 must prove the operator is denied every school-content operation.

**Reverses if.** The LB-33 incident tabletop shows control-plane facts cannot support triage (enable the exceptional-access row in a later profile); counsel requires a governed support-access operation; F01 is changed to Path 2.

**Owner action.** None.

### LB-06-F11

**LB-06-F11: BP-SESSION-REVOKE-001 scope without a session list**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Scope BP-SESSION-REVOKE-001 to (a) the caller's current session (logout) and (b) all sessions of one named principal, by an authorized operator or by a school administrator within their school (staff exit and suspected compromise). No per-session or per-device list and no selective revoke; BP-SESSION-LIST-001 stays disabled; a portal-only release has no device registrations. Governed wording change: AC 0154-R01 and the event-poll, push-registration and offline-replay clauses go under case exclusions that re-open when LB-18 or a native surface changes. A user who needs to end their own other sessions does so by changing the password or by recovery, both of which end every other session.

**Rationale.** Revoke-all for one principal is what staff exit and ADR-005 AUTH-WEB-AC-009 need. The code on the auth-ceremonies branch already ends all portal and other native sessions on password change and on recovery redemption, so the self-service path exists without a session list. A session list adds a row, 13 cells and a disclosure surface for no release-1 journey.

**Reverses if.** Staging usability or an incident shows users must end one specific device, or AUTH-WEB-AC-009 operator tooling needs per-session granularity (then enable BP-SESSION-LIST-001).

**Owner action.** None.

### LB-06-ACCOUNT-STATUS

**LB-06 4.8: accept in writing that BP-ACCOUNT-STATUS-001 stays disabled (residual risk)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Accept: BP-ACCOUNT-STATUS-001 stays disabled in release 1, and the residual risk (a still-valid provider credential for a person who has left) is accepted. This is decided under the owner's 2026-10-07 delegation (D7); it becomes the owner's written acceptance only when the owner's OWNER-DOC-001 receipt (an owner-signed commit or PR approval) binds this record's digest together with the LB-06 subset approval, and it is then carried into the profile text and the staff-exit runbook. Conditions: (1) LB-21 proves, on every list A operation, that a principal with no live grant and no live session obtains no authority and no tenant content even though the provider password still works; (2) the staff-exit runbook has three steps: revoke grants, revoke all sessions, and the operator disables the provider account on request within one business day (immediately on suspected compromise); (3) re-open if any list A authority path is found that does not derive from live grants, if a second tenant, guardians or students join, or at the end-of-window review.

**Rationale.** Authority derives only from grants (BP-AUTHZ-001), so grant plus session revocation contains staff exit and a compromised account; a status state machine adds a row with 13 cells for a staff-only cohort of at most 150. The acceptance is conditional because the repository's history of role caches and role-column authorization means 'authority derives only from grants' is a claim to prove, not assume.

**Reverses if.** LB-21 cannot prove condition (1), any grant-independent authority path is found, or an incident involves a departed staff member's surviving credential: enable BP-ACCOUNT-STATUS-001 before activation. The owner declines to bind the record in the subset-approval receipt.

**Owner action.** Countersign by including this record's digest in the OWNER-DOC-001 receipt (owner-signed commit or PR approval) that approves the LB-06 subset: one line, no separate act. Until that receipt exists the acceptance is a proposal and the cell stays PENDING. **By.** with the LB-06 subset-approval receipt, target no later than the 2026-11-15 checkpoint

### OWNER-FILE-001

**OWNER-FILE-001: uploads in release 1 and how the roster gets in (queue row 13)**

Status: **DECIDED, AMENDED by [J-C09](#j-c09)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** No private file operations in release 1: no uploads, downloads, attachments or exports, and every BP-FILE-\* row stays disabled and absent from the build. The existing roster enters by LB-06-F01 Path 1 (school administrator, typed or pasted, no file), not by an operator-run batch and not by CSV. Option C (a roster CSV through the D3-FILE lifecycle) is a later profile and starts only when a scanner/malware policy is named (see D3-FILE-FORMATS) and D3-FILE ingestion is finished. 'Evidence' and provenance fields on enabled rows, for example on manual settlement, are typed reference fields and not attachments.

**Rationale.** This is the packet's own amended recommendation: the packet says LB-06 found option A as drafted (operator-run batch) conflicts with the operator's no-routine-access rule and names F01 Path 1 as the variant. It avoids a browser upload path and a scanner decision, keeps every effect catalogued and audited, and keeps the operator out of school content. sig-v1 is byte-signature and script inspection, not malware scanning, so releasing uploads would claim more than the system proves.

**Reverses if.** The school cannot enter its roster by paste, or counsel or the school require attachments such as proof-of-payment images: open a new profile with D3-FILE ingestion and a named scanner policy. The independent LB-06 review rejects F01 Path 1.

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C09](#j-c09)**, Exit return and deletion only through the F12 increment; the AC-008 consequence. Reword to: none at launch; exit return and deletion arrive only through the F12 increment.

### D3-FILE-FORMATS

**D3-FILE: allowed upload formats and sizes (assignment, document categories) \[folds D3-FILE-SCANNER\]**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Moot for release 1: files are disabled, so no format, size or scanner constant is approved or activated, and no scanner provider is named. The lane's lists stay in code as the unactivated default ceiling and are not widened: assignments pdf, jpeg, png, webp, gif, doc, docx, xlsx, pptx up to 50 MB; documents and course materials pdf, jpeg, png up to 25 MB. A later profile may narrow them, or widen them only together (backend list, sig-v1 signatures, picker mirror), and must first (a) name a scanner/malware policy version with its constants (5 attempts, 10-minute stale claim, 4 KiB prefix, 8 s timeout, 15-minute sweep), either a provider or an explicit written 'sig-v1 only' risk acceptance, and (b) justify size caps against data cost on the constrained-network profile; 50 MB is a ceiling, not an endorsement. Messaging attachments, when messaging is later enabled, use the narrower of the messaging and upload role sets: a role that cannot reserve an upload cannot attach, and FILE_UPLOAD_ROLES is not widened to fit messaging.

**Rationale.** The packet says the lists are pending under OWNER-FILE-001 and moot while file operations are disabled. The lists are fail-closed allow-lists, so leaving them unchanged is the safe default, and there is no benefit in approving numbers for a path release 1 cannot reach. Narrowing rather than widening roles for attachments resolves the INV-AUTHZ-002 against INV-AUTHZ-030 conflict in the safe direction.

**Reverses if.** OWNER-FILE-001 changes or a file operation is added to a profile.

**Owner action.** None.

### D3-FILE-BACKFILL

**D3-FILE: legacy file rows (legacy-preinspection-unscanned) and the pre-binding backfill migration**

Status: **DECIDED, AMENDED by [J-C05](#j-c05)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Option C on the profile condition (files disabled), not on a rebuild: no binding backfill is written or applied for release 1 and none enters the LB-31 queue. Migrations 20260817011000 and 20260929120000 apply exactly as reviewed, so legacy rows keep the label 'legacy-preinspection-unscanned'. Those rows, and the recorded INV-STORAGE-006 pre-binding exception, are unreachable because no release-1 operation can read, attach or bind a file and the quarantine step makes every bucket private; the cutover receipt records the count of legacy-labelled rows per tenant and the list of buckets set private. Hard re-entry gate for any later profile that enables a file read or attach operation: first reset every legacy-labelled row to 'quarantined' (Option B) and drain the inspection sweep, purge rejects, then write and review the pre-binding backfill, with the owner applying it. The lane's other production precondition, the bucket list() eTag check (G-23), stays with the cutover domain; this decision neither adds to it nor removes it.

**Rationale.** The packet's 'backfill next' would put a new, unreviewed data migration on the highest-risk step (the owner-only Supabase cutover) to close an exception that has no actor and no route in release 1. Not doing it removes risk without weakening any control, and the re-entry gate keeps the exception from being forgotten. Re-queueing legacy rows before any future read is the secure treatment because those bytes were never inspected.

**Reverses if.** Any file operation is enabled before the gate is executed; the quarantine receipt cannot show every bucket private; a legacy object is found reachable from a release-1 route.

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C05](#j-c05)**, Database plan: new projects built from migrations (Option C is the one plan). The legacy-row count is zero by construction on the new projects; it is recorded only if the contingency fires.

### OWNER-EXPORT-001

**OWNER-EXPORT-001: any file that leaves BrightPath in release 1 (queue row 17)**

Status: **DECIDED, AMENDED by [J-C09](#j-c09)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A: no exports and no report-card generation in release 1; staff read on screen, and training says plainly that printing a screen is outside system control. Option B (BP-REPORT-CARD-ISSUE-001 and -REISSUE-001: one audited per-learner PDF, no bulk download) is not pre-enabled. It is considered only if the school's term end falls inside the observation window AND the LB-07 grading policy and published grades exist AND counsel has approved recipients and retention; it then goes through its own subset-review cells. Otherwise the school issues report cards through its own process for that cycle and the observation window is placed to avoid the cycle. Option C is not in release 1. Exit data return is not an export row: it is decided with LB-08 (finding F-12) as a catalogued operator exit operation or retain-and-restrict, and the agreement promises no self-service export. The marketing claim of PDF/Excel/CSV export stays removed.

**Rationale.** An export is an irreversible disclosure of minors' data: revocation cannot recall bytes. Each purpose is its own operation with limits, expiry and audit, and each would add cells to the subset review. The trigger rule keeps the packet's escape hatch without pre-approving it before the school calendar (LB-04) is known. A cutover on 2026-12-12 can fall at a term or year end, or in holidays, in several African calendars (F-13), which is when report cards fall due, so the trigger may well fire and is decided mechanically rather than left open.

**Reverses if.** The school calendar puts a report-card cycle inside the window and all three trigger conditions are met; counsel requires a rights-access export (BP-RIGHTS-ACCESS-001 is manual in release 1).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C09](#j-c09)**, Exit return and deletion only through the F12 increment; the AC-008 consequence. Reword to: none at launch; exit return and deletion arrive only through the F12 increment. The sentence that exit return 'is not an export row' and that 'the agreement promises no self-service export' is superseded.

### OWNER-API-001

**OWNER-API-001: identifier, error and pagination contract for list A (queue row 14)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A, limited to list A operations. Adopt the specification's contract exactly as PRODUCT_SPEC section 3 defines it: catalogue_operation_id, intent_id, request_id, idempotency_key and a server-issued effect_id. Effect cardinality: attendance commit and each manual settlement ZERO_OR_ONE; invoice issue a bounded per-learner graph; the learner onboarding batch a bounded per-item graph with per-item outcomes and restart; invitation issue, grant issue and revoke, session revoke and tenant provision, activate and restrict ZERO_OR_ONE (the account, grant or tenant effect is never duplicated; email delivery is reconciled before a retry, and a repeated message is benign); reads NONE. One typed error envelope with retry and reconcile instructions; the ceremony routes' stable codes become registry entries. List pages use live consistency, at most 100 rows, and any total that claims completeness binds to one stable snapshot.

**Rationale.** Without it a lost response on an attendance commit or a payment record has no defined retry rule, so a retry can duplicate or hide an effect. The specification already defines the contract; the decision only confirms it applies unchanged, and limiting it to list A keeps the work bounded for LB-11. Naming the identity and onboarding operations closes a gap in the packet, which lists only attendance, invoices and settlements.

**Reverses if.** LB-11's registry skeleton shows an operation cannot meet the contract within the lane budget: narrow the operation set, never the contract; or the specification section 3 changes.

**Owner action.** None.

### OWNER-PROVIDER-001

**OWNER-PROVIDER-001: external providers in release 1 (queue row 9; folds G-66)**

Status: **DECIDED, AMENDED by [J-C20](#j-c20)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option A: Resend is the single email provider and the only new subprocessor; no payment, SMS, WhatsApp or push provider; fees are recorded manually as cash or bank payments. Sender: a dedicated sending subdomain of the LB-29 domain (mail.&lt;domain&gt;), SPF and DKIM aligned, DMARC published (p=none with reporting in staging, p=quarantine before production). All product mail goes through the single backend operation (TRANSACTIONAL_MAIL_PROVIDER=resend with an explicit TRANSACTIONAL_MAIL_FROM). After LB-17 moves the three delivery paths onto that operation, Supabase Auth sends no product mail; its SMTP is nevertheless pointed at the same Resend sender as a fail-safe so nothing leaves from Supabase's shared sender, and its sign-ups and any provider-originated notification mails are off. Sending-only API keys, one per environment and per consumer, are held only in the matching secret store. Plan: the free tier for staging only (Resend lists 3,000 per month and 100 per day, checked at decision time; re-verify at signup); the entry paid plan (listed at 20 USD a month, 50,000 per month, no daily cap; re-verify) for production from the first production invitation. Invitations go out in at most three waves (administrators and finance first, then teachers), which also warms the new domain. A send-volume alert at 70 percent of the plan's budget is owned by OPS-ALERTING-001; the first response to abuse of the recovery route is to block the source at the platform firewall. Credentials for providers of disabled rows (M-Pesa, MTN, Airtel, Stripe, Africa's Talking, FCM) are absent from release environments, so G-66 stays out.

**Rationale.** It reuses the integrated provider, keeps one subprocessor, and matches the manual-payment design. The ceremony code refuses to start with the 'capture' mail provider in any hosted runtime, so staging needs a real verified sender to exercise recovery and setup. The free tier's 100-per-day cap is unsafe for production: up to 150 staff invited around one day would exceed it, and recovery requests for known staff addresses are answered with mail (3 per account per hour, 300 requests an hour per source address), so one anonymous source could exhaust the cap in minutes and block the bootstrap and recovery mail. Twenty dollars a month removes the daily cap and costs far less than that failure; the per-account budget and the alert bound the rest. A dedicated subdomain isolates sender reputation from the apex used for marketing and human mail.

**Reverses if.** Staging deliverability tests show persistent spam-foldering for the school's mailboxes (choose another provider, Option C); counsel's subprocessor analysis rejects Resend; sustained abuse exhausts even the paid plan (then add a per-source or global send budget in code); a payment provider is wanted (Option D is a separate profile).

**Owner action.** Two steps. First, after the LB-29 domain is live: (1) create the Resend account on the free tier with the strongest account protection it offers (MFA and a backup factor where available); (2) add mail.&lt;domain&gt; in Resend and paste its SPF, DKIM and DMARC DNS records at the registrar until the domain shows Verified; (3) create sending-only API keys restricted to that domain, one for staging and one for production, and put each only in its Vercel project's encrypted environment as RESEND_API_KEY with TRANSACTIONAL_MAIL_PROVIDER=resend and TRANSACTIONAL_MAIL_FROM; never paste a key into chat or git. Second, upgrade the Resend account to the entry paid plan (a recurring payment, about 20 USD a month; confirm the price at upgrade) before the first production invitation. Supabase SMTP is set when each Supabase project is created (LB-31). **By.** First step 2026-11-18 (10 days before the 2026-11-28 staging rehearsal), and no earlier than the LB-29 domain going live; second step 2026-12-07 (5 days before the 2026-12-12 production cutover)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C20](#j-c20)**, One cost figure set for the owner. Resend (about USD 20 per month from the first production invitation) is inside the J-C20 figure set.

### LB-26

**OWNER-TELEMETRY-001 / LB-26: which signals may leave, retention, kill switch, log fields (queue row 15) \[folds LB-26-LOG-FIELDS\]**

Status: **DECIDED, AMENDED by [J-C12](#j-c12), [J-C13](#j-c13)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. Allowed signals: Vercel runtime logs and metrics (platform retention, 1 day on Pro, no drain and no export), and scrubbed backend error reports (BP-CRASH-EVENT-001) only after a seeded-canary test passes in the production artifact (credentials, content, emails, IPs and exception text absent; events carry exception class, stack, route template, release SHA and opaque ids only); otherwise SENTRY_DSN stays unset. Portal: no Sentry, no PostHog, no replay, no LogRocket, Datadog or Bugsnag. VITE_SENTRY_DSN, VITE_POSTHOG_KEY and VITE_ANALYTICS_ENDPOINT are unset in every release environment; telemetry-decision.ts is recorded as DECIDED with permitted \[\] so the CSP drops the provider hosts; the dead and optional initializers are deleted. The web-vitals beacon is removed: no backend endpoint exists for it on the reviewed branches, so it could only transmit to an owner-set URL, and it needs no catalogue entry; performance is measured in staging on the named low-end phone as LB-24 evidence. Request-log fields (LB-26-LOG-FIELDS): keep requestId, method, route template, status code, duration, release SHA and opaque tenantId and userId (identifiers only, never metric labels, never exported, inside the platform's 1-day retention); drop the client IP and the raw error message from the line and log a stable error code or class instead. Kill switch per provider: remove its environment key and redeploy. Retention beyond the platform default follows counsel (LB-08), with a planning ceiling of 30 days for backend error reports; audit facts and BFF session events are database records under the LB-08 schedule, not telemetry.

**Rationale.** Server-side evidence detects and recovers failures (BP-OPS-TELEMETRY-001) without sending staff behaviour or school content to third parties, and BP-GLOBAL-AC-011 forbids personal-data leakage in signals. Read in the code: the web-vitals reporter returns early unless VITE_ANALYTICS_ENDPOINT is set and no web-vitals route exists in the backend, so the packet's description of a first-party beacon is out of date and removal is cheaper than cataloguing; the request log line carries ip and raw error text and the backend Sentry service scrubs only user email and IP, so exception messages could leak values; the IP is also unreliable behind the /api rewrite. Keeping opaque ids for one day preserves triage for a solo on-call without creating a retained personal-data store.

**Reverses if.** The observation window shows browser-only failures that server evidence cannot explain (then enable portal Sentry without replay or breadcrumbs by a new decision, Option B); counsel requires a longer or shorter log retention or objects to opaque ids in logs (drop them); the scrub proof fails (Sentry stays unset).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C12](#j-c12)**, Client-address measurement: a staging-only echo, not the production log. Production logs omit the client IP, as decided. The forwarding measurement uses the staging-only echo, not the production log.
- **[J-C13](#j-c13)**, One telemetry stance and one provider list for counsel. One stance: the allowed outbound signals are Vercel logs and metrics (1 day, no drain), scrubbed backend Sentry (only after the canary test) and probe and heartbeat results from a synthetic identity (no personal data, route templates only); nothing else.

### OWNER-ARTIFACT-001

**OWNER-ARTIFACT-001: exact artifact set, provenance, deploy order, rollback (queue row 19)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C16](#j-c16), [J-C18](#j-c18)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. The controlled-release artifact set is: backend and portal Vercel deployments built from one commit through Vercel's Git integration from main, with the same source tree as the staging rehearsal; the OpenAPI document and TypeScript client from that commit; the ordered forward-only migration set including 20260906020000 and 20260929120000, applied before deploy; Vercel and Supabase configuration receipts (Data API off, Realtime off, sign-ups off, buckets private); the contained Edge functions as a containment artifact; the signed profile manifest once ADR-007 exists; an SBOM from the lockfiles; and a release receipt with deployment ids. Marketing is a separate Vercel project deployed from the same commit and serves static pages only; native apps are N/A with a decision receipt. Provenance: CI-attested builds from main are required for the production candidate (the ADR-007 build-attester needs them); locally reproducible-build receipts are acceptable only for pre-staging rehearsals. Order: migrate, deploy backend and portal as one pair, then activate; they are never deployed independently. Rollback: promote the last known-good deployment at or above the rollback floor, then reconcile crons; after a migration, recovery is forward or a rehearsed restore.

**Rationale.** One identity per release prevents a portal older than the backend's contract (D3-FILE already shows such a pair 400s). Vercel's Git integration is the existing deployment model. Local receipts cannot satisfy ADR-007 admission, which needs a CI build-attester, so allowing them for the production candidate would create a path that cannot be admitted; the clarification costs nothing beyond restoring GitHub Actions billing.

**Reverses if.** GitHub Actions billing is not restored before the 2026-11-15 checkpoint (the production date moves; local receipts do not substitute); the Git integration does not deploy as assumed (Option B manual CLI with a recorded pair); the rollback floor cannot be established.

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. N/A receipts that the artifact set relies on take effect only once TRUST-R2 has landed.
- **[J-C16](#j-c16)**, Edge: none deployed; N/A with an empty-inventory receipt. Replace 'the contained Edge functions as a containment artifact' with 'Edge: none deployed'. Edge is N/A in the artifact manifest, with the receipt being the empty function list of each new project plus a negative probe of the 67 source names. The 67 source entrypoints stay behind release-contained-serve in source.
- **[J-C18](#j-c18)**, Evidence identity is the git tree hash plus the catalogue digest. Evidence identity is the tree hash plus the catalogue digest; staging and production record their own commits.

### LB-06-F17

**LB-06-F17: 'marketing outside the operation set' vs ADR-007 (amends OWNER-ARTIFACT-001)**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Reword the packet: only static content pages are outside the product operation set. Marketing has no executable operation in release 1: POST /contact is paused and removed from the release build (LB-08 interim Option A; BP-LEAD-CAPTURE-001 stays disabled) and the web-vitals beacon is removed (LB-26), so no marketing catalogue entry exists. If a later profile enables lead capture, POST /contact becomes a normal catalogue entry then, and if the form is instead kept it must be catalogued before the release guard deploys. 'Static' means no route handler, server action, form post, beacon or API route in the marketing app.

**Rationale.** ADR-007 section 2 says marketing and leads are not implicitly part of the trusted base and each executable type has a catalogue entry. Checked in the code: the only outbound request in the marketing app is the contact form's POST to the backend, so after the two removals nothing executable remains and the rewording is true rather than aspirational.

**Reverses if.** LB-08 chooses to keep the contact form (Option B or C) or a later profile adds lead capture: then POST /contact needs its catalogue entry, purpose and retention before it is reachable.

**Owner action.** None.

## Release trust

- [LB-10-D10-1](#lb-10-d10-1): LB-10 D10-1: signing identities, signer roles and release-approver quorum. **DECIDED, CORRECTED** (J-C03, J-U03)
- [LB-10-D10-2](#lb-10-d10-2): LB-10 D10-2: root and online key custody (tokens, KMS/HSM) and the purchase. **DECIDED, AMENDED** (J-C04, J-C13, J-C14, J-C20)
- [LB-10-D10-3](#lb-10-d10-3): LB-10 D10-3: exact staged deployment selectors and cohort. **DECIDED, AMENDED** (J-C03, J-C17, J-C18)
- [LB-10-D10-4](#lb-10-d10-4): LB-10 D10-4: revocation SLO and cache coherency. **DECIDED, AMENDED** (J-C06, J-C09)
- [LB-10-D10-5](#lb-10-d10-5): LB-10 D10-5: production-promotion authority. **DECIDED, AMENDED** (J-C01, J-U03)
- [LB-10-D10-6](#lb-10-d10-6): LB-10 D10-6: emergency disable and recovery authority, break-glass rollback floor. **DECIDED, AMENDED** (J-C15, J-C24)
- [LB-10-D10-7](#lb-10-d10-7): LB-10 D10-7: compromise policy. **DECIDED, AMENDED** (J-C14, J-C17)
- [LB-10-D10-8](#lb-10-d10-8): LB-10 D10-8: live activation approval (written owner receipt per transition to ENABLED). **DECIDED, AMENDED** (J-C01, J-C03, J-C18, J-U03)
- [LB-10-D10-9](#lb-10-d10-9): LB-10 D10-9: publication baseline route (how pre-authentication traffic gets a selectable profile). **DECIDED, AMENDED** (J-C10, J-C11, J-U03)
- [ADR-007-A1](#adr-007-a1): ADR-007 A1: profile-scoped AC applicability (AC-008 byte, AC-009 provider callbacks, AC-011 native). **DECIDED, AMENDED** (J-C02, J-C09, J-C10)
- [ADR-007-A2](#adr-007-a2): ADR-007 amendment A2: semantic metadata complete at admission, total at build. **DECIDED, AMENDED** (J-C02)
- [ADR-007-A3](#adr-007-a3): ADR-007 amendment A3: two-stage enforcement order (clarification). **DECIDED, AMENDED** (J-C02)
- [ADR-007-A4](#adr-007-a4): ADR-007 A4: Edge recorded N/A in the first artifact manifest while no Edge operation is enabled. **DECIDED, AMENDED** (J-C02, J-C05, J-C16)
- [ADR-007-A5](#adr-007-a5): ADR-007 amendment A5: time-boxed single-signer quorum (only if Q-A). **DECIDED, AMENDED** (J-C02, J-C03, J-U03)
- [ADR-007-A6](#adr-007-a6): ADR-007 amendment A6: publication-context selector (alternative to D10-9 (a)). **DECIDED, AMENDED** (J-C02, J-C11)
- [ADR-007-A7](#adr-007-a7): ADR-007 A7: surface/channel dimension (portal-only is only a property of the operation set). **DECIDED, AMENDED** (J-C02)
- [LB-06-F15](#lb-06-f15): LB-06-F15: disabled rows 'absent or denied' vs 'absent' (build-time exclusion), BP-RELEASE-AC-001/ADR-007. **DECIDED**
- [LB-10-ACCEPT](#lb-10-accept): ADR-007 acceptance and the receipt record for the LB-10 decisions (G-37; folds LB-06 F-14). **DECIDED, AMENDED** (J-C02, J-C04)

### LB-10-D10-1

**LB-10 D10-1: signing identities, signer roles and release-approver quorum**

Status: **DECIDED, CORRECTED by [J-C03](#j-c03), [J-U03](#j-u03)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Q-A (1-of-1 owner), made mechanical. Roles in the boot policy: boot-root (two on-token keys, T1 primary and T2 sealed at a separate location, both registered 1-of-2; signs boot-policy versions, registry revocations and recovery only, never a profile or transition; a boot-root signature accepted at runtime can only revoke; registering a trusted key needs a new boot-policy deployment through the owner-controlled Vercel path plus an owner receipt, ADR-007 section 2); release-approver (admission, DISABLED-&gt;STAGED, STAGED-&gt;ENABLED, SUSPENDED-&gt;ENABLED, cohort additions); emergency-suspend (ENABLED-&gt;SUSPENDED and STAGED-&gt;DISABLED only); emergency-disable (emergency-suspend plus -&gt;REVOKED and cohort removals; held by the owner); build-attester (CI-bound KMS key; signs only the artifact-digest statement). Key IDs are separate per environment, so a staging key is never trusted by the production boot policy. Four compensating controls, enforced by the transition engine or boot policy rather than by procedure: (1) admission requires a matching build-attester statement for the exact commit and catalogue digest; ~~(2) cooling-off: at least 24 h in STAGED before STAGED-&gt;ENABLED for any manifest that adds an operation its predecessor lacked. It is a cooling-off that gives the out-of-band notice time to be seen, not an observation. A successor that re-binds the identical operation set to a new commit has no cooling-off but still needs attestation, receipt and notice, so a code fix is not delayed a day;~~ (3) every transition writes an append-only receipt and sends a notice to two recipients on different providers (the owner's mailbox and the backup contact, or a second owner mailbox if none is named). The sender is a control-plane job that drains the transition outbox, not the product email queue (which the envelope does not admit); LANE-RELEASE prices it by 2026-10-30 and decides whether it is a catalogued control-plane operation or a read-only consumer outside the runtime (a ninth TCB component needs a new boot policy and the full TCB suite, ADR-007 section 2). If no sender exists, control 3 fails and no manifest is admitted; (4) sunset: Q-A is bound to the profile ID FIRST_SCHOOL_PORTAL_V1 and to a production cohort of exactly one tenant, and lapses at the earliest of a second tenant being added to the production cohort, any other profile being admitted, or 2027-03-31 (expires_at in the boot policy; extension needs a fresh owner receipt; lapse stops new admissions and promotions, never the emergency stop). Manifests are valid at most 90 days and a cohort manifest no longer than the agreement end date (LB-06-F05); each successor is a receipted act. No agent holds, drives or signs with any key; PIN and touch are required for every signature, and the signing tool prints the environment, project ID, transition and statement digest, which the owner compares with the receipt before entering the PIN.

**Correction, operative ([J-U03](#j-u03)).** Replaces the struck-through text in this entry. Redefine control 2 (and the A5 text) as a dwell of at least 24 hours between admission (the admission receipt timestamp) and the first selectable transition, for any manifest that adds an operation relative to its predecessor: DISABLED to STAGED for cohort manifests, STAGED to ENABLED for baselines. Same-set re-binds to a new commit stay exempt (still attested, receipted and noticed). Schedule it: admit the baseline by 12-09 for the 12-10 STAGED step and the cohort manifest by 12-11 for T0+15 on 12-12; plan the F12 increment's day the same way.

**Judge's finding ([J-U03](#j-u03)).** Control 2 was changed from the packet's mandatory STAGED observation to a 24-hour cooling-off 'before STAGED to ENABLED of any manifest that adds an operation' (also written into ADR-007-A5). The first-school cohort manifest never leaves STAGED (D10-3) and goes DISABLED to STAGED at T0+15 with no dwell, so the control never applies to the only manifest that exposes real data or to later successors such as the F12 increment; only the empty baseline is covered. One of the four compensating controls of a single-signer quorum is therefore vacuous where it matters.

**Rationale.** BrightPath has one owner. A named second human (Q-B) does not exist, and 2-of-3 held by one person (Q-C) is a fake quorum. Q-A with enforced controls defends against token theft, a mistaken signature on a compromised workstation, and a malicious artifact (an attacker needs the token, the PIN, a touch and a build attested from the protected branch). It does not defend against owner malice or a takeover of the owner's accounts plus the token, and R1 (the ratification receipt, see LB-10-ACCEPT) must say so. Departures from the packet, each named: (a) its control 2, 'observation in STAGED', observes nothing for the publication baseline (its own D10-5 says so), so I replaced it with a cooling-off and exempted same-set re-binds, because a manifest binds one exact commit and every code fix needs a new manifest (cutover 9.10, RELEASE_ENVELOPE_503), so a mandatory dwell there would add a day to every fix; (b) its emergency-disable role cannot act on a STAGED manifest, which is where the first school lives (D10-3), leaving only the terminal REVOKE; (c) a restricted emergency-suspend role lets a backup contact stop the system without any promotion right; (d) its table says 3-4 tokens but its recommendation implies five (D10-2 fixes five plus one conditional); (e) the sunset is made mechanical and dated.

**Reverses if.** Move to Q-B (2-of-2, a named second human with their own token) when a second human with release responsibility exists, a second tenant is to join the production cohort or any profile beyond FIRST_SCHOOL_PORTAL_V1 is proposed, a release-trust key is lost or suspected compromised a second time, or 2027-03-31 passes without a fresh owner receipt. If the build-attester cannot run (G-16 recurs) admissions stop; control 1 is never waived.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C03](#j-c03)**, Q-A sunset and manifest validity against the pilot and exit term. Replace the Q-A expiry 2027-03-31 with 2027-06-30 (the entitlement expiry), keeping the second-tenant and other-profile triggers. Cohort-manifest validity is capped at the lesser of 90 days and the entitlement expiry (not at 'the agreement end date'). A revision of FIRST_SCHOOL_PORTAL_V1 under the same profile ID is not 'another profile', but needs its own PROFILE receipt, LB-06 cells and the dwell.
- **[J-U03](#j-u03)**, Single-signer control 2 becomes an admission dwell. Operative correction: control 2 is an admission dwell, scheduled as stated. The correction text follows the decision; struck text is superseded.

### LB-10-D10-2

**LB-10 D10-2: root and online key custody (tokens, KMS/HSM) and the purchase**

Status: **DECIDED, AMENDED by [J-C04](#j-c04), [J-C13](#j-c13), [J-C14](#j-c14), [J-C20](#j-c20)**. Kind: needs-payment. Departs from the packet recommendation: yes.

**Decision.** K-1 for the human roles and K-2 on AWS KMS for the build-attester. Rejected: K-3 (cost), K-4 (stop-gap only), K-5 (Vercel KMS issuers sign JWTs with RS/PS/ES algorithms only, no Ed25519; read from the Vercel connector/API schema on 2026-10-09). TOKENS: five YubiKey 5-series, firmware 5.7.4 or later (not upgradable), bought from Yubico direct. T1 boot-root (home safe); T2 boot-root (sealed, separate location); T3 release-approver; T4 emergency-disable (the owner's daily reach); T5 spare for T3/T4 (generated at the ceremony, public key recorded, NOT registered; a pre-reviewed boot-policy version that registers it is held ready). A sixth token holding the emergency-suspend key is bought and registered only when a backup contact is named (D10-6). Keys are generated on-token in separate PIV slots per environment (staging, production); PIN, PUK and management key changed; PIN and touch required for every signature; no software copy of any key exists. FIDO2-only or ed25519-sk keys are not used for these roles. BUILD-ATTESTER: AWS KMS, key spec ECC_NIST_EDWARDS25519, SigningAlgorithm ED25519_SHA_512 with MessageType RAW; one key per environment, trusted only through GitHub OIDC: production sub = repo:MILTONADINA/BrightPath:ref:refs/heads/main, staging sub = repo:MILTONADINA/BrightPath:ref:refs/heads/dev (plus the release-attest workflow ref where IAM supports it); no stored credential, no other role may call kms:Sign; each kms:Sign emails the owner (CloudTrail, EventBridge, SNS). The boot policy binds each key ID to its environment, so a dev build can never be admitted in production. ACCEPTANCE TEST before any key is registered: sign the exact 117-byte statement (the line brightpath.release.profile-manifest-digest.v1 plus a newline, 46 bytes, then sha256: and 64 hex digits) on each token through the PIV path (ykcs11 2.6.1 or later, or yubikit) and through aws kms sign --message-type RAW --signing-algorithm ED25519_SHA_512, then require Node crypto.verify(null, statement, publicKey, signature) to return true, and false for a one-byte change. A false on the genuine statement is the Ed25519ph/pre-hash discriminator: return the token or change the key spec, never relax the verifier. MFA (hardware key, or TOTP with sealed recovery codes; no SMS) on every account in the trust path: GitHub, Vercel, AWS, Supabase, owner email.

**Rationale.** Verified 2026-10-09. Yubico documents Ed25519 in PIV from firmware 5.7 and lists generation and import as of 5.7.4; yubico-piv-tool 2.5.0 added the key type and ykcs11 2.6.1 fixed Ed25519 handling; none of these pages says pure versus pre-hash, hence the mandatory acceptance test. AWS KMS added Ed25519 on 2025-11-07: ED25519_SHA_512 requires MessageType RAW, ED25519_PH_SHA_512 requires DIGEST, RAW messages up to 4,096 bytes (the statement is 117); AWS documents KMS as a fleet of FIPS 140-3 validated HSMs on which keys are available only in memory (the owner confirms the key's details at creation). Google Cloud KMS lists EC_SIGN_ED25519 under the software protection level only (docs read 2026-10-09), so it is not an equal fallback. Independence: a CI-bound KMS key means token theft alone cannot mint a build attestation, and a repository takeover alone cannot use the token. The packet's 'CI from main only' attester cannot attest staging, which builds from dev (OPS-STAGING-001 A), so keys are per environment; that also lets the compromise game day run on staging keys. Spares are unregistered so a spare in a drawer is not a second approver. Indicative cost, to verify at checkout: USD 275-375 for five tokens (packet range USD 200-400) plus about USD 2 a month for two KMS keys.

**Reverses if.** A token fails the acceptance test (return it and choose a family that passes; a second signature format such as SSHSIG would need its own reviewed amendment); AWS cannot bind a key to the branch-specific workflow; or Google adds Ed25519 at the HSM protection level and the owner already has a GCP account (re-decide with the same test). Never reversible by dropping the attester.

**Owner action.** 1) By Wed 2026-10-14 order five YubiKey 5C NFC, firmware 5.7.4 or later, from Yubico direct (about USD 55-75 each; verify at checkout). 2) By Fri 2026-10-23 run the acceptance test LANE-RELEASE supplies and return any token that fails. 3) By Fri 2026-10-30 run the reviewed key ceremony (generate on-token, record serials and public keys, place T2 at the separate location) and check the MFA type on GitHub, Vercel, Supabase and email (AWS MFA is set when the account is created in step 4). 4) By Fri 2026-11-06 create a dedicated AWS account (hardware-key MFA, no access keys), the two KMS keys and the GitHub OIDC roles to LANE-RELEASE's written spec, and pass the AWS half of the acceptance test. GitHub Actions payment and spending limit is G-16, owned in another domain. **By.** 2026-10-14

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. The attestation workflow is frozen by 2026-11-02 and rides T1, written against repository variables for the AWS role created by 2026-11-06. It does not land 'by 2026-11-20'.
- **[J-C13](#j-c13)**, One telemetry stance and one provider list for counsel. AWS (KMS signing, CloudTrail) goes on counsel's provider list; it sees nothing personal by design.
- **[J-C14](#j-c14)**, One MFA rule for every trust-path account. Replace 'hardware key, or TOTP with sealed recovery codes' on 'GitHub, Vercel, AWS, Supabase, owner email' with one list: GitHub, Vercel, AWS, Supabase, Cloudflare (registrar, DNS, email routing), Resend, Checkly, the owner's email account and the password manager. Each needs a hardware security key or passkey as a sufficient login factor; TOTP is only an additional recovery factor with sealed codes, never the sole factor. Add two FIDO2 account keys plus spares to the purchase list if missing.
- **[J-C20](#j-c20)**, One cost figure set for the owner. The tokens (about USD 275-375 for five) and the AWS KMS keys (about USD 2 per month) are inside the J-C20 figure set.

### LB-10-D10-3

**LB-10 D10-3: exact staged deployment selectors and cohort**

Status: **DECIDED, AMENDED by [J-C03](#j-c03), [J-C17](#j-c17), [J-C18](#j-c18)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Adopt the selectors with three tightenings. SELECTORS (the only fields the manifest binds today): staging = the staging backend Vercel project ID (OPS-STAGING-001 A: a separate Git-connected project built from dev, whose production environment is staging), VERCEL_ENV=production of that project, the exact commit SHA and the catalogue digest; production = the production backend project ID, VERCEL_ENV=production, exact commit SHA and catalogue digest. Previews and any other project never match. COHORTS: staging = three synthetic tenants, two inside the staged cohort (each with two sibling leaves) so cross-tenant and cross-school denial is exercised with the envelope allowing both and only authorization blocking, and one outside the cohort to prove the envelope excludes it; no production data. Production = the first school's tenant and its single leaf (standalone, root is the leaf, LB-06-F07), by a durable server-side assignment. TIGHTENINGS: (1) the first school stays on a STAGED cohort manifest for the whole controlled release; this decision authorizes no cohort-free ENABLED profile for any TENANT or SCHOOL operation (the tenant-census route needs a new owner decision), and the only cohort-free ENABLED manifest is the PUBLICATION baseline (D10-9); (2) cohort membership changes are control-plane transitions: additions need the release-approver signature and a receipt (under Q-A the production cohort holds exactly one tenant, so a second addition needs Q-B), removals the emergency-disable signature; (3) 'portal-only' is enforced by the credential channel of A7(i), not only a property of the enabled operation set. No TENANT or SCHOOL operation runs before stage two exists.

**Rationale.** A cohort-free ENABLED manifest applies to every tenant in the deployment, and neither the manifest nor stage one carries a tenant scope. The preserved 2026-09-11 dump holds 488 tenant rows and 70 profiles, so a census would fail if production is restored rather than rebuilt, and a rebuilt database can still gain a tenant through a defect. A STAGED cohort contains the pilot by construction, and the cutover runbook already assumes it (section 10, T0+28 d: 'otherwise stay staged'). The packet is silent on who may add a tenant to a cohort, which widens authority and so gets the approver signature and a receipt. Two staged tenants because BP-AUTHORITY-AC-002 and LB-21 need two tenants and two sibling leaves for isolation evidence and production cannot supply it. Dependency: while any STAGED manifest is live, discovery answers 503 until stage two recomputes the projection per principal; if that slips, the portal ships static list-A navigation (consistent with F-15).

**Reverses if.** Promotion to a cohort-free ENABLED profile only by a new owner decision with a receipted tenant census taken at transition time (production holds only the first school's tenant and leaf), after stage two is live in production. If stage two cannot select per principal by the 2026-11-15 checkpoint, no TENANT or SCHOOL operation can run and the dates move; the selector is not loosened.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C03](#j-c03)**, Q-A sunset and manifest validity against the pilot and exit term. Cohort-manifest validity is the lesser of 90 days and the entitlement expiry.
- **[J-C17](#j-c17)**, Staging: S-day, stage-complete, one seed, freezes. The staging seed is the one seed of J-C17 (tenants A, B, S in the cohort; X outside), not 'three synthetic tenants'.
- **[J-C18](#j-c18)**, Evidence identity is the git tree hash plus the catalogue digest. Each environment records its own commit; the evidence identity is the tree hash plus the catalogue digest.

### LB-10-D10-4

**LB-10 D10-4: revocation SLO and cache coherency**

Status: **DECIDED, AMENDED by [J-C06](#j-c06), [J-C09](#j-c09)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** R-A: no positive caching of authorization decisions across protected boundaries. SLO text for the receipt: a committed SUSPENDED, DISABLED or REVOKED transition applies to every request that begins admission after the commit; a request already past admission is bounded by the operation's declared maximum encoded response size, which the profile must declare per data class (an operation with no declared bound stays disabled); the first-school profile enables no streaming, range or byte-capability operation, so there is no chunk interval and no bearer-URL exposure to bound. A profile suspension does not end sessions; incident runbooks pair it with session revocation. Revisit before GA or a second school.

**Rationale.** Packet default; the cost is negligible at first-school volume, and a bounded cache needs a coherency design and proof that would widen authority during a revocation. Premise check: each protected request makes about three indexed reads (admission, stage two, first-byte recheck). The packet's 'single-digit milliseconds in-region' holds only if the backend runs in the database's region; backend/vercel.json sets no region (the project setting may) and the database is in us-west-2, so the ops lane must set or measure it.

**Reverses if.** A matched-region staging measurement shows the reads add more than 100 ms at p95 (planning default), or read load threatens the pooler connection budget; then design R-B (bounded cache with proof) as an amendment, never ad hoc caching.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C06](#j-c06)**, Supabase and Vercel project calendar; one region, chosen once. The latency premise uses the chosen region (default eu-west-2 with Vercel lhr1), not the old us-west-2 database.
- **[J-C09](#j-c09)**, Exit return and deletion only through the F12 increment; the AC-008 consequence. 'Enables no byte-capability operation' holds only while the F12 increment returns bounded inline response bodies; otherwise D10-4's declared byte and time bounds become mandatory first.

### LB-10-D10-5

**LB-10 D10-5: production-promotion authority**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-U03](#j-u03)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Release-approver quorum only: DISABLED-&gt;STAGED, STAGED-&gt;ENABLED and SUSPENDED-&gt;ENABLED are signed by the release-approver key (the owner under Q-A); CI, the build-attester, the emergency roles and every agent can never promote. STAGED-&gt;ENABLED additionally needs the D10-8 receipt and, when the manifest adds an operation, the 24 h cooling-off of D10-1. For the publication baseline the STAGED step observes nothing (no selector matches a cohort-free STAGED manifest and there is no DISABLED-&gt;ENABLED edge), so the receipt says that and cites the local adversarial suites (staging) or the staging rehearsal on the same source tree (production). For the first-school cohort manifest the observation is the 28-day pilot, and STAGED-&gt;ENABLED is not sought (D10-3). A staging activation receipt is labelled 'rehearsal' and is never production-readiness evidence.

**Rationale.** Q-B needs a person who does not exist; D10-1's controls do the work. Stating the empty observation prevents a receipt from claiming evidence that does not exist. Ratified by R1.

**Reverses if.** As D10-1: a second human with release responsibility exists, a second tenant is to join the production cohort or a profile beyond FIRST_SCHOOL_PORTAL_V1 is proposed, or the Q-A sunset arrives.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. The 28-day pilot observation counts from S3.
- **[J-U03](#j-u03)**, Single-signer control 2 becomes an admission dwell. Consequence: 'The 24 h cooling-off of D10-1' reads 'the 24 h admission dwell of D10-1 as corrected by J-U03'.

### LB-10-D10-6

**LB-10 D10-6: emergency disable and recovery authority, break-glass rollback floor**

Status: **DECIDED, AMENDED by [J-C15](#j-c15), [J-C24](#j-c24)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Adopt options 1 and 2 now and option 3 only once the floor exists, with additions. (1) An emergency stop is a set of transitions in this order: STAGED-&gt;DISABLED on the cohort manifest (stops tenant operations), ENABLED-&gt;SUSPENDED on the baseline (stops new sign-in), then revoke all sessions (a profile suspension does not end them). The emergency-suspend key may sign the first two; emergency-disable may also REVOKE (terminal; a successor manifest and anti-rollback approval restore service) and remove cohort members. The owner holds emergency-disable (T4). A sixth token holding an emergency-suspend key (no REVOKE, no promotion, no cohort change) goes to a backup contact only when the owner names one. (2) Break-glass Vercel rollback only to a deployment at or above the rollback floor (OPS-ROLLBACK-001 Option A: record the first guarded production deployment, then delete or block every earlier production deployment of the backend), and only to a commit that has a selectable manifest, otherwise it contains rather than restores; it does nothing for Edge; never below the floor. Until the floor exists use (1). (3) A stop that needs no signature: pause the backend Vercel project (dashboard or vercel project pause), rehearsed on staging before it is relied on. (4) Recovery after a stop is an approver signature (SUSPENDED-&gt;ENABLED, DISABLED-&gt;STAGED or a successor manifest). Because suspension is whole-manifest, one read-only fallback manifest per environment is admitted and kept DISABLED at the staging rehearsal, so a partial recovery is one signature; its operation set is a strict subset of the cohort manifest's list-A set, chosen from operations LB-06 already classified as read-only with no effect, so it inherits that approval and adds no review. A hotfix needs a new commit and so a new manifest; the cutover hotfix drill (9.10) measures the real recovery time.

**Rationale.** Packet recommendation plus four gaps: the packet's role table cannot act on STAGED (D10-1); OPERATIONAL_READINESS X3 'suspend J2' cannot be done by suspending a whole manifest; a lost or locked token needs a keyless stop; RELEASE_ENVELOPE_503 action 2 ('call the backup contact if a second signature is required') is void under Q-A because the contact never holds a promotion right. A rollback to a pre-guard deployment reopens the unreviewed API, so the floor and the deletion matter more than the lever. Backup contact is the one owner fact; OPERATIONAL_READINESS section 5 and cutover C-7 already make a named contact a go-live precondition.

**Reverses if.** Give the backup contact more than emergency-suspend only if a second operator exists (then Q-B). Drop the fallback manifest if the staging drill shows it cannot be activated within the 4 h RTO or it enlarges the TCB review. Re-derive the floor if OPS-ROLLBACK-001 chooses Option C (a new project).

**Owner action.** R1 ratifies the emergency-suspend role with the planning default 'none'. By Fri 2026-11-06 name the backup contact (the same person OPERATIONAL_READINESS section 5 and cutover C-7 require) or confirm 'none' in a one-line addendum receipt, which must exist before staging (cutover B-4); if named, the sixth token is ordered by 2026-11-09 so its key is in the staging boot policy for the rehearsal. At the carrier's first merge to main, record the floor deployment id and commit in the release receipt and delete or block earlier production backend deployments (cutover 4.5). **By.** 2026-11-06

**Judge amendments (these govern where they differ from the text above).**

- **[J-C15](#j-c15)**, Backup contact: named by 2026-11-06, one stop-only credential. 2026-11-06 governs for naming the backup contact. The contact may hold exactly one credential, the stop-only emergency-suspend token (no promotion right and no Vercel, GitHub or Supabase role). If nobody is named by 2026-11-06 the addendum records 'none' and there is no go-live during a planned owner absence.
- **[J-C24](#j-c24)**, Abort criterion X3: stop the cohort manifest, not a journey. OPERATIONAL_READINESS X3 'suspend J2' is replaced by the stop and fallback manifest of this entry (see J-C24).

### LB-10-D10-7

**LB-10 D10-7: compromise policy**

Status: **DECIDED, AMENDED by [J-C14](#j-c14), [J-C17](#j-c17)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Adopt as written, with additions. Approver or emergency key suspected compromised: emergency-stop every manifest it signed, boot-root-signed revocation of the key ID, re-sign successors with a registered replacement (T5 through its pre-reviewed boot-policy version), preserve evidence. Boot-root suspected compromised: stop everything with the separate emergency key; break-glass rollback only at or above the floor; revoke the suspect key with the other boot-root key and re-key through a separately authenticated boot-policy deployment with an owner receipt. Build-attester compromised (a kms:Sign with no matching workflow run, or AWS takeover): suspend admissions, disable and rotate the KMS key, re-attest from a clean build, and re-verify every manifest admitted since the last good signature. Additions: a lost token is treated as compromised unless a PIN lock-out is evidenced; takeover of the Vercel, GitHub, AWS, Supabase or owner email account is boot-root-class (the boot policy is installed through the owner's Vercel configuration): pause the project, rotate credentials, revoke sessions; any suspected personal-data exposure starts the LB-08 incident procedure. One compromise game day on staging with staging keys between 2026-11-28 and 2026-12-05 covering the three scenarios and measuring time to stop and time to a re-signed successor (targets, measured not promised: stop within 15 minutes, successor within the 4 h RTO), receipt by 2026-12-07 (BP-RELEASE-AC-010).

**Rationale.** The packet text covers keys, but the trust path also runs through the owner's accounts, so account takeover is added. The game day must precede 2026-12-12 and run on staging keys because production keys must not be exercised destructively.

**Reverses if.** A game-day scenario that cannot be completed with the tokens and procedures as designed: fix and rerun before 2026-12-12; if it cannot pass, production activation does not proceed. Any real compromise reopens D10-1 and D10-2.

**Owner action.** Confirm the MFA type on GitHub, Vercel, Supabase and the owner email by Fri 2026-10-30, and on AWS when the account is created on 2026-11-06 (buy two extra FIDO2 keys for accounts only if missing; the sealed tokens are not account keys). Run the staging game day and sign its receipt by Mon 2026-12-07. **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C14](#j-c14)**, One MFA rule for every trust-path account. The MFA check covers the whole list of J-C14, not only GitHub, Vercel, Supabase and the owner email.
- **[J-C17](#j-c17)**, Staging: S-day, stage-complete, one seed, freezes. The game day runs inside the stage (2026-11-28..12-05), with its receipt by 2026-12-07.

### LB-10-D10-8

**LB-10 D10-8: live activation approval (written owner receipt per transition to ENABLED)**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-C03](#j-c03), [J-C18](#j-c18), [J-U03](#j-u03)**. Kind: needs-owner-act. Departs from the packet recommendation: yes.

**Decision.** Adopt, extended. A written owner receipt is required before (a) every transition to ENABLED in any environment and (b) in production, the transition that first exposes a TENANT or SCHOOL operation to a real cohort (DISABLED-&gt;STAGED of the first-school cohort manifest), because the cohort never leaves STAGED (D10-3) and that transition is the go-live on real data; it carries no cooling-off, so its precondition is cutover C-1 (staging rehearsal receipts for the same source tree). Staging transitions are receipted as rehearsals. The receipt names: the transition (from, to); environment and Vercel project ID; manifest digest; artifact-set digest or, until the artifact manifest exists, commit SHA, tree hash and catalogue digest; the build-attestation reference; cohort ID and revision (and the tenant census for any cohort-free promotion); cooling-off start and end; observation evidence stated honestly, including an empty staged window; the LB-06 approval receipt for every enabled row; the A1 and A4 N/A receipts relied on; and a label 'staging rehearsal' or 'production'. It is committed before the transition command and its digest is stored in the append-only transition log. Form: an owner-authored Verified signed commit (OWNER-DOC-001 Q2); agents may draft, never sign. Planned acts: staging baseline DISABLED-&gt;STAGED Wed 2026-11-25, -&gt;ENABLED Sat 2026-11-28 with the staging cohort STAGED the same day; production baseline STAGED Thu 2026-12-10, ENABLED Sat 2026-12-12, first-school cohort STAGED 2026-12-12 (T0+15 min). Every D10-1..D10-9 receipt exists before the first of these (AC-012).

**Rationale.** The packet requires a receipt only for ENABLED. With the cohort staying STAGED that would never require an owner receipt for the school's go-live, the highest-risk transition. Labelling staging receipts 'rehearsal' keeps a staging activation from being read as production readiness. GitHub does not let a PR author approve their own PR, so a signed commit is the workable form for a solo owner.

**Reverses if.** Clause (b) may be dropped only if a second approver exists and signs the STAGED transition. If a cohort is later promoted to cohort-free ENABLED (a new D10-3 decision), that transition is already covered by (a) and adds the census.

**Owner action.** Sign each activation receipt and the matching approver signature on the planned dates; the first is Wed 2026-11-25 (staging baseline STAGED). LANE-RELEASE supplies the receipt template and the transition tooling by 2026-11-20. **By.** 2026-11-25

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. The T0 transitions stand (production baseline ENABLED; first-school cohort STAGED at T0+15 on 2026-12-12). Only the clocks start at S3.
- **[J-C03](#j-c03)**, Q-A sunset and manifest validity against the pilot and exit term. Two successor-manifest activation receipts fall due and go in the release calendar: about 2027-03-08 and about 2027-06-03.
- **[J-C18](#j-c18)**, Evidence identity is the git tree hash plus the catalogue digest. Production receipts require `git rev-parse <staged>^{tree}` to equal `<main merge>^{tree}`, checked before the TRUST activation receipt.
- **[J-U03](#j-u03)**, Single-signer control 2 becomes an admission dwell. Consequence: 'It carries no cooling-off' is withdrawn: the first-school cohort manifest (DISABLED to STAGED at T0+15) has the 24 h dwell after admission. Admit the cohort manifest by 2026-12-11 for T0+15 on 2026-12-12.

### LB-10-D10-9

**LB-10 D10-9: publication baseline route (how pre-authentication traffic gets a selectable profile)**

Status: **DECIDED, AMENDED by [J-C10](#j-c10), [J-C11](#j-c11), [J-U03](#j-u03)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option (a): a cohort-free ENABLED publication baseline per environment before any cohort is STAGED; do not build the publication-context selector (A6). The baseline enables only the minimal sign-in and version-check set that LB-05 names and LB-06 classifies PUBLICATION (expected: the D3-SESSION BFF create, refresh and revoke, password sign-in, version check). Membership constraints: reads no tenant data, answers no enumeration question (opaque responses), is rate-limited, and carries its declared effect and idempotency contract. Effectful pre-principal operations such as recovery completion and invitation acceptance qualify only if LB-05/LB-06 can classify them PUBLICATION; if they cannot, that returns to the owner as A6 or a pre-principal class, it is not decided here. Refused in the baseline: username lookup, passkey flows, contact or lead capture, and any TENANT or SCHOOL operation. The cohort manifest also lists those operations (manifests are complete, never merged) and admission checks that the cohort set contains the baseline's PUBLICATION set. The baseline passes STAGED (24 h cooling-off) and then ENABLED, and its receipt says the staged step observed nothing (D10-5). In production the baseline is STAGED at T0-48 h (Thu 2026-12-10; the cutover runbook moves that step from T0) and ENABLED at T0. Precondition for enabling it in production: every legacy account is disabled or restricted.

**Rationale.** The only route the current selector supports, and it needs no amendment; option (b) costs about 2-4 engineer-days plus AC-004 tests and a trusted host source. Consequence accepted: AC-012 needs every LB-10 receipt before staging, which R1 provides. Exposure: the baseline is public to every tenant in the deployment, but stage one admits only PUBLICATION scope until stage two exists, so it opens no tenant data. The legacy population (488 tenants, 70 profiles, and a demo admin account whose password is public in git history) can authenticate under the baseline and then receive a stage-two 503: an unplanned state with a known-compromised credential in active use for authentication, hence the precondition.

**Reverses if.** LB-05 cannot produce a PUBLICATION set free of tenant data and enumeration oracles (including the pre-principal recovery and invitation operations), or LB-06 rejects the baseline: adopt A6 at the 2026-11-15 checkpoint (about 2-4 engineer-days) rather than widen the baseline.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C10](#j-c10)**, Account lockout: BFF-native only in V1; no provider hook by default. The provider hook route is not in the publication baseline unless admitted under J-C10.
- **[J-C11](#j-c11)**, Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline. Decided: create a PRE_PRINCIPAL authentication class inside PUBLICATION scope for exactly recovery request and complete, setup complete, and invitation preview and accept, plus sign-in, refresh, revoke and version check, admitted in the cohort-free baseline. Constraint: no caller-supplied tenant, school, grant or account identifier selects anything; the tenant or grant effect derives only from the server-held single-use token (keyed hash bound to email, tenant, school and grant); responses are opaque; per-identifier plus coarse per-address budgets apply; no list or search. This replaces 'that returns to the owner as A6 or a pre-principal class, it is not decided here'.
- **[J-U03](#j-u03)**, Single-signer control 2 becomes an admission dwell. Consequence: 'The baseline passes STAGED (24 h cooling-off) and then ENABLED' reads: a 24 h dwell after admission before the first selectable transition. Admit the baseline by 2026-12-09 for the 2026-12-10 STAGED step.

### ADR-007-A1

**ADR-007 A1: profile-scoped AC applicability (AC-008 byte, AC-009 provider callbacks, AC-011 native)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C09](#j-c09), [J-C10](#j-c10)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Adopt, with two conditions. The 2026-10-07 09:40 delegation supersedes mandate D3.5 for this item; the ADR edit lands as a reviewed change with its own receipt (R2), and until then ADR-007 as written governs and no evidence may rely on an N/A. Rule: an AC whose operation class a profile does not enable (AC-008 byte capabilities, AC-009 provider callbacks, the native half of AC-011) is satisfied by a reviewed N/A:&lt;receipt&gt; plus a denial proof. Conditions: (1) the N/A is per profile and per environment and admission enforces it: a manifest that enables any operation of an N/A class is refused unless the full AC evidence is attached, so the N/A cannot outlive its premise; (2) the denial proof runs against the deployed artifact in each environment (contained and activated smoke), not only in unit tests. The native N/A rests on RG-C6, whose condition 3 needs A7(i); the web half of AC-011 stays. N/A receipts never lower the requirement for any later profile or GA (SHIPPING_SCOPE_DECISION).

**Rationale.** Packet recommends adopting. The literal reading adds 25-55 engineer-days together with A2 and A4 and moves both dates. It adds no allow path because disabled classes stay denied and the denial itself is proven. The two conditions close the two ways an N/A could rot: silently outliving its premise, and being proven only on paper.

**Reverses if.** A profile enables any operation of an N/A class (the full AC applies at once), or the denial proof fails in any environment.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read '(R2)' as TRUST-R2. Decided now (this supersedes mandate D3.5 for this item); the ADR text changes only at TRUST-R2, and the 2026-11-15 checkpoint decides nothing new.
- **[J-C09](#j-c09)**, Exit return and deletion only through the F12 increment; the AC-008 consequence. If export bytes travel through a storage capability or signed URL, A1's AC-008 N/A is dropped for that environment and the AC-008 suite becomes mandatory first.
- **[J-C10](#j-c10)**, Account lockout: BFF-native only in V1; no provider hook by default. A1's AC-009 N/A stands unless the provider hook is admitted; if it is, the N/A is dropped for that environment.

### ADR-007-A2

**ADR-007 amendment A2: semantic metadata complete at admission, total at build**

Status: **DECIDED, AMENDED by [J-C02](#j-c02)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Adopt, written with two totalities. (1) The source inventory gate (gate \[59\], freshness and ledger) stays total over every executable binding in the repository. (2) The build and startup gate for a release artifact is total over the bindings compiled into that artifact: one generated entry per compiled binding, none missing, duplicate, orphan or unknown; under F-15 that is the release operation set and its dependency closure only. (3) Full semantic metadata (atomic requirement and acceptance binding, scope kind, data class, effect cardinality, identifier policy, error codes) is required at profile admission for every enabled operation and its dependency closure. (4) UNCLASSIFIED is an explicit value that exists only in the repository inventory and can never be compiled into a release artifact or enabled by a profile. Same delegation and R2 note as A1.

**Rationale.** Matches D6 (semantic approval of enabled rows only) and avoids classifying about 1,600 operations the first profile never enables (15-35 engineer-days, low confidence) while Blueprint reconciliation, which D6 does not require, would otherwise gate the release. Reading A2 as 'all 1,820 nodes ship' would contradict F-15, so the build totality is scoped to what is compiled.

**Reverses if.** A release artifact needs a compiled binding without metadata: add that binding to the release set with full metadata, or remove it. F-15 is never relaxed to make this easier.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read '(R2)' as TRUST-R2. Decided now (this supersedes mandate D3.5 for this item); the ADR text changes only at TRUST-R2, and the 2026-11-15 checkpoint decides nothing new.

### ADR-007-A3

**ADR-007 amendment A3: two-stage enforcement order (clarification)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Adopt as a clarification. ADR-007 section 7's conjunction is evaluated in two stages. Stage one, before authentication, for the publication context: catalogue, lock, boot policy, selection and enabled set; until stage two exists it admits only PUBLICATION scope. Stage two, after authentication and before the handler, and again before the first response byte: exact TENANT or SCHOOL selection, cohort, credential channel (A7), relationship and fence. Enforced in code since 0f862b846; the text adds no allow path. Same delegation and R2 note as A1.

**Rationale.** Already the behaviour; making the order explicit gives the readiness rule (an open lock requires ReleaseStageTwoInterceptor with recheckFenceBeforeFirstByte) a specification to cite.

**Reverses if.** Review finds a term of the conjunction that neither stage evaluates; then the code is fixed, not the text.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read '(R2)' as TRUST-R2. Decided now (this supersedes mandate D3.5 for this item); the ADR text changes only at TRUST-R2, and the 2026-11-15 checkpoint decides nothing new.

### ADR-007-A4

**ADR-007 A4: Edge recorded N/A in the first artifact manifest while no Edge operation is enabled**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C05](#j-c05), [J-C16](#j-c16)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Adopt, conditional. When a profile enables no Edge operation, its artifact manifest records Edge as N/A:&lt;receipt&gt;, and admission refuses Edge operations until an Edge-side verifier exists. Condition: the receipt must cite the G-22 redeploy receipt for that environment, i.e. the live inventory after the containment redeploy, showing every deployed function is the release-contained build or deleted. Preferred posture: no Edge function deployed in the first profile (delete rather than contain, which is also 'absent' under F-15), unless LB-31's inventory shows an Auth hook needs one. A stale or uncontained function found live voids the N/A. Same delegation and R2 note as A1.

**Rationale.** Packet: saves an Edge-side verifier and fence (4-6 engineer-days, about a week on the staging date). The safety argument rests on deployed containment, not source: release-contained-serve exists in source only, 57 of 68 deployed Edge functions are stale, and the paused production Supabase project still holds them (a restore must be quarantine-first, one action, per D7).

**Reverses if.** G-22 receipts are missing for an environment (then no manifest is admitted for it), or any Edge operation is proposed for a profile (then the Edge verifier and fence are built first).

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read '(R2)' as TRUST-R2. Decided now (this supersedes mandate D3.5 for this item); the ADR text changes only at TRUST-R2, and the 2026-11-15 checkpoint decides nothing new.
- **[J-C05](#j-c05)**, Database plan: new projects built from migrations (Option C is the one plan). The Edge N/A receipt cites the empty function list of each new project plus a negative probe of the 67 source names (J-C16).
- **[J-C16](#j-c16)**, Edge: none deployed; N/A with an empty-inventory receipt. The condition cites the empty function list of the new project plus the negative probe, in place of the 'G-22 redeploy receipt' inventory of contained builds.

### ADR-007-A5

**ADR-007 amendment A5: time-boxed single-signer quorum (only if Q-A)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C03](#j-c03), [J-U03](#j-u03)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Adopt, as decided in D10-1, not as the packet enumerates it. Record in ADR-007 that a 1-of-1 release-approver quorum is valid only while: (1) admission requires a matching build-attester statement; (2) a 24 h cooling-off precedes STAGED-&gt;ENABLED of any manifest that adds an operation (a cooling-off for the out-of-band notice to act, not an observation; same-set re-binds exempt); (3) every transition writes an append-only receipt and notifies two recipients out of band; (4) the rule is bound to the profile ID FIRST_SCHOOL_PORTAL_V1 and a production cohort of exactly one tenant, carries expires_at 2027-03-31, and lapses earlier on a second tenant joining the production cohort or any other profile being admitted, after which Q-B (2-of-2) is required. Manifest validity is capped at 90 days (cohort manifests also at the agreement end date). Same delegation and R2 note as A1.

**Rationale.** The packet's control 2, 'mandatory STAGED observation', cannot exist for the publication baseline; recording it would leave the ADR asserting a control that does not exist (the packet's own D10-5 says the baseline's STAGED step observes nothing). The amendment tightens an otherwise unconstrained owner choice and adds no allow path.

**Reverses if.** As D10-1: a second human with release responsibility exists, a second tenant is to join the production cohort, another profile is proposed, or 2027-03-31 passes without a fresh owner receipt; then the ADR records Q-B.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read '(R2)' as TRUST-R2. Decided now (this supersedes mandate D3.5 for this item); the ADR text changes only at TRUST-R2, and the 2026-11-15 checkpoint decides nothing new.
- **[J-C03](#j-c03)**, Q-A sunset and manifest validity against the pilot and exit term. Replace the expiry 2027-03-31 with 2027-06-30, and the cohort-manifest cap 'the agreement end date' with the lesser of 90 days and the entitlement expiry. The same-profile-ID revision rule of J-C03 applies.
- **[J-U03](#j-u03)**, Single-signer control 2 becomes an admission dwell. Item (2) is replaced by the admission dwell of J-U03 ('Redefine control 2 (and the A5 text)').

### ADR-007-A6

**ADR-007 amendment A6: publication-context selector (alternative to D10-9 (a))**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C11](#j-c11)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Do not adopt. Use the cohort-free ENABLED publication baseline (D10-9 option (a)); no publication-host or channel field is added to the manifest schema. Same delegation note as A1.

**Rationale.** A6 is the alternative to D10-9(a) and costs about 2-4 engineer-days plus AC-004 tests and a trusted host source; option (a) needs none. A7(i) adds the credential channel, a different dimension, so A6 is not needed for 'portal-only'.

**Reverses if.** D10-9's reversal condition: the PUBLICATION baseline cannot be made free of tenant data and enumeration oracles, or LB-05 shows the sign-in set cannot be separated from tenant scope.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Not adopted (unchanged). The checkpoint decides nothing new. A6 is the fallback only if the LB-06 reviewer rejects the PRE_PRINCIPAL class (J-C11).
- **[J-C11](#j-c11)**, Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline. A6 (about 2-4 engineer-days, schema change, AC-004 tests) is the fallback only if the LB-06 reviewer rejects the PRE_PRINCIPAL class.

### ADR-007-A7

**ADR-007 A7: surface/channel dimension (portal-only is only a property of the operation set)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Option (i): implement the credential channel in stage two. The selection context gains credential_channel in {BFF_SESSION, BEARER}, derived by the authentication layer after authentication (never from a header, query, claim or payload); the manifest names, per enabled operation, the channels it serves; admission refuses a manifest whose operations do not name channels. For FIRST_SCHOOL_PORTAL_V1 every user operation names BFF_SESSION only, so a Bearer-authenticated request to an enabled operation is denied at stage two with the registered 503. A request carrying both cookie and Bearer is already rejected as ambiguous (ADR-005). Native or any Bearer client later needs its own profile that names BEARER. Same delegation and R2 note as A1.

**Rationale.** No packet recommendation: (i) narrows, (ii) only records a limit. Deciding fact: the LB-06 review's native N/A receipt (RG-C6) is valid only if no Bearer-class operation is enabled, and says 'a profile is not portal-only if a Bearer-only request can still reach a business operation'. A1 relies on that receipt, so option (ii) would make A1's native N/A false. It also closes direct use of a stolen or credential-stuffed Supabase JWT against the API, bypassing the BFF's CSRF, session and rate controls. Cost about 2-3 engineer-days inside stage two (plan 5.2).

**Reverses if.** The 2026-11-15 sizing shows (i) pushes staging beyond its estimate: the dates move. Falling back to (ii) is allowed only by a new owner decision that withdraws the native N/A (the native half of AC-011 then applies) and states the Bearer-reachability limit in the profile text.

**Owner action.** none **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read '(R2)' as TRUST-R2. Decided now (this supersedes mandate D3.5 for this item); the ADR text changes only at TRUST-R2, and the 2026-11-15 checkpoint decides nothing new.

### LB-06-F15

**LB-06-F15: disabled rows 'absent or denied' vs 'absent' (build-time exclusion), BP-RELEASE-AC-001/ADR-007**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Correct the profile wording now, not at the checkpoint: a disabled row's operations are ABSENT from the production artifact, not 'absent or denied'. Absent means: not registered in the router (an unreleased route answers 404 before any guard), not in the artifact's OpenAPI or generated-client publication, not in its discovery projection or portal navigation, not in its executable catalogue. Acceptance: in the deployed artifact the registered route set and the OpenAPI path set equal the release allowlist exactly. The mechanism (a profile-driven release build) is LB-09's and LB-12's to design; the repository inventory gate stays total (A2). The guard still denies compiled-but-not-enabled operations as defence in depth. LANE-RELEASE prices build-time exclusion, which is not in the plan's 25-42 engineer-day NEXT range, by 2026-10-30 so the 2026-11-15 checkpoint decides the dates with a number. If it does not fit, the dates move; it is never downgraded to runtime denial for production, and staging uses the same mechanism because a rehearsal must run what production runs. Stage A (the carrier's first merge, which only contains) is unaffected. LB-09 and LB-12 are told today.

**Rationale.** BP-RELEASE-AC-001 and ADR-007 section 3 require absence for a globally unreleased operation, and this is the only profile. The plan's 'catalogue everything, default DISABLED' design yields runtime denial, which the review records as a contradiction. Defence in depth: code that is not registered cannot be reached through a guard defect. Absence also answers SHIPPING_SCOPE_DECISION's 'dormant admitted code' concern, because unreleased code is not shipped. Deciding now, rather than raising it at 2026-11-15, stops LB-09 and LB-12 building to the weaker rule.

**Reverses if.** Only a new owner decision that adds an ADR-007 amendment permitting compiled-but-denied operations for a stated profile, with compensating controls. Sizing alone moves dates and does not reverse this.

**Owner action.** none **By.** 2026-10-30

### LB-10-ACCEPT

**ADR-007 acceptance and the receipt record for the LB-10 decisions (G-37; folds LB-06 F-14)**

Status: **DECIDED, AMENDED by [J-C02](#j-c02), [J-C04](#j-c04)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Use the packet's template. One ratification receipt, R1, covers D10-1..D10-9, the adopted amendments A1-A5 and A7(i), the non-adoption of A6, and LB-06-F15 (and so folds LB-06 F-14): an owner-authored Verified signed commit containing, for each ID, the chosen option, date, exact text and signer, generated by LANE-RELEASE from this record and left unsigned until the owner signs. Decision receipts are distinct from ADR-007 keys: no boot-root or approver key signs them (OWNER-DOC-001 Q2 owner-signed commit; re-issued under the ADR-007 registry once it exists, not before). R1 does not wait for a merge: the signed commit is pushed to a feature/\* branch and its SHA plus the SHA-256 of the receipt file are copied into the first boot-policy PR and the release receipt, which makes it immutable by digest; the merge to dev follows LB-13 (G-06 ruleset, G-08, G-15) and does not gate AC-012. R1 ratifies the emergency-suspend role with the planning default 'none'; naming the backup contact is a one-line addendum receipt by 2026-11-06 (D10-6), required before staging (cutover B-4). A second receipt, R2, accepts ADR-007 (Proposed -&gt; Accepted) after the reviewed ADR edit that incorporates A1-A5, A7, the A2 two-totality text, the F-15 definition of absent, the role matrix, the cooling-off, sunset and validity cap, and the statement that runtime-signed registry entries can only reduce authority, and after an independent review in a separate session (LB-06-K14 option A). R2 does not open the activation lock; that is a separate reviewed source change. Activation receipts follow D10-8. The 2026-11-15 checkpoint stops deciding amendments and prices stage two, A7(i) and F-15 for the dates.

**Rationale.** AC-012: no manifest ENABLED, no key trusted and no production claim until every decision has an immutable receipt; 40 of the 64 cells of the eight BP-RELEASE-\* controls are evidence-blocked on this. A delegate's decision is not the owner's signature, so the owner must ratify, and one signed commit is the minimal act. Waiting for the ADR-007 key registry would deadlock, because the registry needs the accepted ADR.

**Reverses if.** If the independent review of the ADR edit finds an amendment unsound, R2 waits and that amendment returns to the owner; R1 stays valid for the others.

**Owner action.** Read one page and sign R1 (one signed commit pushed to a feature/\* branch; the merge to dev follows LB-13) by Fri 2026-10-30; add the one-line backup-contact addendum by Fri 2026-11-06 (D10-6); sign R2 by Fri 2026-11-20. LANE-RELEASE drafts the ADR edit by 2026-10-30 and the independent review finishes by 2026-11-13. **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C02](#j-c02)**, ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2. Read R1 as TRUST-R1 and R2 as TRUST-R2. TRUST-R2 moves from Fri 2026-11-20 to no later than Mon 2026-11-16. The 2026-11-15 checkpoint decides nothing new: it prices stage two, A7(i), F-15 and the notice sender and confirms or moves the dates.
- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. The lock-opening readiness update (scripts/check-release-authority-readiness.mjs) rides T2, after TRUST-R2.

## Operations and infrastructure

- [LB-01-COPY](#lb-01-copy): Residual custody of db-backup-2026-09-11: second encrypted copy and passphrase escrow (LB-01 is done). **DECIDED, AMENDED** (J-C14, J-U02)
- [OPS-BACKUP-001](#ops-backup-001): OPS-BACKUP-001 (folds G-17): production Supabase project goyccjlekcczyyjipcqx (all five paused; backups refused since 2026-09-12). **DECIDED, CORRECTED** (J-C05, J-C06, J-U02)
- [G-18](#g-18): G-18: owner rule 'no live Supabase until development and testing are done': when is it lifted. **DECIDED, AMENDED** (J-C05, J-C06)
- [OPS-BACKUP-002](#ops-backup-002): OPS-BACKUP-002: backup policy (encryption, retention, off-GitHub copy, heartbeat) \[folds OPS-BACKUP-002-KEY\]. **DECIDED, AMENDED** (J-C04, J-C13)
- [OPS-ALERTING-001](#ops-alerting-001): OPS-ALERTING-001: external alerting provider (scripted checks, phone push/call, heartbeats) \[folds OPS-ALERTING-001-CONTACT\]. **DECIDED, AMENDED** (J-C13, J-C15, J-C20)
- [OPS-KEYS-001](#ops-keys-001): OPS-KEYS-001: BFF web-session lifetimes (idle, absolute, login, refresh, provider timeout). **DECIDED, AMENDED** (J-C22)
- [OPS-KEYS-001-CUSTODY](#ops-keys-001-custody): OPS-KEYS-001: secret custody classes and rotation cadence (G-24 BFF activation). **DECIDED, AMENDED** (J-C14)
- [OPS-ROLLBACK-001](#ops-rollback-001): OPS-ROLLBACK-001: rollback floor, deployment retention, who may roll back (implements LB-10 D10-6 (3)). **DECIDED, AMENDED** (J-C15)
- [OPS-STAGING-001](#ops-staging-001): OPS-STAGING-001: staging topology and access \[folds OPS-STAGING-001-DATA\]. **DECIDED, AMENDED** (J-C06, J-C17, J-C19)
- [LB-28](#lb-28): OWNER-VERCEL-001 / LB-28: hosting plans and projects and the purchases (queue row 7). **DECIDED, AMENDED** (J-C06, J-C20)
- [LB-29](#lb-29): LB-29: custom domain and DNS and the purchase (queue row 8; folds G-67) \[folds LB-29-HSTS\]. **DECIDED, AMENDED** (J-C13, J-C14, J-C20)
- [OWNER-OPS-001-JOURNEYS](#owner-ops-001-journeys): OWNER-OPS-001: critical journeys and what counts as healthy (queue row 18). **DECIDED, AMENDED** (J-C01)
- [OWNER-OPS-001-TARGETS](#owner-ops-001-targets): OWNER-OPS-001: RTO 4 h / RPO 24 h targets and their evidence. **DECIDED, AMENDED** (J-C01, J-C08, J-C20)
- [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall): OWNER-OPS-001: who responds, abort criteria, observation window, rehearsals \[folds OWNER-OPS-001-ABORT\]. **DECIDED, AMENDED** (J-C01, J-C15, J-C17, J-C24)
- [LB-06-F20](#lb-06-f20): LB-06-F20: profile says every acknowledged commit is held; OWNER-OPS-001 sets a 24 h recovery point. **DECIDED, AMENDED** (J-C08, J-C20)
- [CUTOVER-VERCEL-FACTS](#cutover-vercel-facts): Owner-only Vercel facts before the carrier merges (portal Git integration/Root Directory, auto-deploy, health). **DECIDED**
- [LB-35](#lb-35): LB-35 / cutover stage A: when the carrier lands on main (planned 503 window), freeze, school notice. **DECIDED, AMENDED** (J-C01, J-C04)
- [LB-31](#lb-31): LB-31: Supabase cutover, staging then production, owner-executed (folds G-19..G-22). **DECIDED, AMENDED** (J-C05, J-C06, J-C16, J-C17)
- [G-23](#g-23): G-23: D3-FILE production prerequisites (Storage list() eTag; two file migrations; same-HEAD deploy). **DECIDED, AMENDED** (J-C09)
- [D3-SESSION-FORWARDING](#d3-session-forwarding): D3-SESSION: measure client-address and Cookie forwarding through the /api rewrite (non-production). **DECIDED, AMENDED** (J-C12)
- [D3-SESSION-REWRITE-REVIEW](#d3-session-rewrite-review): D3-SESSION: owner review of the /api rewrite ahead of the SPA fallback before any merge. **DECIDED**
- [D3-SESSION-NAT-BUDGETS](#d3-session-nat-budgets): D3-SESSION / LB-34: size BFF transition-route rate budgets against the cohort NAT population. **DECIDED, AMENDED** (J-C12, J-C22)
- [G-16](#g-16): G-16: GitHub Actions billing/spending limit (unverified, recurring; 66 runs never started). **DECIDED, AMENDED** (J-C20)
- [G-06](#g-06): G-06: remove the scan checks from the protected-branches ruleset before the CI change merges. **DECIDED, AMENDED** (J-C04)
- [G-07](#g-07): G-07: ruleset five-to-seven required contexts (Local gates, Edge, OpenAPI freshness, PR specification contract) \[folds G-05\] \[folds G-11\]. **DECIDED, AMENDED** (J-C04)
- [G-04](#g-04): G-04: go-ahead for agents to open draft PRs to dev (PRs, merges, deploys, secrets stay owner-gated). **DECIDED**
- [G-08](#g-08): G-08: run the signed governance-maintenance route (never run); what the transactions carry and when. **DECIDED, AMENDED** (J-C04)
- [G-09](#g-09): G-09: approve publishing the reviewed foundation import tree and the PR route (9 main-only commits). **DECIDED**
- [G-10](#g-10): G-10: stranded draft PR #267 (reconcile main into dev; stuck since 2026-09-24). **DECIDED**
- [G-15](#g-15): G-15: PR and merge vehicle for the finished product slices. **DECIDED**
- [LB-13](#lb-13): LB-13: order of the merge chain to dev and main. **DECIDED, AMENDED** (J-C04)
- [LB-14](#lb-14): LB-14: route for the portal Sentry SDK repair (blocks the typecheck ratchet and every Vercel build). **DECIDED**
- [G-01](#g-01): G-01 / G-02: per-change Graph Engineering approvals, batching, optional re-pin relay. **DECIDED**

### LB-01-COPY

**Residual custody of db-backup-2026-09-11: second encrypted copy and passphrase escrow (LB-01 is done)**

Status: **DECIDED, AMENDED by [J-C14](#j-c14), [J-U02](#j-u02)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Do the residual custody step and stop; it does not re-open LB-01. Before the GitHub zip expires: (1) copy brightpath-backup-2026-09-11.sql.gz.gpg (27,295,020 bytes) to a second medium that will live in a different building from the Mac (any USB stick or external SSD; ciphertext only) and confirm that 'shasum -a 256' on the copy prints 38d40c2d53d23e9d24ef6fe2cae7abcbd32b4d6636bdd7efb46bf29a2cef4a14; (2) keep the passphrase in two places that are never together with a ciphertext copy: the existing login-keychain item (service 'BrightPath db-backup-2026-09-11', account 'brightpath-backup') and a hand-written, sealed paper copy stored apart from the drive; (3) prove the paper copy by typing it into 'gpg --decrypt &lt;copy&gt; | shasum -a 256', which must print 2678eb21936b7e46c448cbc7157f4b80f3c25f8a086686b5c39f8f49850799dd. Never put the passphrase in a note app, chat, email, repository or cloud drive. Leave the GitHub artifact to expire on its own.

**Rationale.** After 2026-10-10 21:17 CDT the Mac folder is the only copy and the keychain the only passphrase, so a lost, stolen, failed or reformatted Mac (or a lost FileVault recovery key) destroys the only off-platform database copy. Integrity is already proven (restore rehearsal PASS: 498 tables, RLS on all 454 public tables, 1047 policies, ledger head 20260726140338, 21.8 s), so the remaining risk is custody. Under OPS-BACKUP-001 this dump becomes the permanent archive and rehearsal corpus of the old production database, which raises the cost of losing it. About 15 minutes removes a single point of failure. The plaintext zip inside the artifact is left to expire rather than deleted early, so a third copy exists until the second is verified. Matches the packet.

**Reverses if.** Only if the owner records that the dump holds nothing worth keeping and deletes both copies on purpose.

**Owner action.** About 15 minutes: copy the .gpg to a USB stick or SSD and check the SHA-256 above; read the keychain passphrase with security find-generic-password -s 'BrightPath db-backup-2026-09-11' -a brightpath-backup -w, hand-write it, clear the terminal, seal the paper; store the drive and the envelope in two different places; then run the decrypt check from the paper copy. **By.** 2026-10-10 21:17 CDT

**Judge amendments (these govern where they differ from the text above).**

- **[J-C14](#j-c14)**, One MFA rule for every trust-path account. Read the keychain item (service 'BrightPath db-backup-2026-09-11', account 'brightpath-backup') in Keychain Access or in a plain Terminal outside any agent session, hand-write it and clear scrollback. The second ciphertext copy and the paper never travel or are stored together. Do not run the original owner action's `security find-generic-password ... -w` command inside an agent session.
- **[J-U02](#j-u02)**, Old production project: deletion only on an explicit owner line; no resume contingency. Both verified encrypted copies of the dump (this entry) are condition (a) for any later deletion of the old project.

### OPS-BACKUP-001

**OPS-BACKUP-001 (folds G-17): production Supabase project goyccjlekcczyyjipcqx (all five paused; backups refused since 2026-09-12)**

Status: **DECIDED, CORRECTED by [J-C05](#j-c05), [J-C06](#j-c06), [J-U02](#j-u02)**. Kind: needs-owner-fact. Departs from the packet recommendation: yes.

**Decision.** Option C, executed as option B until the new project exists. The paused production project goyccjlekcczyyjipcqx is abandoned for production use and is never resumed. Production becomes a NEW Supabase project created on 2026-11-23 in the LB-28 organisation, in a region chosen from the school's country (LB-04, LB-08), quarantined before any schema is loaded, and built by the same scripted baseline plus migration queue as staging (LB-31). The 2026-09-11 encrypted dump is the archive and the local rehearsal corpus only. Standing rules until then: nobody resumes, restores, unpauses or writes to any of the five paused projects, and no agent uses the Supabase connector's restore, create, pause, migration, SQL or function tools on them; the owner may read the dashboard banner (read-only, allowed under G-18). Disable the failing plaintext nightly 'Database Backup' workflow now so an accidental resume cannot restart plaintext uploads of the auth schema; its encrypted replacement is OPS-BACKUP-002, re-enabled on 2026-11-23. ~~After the cutover is verified (target 2026-12-19, and only once both encrypted copies of LB-01-COPY exist) delete the old project if Supabase has not already removed it.~~ ~~Narrow pre-authorised contingency: if the hosted bootstrap rehearsal has not passed on staging by 2026-12-01 and the owner knows of data worth keeping, resume the old project before the dashboard deadline only in this order: guarded backend already live as the rollback floor, QA admin account neutralised, provider quarantine applied in the same session.~~

**Correction, operative ([J-U02](#j-u02)).** Replaces the struck-through text in this entry. Keep Option C. Delete the old project only after (a) both encrypted copies of the 2026-09-11 dump are verified, (b) the new production project has its first real-artifact restore receipt, and (c) the owner signs one explicit line that the old project holds no real school data; silence means keep it paused. Drop the resume contingency. If the owner affirms that real data exists after 2026-09-11, run a separately decided, owner-attended resume with Edge deletion, legacy-account ban, quarantine and the G-22 inventory in one session, decided by 2026-11-27.

**Judge's finding ([J-U02](#j-u02)).** (1) 'Reply only if the old project holds real school data (silence is recorded as none)' turns silence into consent to delete the old project after 12-19; deletion is irreversible and the paused project costs nothing to keep. (2) The resume contingency (trigger 12-01, three days before the conservative 12-04 deadline) lists guarded backend, QA-admin neutralisation and quarantine but omits Edge-function removal (57 of 68 deployed functions are stale), legacy-credential retirement and the role-ambiguity query, and contradicts G-18's 'no carve-out'. The dump already preserves everything up to 2026-09-11.

**Rationale.** Deviates from the packet (B, switch to A near the deadline) because the facts changed. The packet's own switch rule fires (a conservative 2026-12-04 deadline is inside 30 days of 2026-12-12) but option A costs far more than it priced. Resuming revives: (1) the pre-guard R54 backend, still the live production build (measured 2026-10-09 04:55Z: both health endpoints answer 429, which fits its Postgres-backed throttler failing closed on the paused database); (2) the April blanket PostgREST grants; (3) 57 of 68 stale Edge functions; (4) the QA admin account whose password is a literal in git history. The 488 legacy test tenants would also break the D10-3 tenant-census condition for a cohort-free profile and pollute isolation evidence. The old project is in us-west-2, Supabase has no African region, and a region cannot be changed later. A new project lets quarantine precede data and makes production identical to the staging that rehearsed it. OAuth is off in V1 so option C's re-registration cost is nil, and the Pro organisation is bought anyway (LB-28), so C adds no cost. The platform has served nobody, so nothing of value is lost beyond what the verified backup holds.

**Reverses if.** The owner knows of real school or learner data in the old project ~~(use the contingency path)~~; the dashboard shows the project is already unrecoverable (C is then forced and nothing else changes); ~~the hosted bootstrap cannot be made to pass by 2026-12-01 (contingency)~~.

**Owner action.** (1) With LB-01-COPY: Actions &gt; Database Backup &gt; ... &gt; Disable workflow (artifacts are kept). (2) The one fact needed: the restore deadline shown in the paused project's dashboard banner, with a screenshot; do not click Restore. Reply only if the old project holds real school data (silence is recorded as none). ~~(3) After cutover verification, delete the old project.~~ **By.** 2026-10-10 (workflow); 2026-11-13 (banner date)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C05](#j-c05)**, Database plan: new projects built from migrations (Option C is the one plan). Option C is the one plan. Production, like staging, is a new project built from the repository migrations replayed to ledger head 20260726140338 and then the queue, quarantine before any schema, and no dump data in any hosted project. If replaying the migrations does not reproduce the applied schema in the local rehearsal, the only permitted alternative is a schema-only extract with ACLs stripped and the ledger rows verified, never data.
- **[J-C06](#j-c06)**, Supabase and Vercel project calendar; one region, chosen once. The 2026-12-04 deadline guards only the abandoned old project. The contingency decision point moves to 2026-11-27 (see J-U02).
- **[J-U02](#j-u02)**, Old production project: deletion only on an explicit owner line; no resume contingency. Operative correction: deletion needs three conditions and an explicit owner line; the resume contingency is dropped. The correction text follows the decision; struck text is superseded.

### G-18

**G-18: owner rule 'no live Supabase until development and testing are done': when is it lifted**

Status: **DECIDED, AMENDED by [J-C05](#j-c05), [J-C06](#j-c06)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Option 1 amended: the deferral stays in force for every live Supabase step until two dated lifts. (a) 2026-11-16, the day after the ADR-007 checkpoint confirms the staging date: buy the Supabase Pro organisation and create the STAGING project; every staging-side live step is then allowed (quarantine, migration rehearsal, ETag check, advisors, probes, auth hook, HIBP toggle). (b) 2026-11-23: create the PRODUCTION project (new, per OPS-BACKUP-001 option C), quarantine it and keep it empty until the staging rehearsal receipts exist for the same tree (earliest data-bearing step 2026-12-05). There is no carve-out to resume the old production project. Live Supabase mutations stay owner-executed: agents run none, including through the Supabase connector (restore_project, create_project, pause_project, apply_migration, execute_sql, deploy_edge_function, create_edge_function_secret), and read project status only when the owner asks. If the 2026-11-15 checkpoint moves the staging date, both lifts move by the same number of days.

**Rationale.** Deviates from the packet, which names no earlier lift: D3.3 dates stand for the staging stage (2026-11-28) and the cutover (2026-12-12), but project creation is pulled forward because the owner's rule exists for cost and risk and both are better served by finding platform surprises early. Staging five days earlier gives six weeks to find what has never been run (the quarantine and queue procedure, the backend's SUPABASE_JWT_SECRET handling against a new project's default signing keys, SMTP, region). Production three weeks earlier is what lets condition C-3 (at least 7 green backup nights and a real-artifact restore receipt no older than 35 days) be met with slack, for roughly 10 USD of extra compute a month. The recovery-deadline carve-out is dropped because the old project is not used.

**Reverses if.** The owner withdraws the cost tolerance (then lift staging on 2026-11-21 and production no later than 2026-12-02); the 2026-11-15 checkpoint abandons a December cutover (lift nothing until a new date exists).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C05](#j-c05)**, Database plan: new projects built from migrations (Option C is the one plan). Reword: the corrected OPS-BACKUP-001 contingency (an owner-attended resume, decided by 2026-11-27 and only if the owner affirms that real data exists after 2026-09-11) is the only resume carve-out. The sentence 'There is no carve-out to resume the old production project' is superseded accordingly.
- **[J-C06](#j-c06)**, Supabase and Vercel project calendar; one region, chosen once. Record this decision in TRUST-R1 and PROFILE-R1 as an owner-delegated amendment of the literal text of D3.3: project creation is earlier than the stage; the stage dates are unchanged.

### OPS-BACKUP-002

**OPS-BACKUP-002: backup policy (encryption, retention, off-GitHub copy, heartbeat) \[folds OPS-BACKUP-002-KEY\]**

Status: **DECIDED, AMENDED by [J-C04](#j-c04), [J-C13](#j-c13)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option A, with key custody and heartbeat decided. (1) Nightly dump encrypted by the prepared workflow (docs/ops/pending-bound-edits/backup-database.yml.proposed) to a gpg public key held in the Actions variable BACKUP_GPG_PUBLIC_KEY; CI never holds a decryption key; artifacts kept 14 days. (2) Custody: generate the key pair on the owner's Mac; the private key lives in two independent places, the password manager (or login keychain) and a sealed offline copy (paper via paperkey, or an encrypted USB) in a second building; a real artifact must be decrypted from each copy once before the first real record is loaded. A second recipient held by a second person (option C) waits for a second operator; PITR (option B) waits per LB-28; plaintext (D) is rejected. (3) Heartbeat: the success ping goes to a heartbeat monitor at the OPS-ALERTING-001 provider with a 26 hour grace; its URL is the secret BACKUP_HEARTBEAT_URL and carries no personal data. (4) Off-GitHub copy: every Sunday the newest artifact is pulled to encrypted storage on the always-on Mac by a launchd job prepared by LANE-OPS (ciphertext only, SHA-256 checked); a missed pull shows in the monthly rehearsal log. (5) Restore rehearsal monthly on the production-matching image, first on the day the production project exists (2026-11-23). (6) Claim rule: RPO 24 hours is claimed only while the heartbeat is green and a real-artifact restore receipt is no more than 35 days old; no real school or learner record enters any covered database before one real encrypted artifact has been restored and its receipt kept. The workflow edit rides the single signed transaction (G-08). The workflow is re-enabled on 2026-11-23 after DATABASE_URL points to the new production project.

**Rationale.** A plaintext 26.6 MB artifact of the auth schema (password hashes, refresh tokens, and after D3-SESSION BFF ciphertext) in a repository-readable store is unacceptable once real data exists; public-key encryption lets CI encrypt without being able to decrypt. Monitoring is the real control: 66 runs never started, 20 failed at the database, 54 'successes' archived empty files, and every failure was found by reading the run list; only an external heartbeat catches a job that does not run. Fourteen days of artifacts (about 372 MB) fits the 500 MB quota that 30 days (about 800 MB) exceeded on 2026-07-11. Losing the private key loses every backup, hence two independent custody places and a proven decrypt from each. The weekly pull protects against GitHub being unavailable, which billing blocks already caused for 66 runs. Follows the packet.

**Reverses if.** Real data arrives while the heartbeat is red (stop loading data); paper registers stop (add PITR); a second operator exists (add a second recipient); counsel (LB-08) sets a retention or location rule that conflicts with 14-day GitHub storage.

**Owner action.** By 2026-10-30: run the key-generation commands in BACKUP_AND_RESTORE.md section 5.2, set the repository variable BACKUP_GPG_PUBLIC_KEY, store the private key in two places and decrypt a test file from each. By 2026-11-16: create the heartbeat monitor and set the secret BACKUP_HEARTBEAT_URL. On 2026-11-23: re-enable the workflow and install the weekly pull job when LANE-OPS hands it over (about 5 minutes). **By.** 2026-10-30 (key and variable); 2026-11-16 (heartbeat secret); 2026-11-23 (re-enable)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. The backup and staging-smoke workflow edits are frozen by 2026-11-02 and ride T1. The workflow is re-enabled on 2026-11-23.
- **[J-C13](#j-c13)**, One telemetry stance and one provider list for counsel. The heartbeat service goes on counsel's provider list; the weekly encrypted copy on the owner's Mac is a United States location named for counsel.

### OPS-ALERTING-001

**OPS-ALERTING-001: external alerting provider (scripted checks, phone push/call, heartbeats) \[folds OPS-ALERTING-001-CONTACT\]**

Status: **DECIDED, AMENDED by [J-C13](#j-c13), [J-C15](#j-c15), [J-C20](#j-c20)**. Kind: needs-payment. Departs from the packet recommendation: no.

**Decision.** Option A, provider chosen by a capability test with a named default. Default: Checkly for the scripted multi-step login canary (A05), the readiness probes (A01-A04) and the heartbeat monitors (backup A11, cron A09), with phone reach through a Checkly webhook to Pushover emergency priority (repeats until acknowledged and bypasses Do Not Disturb), plus backend Sentry alerts and Vercel failure emails. Fallback if the test fails: Better Stack Responder (phone, SMS, push, on-call and heartbeats included) with a Playwright transaction monitor for the login. The capability test, prepared by an agent and run once by the owner on the free tier, passes only if the provider (1) runs the three-call login and logout sequence with a cookie jar and the exact Origin, Sec-Fetch-\* and X-BP-CSRF headers, (2) reaches the owner's phone with a repeating alert that bypasses silent mode, and (3) accepts heartbeats with a 26 hour grace. Free tiers serve staging from 2026-11-16; the paid tier (Checkly Starter, about 24 USD a month billed annually, plus Pushover about 5 USD once; verify at purchase) starts on 2026-11-23 when the production backup heartbeat starts, because a free tier is not used to watch a live school. Vercel Observability Plus (B) is not bought now; revisit after the first observation month. The probe account is synthetic, identity-scope, holds no school data and its password rotates quarterly. Backup contact: one named person who can authorise a suspension or rollback by phone, holds no credentials, is not school staff and is preferably in or near the school's time zone. Default coverage window: school hours H plus 30 minutes on school days, planning H = Monday-Friday 06:30-18:00 local until LB-04 supplies the real hours. SEV1 phones, SEV2 pushes in waking hours only, SEV3 emails.

**Rationale.** Nothing alerts anyone today and the backup failed for weeks unseen. A login canary needs a scripted check with cookies and custom headers, which plain uptime monitors cannot do. Pricing pages read 2026-10-09: Checkly Hobby 0 USD (10 monitors including heartbeats, 2-minute interval, no SMS or phone), Starter 24 USD a month billed annually (100 SMS), phone calls only on Team at 64 USD; Better Stack free is Slack and email only, Responder 29-34 USD a month with unlimited phone, SMS and push. Webhook-to-Pushover gives call-grade reach at the lowest recurring cost. Time zone: if the school is in Africa and the owner stays in Central Time, school hours fall in the owner's night (07:00-17:00 at UTC+3 is 22:00-08:00 CST), so only SEV1 may wake the owner and a backup contact near the school's time zone matters more than a second pager. Follows the packet (A for staging and go-live, C only as stopgap, B later).

**Reverses if.** The capability test fails for both candidates (stopgap C, canary from the always-on Mac plus a heartbeat, is allowed for staging only and go-live waits); the owner will not be reachable in school hours (no go-live); counsel classes the probe or heartbeat provider as a processor needing a data-processing agreement.

**Owner action.** By 2026-11-13: name the backup contact (name, phone, their agreement to be called, RUNBOOKS/README.md handed over) and confirm planning H or give the school's hours. By 2026-11-16: open free-tier Checkly and Pushover accounts and run the capability test. On 2026-11-23: upgrade to the paid tier if the test passed (about 24 USD a month plus 5 USD once). **By.** 2026-11-13 (contact, hours); 2026-11-23 (payment)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C13](#j-c13)**, One telemetry stance and one provider list for counsel. The probe and alert providers (Checkly, Pushover) go on counsel's provider list; they see nothing personal by design.
- **[J-C15](#j-c15)**, Backup contact: named by 2026-11-06, one stop-only credential. The contact is named by 2026-11-06 (not 2026-11-13), and 'holds no credentials' becomes 'may hold exactly one credential, the stop-only emergency-suspend token'. The judge does not move the date for the school's hours (2026-11-13).
- **[J-C20](#j-c20)**, One cost figure set for the owner. Checkly (about USD 24 per month, possibly billed annually, about USD 288 upfront) and Pushover (about USD 5 once) are inside the J-C20 figure set.

### OPS-KEYS-001

**OPS-KEYS-001: BFF web-session lifetimes (idle, absolute, login, refresh, provider timeout)**

Status: **DECIDED, AMENDED by [J-C22](#j-c22)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A as the starting value for staging and production: idle 3600 s, absolute 43200 s, login attempt 300 s, refresh attempt 30 s, provider timeout 10000 ms. All five are provisional environment values (no code change) and are calibrated once on staging. BFF_WEB_SESSION_ENABLED stays unset until this record, the key custody record (OPS-KEYS-001-CUSTODY) and the staging smoke exist. Calibration rule: lifetimes may be shortened at any time; they may be lengthened only by a recorded decision after a staging load run shows login 429s or refresh failures above 1 percent. Option B (idle 14400 s) is rejected for shared classroom devices; option C (idle 900 s) is rejected until login budgets stop sharing one school address (D3-SESSION-NAT-BUDGETS). The five values are entered as plain variables in the same Vercel session as the staging keys (OPS-KEYS-001-CUSTODY, 2026-11-24).

**Rationale.** A signs a shared computer out after an idle hour and never outlives a 12 hour school day, which bounds the exposure of a left-open device. The login-rate concern that favoured B is removed by the budget redesign in D3-SESSION-NAT-BUDGETS (per submitted identifier, not per address), so a longer lifetime is not needed to protect the login limit. The code bounds (idle &lt;= absolute &lt;= 90 days; login &lt;= min(600, absolute); refresh &lt;= min(600, idle); timeout 1-30000 ms) are safety rails only and A sits well inside them. Follows the packet.

**Reverses if.** Staging shows more than 1 percent login 429s or refresh failures with A (lengthen idle toward B by recorded decision); school policy or counsel (LB-08) requires a shorter idle limit for staff handling learner data (move toward C).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C22](#j-c22)**, Login throttle and account lockout defined once. Read with the single definition of route budget and lockout in J-C22.

### OPS-KEYS-001-CUSTODY

**OPS-KEYS-001: secret custody classes and rotation cadence (G-24 BFF activation)**

Status: **DECIDED, AMENDED by [J-C14](#j-c14)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Adopt the custody classes and cadence as written, with these additions. Session keys (BFF_SESSION_KEYS, BFF_SESSION_ACTIVE_KEY_ID): generated by the owner on his own machine with the command in FIRST_SCHOOL_CUTOVER.md 11.1, pasted once into Vercel as Sensitive variables, never written to a file, note or backup, staging and production different; record only the key id, creation time and 12-hex fingerprint prefix; rotate every 90 days by overlap (add, switch active, keep the old key at least the absolute lifetime and until no rollback target predates the addition, then remove) and at once on suspicion; first production rotation due 90 days after creation. ENCRYPTION_KEY: freshly generated for each new project, never reused from the old production, kept in the password manager plus a sealed offline copy before first use, no rotation until a re-encryption procedure exists. Platform secrets (CRON_SECRET, service-role key, JWT secret, database password, BFF_PROVIDER_API_KEY): Vercel store plus password manager, rotated on a provider incident, role change or suspicion, always by redeploy and never by rollback. One overlap rotation is rehearsed with a rollback target present before staging is called ready (cutover section 9.6). Recorded precondition: hardware-key or passkey MFA on GitHub, Vercel, Supabase, the registrar, the email provider and the owner's email account. Key format (CTO ruling R-B, 2026-10-20): BFF_SESSION_KEYS is a comma-separated list of non-secret key ids, BFF_SESSION_ACTIVE_KEY_ID names the id used for new sessions, and the key material lives in per-id Sensitive variables BFF_HANDLE_KEY_<ID> and BFF_ENCRYPTION_KEY_<ID> (id upper-cased) read by name only; the custody rules above apply to those material variables.

**Rationale.** Session keys are regenerable (loss costs one re-login, no data); ENCRYPTION_KEY is not (loss makes encrypted fields unreadable), so only that class needs offline escrow. A Vercel rollback restores the build-time environment, so a rotation without an overlap and a rollback-target check can resurrect a retired key. New projects mean new keys everywhere and nothing is copied from the old project's environment. The owner's accounts are the root of trust for every control in this pack, so their MFA is a prerequisite rather than a separate decision. Follows the packet.

**Reverses if.** A second operator joins (split custody, add a second recipient); a key-compromise drill shows 90 days is too long; Vercel changes how Sensitive variables restore on rollback.

**Owner action.** At staging creation: generate and paste the staging session keys and ENCRYPTION_KEY, record the fingerprints, store ENCRYPTION_KEY in two places. At production creation repeat with different values and add the 90-day rotation date to the calendar. Confirm MFA on the six accounts. **By.** 2026-11-24 (staging); 2026-12-05 (production)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C14](#j-c14)**, One MFA rule for every trust-path account. The MFA precondition list becomes the J-C14 list (adds AWS, Resend, Checkly and the password manager to the registrar, Vercel, Supabase, GitHub and email).

### OPS-ROLLBACK-001

**OPS-ROLLBACK-001: rollback floor, deployment retention, who may roll back (implements LB-10 D10-6 (3))**

Status: **DECIDED, AMENDED by [J-C15](#j-c15)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option A, extended with an interim containment. (1) By 2026-10-16, in the same session as the Vercel Pro upgrade, pause the brightpath-backend Vercel project (reversible; Settings &gt; General &gt; Pause Project) so the pre-guard API cannot answer even if its database were revived; unpause only immediately before the Stage A merge. (2) At Stage A (LB-35, target 2026-11-09): delete the five pre-guard READY production builds while the project is still paused if Vercel allows it, otherwise as soon as the guarded build is READY: R37 dpl_ADAXEzsSQ9dfhCK5P6v5LQ4jKgoZ, R43 dpl_AgfiT8qCAR5oSgGPp4L5qRRCargz, R52 dpl_J621YguK3FYRpg9ZZEchwPb8c391, R53 dpl_4kzPEJa3q5x4TtQmLU13HYR1vUVa, R54 dpl_7dTVWHLcqhmpkFCoBByxD5fzTzRs, plus the 2026-08-03 ERROR build and every pre-guard preview deployment. Record the first guarded production deployment (a commit containing ReleaseAdmissionGuard with the lock closed) as the rollback floor F with its id and commit in the release receipt, then open Instant Rollback and confirm the list holds only deployments at or above F. (3) Record a pair floor for the portal (the first production portal build with the BFF transport) and delete earlier portal production deployments at T0-60 on cutover day, so a pair rollback can never restore the browser-persisted session transport. (4) Repeat for the staging backend project. Authority: the owner executes every rollback; the backup contact authorises by phone only and holds no Vercel role (add-on D is not adopted now). Re-verify the rollback list after each deletion and each production deploy.

**Rationale.** Measured 2026-10-09: the live production alias still serves the R54 pre-guard build of 2026-07-19, R53 and R54 are flagged as rollback candidates, and both health endpoints answer 429 only because the build's Postgres-backed throttler appears to fail closed on the paused database. The project has produced no successful production deployment since (the 2026-08-03 build errored; the 2026-09-24 main merge failed within seconds with a Vercel link that redirects to the cron-jobs usage-and-pricing page), so the first guarded deployment can only appear after Vercel Pro (LB-28). A rollback to any pre-guard build reopens the whole unreviewed API, the opposite of a shutdown; deleted builds stay restorable by a project admin for 30 days. Option D is not adopted because deploys happen outside school hours and every rollback target must be at or above F anyway, so a second promotion-capable person adds risk for little recovery speed. Follows the packet's A with the interim pause and the portal floor added.

**Reverses if.** A second operator exists or the staging drill shows owner reach time above 15 minutes (add D); Vercel offers a way to block promotion of named deployments without deleting them (use it); LANE-RELEASE chooses a new Vercel project for the production backend (option C) at the 2026-11-15 checkpoint; Vercel offers no project pause on the owner's plan (delete the five builds at once instead).

**Owner action.** By 2026-10-16: pause the backend project after the Pro upgrade. At Stage A (about 90 minutes): delete the listed builds, unpause just before the merge, confirm the guarded deployment is READY, write F into the receipt, screenshot the Instant Rollback list. **By.** 2026-10-16 (pause); 2026-11-09 (floor and deletions)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C15](#j-c15)**, Backup contact: named by 2026-11-06, one stop-only credential. 'Holds no Vercel role' stands; the contact may hold the stop-only emergency-suspend token and nothing else.

### OPS-STAGING-001

**OPS-STAGING-001: staging topology and access \[folds OPS-STAGING-001-DATA\]**

Status: **DECIDED, AMENDED by [J-C06](#j-c06), [J-C17](#j-c17), [J-C19](#j-c19)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option A with four refinements. (1) Two new Git-connected Vercel projects in the existing team (brightpath-backend-staging and brightpath-portal-staging), dev as Production Branch, created on 2026-11-16 after the ADR-007 checkpoint, plus a separate Supabase staging project of the production plan and region (LB-28); generated \*.vercel.app hosts. (2) Protection: start strict, All Deployments with Vercel Authentication on both projects and a bypass secret for the smoke job; if the first contained smoke shows the portal's /api hop receives a Vercel login page instead of JSON, first add a dashboard routing rule that injects the bypass header (never a secret in vercel.json) and only if that is unavailable relax the backend project alone to Standard Protection and record the exception. (3) Data: synthetic only, and no restore of the legacy dump into hosted staging (the dump holds auth.users hashes and refresh tokens, including the QA admin whose password is in git history); the data-dependent migration rehearsal on the real dump runs in local Docker, and hosted staging is built from the baseline schema plus queue plus a synthetic seed with at least two tenants and two sibling leaf schools in one of them. Mail goes through a test-mode key to owner addresses; keys and secrets differ from production everywhere; a separate Sentry environment. (4) GitHub environment 'staging' with the three smoke secrets and the two origin variables, with the owner as required reviewer so a dispatcher cannot aim the bypass secret elsewhere. deploy-staging.yml stays dormant.

**Rationale.** Staging does not exist, and Gate 7 needs a deployed rehearsal of the rewrite, cookies, crons, rollback and quarantine that local Docker cannot prove. Git-connected projects need no Vercel token in GitHub and let staging run while production is down. Keeping the legacy dump out of hosted staging removes a credential-bearing data class from a second place and keeps the S-5 rule (synthetic only) without losing rehearsal value, because the migrations' data dependencies are exercised locally on the real dump. Password Protection (20 USD a month per project) is not needed. The refinement on protection follows from how a Vercel-to-Vercel rewrite works (a server-side proxy request carries no browser login), which the first smoke confirms or refutes before anything is relaxed. Follows the packet's option A.

**Reverses if.** The first contained smoke shows the hop works with All Deployments on both (keep strict); Vercel Authentication blocks the BFF cookie in a protected browser (move the portal to Standard and rely on the guard); the owner prefers workflow-driven staging (B) after seeing the token-custody cost.

**Owner action.** About 45 minutes on 2026-11-16: create the two Vercel projects with the settings above, create the GitHub environment 'staging' (three secrets, two origin variables, required reviewer) and the bypass secret. The Supabase staging project is created in the same session under LB-28. **By.** 2026-11-16

**Judge amendments (these govern where they differ from the text above).**

- **[J-C06](#j-c06)**, Supabase and Vercel project calendar; one region, chosen once. Unchanged: the staging projects are created on 2026-11-16, and `supabase link` happens at the creation of each project.
- **[J-C17](#j-c17)**, Staging: S-day, stage-complete, one seed, freezes. One seed (a superset): tenants A and B (group root plus two sibling leaves each, both in the staged cohort), tenant S (standalone, root is the leaf, in the cohort: the production shape) and tenant X (outside the cohort).
- **[J-C19](#j-c19)**, DAST must carry the staging bypass and prove coverage. The DAST workflows and the workstation-run suites use the same bypass as the smoke job.

### LB-28

**OWNER-VERCEL-001 / LB-28: hosting plans and projects and the purchases (queue row 7)**

Status: **DECIDED, AMENDED by [J-C06](#j-c06), [J-C20](#j-c20)**. Kind: needs-payment. Departs from the packet recommendation: no.

**Decision.** Option A, with the Vercel purchase pulled forward and spend rules set. (1) Vercel Pro (20 USD a month, one seat) for the existing team by 2026-10-16: it is a blocker today, not a staging item. (2) Supabase Pro organisation on 2026-11-16 with two projects, staging on 2026-11-16 and production on 2026-11-23 (OPS-BACKUP-001 option C), Micro compute each (the 25 USD base includes a 10 USD credit; the second project adds about 10 USD a month). (3) Region, chosen once before 2026-11-14 from the school's country and counsel's matrix: Supabase has no African region and a project's region cannot be changed afterwards, so default to an EU or UK region (eu-west-2 London, eu-west-3 Paris or eu-central-1 Frankfurt) picked by the lowest median round trip measured from the school's city, ap-south-1 only if measurably better and counsel accepts, and never the old us-west-2 by default; set the backend function region to the paired Vercel region (the default iad1 is wrong) and give staging the production region. (4) Spend: Vercel spend management on at 40 USD a month with alerts at 50, 75 and 100 percent and project auto-pause off during the observation window (a pause on a school day is an outage); Supabase spend cap on (it does not cover compute, which is predictable). (5) PITR is not bought (option C deferred); paper registers cover the first four weeks. Expected recurring cost at launch about 80 USD a month (Vercel 20, Supabase about 35, alerting about 24) plus the domain at about 11 USD a year.

**Rationale.** Pro is a blocker: backend/vercel.json schedules \* \* \* \* \* and \*/5 crons; the brightpath-backend project has produced no successful production deployment since 2026-07-19 (its 2026-08-03 build errored and the 2026-09-24 main merge failed within seconds with a link that redirects to Vercel's cron-jobs usage-and-pricing page), which is consistent with the Hobby-plan cron limit (HOST-AC-002, ADR-002). Without Pro the guarded backend cannot replace the pre-guard build still live, so containment cannot happen; Hobby is also a non-commercial plan (verify). The team is shared with the owner's other products, so one Pro seat covers every project. Region: the old project is in us-west-2 and no Supabase region is in Africa; co-locating functions with the database avoids multiplying round trips on high-latency links. Follows the packet's option A and its 'with spend caps'; the Vercel date and the region rule are additions.

**Reverses if.** The Billing page shows the team is already on Pro (do not buy; read the failed deployment's error text instead); Vercel's plan page shows Hobby now accepts the cron schedule (Pro can wait until staging); counsel requires in-country hosting that no Supabase region offers (a new provider decision); real fee history accumulates and paper stops (buy PITR).

**Owner action.** By 2026-10-16: upgrade the Vercel team 'milton's projects' to Pro, set spend management (40 USD, alerts 50/75/100 percent, auto-pause off) and send a screenshot of Settings &gt; Billing. By 2026-11-16: create the Supabase Pro organisation (payment card), turn the spend cap on and create the staging project in the chosen region. On 2026-11-23: create the production project. The single fact needed is the region, which follows from the school's country (LB-04) and counsel. **By.** 2026-10-16 (Vercel Pro); 2026-11-16 (Supabase organisation and staging); 2026-11-23 (production)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C06](#j-c06)**, Supabase and Vercel project calendar; one region, chosen once. One region is chosen once by 2026-11-14 from counsel's draft transfer analysis; default eu-west-2 with Vercel lhr1 (Supabase lists no African region). If counsel's final matrix rejects it, the still-empty production project is recreated and nothing else moves.
- **[J-C20](#j-c20)**, One cost figure set for the owner. Replace 'Expected recurring cost at launch about 80 USD a month (Vercel 20, Supabase about 35, alerting about 24)' with the one figure set of J-C20 (about USD 100 per month fixed).

### LB-29

**LB-29: custom domain and DNS and the purchase (queue row 8; folds G-67) \[folds LB-29-HSTS\]**

Status: **DECIDED, AMENDED by [J-C13](#j-c13), [J-C14](#j-c14), [J-C20](#j-c20)**. Kind: needs-payment. Departs from the packet recommendation: no.

**Decision.** Option A. Register one .com at Cloudflare Registrar (the registrar the launch budget already assumes; about 11 USD a year): app.&lt;domain&gt; serves the portal and its same-origin /api, the apex and www serve marketing, api.&lt;domain&gt; is reserved, mail is sent from a dedicated sending subdomain verified with SPF and DKIM and a DMARC record that starts at p=none and moves to quarantine after two clean weeks of reports; contact@, privacy@ and security@ forward to the owner through free email routing and the personal address on the public site is replaced before any public claim. Registrar settings: registrar lock on, DNSSEC on, hardware-key or passkey MFA, auto-renew with a calendar reminder 60 days before expiry (alert A17), and a CAA record limited to the CA Vercel documents (verify). HSTS: send max-age=31536000 only, without includeSubDomains or preload, from all three config files (apps/marketing/vercel.json first because it serves the apex, then apps/portal/vercel.json and the root vercel.json) in one ordinary PR before the domain is attached; enable includeSubDomains after the hostname inventory is complete and the 28-day observation window has closed, and consider preload only after a further 90 clean days. Once the domain is attached, redirect every other portal hostname (bright-path-ten.vercel.app and the project aliases) to app.&lt;domain&gt; so the BFF has exactly one origin, then set BFF_PORTAL_ORIGIN, FRONTEND_URL, CORS and CSP to that exact origin.

**Rationale.** ADR-005 needs one origin for portal and /api (no cookie is shared between unrelated vercel.app sites), and email authentication needs a domain the owner controls: vercel.app can carry neither SPF nor DKIM, so LB-17 is blocked under option B. The apex serves marketing, so its HSTS header would bind every subdomain; SECURITY_SPEC section 1.1 requires a complete hostname inventory first, and preload is hard to undo. Cloudflare Registrar sells at cost with DNSSEC and registrar lock (verify at purchase). The domain name is a brand choice only the owner can make. Follows the packet.

**Reverses if.** The first school must use a ccTLD or its own domain for mail (add it as a second sending domain); the owner picks a registrar without DNSSEC or lock (reject that registrar); a name conflict forces a different name before 2026-11-06.

**Owner action.** Choose and register the domain (about 11 USD), apply the registrar settings above and send one line: 'Domain: &lt;name&gt;.com, registrar Cloudflare; Option A'. LANE-OPS then prepares the DNS records and the config PR. **By.** 2026-10-30

**Judge amendments (these govern where they differ from the text above).**

- **[J-C13](#j-c13)**, One telemetry stance and one provider list for counsel. Cloudflare (registrar, DNS, email routing that forwards privacy@ and security@ mail) goes on counsel's provider list.
- **[J-C14](#j-c14)**, One MFA rule for every trust-path account. The Cloudflare account is on the J-C14 list: hardware key or passkey as a sufficient login factor.
- **[J-C20](#j-c20)**, One cost figure set for the owner. The domain (about USD 11 per year) is inside the J-C20 figure set.

### OWNER-OPS-001-JOURNEYS

**OWNER-OPS-001: critical journeys and what counts as healthy (queue row 18)**

Status: **DECIDED, AMENDED by [J-C01](#j-c01)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. Critical journeys: sign-in, attendance commit, grade publication, invoice issue, manual payment record. Internal objective, not a contractual SLA: 99.5 percent of probe intervals in school hours over a rolling 28 days, measured primarily by external probes, with Sentry error counts and (if Observability Plus is later added) request ratios as supporting signals. Planning school hours H = Monday-Friday 06:30-18:00 local (57.5 hours a week) until LB-04 supplies the real hours; the error budget is 1.2 x H minutes per 28 days (about 69 minutes at the planning H) and is recomputed when H is known. If a 28-day budget is spent, no feature release until it recovers. Observation window: four weeks after go-live with a daily 10-minute review. Latency thresholds stay unset until staging p95 is measured (1.5 x p95 per journey, rounded up). The one fact needed, the school's weekly operating hours and time zone, arrives with the LB-04 answer.

**Rationale.** A one-school cohort has too few requests for request-based ratios, so probes carry the SLI; only sign-in can be probed end to end without writing school data, and the four write journeys are covered by dependency probes, Sentry and the supervised go-live day. 99.5 percent of school hours is a budget of about 69 minutes in 28 days, attainable on Vercel plus Supabase for one operator and honest about the solo limits. It stays an objective rather than a promise because the operator is one person and the school keeps paper registers for four weeks. Follows the packet.

**Reverses if.** LB-04 gives school hours that change H materially (recompute); the first observation month shows the budget spent by platform causes outside the owner's control (change the wording, not the measurement); a second responder is added (consider 99.9).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. 'Go-live' in 'four weeks after go-live' means S3 (planning 2027-01-11). The technical cutover is T0 (2026-12-12).

### OWNER-OPS-001-TARGETS

**OWNER-OPS-001: RTO 4 h / RPO 24 h targets and their evidence**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-C08](#j-c08), [J-C20](#j-c20)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A as the target, stated as an evidence-gated claim: RTO 4 hours (decision to smoke pass) and RPO 24 hours, claimable only while (a) the backup heartbeat is green (no more than 26 hours since the last success), (b) a restore receipt from a real artifact on the production topology is no more than 35 days old, and (c) the school keeps paper registers and receipt books for the first four weeks. Until the first 7 green nights and one real-artifact restore on the production project exist (earliest about 2026-12-01) no RPO or RTO statement is made to the school or in any document; the 24 hour figure is therefore withdrawn today, re-instated by evidence, and withdrawn again automatically when the heartbeat is missed twice. After the staging drill the RTO is replaced by the measured value plus 50 percent. PITR (option C) is not bought now.

**Rationale.** The ops pack measured that a usable dump existed on only 32 of 120 days since the first real dump (worst gap 26 days), that no backup is demonstrated before 2026-06-10, and that no restore had ever been rehearsed; only the 2026-10-07 rehearsal of the preserved dump passed (21.8 s on the local machine, a floor and not an RTO). A claim made before the mechanism is proven would be a fabricated recovery claim (BP-GLOBAL-AC-005). Under OPS-BACKUP-001 option C the recovery path (create a new project, restore, re-quarantine, redeploy) is the path rehearsed for staging, so the drill measures the real RTO including the signing step for a hotfix redeploy. Follows the packet's A and its warning that the 24 hour figure is not yet supported.

**Reverses if.** The staging drill measures an RTO above 4 hours (state the measured figure); paper registers stop or real fee history accumulates (buy PITR and tighten the RPO); heartbeats stay red twice in a month (suspend new data entry).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. The paper-register period and the RPO/RTO claim window run from S3. The claim also needs the evidence conditions of J-C08.
- **[J-C08](#j-c08)**, RTO and RPO wording in the agreement; paper until PITR is live. Paper is required until PITR is live. The owner buys PITR at S3+28 (planning about USD 100 per month plus a compute add-on, budgeted) if the school wants to stop paper. Condition (c) reads 'until point-in-time recovery is live', not 'for the first four weeks'.
- **[J-C20](#j-c20)**, One cost figure set for the owner. PITR (about USD 100 per month plus compute, from S3+28 if paper stops) is inside the J-C20 figure set.

### OWNER-OPS-001-ONCALL

**OWNER-OPS-001: who responds, abort criteria, observation window, rehearsals \[folds OWNER-OPS-001-ABORT\]**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-C15](#j-c15), [J-C17](#j-c17), [J-C24](#j-c24)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. Solo on-call by the owner in school hours (H plus 30 minutes) with the school keeping paper registers and receipt books for four weeks; SEV1 acknowledged within 15 minutes and the school told within 30; a second responder (B) is revisited at the end of the first observation month. Abort or contain on any cross-tenant or cross-school disclosure, any committed record that cannot be read back, sustained failed attendance commits, and the other abort criteria X1-X10 of OPERATIONAL_READINESS.md. Before go-live: one tabletop (INCIDENT_TABLETOP.md), one restore rehearsal on staging, one rollback drill and one key-rotation drill. Four-week observation window. 48-hour change freeze before and during the production window (from 2026-12-10 00:00 school time to T0 plus 24 hours). Deploys only outside school hours and never the day before a holiday or an exam. A planned absence means no go-live or a freeze. The solo limits, including best-effort response out of hours, are stated to the school in the agreement (LB-08 and OWNER-COMMERCIAL-001 wording).

**Rationale.** One operator and one school: paper dual-running makes a 24 hour recovery point and a solo response acceptable, and the abort criteria stop exposure before diagnosis. Time zone: if the school is in Africa and the owner stays in Central Time the coverage window is the owner's night (about 22:00-08:00 CST for a UTC+3 school), so the real cost of option A is four weeks of sleep disruption; the mitigations are SEV1-only phone alerts, deploys in the owner's daytime (the school's evening) and a backup contact near the school's time zone. A second responder is the better answer after the observation month if the burden proves unsustainable. Follows the packet.

**Reverses if.** The owner will not be reachable in school hours at go-live (postpone; no remote go-live); the first week shows more than two night-time SEV1 pages (appoint a second responder before week two); the school will not keep paper for four weeks (do not go live).

**Owner action.** Confirm in writing that you will be reachable by phone in school hours (converted to your time zone) from go-live to the end of the observation window, and agree the on-call wording for the agreement with counsel. **By.** 2026-11-13

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. The four-week observation window and the paper dual-running count from S3 (to S3+28). Between T0 and S3 support is best effort.
- **[J-C15](#j-c15)**, Backup contact: named by 2026-11-06, one stop-only credential. If no backup contact is named by 2026-11-06 there is no go-live during a planned owner absence.
- **[J-C17](#j-c17)**, Staging: S-day, stage-complete, one seed, freezes. Freezes: features and dependency bumps frozen 2026-11-20; from 2026-11-25 only P0/P1 fixes, each restarting the 7-day canary and the same-tree receipts. The ops C-8 merge freeze (2026-12-10 to T0+24h) is unchanged, with the D10-8 transitions as the scheduled exceptions inside it.
- **[J-C24](#j-c24)**, Abort criterion X3: stop the cohort manifest, not a journey. The action for abort criterion X3 becomes: STAGED to DISABLED on the cohort manifest (emergency-suspend or emergency-disable key), school to paper, then stage the pre-admitted read-only fallback manifest by approver signature if read access is wanted. OPERATIONAL_READINESS section 6.2 and the cutover abort table are amended and the action is rehearsed in staging (cutover 9.7).

### LB-06-F20

**LB-06-F20: profile says every acknowledged commit is held; OWNER-OPS-001 sets a 24 h recovery point**

Status: **DECIDED, AMENDED by [J-C08](#j-c08), [J-C20](#j-c20)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Reword the profile; do not buy PITR before go-live. Replace the recovery-point sentence of FIRST_SCHOOL_PORTAL_V1 section 6 ('the server holds every acknowledged commit') with: 'Acknowledged commits are durable in the primary database. After a database loss the recovery point is the most recent verified daily backup (target 24 hours, claimed only while the backup heartbeat is green and a real-artifact restore receipt is no older than 35 days); records entered since then are recovered from the school's paper registers and receipt books, which the school keeps for the first four weeks. Unsaved form input on a device is lost with the device or tab.' Record the PITR trigger beside it: buy point-in-time recovery when paper registers stop, or when the first month of real fee receipts exists without a paper copy, whichever comes first. The profile lane makes the edit in the governed batch edit and it is part of what the owner approves under OWNER-DOC-001.

**Rationale.** The profile's sentence promises more than the owner's own recovery decision supports (24 hours), and BP-PLATFORM-001 requires an honest durability boundary. Supabase Pro also keeps seven daily backups and a managed restore makes the project inaccessible while it runs, so the wording must not imply minute-level recovery. PITR costs about 100 USD a month plus a compute add-on for a cohort that paper protects for four weeks. Follows the packet.

**Reverses if.** PITR is bought (reword to minutes with the add-on's retention); counsel requires a shorter recovery point in the data-processing agreement.

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C08](#j-c08)**, RTO and RPO wording in the agreement; paper until PITR is live. In the reworded profile sentence, 'which the school keeps for the first four weeks' reads 'which the school keeps until point-in-time recovery is live'.
- **[J-C20](#j-c20)**, One cost figure set for the owner. PITR (about USD 100 per month plus compute, from S3+28 if paper stops) is inside the J-C20 figure set.

### CUTOVER-VERCEL-FACTS

**Owner-only Vercel facts before the carrier merges (portal Git integration/Root Directory, auto-deploy, health)**

Status: **DECIDED**. Kind: needs-owner-fact. Departs from the packet recommendation: no.

**Decision.** Settled by read-only measurement on 2026-10-09, leaving one short owner read. Established: (1) the portal project (bright-path, alias bright-path-ten.vercel.app) and the marketing project are Git-connected and deploy production on every push to main (production deployments of main commit 99a57b27b on 2026-09-24), so the carrier merge will deploy the portal and marketing too and PORTAL_AUTODEPLOY being unset is irrelevant; (2) the backend project is Git-connected but its deployments fail within seconds with a link to Vercel's cron plan limits, which points to the need for Vercel Pro (see LB-28), and its live production build is the pre-guard R54 of 2026-07-19; (3) the production backend's /api/v1/health and /api/v1/health/detailed answer 429 TOO_MANY_REQUESTS (probe 2026-10-09 04:55Z), which fits a Postgres-backed throttler failing closed on the paused database, so production is down because of the database and not because of any guard. The one fact still needed: the portal project's Root Directory (it decides which of the two divergent vercel.json files applies); in the same minute read, for all three projects, Production Branch, 'Automatically expose System Environment Variables' (must be on, otherwise /health/detailed reports the artifact check as down), the Deployment Protection level (set at least Standard so previews and old builds are not public) and the names, not values, of Preview-scope environment variables (they must hold no production secret).

**Rationale.** These are the Stage A inventory items (cutover sections 4.1-4.2 and D-7) and two of them change behaviour: the portal deploys on the merge, and the backend build fails before it can be contained. The remaining settings sit in project pages that also expose environment values, so the owner reads them and reports names and settings only. Follows the packet's 'treat the portal as deploying on the merge', which the deployment metadata now confirms.

**Reverses if.** The Root Directory or Git settings differ from what the deployment metadata implies (rewrite the Stage A runbook before the merge); a Preview-scope variable holds a production secret (rotate it).

**Owner action.** About 10 minutes: read the settings above for the three projects and send them as text; set Deployment Protection to Standard or stronger on all three. **By.** 2026-10-16

### LB-35

**LB-35 / cutover stage A: when the carrier lands on main (planned 503 window), freeze, school notice**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-C04](#j-c04)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option A. The carrier lands on main as a planned cutover step (Stage A), target Monday 2026-11-09 and latest 2026-11-27 (post-merge scans, DAST and the governance verifier run only on main and need about ten working days before the 2026-12-12 cutover). Preconditions, each a re-checkable fact: A-0 Vercel Pro active and the portal Sentry repair (LB-14) in the merged tree; A-1 the merge chain done (LB-13: #267 reconcile, import, signed transaction, promotion PR); A-2 the /contact interim executed (paused, or the calls to action point at the listed address); A-3 the pre-merge inventory (CUTOVER-VERCEL-FACTS) reviewed; A-4 Actions minutes available (G-16 budget in place); A-5 if a school has been named it has been told product use has not started. On the day: merge the dev-to-main promotion PR with a merge commit, wait for the guarded backend to be READY, run the contained smoke against the deployment URL, record the floor and delete earlier deployments (OPS-ROLLBACK-001), open the immediate main-to-dev reconcile PR. Production answers 503 on product routes from then until activation (about five weeks); that is intended. A 48-hour change freeze surrounds the production window (2026-12-10 to T0 plus 24 hours), not Stage A.

**Rationale.** Merging early is the containment: until the guard is the live production build, the pre-guard API stays deployable behind a database that anyone with project access can revive, and a Vercel plan limit appears to prevent the guarded build from deploying at all. Scans and the CI attestation (D10-2) need real pushes to main, so holding the carrier back (option B) would push every security finding into the last week. Production is already unusable (paused database), so a planned 503 costs no user. Documentation correction for the recorder: FIRST_SCHOOL_CUTOVER.md A-1 labels reconciliation as G-16; in the census G-16 is GitHub Actions billing and reconciliation is G-10. Follows the packet.

**Reverses if.** Vercel Pro is not active by 2026-11-06 (Stage A cannot contain anything; move it to the first day after Pro); the import fails to produce a building backend; the 2026-11-15 checkpoint abandons a December cutover (still land the guard, but defer the promotion).

**Owner action.** On the day, about 90 minutes: merge the promotion PR (merge commit), watch the three Vercel deployments, run the OPS-ROLLBACK-001 steps, merge the reconcile PR. Before the day: finish the CUTOVER-VERCEL-FACTS reads. **By.** 2026-11-09 (latest 2026-11-27)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. 'About five weeks' of 503 means Stage A (2026-11-09) to T0 (2026-12-12); it stands.
- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Stage A (2026-11-09) comes after T1 and before T2.

### LB-31

**LB-31: Supabase cutover, staging then production, owner-executed (folds G-19..G-22)**

Status: **DECIDED, AMENDED by [J-C05](#j-c05), [J-C06](#j-c06), [J-C16](#j-c16), [J-C17](#j-c17)**. Kind: needs-owner-act. Departs from the packet recommendation: yes.

**Decision.** The pre-decided order is kept with five amendments; the live steps are owner-executed and never run by an agent. (1) New projects: staging (2026-11-16) and production (2026-11-23) are new Supabase projects built by the same scripted baseline plus queue: create the project in the chosen region; apply the provider quarantine BEFORE any schema (Data API off, Realtime off, signups and anonymous sign-in off, no buckets); load the baseline schema at ledger head 20260726140338 plus a reviewed reference-data allowlist (deny by default, nothing tenant- or auth-scoped); dry-run equality with the captured queue (every migration after 20260726140338, including 20260906020000, 20260929120000 and 20261007160000, in timestamp order; no --include-all, no hand SQL, no ledger repair); apply; postconditions and hostile probes. (2) Edge functions: deploy none to either project (V1 needs none once LB-17 moves mail to NestJS); the receipt is an empty function list plus a negative probe of the 67 source names, or the reviewed deny-all artifact if LANE-RELEASE wants 503-form evidence; the 68-versus-67 reconciliation disappears. (3) Role ambiguity: LANE-OPS runs the query now, locally, on the restored dump and attaches the rows as evidence (no owner act); on new projects the live run returns zero rows and is still receipted; any row returned locally stays an owner data fact. (4) The legacy dump is never loaded into a hosted project; the data-dependent rehearsal is local Docker only. (5) Record each new project's Postgres build and re-run the local rehearsal on that exact image, and test on staging that the backend's JWT and API-key handling works with the project's default signing keys. Dates: staging rehearsal complete by 2026-11-28, production quarantine 2026-11-23, production queue applied in a maintenance window between 2026-12-05 and 2026-12-09 after the staging receipts exist, T0 2026-12-12.

**Rationale.** Quarantine before data removes the resume-then-quarantine exposure window. A new project has no stale Edge functions, no blanket April grants, no legacy triggers or webhooks and no QA admin account, so most of the cutover's risk list disappears instead of being managed. Deploying zero Edge functions is stricter than 67 deny stubs and meets the intent of INV-AUTHZ-028 and the ADR-007 containment note (no hosted Edge entrypoint can perform a business effect). Keeping legacy hashes and refresh tokens out of hosted projects is data minimisation. Staging first, six weeks ahead, finds the unknowns of a procedure that has never run. Amends the packet's order and its 'dump plus the queue' bootstrap (the dump stays local), hence not a pure follow.

**Reverses if.** LANE-RELEASE or ADR-007 requires 503 evidence rather than absence for Edge entrypoints (deploy the deny artifact); the reference-data allowlist cannot be proven complete by 2026-11-27 (then restore the full public-schema data of the dump into staging only, after purging auth rows, and rebuild production from staging's verified state); the owner finds data in the old project worth keeping (OPS-BACKUP-001 contingency).

**Owner action.** Execute the live steps on the dates above following the receipts LANE-OPS prepares: about half a day for staging and half a day for production. No action before 2026-11-16. **By.** 2026-11-16 (staging); 2026-12-05 to 2026-12-09 (production)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C05](#j-c05)**, Database plan: new projects built from migrations (Option C is the one plan). Staging and production are both new projects built from the repository migrations to ledger head 20260726140338, then the queue. The role-ambiguity query becomes an 'N/A by construction' receipt (a new project holds no legacy rows) and runs live only if the contingency fires. Two clauses of this entry's 'Reverses if' conflict with the ruling and are withdrawn: restoring 'the full public-schema data of the dump into staging' (no dump data goes into any hosted project; the only permitted alternative to a migration replay is the schema-only extract with ACLs stripped and the ledger rows verified) and the reference to the 'OPS-BACKUP-001 contingency' (the contingency is now the separately decided, owner-attended resume of J-U02). Closing the allowlist gap is open gap J-G1.
- **[J-C06](#j-c06)**, Supabase and Vercel project calendar; one region, chosen once. Calendar: staging project 2026-11-16; production project 2026-11-23 (created, quarantined, left empty); production queue 2026-12-05..09 after the staging receipts.
- **[J-C16](#j-c16)**, Edge: none deployed; N/A with an empty-inventory receipt. Consistent: deploy no Edge function to either project; the receipt is the empty function list plus the negative probe of the 67 source names.
- **[J-C17](#j-c17)**, Staging: S-day, stage-complete, one seed, freezes. 'Staging rehearsal complete by 2026-11-28' reads: S-day 2026-11-28 opens the stage; stage-complete is 2026-12-07.

### G-23

**G-23: D3-FILE production prerequisites (Storage list() eTag; two file migrations; same-HEAD deploy)**

Status: **DECIDED, AMENDED by [J-C09](#j-c09)**. Kind: needs-owner-fact. Departs from the packet recommendation: no.

**Decision.** Run the Storage eTag check on the STAGING bucket with a disposable object during the staging rehearsal (target 2026-11-24 to 2026-11-27), before the two file migrations (20260817011000 and 20260929120000) are pushed there, and keep the printed lines in the staging receipt. For production record 'N/A: file operations disabled by profile &lt;digest&gt;' while the profile keeps files off, and repeat the check on the production bucket before the first file operation is ever enabled and on any rebuilt bucket. Both file migrations stay in the ordered queue (the queue is applied whole), backend and portal are always deployed from one HEAD (older portal bundles get 400 on confirm), and every file path stays disabled by the envelope in V1. Fail rule: if any listed object lacks an eTag, file operations stay disabled and a Supabase support question is opened; the migration itself is not blocked for a profile with files off.

**Rationale.** confirm fails closed with storage-etag-missing when list() omits eTag, so the check protects the first file operation, not the migration or the V1 journeys. Staging with a disposable object needs no production authority and fits the G-18 lift dates. A new production project (OPS-BACKUP-001 option C) has a new, empty bucket, so the old project's bucket state is irrelevant. Follows the packet and the refinement in FIRST_SCHOOL_CUTOVER.md section 6.4.

**Reverses if.** The owner enables uploads in V1 (OWNER-FILE-001 not 'no uploads'): the check then becomes a production go/no-go before the migration.

**Owner action.** At staging, about 10 minutes: run the curl in FIRST_SCHOOL_CUTOVER.md section 6.4 with a disposable object (service-role key from the password manager, never in history) and send the printed lines ('eTag present: True' per entry). This is the single fact needed. **By.** 2026-11-27

**Judge amendments (these govern where they differ from the text above).**

- **[J-C09](#j-c09)**, Exit return and deletion only through the F12 increment; the AC-008 consequence. The eTag check on the production bucket becomes mandatory before the F12 increment if export bytes travel through a storage capability or signed URL.

### D3-SESSION-FORWARDING

**D3-SESSION: measure client-address and Cookie forwarding through the /api rewrite (non-production)**

Status: **DECIDED, AMENDED by [J-C12](#j-c12)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Measure on the staging backend at its first contained deployment (target 2026-11-17 to 2026-11-24), not on a separate header-echo project, using the ip field of the backend's request log line: make one request to the staging portal's /api/v1/health from home Wi-Fi and one from the phone on cellular and compare the ip values the backend logged with the two networks' real addresses; the staging smoke already proves that Set-Cookie survives the rewrite and that the backend sees exactly one Cookie and one Origin header. Until the measurement says otherwise no security or availability control may depend on the client address: unauthenticated BFF routes (login) are budgeted per submitted identifier (HMAC of the normalised username or email) with a global ceiling sized to the cohort burst, the per-address budget is only a coarse abuse ceiling, and authenticated routes already key on the cookie principal. If the observed address collapses to the portal proxy, change the rewrite or the trust-proxy model before relying on any address-keyed rule (a separate API hostname is not an option while ADR-005 needs a single origin).

**Rationale.** Vercel documents that it overwrites X-Forwarded-For and does not forward external IPs when it sits behind another proxy; a rewrite from the portal project to the backend project has exactly that shape, so collapse is likely. The login limit was a literal 5 per minute per address: with 150 staff behind one school address that is 30 minutes to sign everyone in, and if the address collapses it becomes 5 logins a minute for every school. Per-identifier throttling removes the dependency on the measurement, so the measurement confirms the design instead of gating it. Staging is the first place the real topology exists and the log line already carries ip, so no extra project, token or owner deployment is needed.

**Reverses if.** The first measurement shows the real client address is preserved from two networks (keep a per-address budget, still sized for a shared school address); the staging date slips past 2026-12-01 (then the owner deploys a header-echo pair on a throwaway Vercel project); Vercel offers a trusted-proxy option below Enterprise.

**Owner action.** At staging, about 10 minutes: two requests from two networks, then read the two ip values in the Vercel runtime log. The engineering change to per-identifier budgets belongs to the auth lane. **By.** 2026-11-24

**Judge amendments (these govern where they differ from the text above).**

- **[J-C12](#j-c12)**, Client-address measurement: a staging-only echo, not the production log. Replace the method 'using the ip field of the backend's request log line' with a staging-only echo (an environment-gated route or log field that exists only in the staging projects and is absent from the production artifact) recording the observed address and the single Cookie and Origin header for the owner's two networks. Abuse response uses the platform firewall's own source view.

### D3-SESSION-REWRITE-REVIEW

**D3-SESSION: owner review of the /api rewrite ahead of the SPA fallback before any merge**

Status: **DECIDED**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Approve the rewrite in its host-conditional form only; the unconditional rule on the D3 branch must not merge. Requirements for the change that goes into the integration PR: (1) one rewrite rule per portal host with a has: host condition and no default, placed before the SPA fallback: today's production host bright-path-ten.vercel.app (later app.&lt;domain&gt;) to the production backend, the staging portal host to the staging backend; an unknown host gets the SPA fallback (HTML), so a preview or forgotten alias can never reach a real backend; (2) one authoritative portal configuration, apps/portal/vercel.json, with the repository-root vercel.json removed or made byte-identical and a check that fails when they diverge (the script change rides the signed transaction); (3) the portal staging project's Root Directory is apps/portal; (4) the first staging smoke proves JSON from /api before the SPA fallback, Set-Cookie preserved, and one Cookie and one Origin at the backend; (5) the rewrite change is its own commit so it can be reviewed and reverted alone. The only owner input is the portal project's Root Directory, read under CUTOVER-VERCEL-FACTS; the diff itself is reviewed inside the integration PR.

**Rationale.** With dev as the staging projects' Production Branch (OPS-STAGING-001), an unconditional rewrite to the production backend would send the staging portal's /api to production the moment the D3 branch lands. The two divergent portal configs differ in COEP, CORP, Permissions-Policy, sw.js caching and build commands, so which one applies depends on a dashboard setting nobody has read (CUTOVER-VERCEL-FACTS). Host-conditional rules make an unknown alias or preview fail closed. Follows the packet's recommended staging variant.

**Reverses if.** Vercel stops supporting host conditions in rewrites (use project-level routing rules); the owner moves portal and API into a single Vercel project (no rewrite is then needed).

**Owner action.** None.

### D3-SESSION-NAT-BUDGETS

**D3-SESSION / LB-34: size BFF transition-route rate budgets against the cohort NAT population**

Status: **DECIDED, AMENDED by [J-C12](#j-c12), [J-C22](#j-c22)**. Kind: needs-owner-fact. Departs from the packet recommendation: no.

**Decision.** Calibrate in staging (LB-34) with the school's numbers, and replace the provisional literals with configuration now. Planning values until measured, all settable by environment variable so retuning needs no code change: login budget keyed per submitted identifier at 5 attempts per 15 minutes, a coarse per-address ceiling of 60 per minute, a global login ceiling of 300 per minute; transition routes (current, csrf, refresh, logout) stay keyed on the cookie principal and are not address-limited. Staging load run model: 150 staff on one shared address all signing in within 10 minutes with 3 typos per hundred attempts, plus a second run with 40 percent of staff on mobile data (different addresses). Pass criteria: no legitimate login refused in the burst, and a credential-stuffing test (1,000 guesses against one account) is stopped inside the per-identifier limit. Final values are frozen in the release receipt.

**Rationale.** The old defaults (login 5 per minute per address; 5 per second, 30 per 10 seconds and 120 per minute globally) cannot sign in 150 staff in ten minutes (30 minutes at 5 a minute), and behind one NAT every user shares them. Budgets keyed on the submitted identifier stop guessing against one account without punishing a whole school and do not depend on the forwarding measurement. The numbers are planning values to be replaced by the LB-34 run. Follows the packet's first option.

**Reverses if.** The staging run shows legitimate refusals at the planning values (raise the per-address and global ceilings); the school reports cellular-only staff with rotating addresses (reduce the per-address ceiling to an anomaly signal); LB-04 shows more than 150 staff accounts.

**Owner action.** Send with the LB-04 answer the single fact needed: how many staff sign in within the first ten minutes of the day and whether they share one public address or use mobile data. **By.** 2026-11-13

**Judge amendments (these govern where they differ from the text above).**

- **[J-C12](#j-c12)**, Client-address measurement: a staging-only echo, not the production log. Until the measurement is recorded, no control may depend on the client address.
- **[J-C22](#j-c22)**, Login throttle and account lockout defined once. Define once: the route budget is stateless throttling that returns 429 and keeps no account state; the lockout is account state from the tenant policy with automatic unlock; the stricter applies and the UI shows one message. The ceremony routes get the same per-identifier plus coarse per-address configuration, sized by LB-34's invitation-wave test (three waves, up to 60 acceptances behind one NAT). The A05 canary (every 5 minutes, 3 logins per 15 minutes) stays inside the budget.

### G-16

**G-16: GitHub Actions billing/spending limit (unverified, recurring; 66 runs never started)**

Status: **DECIDED, AMENDED by [J-C20](#j-c20)**. Kind: needs-payment. Departs from the packet recommendation: no.

**Decision.** Option 1, aimed at the cause. The pattern fits monthly quota exhaustion at a zero spending limit more than a failed card: six episodes since April and four of them ended exactly on the 1st of a month. (1) Read Settings &gt; Billing and licensing &gt; Usage once to confirm. (2) Set an Actions budget of 40 USD a month with stop-usage on and alerts at 50, 75 and 90 percent, and keep a valid payment method (at roughly 0.006-0.008 USD per Linux minute that buys more than 5,000 extra minutes; verify). (3) Cut avoidable consumption: disable the iOS and Android build workflows and flutter-release (native binaries are post-launch, D3.6), 'CI - Simple (Always Pass)' and Performance Tests until needed; none is a required check, and every required workflow stays active. (4) Check usage every Monday: if more than 80 percent of the month's included minutes are gone before the 20th, pause the non-required PR workflows and have the lanes batch pushes. If hosted CI is down the local gates and canonical Docker receipts remain the evidence, but nothing merges to main without a green hosted run.

**Rationale.** Hosted CI is a required control (seven ruleset contexts, post-merge scans, D10-2 build attestation) and a billing block silently turned it into a board that proved nothing. As of 2026-10-09 jobs run again (the 2026-10-09 02:25Z backup run executed its steps), so this is prevention rather than repair. The carrier still runs about fifteen workflows on pull requests and pushes, including iOS on macOS runners that the first cohort does not need. Follows the packet and adds the cost cut.

**Reverses if.** Usage shows the cause is a failed payment rather than quota (fix the card, keep the budget); monthly spend exceeds 40 USD two months running (trim workflows before raising the cap); the owner moves CI to self-hosted runners; native work resumes (re-enable the native workflows).

**Owner action.** About 20 minutes: confirm Usage, set the 40 USD budget and alerts, check the card, and disable the five non-required workflows (Actions &gt; workflow &gt; ... &gt; Disable workflow, or gh workflow disable). **By.** 2026-10-15

**Judge amendments (these govern where they differ from the text above).**

- **[J-C20](#j-c20)**, One cost figure set for the owner. The GitHub Actions budget is part of the usage-based items in J-C20 (see the recorder note on 'stop usage').

### G-06

**G-06: remove the scan checks from the protected-branches ruleset before the CI change merges**

Status: **DECIDED, AMENDED by [J-C04](#j-c04)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option 1, per the owner's standing policy of 2026-09-29 (scans only on push to main), sequenced so no PR waits on a check that no longer runs and the import PR is still scanned: keep 'Scan for secrets' and 'Secret &amp; Credential Scanning' required until the import PR has merged, then remove both (sast-semgrep is not in the live ruleset) in the same ruleset edit that finalises the seven contexts (G-07, about 2026-11-02), before the signed transaction's manifest is created because the manifest binds the ruleset digest. Compensating controls that stay: the Semgrep ratchet and the staged-secret pre-commit hook proof inside the required Local gates, the INV-SEC-029 live-identifier scan, and full gitleaks, CodeQL, dependency and DAST scans on every push to main. Standing rule: any secret found after merge is treated as leaked and rotated the same day.

**Rationale.** The CI change moves the scan workflows off pull_request, so a required context from them would hang every PR forever. The import PR is the largest code drop the repository will see and the one PR where a PR-time secret scan matters most, so the scans stay required until it has merged. Git history already holds a literal QA password that pattern scanners did not flag, so the real control is no committed credentials by construction (INV-SEC-029) plus rotation, not scanner presence. Follows the packet.

**Reverses if.** A secret reaches main undetected even once (restore a PR-time secret scan as a required context through a protected-path change); a second contributor gains write access (restore it).

**Owner action.** In the 2026-11-02 ruleset session of G-07: Settings &gt; Rules &gt; Rulesets &gt; BrightPath protected branches &gt; Require status checks, delete the two scan contexts (about 3 minutes). **By.** 2026-11-02

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Unchanged: the two scan contexts are removed in the 2026-11-02 ruleset session, before T1.

### G-07

**G-07: ruleset five-to-seven required contexts (Local gates, Edge, OpenAPI freshness, PR specification contract) \[folds G-05\] \[folds G-11\]**

Status: **DECIDED, AMENDED by [J-C04](#j-c04)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Adopt the seven-context target, which is exactly what the carrier's verifier already declares (Local gates (mirror of scripts/ci-local-gates.sh), Edge functions (Deno), OpenAPI spec freshness, God-file line limits, No unbounded Prisma queries, Enforcement machinery, PR specification contract), in two owner edits so the ruleset never requires a context that cannot report. Edit S1 (by 2026-10-16): add the three Code Quality Gates contexts that already report on every PR, source GitHub Actions, so the ruleset then has eight. Edit S2 (by 2026-11-02, before the signed transaction's manifest is created): add 'PR specification contract' with its source set to the PR-spec GitHub App (not Actions app 15368), only after the executor has posted a success status on a real PR (target: the re-triggered #267), and remove the two scan contexts (G-06), leaving seven. G-05 is treated as verified by the 2026-09-24 and 2026-10-05 executor runs, which minted the App token and wrote the pending status, plus the success proof above. G-11: create BRANCH_GOVERNANCE_TOKEN as a fine-grained PAT (Administration RW, Actions R, Contents RW, Pull requests R, Issues RW) limited to MILTONADINA/BrightPath, stored only as an environment secret in 'branch-governance' with a main-only deployment policy, 90-day expiry with a calendar reminder at day 75, the old token revoked after the first green verifier run; create it before the signed transaction.

**Rationale.** The live ruleset requires God-file line limits, No unbounded Prisma queries, Scan for secrets, Secret &amp; Credential Scanning and Enforcement machinery; main's verifier declares ten and the carrier's seven, so the live rules and the verifier must be made equal in one window or the post-merge verifier fails. The signed manifest binds the ruleset digest, so the final seven must be live before it is prepared. A required commit status from an unproven App is the one change that could freeze every merge; staging it removes that risk, and the owner is the ruleset admin so a mistake is recoverable with one edit. A PAT with Administration write can edit rulesets and bypass lists, so it is held to a single environment, a single branch policy and a short expiry. Follows the packet's owner-directed seven.

**Reverses if.** The executor cannot post success on a real PR (stay at eight contexts and fix the App before the transaction); GitHub offers App-based tokens for the governance verifier (replace the PAT); the owner adds a second maintainer (re-derive the approval minimum).

**Owner action.** S1 (about 5 minutes) by 2026-10-16. S2 (about 10 minutes) and the token (about 10 minutes) by 2026-11-02. **By.** 2026-10-16 (S1); 2026-11-02 (S2 and token)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Unchanged: S2 and the governance token are done by 2026-11-02, before T1, because the manifest binds the ruleset digest.

### G-04

**G-04: go-ahead for agents to open draft PRs to dev (PRs, merges, deploys, secrets stay owner-gated)**

Status: **DECIDED**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Go ahead, within limits (recorded 2026-10-09). From now, agents may open DRAFT pull requests from feature/\* branches to dev, one per integration unit, using the repository PR template and citing their receipts. Agents may not mark a PR ready for review, merge, push to main or dev, change a ruleset or repository setting, deploy or touch secrets; every merge stays the owner's click after the owner reads the evidence summary. No agent opens a PR targeting main; the dev-to-main promotion and the main-to-dev reconcile PRs are created or approved by the owner because the route requires the pinned maintainer account.

**Rationale.** The 2026-09-29 record required an explicit go-ahead and branches are already pushed. Draft PRs cost nothing, give hosted CI evidence and the PR-spec executor an early run (which is also the proof G-07 needs), and keep authority where it is: opening is not merging. Conditioned on G-16, because a draft PR runs the full PR workflow set. Follows the packet's go-ahead option.

**Reverses if.** Hosted CI minutes become a constraint again (batch pushes, open one PR at a time); an agent opens a PR to main or marks one ready (revoke the go-ahead).

**Owner action.** None.

### G-08

**G-08: run the signed governance-maintenance route (never run); what the transactions carry and when**

Status: **DECIDED, AMENDED by [J-C04](#j-c04)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option 1: one combined signed transaction (T-B) carrying every lane's protected-path commits, run after the ordinary import PR has merged, with no root rotation unless a required gate needs one. Contents: deps-security 6ad40062a, bd6e1bcc3, 8606365df, 72dc7f72e, f9e8671ac, 5565708a9; ops-readiness scripts/ops, the backup and staging-smoke workflows, INV-VERIFY-060 and gate \[61\]; release-authority, D3, auth and portal clauses and gate floors; launch-integration manifest edits; the CI change (scans off pull_request, dependabot cadence); and the ledger-anchoring change (a full-history fetch in the gates job or a protected-path check on issued-operation-ids.json and retired-operation-ids.ts). Defer .graph/security-baseline.json and any other path that needs a root rotation until after the controlled release, unless LANE-MERGE shows a required gate needs it on main (then run the rotation as a separate earlier transaction). Renumber on collision (INV-SEC-029 is claimed twice; INV-VERIFY-060 and gate \[61\] are next free). Hard gates before the owner opens the window: (a) the intermediate states are green: LANE-MERGE assembles main-plus-T-B and dev-plus-import locally and runs scripts/ci-local-gates.sh and the canonical backend battery on each, and the order (import before T-B by default; T-B first only if the import's required checks are red without it) is chosen by that evidence; (b) the read-only authentication pass (no --apply) is green on the real attestation commit; (c) a prepared revert transaction exists as the undo plan; (d) the ruleset is final (S2 done) and the governance token exists. Window: target 2026-11-04 to 2026-11-06, at most 3600 seconds, owner attended; the main-to-dev reconcile PR is opened the same hour and merged the same day. Never run per-lane transactions.

**Rationale.** Each transaction costs a planning issue, two signed commits, a comment, a window and a reconcile PR before the next main advance (ADR-004), so per-lane transactions multiply owner time by the number of lanes and leave main in many half-states. Protected edits cross-depend (gate floors expect the tests they count; INV-SEC-029 collides), so a single content commit is the only form whose result can be rehearsed whole. The route has never run live and a rehearsal of signing first was red and unsafe, which is why execution is gated on evidence. A root rotation needs its own earlier transaction plus a reconcile before the next, so removing the need is worth more than any other saving. Ordinary-first is the default because its failure is free: a red draft PR changes nothing, while a red main needs another signed transaction to undo. Follows the packet's option 1.

**Reverses if.** The local intermediate-state experiment is red for every ordering and LANE-MERGE cannot make one green without weakening a gate (the owner then decides a staged set of compatibility transactions); GitHub changes ruleset or signing behaviour; the authentication pass fails.

**Owner action.** In the window (about 60 minutes): open the planning issue as the pinned maintainer, create the two GitHub-signed commits on the governance-maintenance branch from the prepared content, post the unedited seven-line comment, run the tool without --apply, then with the live-write interlock, and merge the reconcile PR. **By.** 2026-11-06

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Replace the single-window plan ('one combined signed transaction (T-B) carrying every lane's protected-path commits') with exactly two owner-attended windows, each at most 3,600 s and each followed the same day by the main-to-dev reconcile. Per-lane transactions remain barred: the two windows carry everything. T1 on 2026-11-04..06, after the ruleset is final (S2 and the governance token by 2026-11-02), carries everything frozen by 2026-11-02: the attestation workflow, the backup and staging-smoke workflows, INV-VERIFY-060 and gate \[61\], the release-authority, D3, auth and portal clauses and gate floors, the CI change, the ledger-anchoring change and the manifest edits. The deps-security protected commits ride T2 by default (legal's measured rehearsal is a mandatory input to LANE-MERGE's local intermediate-state experiment; T1 only if that experiment overturns it), and the red-but-closed main-push e2e job in the gap is accepted. T2 on 2026-11-18..21 (hard latest 2026-11-24), after TRUST-R2 (no later than 2026-11-16), carries the lock-opening readiness update, the gate \[41\] and document-control tightening and the leftover deps batch; main is then reconciled to dev so the Git-connected staging projects carry it before the 2026-11-25 STAGED transition. No third window before launch: a protected change that misses T2 waits or is re-decided by the owner. Runbook precondition A-1 is amended to 'T1 done'.

### G-09

**G-09: approve publishing the reviewed foundation import tree and the PR route (9 main-only commits)**

Status: **DECIDED**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Approve publication of the reviewed foundation import tree as a DRAFT PR to dev (this is not approval to merge). LANE-MERGE builds it from the integration branch regenerated on top of dev after the #267 reconcile, so dev's head is an ancestor and the governance-commit conflicts are resolved once and semantically; it changes no protected path; it includes the portal Sentry repair (LB-14) and the host-conditional rewrite; it is secret-scanned over the whole tree before opening (full gitleaks plus the INV-SEC-029 live-identifier scan) so no credential enters dev; its description carries a one-page composition summary (files by top-level directory, migration list, empty protected-path diff, retained receipts with digests, scan results). The owner merges, with a merge commit, only when the required checks are green and the summary matches: 20-30 minutes of reading, not a diff review. Target: draft opened by 2026-10-23, merged by 2026-10-30.

**Rationale.** The earlier choice authorised preparing the tree, not publishing it. A 694-commit, 9,759-file change cannot be read by a person; the review that exists is the graph's, the independent reviews and the retained batteries, so the owner's check is composition and evidence rather than code. A draft PR is also the free experiment that shows whether the ordinary-first order works, because its required checks run on the real merge ref before any signed route is used. Follows the packet's option 1.

**Reverses if.** The full-tree secret scan finds a credential (stop, rotate, rebuild the tree); the required checks are red and cannot be made green without touching protected paths (T-B first per G-08); the composition summary shows an unexpected top-level path.

**Owner action.** Read the composition summary and merge with a merge commit when the checks are green (20-30 minutes). **By.** 2026-10-30

### G-10

**G-10: stranded draft PR #267 (reconcile main into dev; stuck since 2026-09-24)**

Status: **DECIDED**. Kind: needs-owner-act. Departs from the packet recommendation: yes.

**Decision.** Finish #267 now, before the signed transaction, rather than after it. Once Actions are verified (G-16), close and reopen it to retrigger the executor: the first executor run on 2026-09-24 failed with 'Event pull-request identity is stale or does not match the canonical API' because the PR was edited minutes after opening, and the retry job started no steps; the merge state is MERGEABLE and all five required contexts passed on its head 99a57b27b. When the executor posts success, mark the PR ready and merge it with 'Create a merge commit' so dev gets a two-parent commit. Only if the re-run fails for a substantive reason, close it and open a fresh main-to-dev PR on the same exact heads. Abandoning it is not an option (ADR-004).

**Rationale.** Deviates from the packet's order (after G-08). Dev is 0 commits ahead of main and main is one merge commit ahead of dev (99a57b27b), so the reconcile is an empty-tree merge with no content risk. ADR-004 and the governance verifier require every earlier main advance to be reconciled by a merged two-parent commit before the next main advance; the signed transaction is the next main advance, so finishing #267 first keeps the verifier green and shrinks the later reconcile to the transaction's own two commits. It is also the cheapest live proof that the PR-spec executor and App work, which G-07 needs.

**Reverses if.** The executor rejects #267 for a reason that implies the App or validator is broken (fix that before any other PR); dev or main moves before the merge (recreate the PR on the new heads).

**Owner action.** Close and reopen #267, wait for the success status, mark ready, merge with a merge commit (about 10 minutes). **By.** 2026-10-15

### G-15

**G-15: PR and merge vehicle for the finished product slices**

Status: **DECIDED**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** One integration PR (opened as a draft by an agent, merged by the owner) for all unprotected finished-slice content rather than per-lane PRs: foundation import plus D3-SESSION, D3-FILE, release authority, auth ceremonies, portal discovery, profile docs, ops docs and deps-security, regenerated by LANE-MERGE from feature/launch-integration on the post-#267 dev. The protected-path parts of every lane ride the single signed transaction (G-08). Split into several PRs only if LANE-MERGE shows every intermediate dev state passes the required gates; otherwise one PR. Ordinary lane PRs resume after launch. The owner's only act is the merge described in G-09.

**Rationale.** The lane branches all start at e75af030d and collide in generated, shared files (issued-operation-ids.json conflicts, reachable manifests, baselines, gate floors); the integration branch already carries the merge fixes and a single merge ref is the only form whose gates can be proven green as a whole. Per-lane PRs would multiply owner clicks and reconciles, and a half-landed set trips floors that count tests from lanes not yet in dev. The packet gives no recommendation; this follows its notes that branches depend on G-06 and G-09 and that protected commits ride G-08.

**Reverses if.** The single PR's hosted run cannot finish inside Actions limits or exceeds GitHub's diff limits (split in dependency order, each state proven); a lane fails its receipts at integration (drop that lane to a follow-up PR).

**Owner action.** None.

### LB-13

**LB-13: order of the merge chain to dev and main**

Status: **DECIDED, AMENDED by [J-C04](#j-c04)**. Kind: needs-owner-act. Departs from the packet recommendation: yes.

**Decision.** The chain is evidence-gated and differs from the census order. Phase 0 (by 2026-10-16): G-16 budget, #267 merged (G-10), G-04 recorded, Vercel Pro (LB-28), ruleset edit S1 (G-07), and the four Dependabot PRs on main closed (DEPENDABOT decision). Phase 1: the LB-14 repair in the tree (Graph Engineering route, fallback 2026-10-20); the draft import PR opened by 2026-10-23 and merged by 2026-10-30 (G-09, G-15). Phase 2: ruleset edit S2 and the governance token by 2026-11-02; the signed transaction and its same-day reconcile between 2026-11-04 and 2026-11-06 (G-08). Phase 3 (Stage A, LB-35): dev-to-main promotion by merge commit and the immediate main-to-dev reconcile, target 2026-11-09, latest 2026-11-27. Every main advance is reconciled before the next (ADR-004). The order inside Phases 1-2 is fixed by the local intermediate-state experiment in G-08, not by preference. Staging (dev as production branch) needs the import merged by 2026-11-13.

**Rationale.** Deviates from the packet's serial order (signed route first, then #267, then lane PRs): #267 goes first to keep the verifier green and to prove the executor; the ordinary import goes before the signed transaction by default because a red draft PR costs nothing while a red main needs another signed transaction to undo; one integration PR replaces lane PRs; one transaction replaces several. The dates leave one week of slack before the 2026-11-15 ADR-007 checkpoint and one week before staging creation, and roughly five hours of owner time spread over four weeks.

**Reverses if.** Any phase gate fails twice (re-plan with the owner); the signed route proves infeasible (the owner decides a temporary root-policy change through a reviewed route, never a bypass of the ruleset); the staging date moves.

**Owner action.** Follow the dated owner acts in G-16, G-10, LB-28, G-07, G-09, G-08 and LB-35: about five hours in total over four weeks. **By.** 2026-11-09

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Phase 2 reads: ruleset edit S2 and governance token by 2026-11-02; window T1 on 2026-11-04..06; Stage A on 2026-11-09; window T2 on 2026-11-18..21 (hard latest 2026-11-24).

### LB-14

**LB-14: route for the portal Sentry SDK repair (blocks the typecheck ratchet and every Vercel build)**

Status: **DECIDED**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Route through Graph Engineering per D3.4 first, with a pre-authorised, time-boxed fallback. The prepared 2-file patch plus regression test (red 16/22, green 22/22) is queued as the first GE plan and the owner approves it in the next G-01 batch. If no GE plan exists for it by 2026-10-20 17:00 CDT (graph down or store-identity repair incomplete), LANE-MERGE commits the patch on the integration branch with its red/green evidence and records 'applied outside the graph by owner delegation 2026-10-09; graph re-verification debt' in DELIVERY_PLAN.md, to be reconciled at the next graph admission. Either way the repair is in the tree of the import PR.

**Rationale.** The ratchet in both portal buildCommands fails on reporter.ts Sentry.setLevel, so no Vercel portal build can succeed and the hosted Local gates are red on the carrier; this sits on the critical path of the import and of staging. The owner's standing rule is that product launch never halts on graph setup. The patch touches only portal source and one test (no protected path), so the outside-graph path is ordinary PR content and the cost is a bookkeeping debt, not a weaker control. This uses the packet's own clause 'applied outside only if the owner allows'.

**Reverses if.** GE can dispatch the task before 2026-10-20 (no fallback is used); the patch fails independent review (re-plan).

**Owner action.** Approve the GE plan for this task when it is presented, as part of the G-01 batch (2 minutes). **By.** 2026-10-20

### G-01

**G-01 / G-02: per-change Graph Engineering approvals, batching, optional re-pin relay**

Status: **DECIDED**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Approve in batches; the approval stays the owner's own act. On each day with pending plans the owner approves them in one sitting from a one-page digest per plan (task id, write-scope paths, tests, and whether it touches auth, authz, RLS, money, release authority or governance). Batch limit: 10 plans per sitting; plans that touch those security-sensitive classes or any protected path are approved individually. Two sittings a week keep the lanes fed. Change approvals (review-approve, accept) are separate acts after the independent review exists. No agent approves, and the bridge keeps binding each approval to the plan-text hash. G-02: no re-pin relay before launch (bridge-side enforcement stays); revisit after the controlled release.

**Rationale.** Two approvals per change make the owner the throughput limit; batching removes the waiting without removing the control, because every approval stays bound to a hash of the exact plan and the sensitive classes stay individual. A re-pin relay would replace working bridge enforcement with a change that needs its own reviewed scope, for no launch benefit. Follows the packet's suggestion to batch.

**Reverses if.** A batch approval is later found to have approved a plan that exceeded its stated scope (go back to one at a time for a month); GE ships native enforcement that makes the relay free.

**Owner action.** Two sittings a week of about 15 minutes each, starting the week of 2026-10-12. **By.** 2026-10-12

## Legal and security

- [LB-08](#lb-08): OWNER-LEGAL-001 / LB-08: engage counsel in the school's jurisdiction (matrix, DPO, DPA, notices) (queue row 2). **DECIDED, AMENDED** (J-C06, J-C07, J-C08, J-C21)
- [LB-08-INTERIM](#lb-08-interim): LB-08 interim: the live marketing /contact lead form (POST /contact answers 503 once the guard deploys). **DECIDED, AMENDED** (J-U01)
- [LB-08-SUBPROCESSORS](#lb-08-subprocessors): LB-08: subprocessor list, hosting regions, transfers and backup treatment for counsel \[folds LB-08-AI\]. **DECIDED, AMENDED** (J-C06, J-C13)
- [LB-08-RIGHTS-INCIDENT](#lb-08-rights-incident): LB-08: handling of rights requests and incidents in release 1 (BP-RIGHTS-\*, BP-INCIDENT-MANAGE-001). **DECIDED, AMENDED** (J-C13, J-C21)
- [LB-08-PUBLIC-TEXT](#lb-08-public-text): LB-08: reconcile the public privacy and terms pages (processors, country-law claims, retention, tiers, trial). **DECIDED, CORRECTED** (J-U01)
- [LB-06-F12](#lb-06-f12): LB-06-F12: exit terms: data return/deletion have no enabled product operation. **DECIDED, AMENDED** (J-C01, J-C03, J-C09)
- [DEPS-PACKET-1](#deps-packet-1): Deps packet 1 (rewritten): landing route of the deps-security lane's 21 commits (15 unprotected, 6 protected) \[folds DEPS-PACKET-1-CLAUSE-ORDER\]. **DECIDED, AMENDED** (J-C04)
- [DEPS-PACKET-2](#deps-packet-2): Deps packet 2: delete scripts/sprint2_test.py and sprint4_test.py (live API and real tenant UUIDs). **DECIDED, AMENDED** (J-C04)
- [DEPS-PACKET-3](#deps-packet-3): Deps packet 3 (extended): live-project defaults in Android/iOS workflows and Flutter config files. **DECIDED, AMENDED** (J-C04)
- [DEPS-PACKET-4](#deps-packet-4): Deps packet 4: tracked root .env sets VITE_API_URL and FRONTEND_URL to the live hosts. **DECIDED**
- [DEPS-PACKET-5](#deps-packet-5): Deps packet 5 (rewritten): credentials in git: the active production QA admin, seed password in 14 scripts, CLI re-link. **DECIDED, AMENDED** (J-C05, J-C06)
- [DEPS-PACKET-6](#deps-packet-6): Deps packet 6 (split): tier 2 (override pins) and tier 3 advisories; tier 1 is done \[folds DEPS-PACKET-6C\]. **DECIDED, AMENDED** (J-C04, J-C17)
- [DEPENDABOT](#dependabot): Dependabot housekeeping: PRs #270, #272, #273, #274 and the conflicting group branch. **DECIDED**
- [LB-34-SCANS](#lb-34-scans): LB-34: security assessment on staging and scanning the exact candidate (scans only on main pushes). **DECIDED, AMENDED** (J-C17, J-C18, J-C19)
- [G-25](#g-25): G-25: account lockout: Supabase auth hook vs BFF-native vs none in V1. **DECIDED, AMENDED** (J-C10, J-C22)
- [G-26](#g-26): G-26: enable leaked-password (HIBP) protection in the Supabase Auth dashboard. **DECIDED**
- [G-28](#g-28): G-28: CI secrets for e2e API probes must be a throwaway project or local stack (reserved id INV-SEC-029, not an active clause). **DECIDED, AMENDED** (J-C04)

### LB-08

**OWNER-LEGAL-001 / LB-08: engage counsel in the school's jurisdiction (matrix, DPO, DPA, notices) (queue row 2)**

Status: **DECIDED, AMENDED by [J-C06](#j-c06), [J-C07](#j-c07), [J-C08](#j-c08), [J-C21](#j-c21)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option A. The owner engages qualified privacy and legal counsel in the first school's own jurisdiction, memo-first, on a fixed-fee, dated scope. Deliverables and planning targets, to be confirmed or replaced in the engagement letter: (1) by 2026-10-30 a short go/no-go memo on four showstoppers (in-country storage or localization rules for school records; registration or DPO prerequisites before any processing; cross-border transfer conditions for the planned hosting regions; any restriction on a foreign processor holding minors' records); (2) by 2026-11-13 the draft versioned legal and data-class matrix of SECURITY_SPEC section 3 and BP-LEGAL-001 (roles, lawful basis, minimum fields, retention and backup treatment, rights and incident procedures with the jurisdiction's deadlines, regulator duties), the draft data-processing agreement (including the exit terms of LB-06-F12 and the entitlement end date of LB-06-F05) and the transfer analysis that selects the Supabase and Vercel regions; (3) by 2026-11-27 final matrix and agreement ready for the school, signed by 2026-12-04 (cutover precondition C-5); (4) approval of the subprocessor list (LB-08-SUBPROCESSORS), a short interim public notice then the rewritten privacy and terms pages (LB-08-PUBLIC-TEXT), and lead purpose and retention (LB-08-INTERIM). Rules: no real learner or staff data in any environment, staging included, until the matrix exists, so the 2026-11-28 staging rehearsal is synthetic-data-only; if the agreement is not signed by 2026-12-04 the cutover moves to the first non-school Saturday at least 8 days after signature. Counsel lead time is unmeasured, so each week the engagement slips moves 2026-12-12 by about a week. I propose no numeric legal period (notification clock, retention, response time): BP-LEGAL-001 says no example number of days is a default policy, so counsel sets each.

**Rationale.** Follows the packet. B (generic templates) is barred by SECURITY_SPEC section 3 (no country enters a production profile without the approved matrix) and C is slower and dearer for one school. Soundness additions: memo-first, because an in-country-storage or pre-registration rule would change the hosting plan or the school choice and must surface in week 2, not week 6; the transfer analysis is due before the staging Supabase project is created (about 2026-11-20) so staging mirrors the legal region; and the contracting-party question (see LB-08-PUBLIC-TEXT) must be answered before any agreement can name a processor. The only fact I cannot supply is the school's country (LB-04); every legal date here is relative to it.

**Reverses if.** Counsel's memo shows the school's law needs in-country hosting, pre-processing registration or transfer conditions the plan cannot meet (then change hosting or school, never waive the matrix); counsel's quotes exceed the owner's budget or timeline and a multi-country firm (Option C) is demonstrably faster; or LB-04 changes the country, which restarts this item.

**Owner action.** Send the LB-08 packet, the draft release profile and this decision to up to three firms in the school's country, asking each for a fixed-fee quote against the dated deliverables above; sign one engagement letter; then record 'Engaging &lt;firm&gt; in &lt;country&gt; on &lt;date&gt;'. In the same email say whether the legal entity named on the public privacy page exists (jurisdiction and registration number). The single fact needed from the owner is the school's country (LB-04). **By.** 2026-10-16 send; 2026-10-23 engaged (latest 2026-10-24)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C06](#j-c06)**, Supabase and Vercel project calendar; one region, chosen once. Counsel's draft transfer analysis (2026-11-13) precedes the region choice (2026-11-14). The staging project is created on 2026-11-16, not 'about 2026-11-20'.
- **[J-C07](#j-c07)**, Naming dates: country by 2026-10-16, school identity by 2026-10-23. The term sheet goes to counsel with the RFQ on 2026-10-16.
- **[J-C08](#j-c08)**, RTO and RPO wording in the agreement; paper until PITR is live. The agreement wording for RTO and RPO follows J-C08 (see OWNER-COMMERCIAL-001).
- **[J-C21](#j-c21)**, Privacy-rights screen cells carved out of PROFILE-R1. The manual-rights branch remains a planning assumption until counsel's matrix; it is not a legal conclusion.

### LB-08-INTERIM

**LB-08 interim: the live marketing /contact lead form (POST /contact answers 503 once the guard deploys)**

Status: **DECIDED, AMENDED by [J-U01](#j-u01)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A. Pause the public lead form before the release guard reaches main. Concretely: the contact page and every call to action (hero, home, pricing) open a mailto link to the listed address; the form AND its no-JavaScript fallback (a native POST to the backend's /contact via the form's action attribute) are removed entirely; the five form tests are replaced one-for-one by five tests of the paused page (no form element, mailto present, call-to-action targets, no request to /contact, no cookie or analytics set) so gate \[21\]'s marketing floors (MARKETING_E2E_MIN_TESTS and MARKETING_CONTRACT_MIN_TESTS, currently 19 each, defined in the protected scripts/ci-local-gates.sh) are still met and no protected-path edit is needed. It ships as an ordinary feature-to-dev PR inside the LB-13 import tree so it lands in the same deploy as the guard or earlier (cutover precondition A-2). The listed mailbox is the owner's personal Gmail address, which makes Google a processor of lead email: it is listed for counsel (LB-08-SUBPROCESSORS) and is replaced by a role mailbox on the LB-29 domain before the data-processing agreement is signed. Any lead rows in the 2026-09-11 dump are not loaded into the activated production database.

**Rationale.** Follows the packet. A stores no lead data until counsel sets purpose and retention (BP-LEAD-CAPTURE-001 stays disabled) and removes the 503 cliff: once ReleaseAdmissionGuard answers 503 on POST /contact the form shows 'Something went wrong'. B leaves a deadline set by another lane's merge; C needs LB-09/LB-10 and counsel first. I closed two costs the packet omitted: the test-floor trap (deleting the five tests drops below a floor that only a protected-path edit can lower) and the no-JS action fallback that would still POST to the backend. The form is also likely failing already because the production database is paused.

**Reverses if.** Counsel sets a lead purpose and retention and LB-09/LB-10 admit POST /contact as a catalogued operation (then Option C as a profile increment), or the owner prefers a form hosted by a non-BrightPath service whose terms counsel approves.

**Owner action.** Merge the prepared marketing PR (ordinary PR to dev) before the promotion PR that carries the guard is opened. Nothing else; the mailbox swap happens with LB-29. **By.** 2026-10-30, and always before the promotion that carries the guard

**Judge amendments (these govern where they differ from the text above).**

- **[J-U01](#j-u01)**, Public privacy and terms pages: strip to a placeholder no later than Stage A. The same marketing PR that pauses the contact form also strips the privacy and terms page bodies to the placeholder (J-U01), landing no later than Stage A (2026-11-09).

### LB-08-SUBPROCESSORS

**LB-08: subprocessor list, hosting regions, transfers and backup treatment for counsel \[folds LB-08-AI\]**

Status: **DECIDED, AMENDED by [J-C06](#j-c06), [J-C13](#j-c13)**. Kind: needs-owner-fact. Departs from the packet recommendation: yes.

**Decision.** Adopt the proposed first-release list as the brief for counsel (facts and proposals, no legal conclusion), with two corrections and one addition to the item text. Listed: Vercel (portal, backend, marketing, crons; the backend's last READY production deployment dpl_7dTVWHLcqhmpkFCoBByxD5fzTzRs runs in iad1, read from the Vercel connector on 2026-10-09 and to be re-read on the candidate deployment; portal and marketing are pinned to iad1 in repo config); Supabase (PostgreSQL and Auth: staff accounts, password hashes, MFA factors, plus Supabase's own backups; Storage unused; Edge functions contained; the paused production project is us-west-2); Resend (invitation and recovery email, per OWNER-PROVIDER-001 A); Sentry for BACKEND errors only, scrubbed, because LB-26 Option A includes scrubbed backend error reports (the item text 'Sentry only if LB-26 B' is wrong: B adds the browser); GitHub (source, CI and nightly backup artifacts, which hold personal data in plaintext until the OPS-BACKUP-002 A encryption is live, a precondition for real data); Google, while the lead mailbox is the personal Gmail address (LB-08-INTERIM); a backup heartbeat service (receives no personal data; its URL is a secret); and the owner's encrypted storage as a BrightPath-controlled backup location (FileVault; key custody per OPS-BACKUP-002). Stay off, with credentials ABSENT rather than unused (cutover rule R7): Anthropic and all AI drafting for the tenant, Africa's Talking, FCM, Stripe, M-Pesa, MTN MoMo, Airtel Money, PostHog, LogRocket, Datadog, Bugsnag. Region rule: set the backend function region explicitly in backend/vercel.json (today the platform default) and co-locate it with the database. Planning default for any new or rebuilt project: Supabase eu-west-2 (London) with Vercel lhr1, or Paris (eu-west-3 with cdg1) or Frankfurt (eu-central-1 with fra1) if a measured round trip from the school's network is lower; if the old project is resumed instead (OPS-BACKUP-001 A) the pair is us-west-2 with pdx1. Counsel's transfer analysis (draft due 2026-11-13) can override the default before any project that will hold real data exists; staging mirrors the chosen production region and holds synthetic data only. Provider receipts, not vendor language, prove the region (SECURITY_SPEC section 3).

**Rationale.** The packet leaves this to counsel and names two owner facts. I verified one myself (the backend region is iad1, so it is evidence, not an owner fact), corrected the Sentry condition against the LB-26 packet, and added the Gmail processor created by the interim decision. The default region is a performance and legal-neutral planning choice: Vercel iad1 against Supabase us-west-2 adds a cross-continent round trip to every query, and unset regions cannot be analysed by counsel, so the region is pinned and co-located. Counsel, not I, decides whether any region is lawful; I only guarantee the choice is explicit and receipted.

**Reverses if.** Counsel's transfer analysis rejects the planning region or requires in-country storage the listed providers cannot offer; LB-26 drops backend Sentry (remove Sentry); or OPS-BACKUP-001 resumes the old project (region becomes us-west-2 with pdx1).

**Owner action.** When you create each Supabase project, pick the region from the rule above (default eu-west-2 unless counsel's draft analysis says otherwise) and give the exact region string to the agent lane so the backend region setting and the provider receipt match. That region string is the one fact only you supply. **By.** 2026-11-20 (staging project); 2026-12-01 (production project)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C06](#j-c06)**, Supabase and Vercel project calendar; one region, chosen once. The region is chosen once by 2026-11-14 for both projects. The staging project is created on 2026-11-16 and the production project on 2026-11-23 (not 'staging 2026-11-20; production 2026-12-01').
- **[J-C13](#j-c13)**, One telemetry stance and one provider list for counsel. Counsel's brief lists every provider on any path (Vercel, Supabase, Resend, GitHub, Sentry, Google while Gmail is the mailbox, Cloudflare, AWS, Checkly, Pushover, the heartbeat service), what each can see (nothing personal by design for AWS, Checkly and Pushover) and the United States locations (the owner's Mac and operator access).

### LB-08-RIGHTS-INCIDENT

**LB-08: handling of rights requests and incidents in release 1 (BP-RIGHTS-\*, BP-INCIDENT-MANAGE-001)**

Status: **DECIDED, AMENDED by [J-C13](#j-c13), [J-C21](#j-c21)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Handle rights requests and incidents manually in release 1; BP-RIGHTS-INTAKE-001, -ACCESS-001, -CORRECT-001, -RESTRICT-001, -ERASE-001 and BP-INCIDENT-MANAGE-001 stay disabled, conditional on counsel accepting that in the matrix (the manual path never ships against counsel's objection). Rights: requests come from the school as controller, BrightPath acts only on the school's written instruction and never answers a data subject directly, and the action is performed through an enabled product operation where one exists (the correction and enrolment-withdrawal journeys) and otherwise the record is held restricted until the LB-06-F12 operations exist. Incidents: a privacy-incident runbook carrying the fields SECURITY_SPEC section 3 requires (threshold, clock origin, regulator and individual deadlines and content, escalation owner, effective contact), left blank until counsel's matrix fills them; no deadline is pre-filled by us. Before cutover a breach-variant tabletop (cross-tenant disclosure per abort criterion X1, a compromised administrator account, lost backup media) is run on staging and scored like the existing 12-point exercise, because the current tabletop only drills a paused database. Retention: counsel's deletion period must be longer than the longest backup age-out (14-day Actions artifacts plus whatever retention OPS-BACKUP-002 fixes for the weekly off-GitHub copy), or the procedure must include purging those copies on request; no deletion period is signed until that age-out is known.

**Rationale.** Follows the packet (manual through the school as controller, if counsel accepts) and adds what it lacks: the runbook shape, the breach exercise SECURITY_SPEC section 3 demands ('a full incident exercise'), and the reconciliation of backup retention with any deletion promise. I wrote no numbers deliberately: BP-LEGAL-001 says no example number of days is a default policy and SECURITY_SPEC records the old 72-hour figure as superseded.

**Reverses if.** Counsel's matrix requires product-enforced, identity-verified rights workflows or an in-product incident register (then enable the minimum rows and re-baseline the date), or the breach tabletop scores below pass.

**Owner action.** Name the school's rights and incident contact (a fact only the school supplies) in the agreement, and run the breach tabletop (about 90 minutes) on staging after the 2026-11-28 rehearsal. **By.** 2026-12-04

**Judge amendments (these govern where they differ from the text above).**

- **[J-C13](#j-c13)**, One telemetry stance and one provider list for counsel. Incident scoping relies on database audit facts (authorization denials; session, grant and tenant-lifecycle events with opaque ids) whose retention counsel sets. The breach tabletop must show scoping from those records alone.
- **[J-C21](#j-c21)**, Privacy-rights screen cells carved out of PROFILE-R1. The manual-rights branch remains a planning assumption, not a legal conclusion.

### LB-08-PUBLIC-TEXT

**LB-08: reconcile the public privacy and terms pages (processors, country-law claims, retention, tiers, trial)**

Status: **DECIDED, CORRECTED by [J-U01](#j-u01)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option A: counsel rewrites both pages to the first school's actual facts; the INV-TRUTH-028 exclusion ends only when the rewritten text passes the public-claims check against the approved providers and country. No agent drafts or edits legal text meanwhile (that would be generic text, Option B of LB-08). Flagged for counsel and owner: the live privacy page asserts compliance with POPIA, NDPR/NDPA, the Kenya Data Protection Act and the Malabo Convention and names 'BrightPath Education Technologies Ltd' as the operator, an entity no repository fact shows exists; it also describes cookies, analytics, a consent banner and a Sentry flow for which apps/marketing/src contains no matching code, and lists data classes (national ID, photographs) the first release does not collect. Counsel's first deliverable, due 2026-10-30, is a short interim notice for both pages that replaces the claim-bearing bodies; it rides the next promotion to main. ~~Until then the pages stay exactly as they are, excluded and marked with the TODO.~~

**Correction, operative ([J-U01](#j-u01)).** Replaces the struck-through text in this entry. Keep option A (counsel rewrites), but strip both page bodies to a non-legal 'This page is being updated; contact &lt;listed address&gt;' placeholder in the same marketing PR that pauses the contact form (LB-08-INTERIM), landing no later than Stage A (2026-11-09). This removes claims; it does not draft legal text. If the owner wants it sooner, ship it as a hotfix/\* PR once Actions work (10-15). Counsel's interim notice replaces the placeholder, and the rewritten pages follow the matrix.

**Judge's finding ([J-U01](#j-u01)).** Leaves the live privacy and terms pages exactly as they are until counsel's interim notice (due 10-30, shipping with the next promotion, about 11-09). Verified in apps/marketing: the pages assert compliance with POPIA, NDPR/NDPA, the Kenya Data Protection Act and the Malabo Convention, name 'BrightPath Education Technologies Ltd' as operator and contracting party (no repository fact shows it exists), cite Kenyan governing law, and list payment processors and retention periods the product does not provide. That is the 'publish as is' option the item itself calls forbidden by BP-TRUTH-AC-001, for about a month.

**Rationale.** Follows the packet: each INV-TRUTH-028 hit needs counsel's decision, publishing as is is forbidden (BP-TRUTH-AC-001), pricing is already reconciled. ~~Keeping the pages unchanged is the status quo (live since April, no school data processed through the product), so three more weeks add little risk, whereas an agent-written replacement would be unreviewed legal text.~~ Asking counsel for a short interim notice first shortens the exposure without inventing legal conclusions.

**Reverses if.** ~~The owner or counsel judges the live compliance claims urgent enough to unpublish before 2026-10-30 (then replace both bodies with a bare 'being updated' placeholder in an ordinary marketing PR), or~~ the school's counsel objects to the text during due diligence.

**Owner action.** Tell counsel in the engagement email whether the entity named on the privacy page exists and where it is registered (the single fact only the owner has); if it does not, counsel advises which entity contracts with the school. **By.** 2026-10-16

**Judge amendments (these govern where they differ from the text above).**

- **[J-U01](#j-u01)**, Public privacy and terms pages: strip to a placeholder no later than Stage A. Operative correction: the placeholder replaces 'the pages stay exactly as they are'. The correction text follows the decision; struck text is superseded.

### LB-06-F12

**LB-06-F12: exit terms: data return/deletion have no enabled product operation**

Status: **DECIDED, AMENDED by [J-C01](#j-c01), [J-C03](#j-c03), [J-C09](#j-c09)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** Split the exit into two catalogued, audited operations and enable neither at launch. (a) DELETION: a catalogued operator operation in the control plane, tenant-scoped, dry-run first with per-table counts, writing a deletion tombstone to a platform-level ledger that every restore runbook replays before a restored database opens, with backup age-out or purge covered per counsel's matrix; the operator deletes without reading school content, consistent with LB-06-F09 Option A. (b) RETURN: a school-administrator-run export using the existing list-B export rows (BP-EXPORT-GENERATE-001, BP-EXPORT-RETRIEVE-001, BP-FIN-EXPORT-001, and report cards if the school wants them), so the operator still never reads school content, consistent with LB-06-F01 Path 1. BP-TENANT-DELETE-001 and all export rows stay disabled in FIRST_SCHOOL_PORTAL_V1, and the profile text is corrected to say so through the pending-bound-edits route. Both operations are built, reviewed (their LB-06 cells settled), rehearsed on staging with two tenants (deleting A leaves B untouched) and enabled by a profile increment no later than the end of the observation window, 2027-01-09. The agreement promises outcomes only, never product features: return of the school's data in the documented export formats, then deletion after the school confirms receipt, each within periods counsel sets; and if an exit is requested before the operations are enabled, the tenant is restricted (BP-TENANT-RESTRICT-001, enabled) and its data is held restricted under the data-processing agreement until delivery. No ad hoc SQL export or deletion on production, ever.

**Rationale.** The packet prefers a catalogued operator exit operation over manual SQL. I keep both of its points (no manual SQL; deletion is catalogued and audited) but split the single operator operation, because an operator-run export puts the operator inside school content and contradicts the F09 Option A / F01 Path 1 pattern the review recommends, while a school-administrator export keeps the operator at control-plane facts. Not enabling at launch avoids adding rows and cells to the D6 subset whose review gates ADR-007's long pole, and it is safe because restriction already exists and paper dual-running covers the first four weeks. The agreement then promises only what will exist. It departs from the packet's single-operation wording.

**Reverses if.** Counsel requires a return or deletion capability at signature (then pull the increment before activation and accept the date cost); the school exits before the operations exist and counsel finds 'held restricted' unacceptable; or LB-06-F09 flips to Option B (operator exceptional access), which would allow an operator-run return.

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C01](#j-c01)**, Technical transitions at T0, every clock from S3. The exit-operations deadline moves from 2027-01-09 to S3+28 (planning about 2027-02-08); J-C09 gives the latest date.
- **[J-C03](#j-c03)**, Q-A sunset and manifest validity against the pilot and exit term. The F12 increment is a revision of FIRST_SCHOOL_PORTAL_V1 under the same profile ID, not 'another profile'. It needs its own PROFILE receipt, LB-06 cells and the admission dwell.
- **[J-C09](#j-c09)**, Exit return and deletion only through the F12 increment; the AC-008 consequence. F12 governs the mechanism. The increment (school-administrator export plus operator deletion) is due by S3+28 (planning about 2027-02-08), at the latest 2027-03-01 or before any exit request. If export bytes travel through a storage capability or signed URL, the AC-008 suite (plan: 3-5 engineer-days, low confidence), the G-23 eTag check on the production bucket and D10-4's declared bounds become mandatory first and A1's AC-008 N/A is dropped for that environment; the preferred design returns bounded inline response bodies so the N/A stays valid. Until then the fallback is retain-and-restrict, and the agreement promises outcomes, not features.

### DEPS-PACKET-1

**Deps packet 1 (rewritten): landing route of the deps-security lane's 21 commits (15 unprotected, 6 protected) \[folds DEPS-PACKET-1-CLAUSE-ORDER\]**

Status: **DECIDED, AMENDED by [J-C04](#j-c04)**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Option A with both rule-tension measures. Order: (1) the LB-13 import (nothing from this lane reaches dev or main before it; 17 of 21 commits conflict today); (2) one ordinary feature-to-dev PR carrying the 15 unprotected commits, whose body cites the prepared clause commits 6ad40062a and f9e8671ac and states the exception below; (3) the dev-to-main promotion; (4) one signed governance-maintenance transaction (a second run of the G-08 route) whose content commit squashes the 6 protected commits (clause, gate wiring, ci-comprehensive.yml and the 8 scripts together, so gate \[41\] never sees an intermediate state), followed by its attestation commit; (5) the main-to-dev reconciliation PR. Signed-first (B) is rejected by rehearsal; waiting for the carrier (C) is A in practice. Documented exception, scoped to this one landing route: CLAUDE.md and the spec require a clause 'before or in the same commit as' its fix, but the protected-path route forces the ordinary PR first; the clause commits precede the fixes on the lane branch, the PR body cites them, and the exception expires when step 4 lands. Between steps 3 and 4 the main-push e2e job fails closed (red, safe); that red is not an incident and the gap is targeted at 3 days or less. Step 4 is batched with the other already-reviewed protected-path changes (DEPS-PACKET-2, the DEPS-PACKET-3 workflows and scan widening, DEPS-PACKET-6C, G-28's workflow edit, and any ops-readiness workflow patches reviewed by the manifest freeze) so the owner runs the signed route once more, not once per lane. Agents prepare but do not execute the planning-issue text, the maintenance manifest skeleton and the pr-contract inputs. If the PR contract rejects a commit class (for example lockfile edits), the lane reports the validator's exact refusal and the owner picks the Dependabot route or a separate transaction; the step order does not change.

**Rationale.** Follows the packet (A, and both measures). The rehearsal in throwaway worktrees shows signed-first fails gate \[41\] and leaves the old config resolving the main-push job to the LIVE project, which is unsafe, while ordinary-first merely makes one job fail closed. The rule exception is narrow, recorded, cites the prepared clause, and expires at step 4, so the 'never after' rule is not loosened for anything else. Batching protected-path edits into one transaction minimises uses of the most expensive owner-only route, whose first live run (G-08) has never happened.

**Reverses if.** The merge chain stalls so the carrier is not on main by about 2026-11-06; the PR validator rejects the ordinary PR in a way that needs the clause on main first (then rehearse a one-off signed transaction of the clause alone); or the owner decides the CLAUDE.md ordering rule admits no exception.

**Owner action.** Merge the ordinary PR when it is open. After the dev-to-main promotion merges, run step 4: open the pinned planning issue, make the two GitHub-signed commits, post the seven-line comment, run the maintenance command with the live-write interlock inside the one-hour window, then merge the reconciliation PR. Agents prepare every text and skeleton beforehand. **By.** within 3 days after the promotion merges, latest 2026-11-13

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Step 4 is window T2 (2026-11-18..21, hard latest 2026-11-24), not a separate run 'within 3 days after the promotion merges'. The main-push e2e job stays red-but-closed in the gap, and that is accepted. The ops-readiness workflow patches mentioned in the batch list ride T1 (the backup and staging-smoke workflows are frozen by 2026-11-02), not this step.

### DEPS-PACKET-2

**Deps packet 2: delete scripts/sprint2_test.py and sprint4_test.py (live API and real tenant UUIDs)**

Status: **DECIDED, AMENDED by [J-C04](#j-c04)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A: delete scripts/sprint2_test.py and scripts/sprint4_test.py. They hard-code the live API base and real tenant, student and class identifiers and POST to the live API, so they are meaningful only against production data. Git history plus docs/SPRINT_2_RESULTS.md and SPRINT_3_PENTEST_RESULTS.md keep the record. The deletion rides the step-4 signed transaction of DEPS-PACKET-1 because scripts/ is a protected path; no history rewrite.

**Rationale.** Follows the packet. B keeps a production-shaped probe that cannot work anywhere else; C leaves a live-target hazard as registered debt. Two historical probes lost is a trivial cost against removing production identifiers from the working tree.

**Reverses if.** A reviewer needs the probe as evidence (then restore it from history into a non-production fixture with synthetic identifiers).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Read 'the step-4 signed transaction' as window T2.

### DEPS-PACKET-3

**Deps packet 3 (extended): live-project defaults in Android/iOS workflows and Flutter config files**

Status: **DECIDED, AMENDED by [J-C04](#j-c04)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A, not launch-blocking, ordered so the ratchet never rises. First an ordinary PR (before step 4 of DEPS-PACKET-1) makes the Flutter source fail closed: supabase_build_config.dart, api_endpoint.dart (productionApiBaseUrl) and instructor_home_screen.dart (portalBaseUrl) require explicit --dart-define values, and the Flutter tests and compile-only gates use inert placeholders. Only after that is the INV-SEC-029 scan widened to apps/flutter/lib (in the step-4 signed transaction), so the debt count stays at 6 instead of rising to 8. The android-build.yml and ios-build.yml fallbacks to the live URL and key are removed in the same signed transaction if their patch is reviewed by the manifest freeze, otherwise in the first post-launch maintenance run; either way a checkable condition gates any native release profile: the registered live-default debt entries for these files are zero. B (staging fallback) is rejected because it would still hard-code a project.

**Rationale.** Follows the packet (A before any native release profile). A release build legitimately targets production; the defect is that flutter run, flutter test and CI-built debug APKs reach production by omission, and with no CI secrets configured every CI-built APK talks to production today. D3.6 puts Android after launch, so this is not launch-blocking. The fix-before-widen ordering is mine and keeps the debt count from rising from 6 to 8.

**Reverses if.** A native release profile is brought forward before this lands (then it becomes launch-blocking), or the Flutter tests cannot run without a project reference (then keep placeholders and add a loopback fake).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Read 'the step-4 signed transaction' as window T2.

### DEPS-PACKET-4

**Deps packet 4: tracked root .env sets VITE_API_URL and FRONTEND_URL to the live hosts**

Status: **DECIDED**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option A: point VITE_API_URL and FRONTEND_URL in the tracked root .env at loopback values consistent with the local development ports, keep the file tracked (a later check found only short local placeholders and no keys), and make the INV-SEC-029 host scan cover the root .env so a live host cannot return. B (untrack and ship .env.example only) is a sound later cleanup but changes every consumer of the file, for example scripts/check-e2e-prerequisites.ts, for no launch benefit. Ordinary PR; no protected path is involved.

**Rationale.** Follows the packet: live URLs are not 'safe defaults', and any tool that loads the repo-root .env (the portal's Vite build does not) would otherwise point at production. The scan coverage makes the fix falsifiable instead of a one-time edit.

**Reverses if.** A secret-bearing value is ever found in the file (then B immediately and rotate the secret).

**Owner action.** None.

### DEPS-PACKET-5

**Deps packet 5 (rewritten): credentials in git: the active production QA admin, seed password in 14 scripts, CLI re-link**

Status: **DECIDED, AMENDED by [J-C05](#j-c05), [J-C06](#j-c06)**. Kind: needs-owner-act. Departs from the packet recommendation: yes.

**Decision.** Do not rotate or resume anything now. Declare the committed browser-QA credential (admin@brightpathdemo.school) and the shared seed password burned today and decide: (1) BAN, do not rotate, that account, and verify the July ban of the 105 accounts, as a mandatory first step inside whatever resume-or-restore session OPS-BACKUP-001 produces, before any traffic and in the same session as the provider quarantine; this also holds for restoring the 2026-09-11 dump into a new project, because the dump contains auth.users and would resurrect the account and its hash. (2) In that same session run the read-only query for accounts on @test.com, @example.com, @test.schoolhub and @brightpath.test created after 2026-07-27 or no longer banned, plus a count of unscoped platform administrators (expect 0); ban any finding; record only counts and timestamps in the receipt, never the password. (3) Browser QA moves to a staging account (synthetic identity) created at staging creation; production keeps no demonstration administrator. (4) No git history rewrite: force pushes to main and dev are blocked (BRANCHING_STRATEGY, ADR-004) and graph evidence is bound to commit SHAs; invalidating the credential makes the history copy harmless, and the secret-scan baseline records the hit as invalidated only AFTER the ban is executed. (5) Literal replacement: fc2a88417 already makes the crawlers read the account from the environment; the 14 scripts with the shared seed password are fixed in an ordinary PR for the 11 outside scripts/ and in the step-4 signed transaction for the 3 under scripts/. (6) supabase link is a once-per-environment owner step: staging on creation, production on cutover day, never part of a routine deploy.

**Rationale.** The packet recommends A (rotate now, or ban and move QA to staging). I follow its ban branch and decline 'rotate now'. All five projects are paused, so the account is unreachable and the committed password has no live use today; resuming solely to rotate would contradict OPS-BACKUP-001 Option B (leave paused), cost money and expose the data plane until the quarantine is applied (OWNER_ACTIONS section 4). Ban beats rotate because a broad-role demonstration administrator has no place in a production project that will hold a school's records, and rotation would only create another secret to custody. Option B (accept) is rejected as stated because invalidation is free at the moment of resume.

**Reverses if.** OPS-BACKUP-001 resumes the project earlier than planned (then execute (1) and (2) that day); the query finds accounts created after 2026-07-27 that still use the seed password (then force resets and a credential review before any traffic); or the owner decides to keep a production QA account (then rotate with a manager-held secret and MFA, never a literal).

**Owner action.** At the first resume or restore of project goyccjlekcczyyjipcqx, in the same dashboard session as the provider quarantine and before any traffic, run the prepared quarantine SQL block (ban the QA account, re-verify the 105 bans, count platform administrators, run the post-2026-07-27 account query) and attach the counts to the receipt. Today: if that password or its pattern is used on any other account, change it there; never paste it anywhere. **By.** 2026-12-04 at the latest (same session as any resume or restore); 2026-10-10 for the personal-reuse check; supabase link on 2026-11-20 (staging) and 2026-12-12 (production)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C05](#j-c05)**, Database plan: new projects built from migrations (Option C is the one plan). The ban of the committed QA account and the read-only account query become 'N/A by construction' receipts that apply only if the contingency fires.
- **[J-C06](#j-c06)**, Supabase and Vercel project calendar; one region, chosen once. `supabase link` happens at the creation of each project: 2026-11-16 (staging) and 2026-11-23 (production), not 2026-11-20 and 2026-12-12.

### DEPS-PACKET-6

**Deps packet 6 (split): tier 2 (override pins) and tier 3 advisories; tier 1 is done \[folds DEPS-PACKET-6C\]**

Status: **DECIDED, AMENDED by [J-C04](#j-c04), [J-C17](#j-c17)**. Kind: decidable. Departs from the packet recommendation: no.

**Decision.** Option B plus 6C. Land the production-reachable tier 2 bumps at their in-line targets before the candidate tree is cut (planning freeze 2026-11-20; bumps on dev by 2026-11-13), because a dependency change after the staging rehearsal invalidates its same-tree receipts (cutover C-1): axios 1.20.0, multer 2.4.0, joi 18.2.9, fast-uri 3.1.8, js-yaml 3.15.2/4.3.2/5.4.1, brace-expansion 1.1.21/2.1.7/5.0.12, qs 6.16.0, nodemailer 9.1.1, dompurify 3.4.16 and next 16.3.6 (root manifests only), each in its own commit across the three manifests, both locks and the gate \[7c\] smokes, with the full canonical backend battery and the portal and marketing suites. Nodemailer 10.0.6 (major): the lane first records whether any enabled-profile path imports nodemailer (OWNER-PROVIDER-001 A uses Resend); if yes, do the EmailService compatibility pass before the freeze; if no, record an applicability-evaluated allowlist entry and bump after launch. Undici (dev-only) and tier 3 (basic-ftp, mysql2 via prisma, postcss-selector-parser) follow staging, each with a written applicability evaluation; braces, extract-zip, http-cache-semantics and sprintf-js (no patched release, dev-only) stay allowlisted. 6C: adopt the NEW-CLAUSE (a lockfile must not resolve an advisory-matching version whose patched release is admitted by every declared range) with a ratcheting gate on main pushes; clause and gate land together in the step-4 transaction (gate \[41\]); the allowlist baseline must live outside the protected paths so an ordinary bump PR can shrink it, and an allowlist entry without an applicability evaluation falsifies the clause.

**Rationale.** Follows the packet (B plus 6C). The dates are mine: the same-tree rule makes post-rehearsal dependency churn expensive, so production-reachable fixes go first and the major nodemailer bump is made evidence-driven rather than speculative. The one remaining critical (next) is unreachable in marketing but is cheap to remove at 16.3.6. The baseline-location condition prevents the ratchet from blocking its own improvement.

**Reverses if.** A bump breaks the canonical battery with no in-line fix (then pin the previous version and record the exception with an applicability evaluation); the registry shows a newer patched release before the freeze (take it); or the applicability evaluation shows a tier 3 package is loaded in production (promote it into tier 2 before the freeze).

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Read 'the step-4 transaction' as window T2.
- **[J-C17](#j-c17)**, Staging: S-day, stage-complete, one seed, freezes. The freeze on 2026-11-20 is unchanged; from 2026-11-25 only P0/P1 fixes.

### DEPENDABOT

**Dependabot housekeeping: PRs #270, #272, #273, #274 and the conflicting group branch**

Status: **DECIDED**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Close all four PRs (#270, #272, #273, #274; #274 is the 40-update group branch) and do not rebase the group branch. Use the '@dependabot close' comment so the branches are deleted. All four target main, which the PR contract rejects (only dev may target main, and dependabot/\* must target dev); the group branch is also based on 0c3ec357e, conflicts with deps-security's lock edits and bundles 40 updates into one unreviewable PR. If the old weekly config opens new main-targeted PRs before the new config reaches main, close those the same way without review. The owner policy (monthly, at most 2 open PRs, target dev) takes over when the config change on feature/graph-agent-launch reaches main with the LB-13 chain, and the first monthly cycle regenerates current updates from the right base.

**Rationale.** The packet offers close or rebase. Closing is right: the PRs are unmergeable under the topology as they stand, and the deps-security lane already covers the security-relevant bumps (tier 1 done, tier 2 scheduled in DEPS-PACKET-6).

**Reverses if.** A closed PR carries a security fix the deps lane lacks (take it in the deps lane, not by reopening), or the owner wants the group updates reviewed anyway (reopen after the config lands, targeting dev).

**Owner action.** Comment '@dependabot close' on #270, #272, #273 and #274 (four comments). **By.** 2026-10-11 (before Dependabot's Monday 2026-10-12 run)

### LB-34-SCANS

**LB-34: security assessment on staging and scanning the exact candidate (scans only on main pushes)**

Status: **DECIDED, AMENDED by [J-C17](#j-c17), [J-C18](#j-c18), [J-C19](#j-c19)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** A plus B; C (PR-level scans) rejected. Keep the 2026-09-29 policy. The assessment is two passes by a security session independent of the builders. Pass 1 (shift-left, October and November): authz/IDOR and auth-bypass probes on the G-28 local stack with E2E_REQUIRE_API=true, plus a manual workflow_dispatch of the full scan set (security, security-scan, gitleaks, ZAP, Nuclei, portal coverage) on the candidate commit on dev before the promotion PR is opened. Pass 2 (confirmatory, 2026-11-28 to 2026-12-04): DAST by workflow_dispatch against the STAGING host only (set DAST_TARGET_URL and DAST_ALLOWED_HOSTS to the staging host; never production, as the workflows themselves require) and the authz/IDOR suite with E2E_REQUIRE_API=true, both against the same exact commit, using staging-only synthetic accounts whose credentials stay on the assessor's workstation, not in repository secrets. The receipt that counts is bound to the exact candidate commit: the automatic post-merge scans on that main commit plus pass 2; the main-push scans at the carrier merge run against a 503 production and are noise by design. 'No open high' (cutover C-6) means no unresolved high or critical finding after triage, where each finding is fixed with a re-run receipt or closed by a false-positive receipt (tool, rule, evidence, a reviewer other than the fixer); any finding in authentication, authorization, tenant isolation or session handling blocks regardless of scanner severity. Rate-limit calibration for one shared NAT covers both the backend throttles (the /api rewrite can collapse address-keyed budgets onto the portal proxy's address) and Supabase's own per-IP auth limits, because the BFF's provider calls leave from shared egress addresses and a provider 429 reaches staff as 503 'Authentication is unavailable': rehearse a school-sized burst of about 150 sign-ins within a few minutes on staging and set limits from the measurement. G-25, G-26 and the direct provider-token path are assessed in the same pass. An independent third-party penetration test is not required for the controlled one-school, staff-only, no-payments release; it is required before general availability, a second tenant, guardian or learner logins, or any payment provider.

**Rationale.** No packet recommendation; this is my decision. Post-merge-only scanning is too late to be the first look at a candidate, so a manual dispatch on dev before promotion adds early signal at the owner's chosen cost, and the staging pass is confirmatory on the exact commit rather than exploratory in the last week before the freeze. The NAT and Supabase-limit point comes from the BFF code: only 400/401/403 count as rejected credentials and everything else, including a 429, becomes 503. The external-pentest scope is risk-proportionate for one school and is not an existing requirement being weakened.

**Reverses if.** Counsel or the school requires an independent third-party test (add it, with the date cost); the scans-only-on-main policy changes; or hosted CI minutes are blocked (G-16), in which case pass 1 runs the same scans locally and the hosted run becomes the confirmatory receipt.

**Owner action.** Dispatch the scan set on the dev candidate before the promotion PR is opened; when staging exists set the repository variables DAST_TARGET_URL and DAST_ALLOWED_HOSTS to the staging host and dispatch ZAP and Nuclei after the rehearsal (or tell an agent lane to dispatch); file the receipts. **By.** 2026-11-18 (dev-candidate dispatch); 2026-11-20 (staging DAST variables); 2026-12-04 (staging receipts filed)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C17](#j-c17)**, Staging: S-day, stage-complete, one seed, freezes. Pass 2 runs inside the stage; stage-complete and the go/no-go are Monday 2026-12-07.
- **[J-C18](#j-c18)**, Evidence identity is the git tree hash plus the catalogue digest. Receipts are bound to the git tree hash plus the catalogue digest, not to 'the exact candidate commit'.
- **[J-C19](#j-c19)**, DAST must carry the staging bypass and prove coverage. The ZAP and Nuclei workflows carry the protection-bypass header from the owner-approved, origin-pinned 'staging' GitHub environment, like the smoke job. Every scan receipt must prove coverage (application routes and /api JSON actually exercised, with request counts per route class); a scan that only saw the login wall is recorded as NOT RUN. The workstation-run authz/IDOR suite uses the same bypass.

### G-25

**G-25: account lockout: Supabase auth hook vs BFF-native vs none in V1**

Status: **DECIDED, AMENDED by [J-C10](#j-c10), [J-C22](#j-c22)**. Kind: decidable. Departs from the packet recommendation: yes.

**Decision.** BFF-native lockout now, the provider hook as the completion step at staging. (1) In the BFF password-login path count a failure only when the provider rejects the credentials: bff-provider-exchange.helper.ts maps 400, 401 and 403 to a denial and everything else (timeouts, 5xx, a provider 429) to 'unavailable', so an outage cannot mass-lock accounts and the signal is attested by construction because the BFF made the call. Reuse the existing bff_login_attempts rows and the SecurityLockoutService policy (tenant max_login_attempts and lockout_duration_minutes). (2) Temporary lock with automatic unlock; keyed to the account, not the address (the /api rewrite and a school NAT collapse addresses); identity-opaque (known and unknown accounts look alike); the lock blocks new password sign-ins only, never the recovery ceremony or an already-valid session, and no unauthenticated action may revoke a session; lock and unlock write an audit fact and an operational signal. (3) GET /security/settings must report which coverage exists ('bff' now, 'bff+provider' after the hook), never a bare true. (4) At staging creation the Supabase password-verification hook (POST /api/v1/internal/auth-hooks/login-attempt, authenticated by AUTH_HOOK_SECRET held server-side in the backend's Vercel environment and rotated at cutover) is configured, because anyone holding the public anon key can call the provider's /auth/v1/token directly and bypass the BFF; the route is admitted to the LB-09 catalogue as an internal, secret-attested operation. If LB-09 cannot admit it by the 2026-11-15 checkpoint the owner records the residual risk in writing for the controlled release, and the LB-34 pass tests the direct path with HIBP, TOTP for privileged accounts and Supabase's per-IP limits as compensating controls. (5) Cross-domain: with LB-06-F08 Option A, MfaPolicyGuard becomes a real gate, so LB-16 must ship the BFF MFA ceremony, or the tenant's require_mfa stays off in writing.

**Rationale.** No packet recommendation, but its observation holds: portal login now goes through the BFF, so the 2026-07-25 premise ('the backend never observes a failed sign-in') is false for the portal path. A BFF-native counter is therefore in-envelope, needs no live-Supabase step and no new allowlist route, and can be proved on local Docker before staging. It does not see direct provider calls, which is why the attested hook stays as the completion step and why coverage must be reported honestly instead of claiming lockout.

**Reverses if.** LB-34 shows the counter is an unauthenticated lock-out lever or mis-counts outages; the owner accepts password-only protection for V1 in writing; or LB-09 admits the hook early enough to make it the only mechanism.

**Owner action.** At staging creation, once LB-09 has admitted the route, configure the password-verification hook in the Supabase dashboard and set AUTH_HOOK_SECRET in the backend's Vercel environment (never in chat or git); repeat for production on cutover day. **By.** 2026-11-20 (staging); 2026-12-12 (production)

**Judge amendments (these govern where they differ from the text above).**

- **[J-C10](#j-c10)**, Account lockout: BFF-native only in V1; no provider hook by default. V1 ships the BFF-native lockout only. Replace the provider-hook step: the hook is configured in no environment unless, by the 2026-11-15 checkpoint, LB-09 has admitted it as its own catalogued secret-attested operation with forged, replayed and wrong-project callback evidence and A1's AC-009 N/A is dropped for that environment (then it is priced). Default: no hook; the owner countersigns one residual-risk line in the first receipt (direct provider password guessing bypasses the lockout), with compensating controls (HIBP on, TOTP for privileged accounts, per-identifier BFF throttle, Supabase per-IP limits, Bearer denied at stage two). GET /security/settings reports 'bff' coverage only. The owner action to configure the hook applies only if it is admitted.
- **[J-C22](#j-c22)**, Login throttle and account lockout defined once. The stricter of the route budget and the lockout applies, and the UI shows one message.

### G-26

**G-26: enable leaked-password (HIBP) protection in the Supabase Auth dashboard**

Status: **DECIDED**. Kind: needs-owner-act. Departs from the packet recommendation: no.

**Decision.** Enable leaked-password (HIBP) protection on both Supabase projects when each is created or restored, in the same sitting as the quarantine settings and before any user exists. Verify on staging with a negative test: setting a known-breached password through the recovery and initial-password ceremony is refused, and the BFF ceremony surfaces that refusal honestly to the user instead of a generic failure. Keep the BFF password policy as defence in depth. Supabase documents the feature as a Pro-plan setting (LB-28 Option A buys Pro), so confirm the toggle exists at enable time.

**Rationale.** Follows the option the packet lists (nothing newer than the 2026-05-28 'one click pending' snapshot was readable, so I treat it as not enabled). Skipping would leave the last dashboard-only auth hardening open and would remove the breached-password control that the identity packet names as a compensating control if MFA were off. It costs two minutes per project.

**Reverses if.** The toggle is unavailable on the purchased plan (then upgrade, since the staging assessment treats it as required) or Supabase retires the feature (then add a server-side breached-password check in the BFF ceremonies).

**Owner action.** In each project's Auth settings enable the leaked-password protection and file a screenshot as the receipt: staging on creation, production on creation or restore, before any user is created. **By.** 2026-11-20 (staging); 2026-12-04 (production, before any user)

### G-28

**G-28: CI secrets for e2e API probes must be a throwaway project or local stack (reserved id INV-SEC-029, not an active clause)**

Status: **DECIDED, AMENDED by [J-C04](#j-c04)**. Kind: needs-owner-act. Departs from the packet recommendation: yes.

**Decision.** Run the API probes against a local stack inside the CI job: a Postgres service container loaded with the repo's migrations and a two-tenant test seed, the backend booted with per-run generated non-production secrets (DATABASE_URL, SUPABASE_URL as a loopback address, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_JWT_SECRET, ENCRYPTION_KEY, FRONTEND_URL, generated with openssl in the job and never stored), and E2E_REQUIRE_API=true set in the same change so an unreachable API fails instead of skipping. No repository secrets are added at all, and production values must never be used (INV-SEC-029). The job runs with NODE_ENV=test and no VERCEL\* variables, or ReleaseAdmissionGuard answers 503 to the probes, and the Joi gate must accept the loopback SUPABASE_URL. A throwaway hosted Supabase project is rejected (cost, and Free projects pause, which is how all five owner projects became INACTIVE); leaving the probes NOT VERIFIED is rejected because tenant isolation is a mandatory rule. The ci-comprehensive.yml edit is a protected path and rides the step-4 signed transaction of DEPS-PACKET-1, which also replaces the live-project default the main-push e2e job refuses today.

**Rationale.** No packet recommendation beyond OWNER_ACTIONS 5b, which asks the owner to add six repository secrets and adds the target rule that their values belong to a throwaway project or a local stack. The local stack satisfies that rule with zero secrets and zero cost, reduces the owner's action to nothing, gives deterministic runs, and doubles as pass 1 of the LB-34 assessment. Both halves (stack and E2E_REQUIRE_API) must land together or the flag alone blocks every merge, as 5b itself warns.

**Reverses if.** The probes need behaviour only a hosted provider offers (for example cookie login against a real provider, which needs an HTTPS provider double): then create a dedicated throwaway project on Pro and store its keys as repository secrets scoped to that project only.

**Owner action.** None.

**Judge amendments (these govern where they differ from the text above).**

- **[J-C04](#j-c04)**, Signed maintenance route: exactly two owner-attended windows, T1 and T2. Read 'the step-4 signed transaction' as window T2.

## Judge resolutions and corrections

The judge pass compared the five domains. Each resolution below is quoted in full and applies to every entry it lists. Short per-entry applications are in the amendment blocks above; where they differ from the text here, this text governs.

### Conflict resolutions

#### J-C01

**Technical transitions at T0, every clock from S3**

Affects: [LB-06-F13](#lb-06-f13), [LB-06-F05](#lb-06-f05), [OWNER-COMMERCIAL-001](#owner-commercial-001), [OWNER-OPS-001-JOURNEYS](#owner-ops-001-journeys), [OWNER-OPS-001-TARGETS](#owner-ops-001-targets), [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall), [LB-35](#lb-35), [LB-06-F12](#lb-06-f12), [LB-10-D10-8](#lb-10-d10-8), [LB-10-D10-5](#lb-10-d10-5).

**Problem found.** Two incompatible calendars for 'go-live'. Product starts the 28-day observation, paper dual-running and entitlement activation at S3 (first qualifying teaching day, planning 2027-01-11) and stages the cohort the day before S3. Release-trust (D10-8: cohort STAGED at T0+15 on 2026-12-12), ops (LB-35 'about five weeks' of 503, observation and 'first four weeks' of paper counted from cutover, freeze to T0+24h) and legal (F12 exit operations due 'by 2027-01-09, the end of the observation window') all hang off T0 = 2026-12-12. The cutover runbook itself uses T0+1 school day as go-live and T0+28 d as exit review. Consequence: F12's deadline falls before the window it cites even starts, and the RPO claim and the PITR trigger have no start date.

**Resolution (governs).** Split technical transitions from clocks. Technical transitions stay on T0 = Sat 2026-12-12: production baseline ENABLED, first-school cohort STAGED at T0+15 (D10-8), entitlement activated by the operator. Every clock starts at S3, the first qualifying teaching day under the LB-06-F13 rule (planning 2027-01-11): 28-day observation, exit review (planning about 2027-02-08), paper dual-running, the RPO/RTO claim window, the LB-06-F05 derivations (unchanged: agreement end 2027-04-30, entitlement expiry 2027-06-30) and the F12 exit-operations deadline, which moves from 2027-01-09 to S3+28. Between T0 and S3: invitations, MFA enrolment, sign-in checks and staff training only, no school data entry; roster onboarding runs on S3 morning (or the last non-teaching day) with the owner present. Drop the product record's 'stage the cohort the day before S3'. Edit the runbook rows 'T0+1 school day' and 'T0+28 d' to S3 and S3+28; LB-35's 'about five weeks' (Stage A to T0) then stands.

#### J-C02

**ADR-007 amendments decided now; receipts named PROFILE-R1/R2 and TRUST-R1/R2**

Affects: [ADR-007-A1](#adr-007-a1), [ADR-007-A2](#adr-007-a2), [ADR-007-A3](#adr-007-a3), [ADR-007-A4](#adr-007-a4), [ADR-007-A5](#adr-007-a5), [ADR-007-A6](#adr-007-a6), [ADR-007-A7](#adr-007-a7), [LB-10-ACCEPT](#lb-10-accept), [LB-06-K11](#lb-06-k11), [LB-05](#lb-05), [OWNER-DOC-001-Q2](#owner-doc-001-q2), [OWNER-ARTIFACT-001](#owner-artifact-001).

**Problem found.** Release-trust adopts A1-A5 and A7(i) now and declines A6 (the CONTEXT allows deciding D3.5 now), but the product, identity and ops records still assume the amendments are decided at the 2026-11-15 checkpoint, RG-C6 is worded to hold for either A7 answer, and the product reversal condition is 'ADR-007 not accepted at the checkpoint' while release-trust accepts it at R2 on 11-20. Product and release-trust each call their owner receipts 'R1' and 'R2' (each R1 by 10-30/11-06, each R2 on 11-20) with different meanings. A1 says no evidence may rely on an N/A until the ADR edit lands, yet product's R1 (before 11-06) issues the N/A groups that rest on A1, A4 and A7.

**Resolution (governs).** Release-trust governs: A1-A5 and A7(i) are decided now, A6 is not adopted, the ADR text changes only at TRUST-R2, and the 11-15 checkpoint decides nothing new: it prices stage two, A7(i), F-15 and the notice sender and confirms or moves the dates. Rename the receipts PROFILE-R1/PROFILE-R2 (subset approval; post-rebind confirmation) and TRUST-R1/TRUST-R2 (ratification of D10-1..9 and the amendments; ADR-007 Accepted). N/A receipts signed in PROFILE-R1 take effect only once TRUST-R2 has landed. Word RG-C6 to A7(i) (Bearer denied at stage two, tested in LB-34). Replace the product reversal condition with 'TRUST-R2 not signed by 2026-11-16'. Move TRUST-R2 from 11-20 to no later than Mon 2026-11-16 (see the windows conflict).

#### J-C03

**Q-A sunset and manifest validity against the pilot and exit term**

Affects: [LB-10-D10-1](#lb-10-d10-1), [ADR-007-A5](#adr-007-a5), [LB-06-F05](#lb-06-f05), [OWNER-COMMERCIAL-001](#owner-commercial-001), [LB-06-F12](#lb-06-f12), [LB-10-D10-3](#lb-10-d10-3), [LB-10-D10-8](#lb-10-d10-8).

**Problem found.** Q-A lapses on 2027-03-31 and a lapse stops all new admissions and promotions, but the pilot runs to the agreement end 2027-04-30 and data return/deletion to entitlement expiry 2027-06-30. A cohort manifest is capped at the agreement end although restrict/lift, export and delete must stay enabled during the exit window. Manifests last at most 90 days, so the first (admitted about 12-11) expires about 2027-03-11 and two successors fall due, the second after a lapsed Q-A could sign it. D10-1 also lapses Q-A when 'any other profile is admitted', while legal's F12 exit operations are a post-launch 'profile increment'. After a lapse no hotfix manifest can be signed in the last agreement month or the exit window unless a second human exists.

**Resolution (governs).** Set the Q-A expires_at (and the ADR-007-A5 text) to the entitlement expiry, 2027-06-30; keep the second-tenant and other-profile triggers. Cap cohort-manifest validity at min(90 days, entitlement expiry) rather than the agreement end. State that a revision of FIRST_SCHOOL_PORTAL_V1 under the same profile ID (the F12 operations) is not 'another profile' but needs its own PROFILE receipt, LB-06 cells and the dwell in the D10-1 correction. Put the two successor-manifest receipts (about 2027-03-08 and 2027-06-03) in the release calendar. A forced earlier review belongs in the agreement, not in a date that disables hotfix signing.

#### J-C04

**Signed maintenance route: exactly two owner-attended windows, T1 and T2**

Affects: [G-08](#g-08), [LB-13](#lb-13), [DEPS-PACKET-1](#deps-packet-1), [DEPS-PACKET-2](#deps-packet-2), [DEPS-PACKET-3](#deps-packet-3), [DEPS-PACKET-6](#deps-packet-6), [G-28](#g-28), [G-06](#g-06), [G-07](#g-07), [LB-10-D10-2](#lb-10-d10-2), [LB-10-ACCEPT](#lb-10-accept), [PENDING-BOUND-EDITS](#pending-bound-edits), [OPS-BACKUP-002](#ops-backup-002), [LB-35](#lb-35).

**Problem found.** Four records plan the signed maintenance route four ways. Ops: one combined transaction on 2026-11-04..06, before the dev-to-main promotion, 'never per-lane', including the deps-security protected commits; runbook precondition A-1 also lists governance maintenance before the promotion. Legal: promotion first, then a second run within 3 days (latest 11-13), because its rehearsal showed signed-first fails gate \[41\] and points the main-push e2e job at the live project. Release-trust: the attestation workflow lands through the route 'by 11-20', INV clauses and anything under scripts/ ride it, and the activation lock can open only after ADR acceptance, which needs a protected update of scripts/check-release-authority-readiness.mjs. Product: gate \[41\] and the document-control row are tightened 'at R2' (11-20). One window cannot hold all of that. Verified in BRANCHING_STRATEGY: the route advances main from a content commit that is the sole child of the snapshotted main, and the manifest binds the ruleset digest, so a ruleset change after it is built voids it.

**Resolution (governs).** Exactly two owner-attended windows (each at most 3,600 s, each followed by the same-day main-to-dev reconcile). T1 on 2026-11-04..06, after the ruleset is final (S2 and the governance token by 11-02): everything frozen by 11-02, including the attestation workflow (written against repository variables for the AWS role created by 11-06), the backup and staging-smoke workflows, INV-VERIFY-060 and gate \[61\], the release-authority, D3, auth and portal clauses and gate floors, the CI change, the ledger-anchoring change and the manifest edits. The deps-security protected commits ride T2 by default (legal's measured rehearsal is a mandatory input to LANE-MERGE's local intermediate-state experiment; T1 only if that experiment overturns it); the red-but-closed main-push e2e job in the gap is accepted. T2 on 2026-11-18..21, hard latest 11-24, after TRUST-R2 (moved to no later than 11-16): the lock-opening readiness update, the gate \[41\] and document-control tightening and the leftover deps batch; then reconcile main to dev so the Git-connected staging projects carry it before the 11-25 STAGED transition. No third window before launch: a protected change that misses T2 waits or is re-decided by the owner. Amend runbook A-1 to 'T1 done'. Verified for G-10: origin/main is exactly 1 commit ahead of dev and dev is 0 ahead (99a57b27b vs cc8ea7137), so the empty-tree reconcile ordering holds.

#### J-C05

**Database plan: new projects built from migrations (Option C is the one plan)**

Affects: [OPS-BACKUP-001](#ops-backup-001), [G-18](#g-18), [LB-31](#lb-31), [DEPS-PACKET-5](#deps-packet-5), [OWNER-IDENTITY-001](#owner-identity-001), [ADR-007-A4](#adr-007-a4), [D3-FILE-BACKFILL](#d3-file-backfill).

**Problem found.** Ops decides Option C: a new migrations-built production project, the 2026-09-11 dump never loaded into a hosted project, the old project never resumed. Product ('restored or rebuilt from the verified 2026-09-11 backup before 2026-12-04'), identity (legacy-credential retirement 'as one action with the production resume') and legal (OPS-BACKUP-001 assumed to be Option B; DEPS-PACKET-5 'inside whatever resume-or-restore session OPS-BACKUP-001 produces') each assume a resume or restore. G-18 says 'there is no carve-out to resume the old production project' while OPS-BACKUP-001 keeps a resume contingency.

**Resolution (governs).** Ops wins: Option C is the one plan. Production (like staging) is a new Supabase project built from the repository migrations replayed to ledger head 20260726140338 and then the queue, quarantine before any schema, no dump data in any hosted project. Identity's legacy-account retirement, DEPS-PACKET-5's ban and account query, and the role-ambiguity query become 'N/A by construction' receipts that apply only if the contingency fires (see the OPS-BACKUP-001 correction); ADR-007-A4's Edge N/A cites the empty inventory of the new projects; the D3-FILE legacy-row count is zero by construction. Reword G-18 so the contingency is the only resume carve-out. If replaying the migrations does not reproduce the applied schema in the local rehearsal, the only permitted alternative is a schema-only extract with ACLs stripped and the ledger rows verified, never data. The missing part (allowlist contents and provisioning defaults) is listed under missing.

#### J-C06

**Supabase and Vercel project calendar; one region, chosen once**

Affects: [G-18](#g-18), [LB-28](#lb-28), [OPS-STAGING-001](#ops-staging-001), [LB-08-SUBPROCESSORS](#lb-08-subprocessors), [LB-08](#lb-08), [DEPS-PACKET-5](#deps-packet-5), [LB-10-D10-4](#lb-10-d10-4), [OPS-BACKUP-001](#ops-backup-001), [LB-31](#lb-31).

**Problem found.** Ops: Supabase Pro organisation and staging project on 11-16, production project on 11-23, production queue 12-05..09, region fixed by 11-14. Legal: staging project 'about 11-20', production 'by 12-01', and DEPS-PACKET-5 `supabase link` on 11-20 (staging) and 12-12 (production, after the quarantine and queue need it). Release-trust D10-4 reasons from the old us-west-2 database. Mandate D3.3 schedules the staging project for the launch-candidate stage (11-28) with 'until then all proof local'. Counsel's draft transfer analysis (11-13) precedes the region choice (11-14), but the final matrix (11-27) follows the production project's creation (11-23) and a Supabase region cannot be changed. The 12-04 restore deadline is moot for the new project, yet the contingency trigger (12-01) leaves three days.

**Resolution (governs).** The ops calendar governs: staging project 11-16, production project 11-23 (created, quarantined, left empty), production queue 12-05..09 after the staging receipts, `supabase link` at the creation of each project. Record G-18 as an owner-delegated amendment of D3.3's literal text (project creation earlier than the stage; stage dates unchanged) in TRUST-R1/PROFILE-R1. One region, chosen once by 11-14 from counsel's draft transfer analysis, default eu-west-2 with Vercel lhr1 (verified: Supabase lists 17 specific regions and none in Africa); if counsel's final matrix rejects it, recreate the still-empty production project and nothing else moves. D10-4's latency premise uses the chosen region. The 12-04 deadline guards only the abandoned old project; the contingency decision point moves to 2026-11-27.

#### J-C07

**Naming dates: country by 2026-10-16, school identity by 2026-10-23**

Affects: [LB-04-FACTS](#lb-04-facts), [LB-08](#lb-08), [LB-07](#lb-07), [OWNER-COMMERCIAL-001](#owner-commercial-001).

**Problem found.** Product's hard stop for naming the school is 2026-10-23 (target 10-12) and it wants counsel engaged 'by about 10-30', but legal sends the counsel RFQ on 10-16, engages by 10-23 and assumes school and country are known by 10-14. A school named on 10-23 leaves six weeks to the 12-04 agreement signature (not 'about seven'), and the term sheet is due to counsel on 10-30 although counsel's draft agreement (11-13) needs the F05/F12 terms at engagement.

**Resolution (governs).** Two facts, two dates: the school's country by Fri 2026-10-16 (counsel RFQ and region analysis) and its full identity (legal name, principal) by Fri 2026-10-23 (engagement letter; LB-07 questionnaire within one working day). The term sheet goes to counsel with the RFQ on 10-16, not 10-30. If the country is not known by 10-16 or counsel is not engaged by 10-24, move the cutover to the first non-school Saturday at least 8 days after the agreement signature (legal's rule); each week of slip moves 12-12 by about a week.

#### J-C08

**RTO and RPO wording in the agreement; paper until PITR is live**

Affects: [OWNER-COMMERCIAL-001](#owner-commercial-001), [OWNER-OPS-001-TARGETS](#owner-ops-001-targets), [LB-06-F20](#lb-06-f20), [LB-08](#lb-08).

**Problem found.** The term sheet tells counsel to write 'recovery time 4 hours and recovery point 24 hours' into the agreement to be signed by 12-04. Ops forbids any RPO/RTO statement 'to the school or in any document' until 7 green nights and a real-artifact restore on the production project exist (earliest about 12-01), and makes the claim depend on four weeks of paper that ends at S3+28, after which no recovery claim is supportable without PITR.

**Resolution (governs).** The agreement states RTO/RPO only as targets that apply from the date the evidence exists and only while the heartbeat is green, a restore receipt is at most 35 days old and the school keeps paper registers and receipt books; it is not signed before the first production restore receipt exists, otherwise the figures are omitted. Decide now: paper is required until PITR is live, and the owner buys PITR at S3+28 (planning about USD 100 per month plus a compute add-on, budgeted) if the school wants to stop paper.

#### J-C09

**Exit return and deletion only through the F12 increment; the AC-008 consequence**

Affects: [LB-06-F12](#lb-06-f12), [OWNER-EXPORT-001](#owner-export-001), [OWNER-FILE-001](#owner-file-001), [ADR-007-A1](#adr-007-a1), [LB-10-D10-4](#lb-10-d10-4), [G-23](#g-23).

**Problem found.** Legal's F12 makes data return a school-administrator export (BP-EXPORT-GENERATE/RETRIEVE-001, BP-FIN-EXPORT-001, optional report cards) plus an operator deletion operation, both enabled by a profile increment 'by 2027-01-09'. Identity's OWNER-EXPORT-001 says exit return 'is not an export row' and 'the agreement promises no self-service export'; OWNER-FILE-001 keeps every BP-FILE row disabled and absent. ADR-007-A1 makes AC-008 (byte capabilities) N/A only while no operation of that class is enabled and voids the N/A the moment one is; D10-4 states the first-school profile enables no byte-capability operation; G-23's bucket eTag check is 'N/A' while files are off.

**Resolution (governs).** F12 governs the mechanism; reword OWNER-EXPORT-001 and OWNER-FILE-001 to 'none at launch; exit return and deletion arrive only through the F12 increment'. The increment is a revision of FIRST_SCHOOL_PORTAL_V1 under the same profile ID with its own LB-06 cells, PROFILE receipt and admission dwell, due by S3+28 (planning 2027-02-08), at the latest 2027-03-01 or before any exit request. Design rule: if export bytes travel through a storage capability or signed URL, the AC-008 suite (plan: 3-5 engineer-days, low confidence), the G-23 eTag check on the production bucket and D10-4's declared byte and time bounds become mandatory first and A1's AC-008 N/A is dropped for that environment; the preferred design returns bounded inline response bodies so the N/A stays valid. Until then the fallback is retain-and-restrict (BP-TENANT-RESTRICT-001) and the agreement promises outcomes, not features.

#### J-C10

**Account lockout: BFF-native only in V1; no provider hook by default**

Affects: [G-25](#g-25), [ADR-007-A1](#adr-007-a1), [LB-10-D10-9](#lb-10-d10-9), [OWNER-IDENTITY-001](#owner-identity-001).

**Problem found.** G-25 configures a Supabase password-verification hook that calls POST /api/v1/internal/auth-hooks/login-attempt at staging creation, 'admitted to the LB-09 catalogue'. The hook is an inbound provider callback authenticated by a shared secret. Today's closed (kind, authentication) allowlist refuses it (release-authority plan, commit 0f862b846), A1 makes AC-009 (provider callbacks) N/A on the premise that the profile enables none, and D10-9 admits only PUBLICATION-scope operations in the baseline. Admitting it voids that N/A and adds the AC-009 suite (plan: 3-8 engineer-days) or an unreviewed pre-principal operation.

**Resolution (governs).** V1 ships the BFF-native lockout only (a failure counts only on a provider 400/401/403, account-keyed, temporary, identity-opaque, never blocks recovery or a valid session). The hook is configured in no environment unless, by the 11-15 checkpoint, LB-09 has admitted it as its own catalogued secret-attested operation with forged, replayed and wrong-project callback evidence and A1's AC-009 N/A is dropped for that environment (then it is priced with the rest). Default: no hook, and the owner countersigns one residual-risk line in the first receipt (direct provider password guessing bypasses the lockout), with these compensating controls: HIBP on, TOTP for privileged accounts, per-identifier BFF throttle, Supabase per-IP limits, Bearer denied at stage two (A7(i)). GET /security/settings reports 'bff' coverage only.

#### J-C11

**Pre-principal ceremonies: a PRE_PRINCIPAL class inside the publication baseline**

Affects: [LB-10-D10-9](#lb-10-d10-9), [ADR-007-A6](#adr-007-a6), [OWNER-IDENTITY-001](#owner-identity-001), [OWNER-INVITE-001](#owner-invite-001), [AUTH-CEREMONY-LIFETIMES](#auth-ceremony-lifetimes), [LB-05](#lb-05), [LB-06-F08](#lb-06-f08).

**Problem found.** Release-trust leaves undecided whether recovery completion, setup completion and invitation preview/accept (pre-principal operations whose effect lands on a tenant grant) can be classed PUBLICATION and sit in the cohort-free baseline ('returns to the owner as A6 or a pre-principal class'). Identity assumes they work: without them no invited staff member can set a password, and a STAGED cohort manifest is never selected for pre-authentication traffic. Product's LB-05 does not name the PUBLICATION set at all, though D10-9 says LB-05 names it.

**Resolution (governs).** Decide now: create a PRE_PRINCIPAL authentication class inside PUBLICATION scope for exactly these operations (recovery request/complete, setup complete, invitation preview/accept) plus sign-in, refresh, revoke and version check, admitted in the cohort-free baseline. Restate the baseline constraint as: no caller-supplied tenant, school, grant or account identifier selects anything; the tenant or grant effect derives only from the server-held single-use token (keyed hash bound to email, tenant, school and grant); responses are opaque; per-identifier plus coarse per-address budgets apply; no list or search. LB-05 names this set at the 10-24 row freeze and LB-06 classifies each operation. A6 (2-4 engineer-days, schema change, AC-004 tests) is the fallback only if the LB-06 reviewer rejects the class; recommend the class first because A6 costs dates.

#### J-C12

**Client-address measurement: a staging-only echo, not the production log**

Affects: [LB-26](#lb-26), [D3-SESSION-FORWARDING](#d3-session-forwarding), [D3-SESSION-NAT-BUDGETS](#d3-session-nat-budgets).

**Problem found.** LB-26 removes the client IP and raw error text from the production request-log line, but D3-SESSION-FORWARDING measures client-address forwarding through the /api rewrite by reading the 'ip field of the backend's request log line' on staging. The measurement cannot be made as decided, and every address-keyed budget depends on its result.

**Resolution (governs).** Production logs omit the client IP as LB-26 decides. The forwarding measurement uses a staging-only echo (an environment-gated route or log field that exists only in the staging projects) that records the observed address and the single Cookie and Origin header for the owner's two networks; it is absent from the production artifact (F-15 absence). Abuse response uses the platform firewall's own source view, not application logs. Until the measurement is recorded no control may depend on the client address (as the ops record already says).

#### J-C13

**One telemetry stance and one provider list for counsel**

Affects: [LB-26](#lb-26), [OPS-ALERTING-001](#ops-alerting-001), [OPS-BACKUP-002](#ops-backup-002), [LB-29](#lb-29), [LB-10-D10-2](#lb-10-d10-2), [LB-08-SUBPROCESSORS](#lb-08-subprocessors), [LB-08-RIGHTS-INCIDENT](#lb-08-rights-incident).

**Problem found.** One telemetry stance is not stated across records. LB-26's allowed signals omit the external probes and heartbeats that ops depends on (Checkly, Pushover). LB-08's subprocessor list omits Cloudflare (registrar, DNS and email routing that forwards privacy@ and security@ mail), AWS (KMS signing, CloudTrail), Checkly and Pushover, and does not say that the weekly encrypted backup copy sits on the owner's Mac and that the operator works from the United States (Central Time). With one-day Vercel logs, no IP and opaque ids only, incident scoping (abort criterion X1, the breach tabletop) has no stated forensic source.

**Resolution (governs).** One stance: allowed outbound signals are Vercel logs and metrics (1 day, no drain), scrubbed backend Sentry (only after the canary test), and probe and heartbeat results from a synthetic identity (no personal data, route templates only); nothing else. Counsel's brief lists every provider on any path (Vercel, Supabase, Resend, GitHub, Sentry, Google while Gmail is the mailbox, Cloudflare, AWS, Checkly, Pushover, the heartbeat service) with what each can see (nothing personal by design for AWS, Checkly, Pushover) and the United States locations (owner's Mac, operator access). Incident scoping relies on database audit facts (authorization denials; session, grant and tenant-lifecycle events with opaque ids) whose retention counsel sets; the breach tabletop must show scoping from those records alone.

#### J-C14

**One MFA rule for every trust-path account**

Affects: [LB-10-D10-2](#lb-10-d10-2), [LB-10-D10-7](#lb-10-d10-7), [OPS-KEYS-001-CUSTODY](#ops-keys-001-custody), [LB-29](#lb-29), [LB-01-COPY](#lb-01-copy).

**Problem found.** D10-2 accepts 'hardware key, or TOTP with sealed recovery codes' on the trust-path accounts (GitHub, Vercel, AWS, Supabase, owner email), and D10-7 treats a takeover of any of them as boot-root-class. OPS-KEYS-001-CUSTODY and LB-29 require hardware key or passkey, add the registrar and the email provider, and omit AWS. The weaker list contradicts the compromise policy. LB-01-COPY also has the passphrase printed from the keychain to a terminal and then says passphrase and ciphertext are 'never together' while the Mac holds both.

**Resolution (governs).** One list, the union: GitHub, Vercel, AWS, Supabase, Cloudflare (registrar, DNS, email routing), Resend, Checkly, the owner's email account and the password manager. Each needs a hardware security key or passkey as a sufficient login factor; TOTP is only an additional recovery factor with sealed codes, never the sole factor. Add two FIDO2 account keys plus spares to the purchase list if missing. LB-01-COPY: read the keychain item in Keychain Access or a plain Terminal outside any agent session, hand-write it, clear scrollback; the second ciphertext copy and the paper never travel or are stored together.

#### J-C15

**Backup contact: named by 2026-11-06, one stop-only credential**

Affects: [LB-10-D10-6](#lb-10-d10-6), [OPS-ALERTING-001](#ops-alerting-001), [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall), [OPS-ROLLBACK-001](#ops-rollback-001).

**Problem found.** D10-6 needs the backup contact named by Fri 2026-11-06 (the addendum receipt, the sixth-token order on 11-09 and the staging boot policy depend on it); OPS-ALERTING-001 and ONCALL say 11-13. OPS-ALERTING-001 and OPS-ROLLBACK-001 say the contact 'holds no credentials' and no Vercel role, while D10-6 gives the contact an optional emergency-suspend token.

**Resolution (governs).** 2026-11-06 governs. The contact may hold exactly one credential, the stop-only emergency-suspend token (no promotion right, no Vercel, GitHub or Supabase role); amend OPS-ALERTING-001, OPS-ROLLBACK-001 and the cutover and readiness texts to say so. If nobody is named by 11-06 the addendum records 'none' and there is no go-live during a planned owner absence.

#### J-C16

**Edge: none deployed; N/A with an empty-inventory receipt**

Affects: [OWNER-ARTIFACT-001](#owner-artifact-001), [LB-31](#lb-31), [ADR-007-A4](#adr-007-a4).

**Problem found.** OWNER-ARTIFACT-001's artifact set includes 'the contained Edge functions as a containment artifact', while LB-31 deploys no Edge function to either new project and A4 records Edge as N/A citing an empty or fully contained inventory.

**Resolution (governs).** Edge is N/A in the artifact manifest, with the receipt being the empty function list of each new project plus a negative probe of the 67 source names. The artifact set lists 'Edge: none deployed'. The 67 source entrypoints stay behind release-contained-serve in source.

#### J-C17

**Staging: S-day, stage-complete, one seed, freezes**

Affects: [LB-31](#lb-31), [OPS-STAGING-001](#ops-staging-001), [LB-10-D10-3](#lb-10-d10-3), [LB-10-D10-7](#lb-10-d10-7), [LB-34-SCANS](#lb-34-scans), [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall), [DEPS-PACKET-6](#deps-packet-6), [LB-06-F07](#lb-06-f07).

**Problem found.** 'Staging 2026-11-28' means two things: ops (LB-31) says the rehearsal is complete by 11-28, while release-trust, legal, LB-34 and the runbook open the stage then (baseline ENABLED 11-28; DAST 11-28..12-04; game day 11-28..12-05; breach tabletop 12-04; 7-day login canary; restore and rollback drills). Three staging seeds are specified (ops: two tenants, two sibling leaves in one; release-trust: three tenants, two staged with two leaves each, one outside; product: both shapes including the production standalone shape). Candidate freezes differ (legal 11-20, ops C-8 12-10), but the Git-connected staging projects redeploy from dev, so any merge after 11-28 voids same-tree evidence.

**Resolution (governs).** S-day = 2026-11-28 (staging baseline ENABLED, cohort STAGED, the stage opens); stage-complete = 2026-12-07 (all receipts, go/no-go that Monday). One seed, a superset: tenants A and B (group root plus two sibling leaves each, both in the staged cohort), tenant S (standalone, root is the leaf, in the cohort: the production shape) and tenant X (outside the cohort). Freezes: features and dependency bumps frozen 2026-11-20; from 11-25 only P0/P1 fixes, each restarting the 7-day canary and the same-tree receipts; the ops C-8 merge freeze 12-10 to T0+24h is unchanged and the D10-8 transitions are the scheduled exceptions inside it.

#### J-C18

**Evidence identity is the git tree hash plus the catalogue digest**

Affects: [LB-34-SCANS](#lb-34-scans), [LB-10-D10-3](#lb-10-d10-3), [LB-10-D10-8](#lb-10-d10-8), [OWNER-ARTIFACT-001](#owner-artifact-001).

**Problem found.** LB-34 binds pass 2 to 'the same exact commit' as the post-merge scans on main and D10-3 selectors bind an exact commit SHA, but staging deploys a dev commit while production deploys the dev-to-main merge commit. The cutover runbook (R3 and 7.2) already says the commits differ and the tree is the identity.

**Resolution (governs).** Evidence identity is the git tree hash plus the catalogue digest; each environment records its own commit. Production receipts require `git rev-parse <staged>^{tree}` to equal `<main merge>^{tree}`, checked before the TRUST activation receipt. LB-34 pass-2 and post-merge-scan receipts are bound to that tree, not to a SHA.

#### J-C19

**DAST must carry the staging bypass and prove coverage**

Affects: [LB-34-SCANS](#lb-34-scans), [OPS-STAGING-001](#ops-staging-001).

**Problem found.** OPS-STAGING-001 puts Vercel Authentication on All Deployments of both staging projects (bypass secret only for the smoke job). LB-34 dispatches ZAP and Nuclei at the staging host with no bypass, so they would scan Vercel's login wall and return green with no coverage, and the authenticated authz/IDOR suite keeps its credentials on a workstation, not in CI.

**Resolution (governs).** The DAST workflows carry the protection-bypass header from the owner-approved, origin-pinned 'staging' GitHub environment, like the smoke job. Every scan receipt must prove coverage (application routes and /api JSON actually exercised, request counts per route class); a scan that only saw the login wall is recorded as NOT RUN. The workstation-run authz/IDOR suite uses the same bypass.

#### J-C20

**One cost figure set for the owner**

Affects: [LB-28](#lb-28), [OWNER-PROVIDER-001](#owner-provider-001), [LB-10-D10-2](#lb-10-d10-2), [G-16](#g-16), [OPS-ALERTING-001](#ops-alerting-001), [LB-29](#lb-29), [OWNER-UX-001-Q1](#owner-ux-001-q1), [OWNER-OPS-001-TARGETS](#owner-ops-001-targets), [LB-06-F20](#lb-06-f20).

**Problem found.** LB-28 states a launch run-rate of 'about 80 USD a month' (Vercel 20, Supabase about 35, alerting about 24). Other records add Resend at about 20 (paid from the first production invitation) and AWS KMS at about 2, a GitHub Actions budget of 40 and a Vercel spend threshold of 40 (with auto-pause off, so it is an alert, not a cap), annual Checkly billing, and a PITR purchase (about 100 plus compute) at S3+28 if paper stops. One-offs are scattered: tokens, phone, domain, Pushover, counsel.

**Resolution (governs).** Tell the owner one figure set (vendor prices to be verified at purchase): fixed run-rate about USD 100 per month (Vercel 20, Supabase 35, Checkly about 24, Resend 20, KMS about 2) plus usage-based GitHub Actions and Vercel overage (alerts at 40 each, not hard caps); one-offs about USD 275-375 for five tokens (55-75 more per extra token or sixth emergency-suspend token), up to 150 for the Android phone, about 5 Pushover, about 11 per year for the domain, Checkly possibly billed annually (about 288 upfront); PITR about 100 per month plus compute from S3+28 if paper stops; counsel fees are unquoted and likely the largest item.

#### J-C21

**Privacy-rights screen cells carved out of PROFILE-R1**

Affects: [LB-06-K11](#lb-06-k11), [LB-08-RIGHTS-INCIDENT](#lb-08-rights-incident), [LB-08](#lb-08), [LB-05](#lb-05).

**Problem found.** Product settles the two BP-PRIVACY-RIGHTS-001 screen cells (AC-008, AC-009) as N/A on the planning branch 'rights requests are handled manually through the school', and legal makes the same assumption conditional on counsel. The sequencing is wrong: PROFILE-R1 (latest 2026-11-06) binds those cells a week before counsel's draft matrix (11-13) and three weeks before the final one (11-27).

**Resolution (governs).** Carve the two cells out of PROFILE-R1 into an addendum receipt signed after counsel's draft matrix (11-13) and before PROFILE-R2 (11-20), or move PROFILE-R1's latest date to 11-16 if the owner prefers one signature. Until then the cells stay PENDING and block activation; the manual-rights branch remains a planning assumption, not a legal conclusion.

#### J-C22

**Login throttle and account lockout defined once**

Affects: [D3-SESSION-NAT-BUDGETS](#d3-session-nat-budgets), [G-25](#g-25), [AUTH-CEREMONY-LIFETIMES](#auth-ceremony-lifetimes), [OPS-KEYS-001](#ops-keys-001).

**Problem found.** Two account-keyed login controls with different numbers: the per-identifier route budget (5 attempts per 15 minutes) and the BFF-native lockout driven by each tenant's max_login_attempts and lockout_duration_minutes. The unauthenticated ceremony routes (recovery request/complete, setup, invitation accept) keep route-literal budgets of 5 per minute per address: identity defers them to the session domain and ops sizes only login.

**Resolution (governs).** Define once: the route budget is stateless throttling that returns 429 and keeps no account state; the lockout is account state from the tenant policy with automatic unlock; the stricter applies and the UI shows one message. Give the ceremony routes the same per-identifier plus coarse per-address configuration, sized by LB-34's invitation-wave test (three waves, up to 60 acceptances behind one NAT). The A05 canary (every 5 minutes, 3 logins per 15 minutes) stays inside the budget.

#### J-C23

**Service-worker wording: only the retirement worker**

Affects: [OWNER-UX-001-Q1](#owner-ux-001-q1), [LB-18](#lb-18).

**Problem found.** OWNER-UX-001 says 'no service worker'; LB-18 ships a self-unregistering worker at the old path for at least the longest session lifetime plus 30 days and tests that 'no service worker registers'. The two statements cannot both be tested as written.

**Resolution (governs).** Reword to: no caching or intercepting service worker; the retirement worker is the single permitted script, caches nothing and unregisters itself. The test is: a fresh profile registers none, and an old-profile registration is removed within one visit.

#### J-C24

**Abort criterion X3: stop the cohort manifest, not a journey**

Affects: [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall), [LB-10-D10-6](#lb-10-d10-6).

**Problem found.** ONCALL adopts abort criteria X1-X10 of OPERATIONAL_READINESS, whose X3 says 'suspend J2'. The envelope suspends whole manifests (there is no per-journey form), and D10-6 replaces journey-level suspension with a pre-admitted read-only fallback manifest.

**Resolution (governs).** X3 action becomes: STAGED to DISABLED on the cohort manifest (emergency-suspend or emergency-disable key), school to paper, then stage the pre-admitted read-only fallback manifest by approver signature if read access is wanted. Amend OPERATIONAL_READINESS section 6.2 and the cutover abort table, and rehearse it in staging (cutover 9.7).

#### J-C25

**Learner batch row: the independent reviewer rules once**

Affects: [LB-06-F01](#lb-06-f01), [LB-05](#lb-05), [PENDING-BOUND-EDITS](#pending-bound-edits), [LB-06-F02](#lb-06-f02).

**Problem found.** Identity amends the F01 batch row so one batch creates or reconciles the learner and then the membership through BP-ENROLMENT-CREATE-001 (the review's draft 'creates no membership') and allows a third batch row (13 cells) if the reviewer splits it. Product's LB-05 counts 54 rows and PENDING-BOUND-EDITS lists exactly two onboarding rows, so the review subject and the rebind list do not reflect the amendment.

**Resolution (governs).** Brief v2 (due 10-13) carries the composite batch outcome or a third row (55 rows, +13 cells) so the independent reviewer rules once; the 10-24 row freeze and the rebind list use that ruling. If the records disagree, PRODUCT_SPEC's atomic-row rule (one independently deniable actor and outcome per row) decides.

### Corrections of unsound decisions

#### J-U01

**Public privacy and terms pages: strip to a placeholder no later than Stage A**

Affects: [LB-08-PUBLIC-TEXT](#lb-08-public-text).

**Problem found.** Leaves the live privacy and terms pages exactly as they are until counsel's interim notice (due 10-30, shipping with the next promotion, about 11-09). Verified in apps/marketing: the pages assert compliance with POPIA, NDPR/NDPA, the Kenya Data Protection Act and the Malabo Convention, name 'BrightPath Education Technologies Ltd' as operator and contracting party (no repository fact shows it exists), cite Kenyan governing law, and list payment processors and retention periods the product does not provide. That is the 'publish as is' option the item itself calls forbidden by BP-TRUTH-AC-001, for about a month.

**Corrected decision (operative).** Keep option A (counsel rewrites), but strip both page bodies to a non-legal 'This page is being updated; contact &lt;listed address&gt;' placeholder in the same marketing PR that pauses the contact form (LB-08-INTERIM), landing no later than Stage A (2026-11-09). This removes claims; it does not draft legal text. If the owner wants it sooner, ship it as a hotfix/\* PR once Actions work (10-15). Counsel's interim notice replaces the placeholder, and the rewritten pages follow the matrix.

#### J-U02

**Old production project: deletion only on an explicit owner line; no resume contingency**

Affects: [OPS-BACKUP-001](#ops-backup-001).

**Problem found.** (1) 'Reply only if the old project holds real school data (silence is recorded as none)' turns silence into consent to delete the old project after 12-19; deletion is irreversible and the paused project costs nothing to keep. (2) The resume contingency (trigger 12-01, three days before the conservative 12-04 deadline) lists guarded backend, QA-admin neutralisation and quarantine but omits Edge-function removal (57 of 68 deployed functions are stale), legacy-credential retirement and the role-ambiguity query, and contradicts G-18's 'no carve-out'. The dump already preserves everything up to 2026-09-11.

**Corrected decision (operative).** Keep Option C. Delete the old project only after (a) both encrypted copies of the 2026-09-11 dump are verified, (b) the new production project has its first real-artifact restore receipt, and (c) the owner signs one explicit line that the old project holds no real school data; silence means keep it paused. Drop the resume contingency. If the owner affirms that real data exists after 2026-09-11, run a separately decided, owner-attended resume with Edge deletion, legacy-account ban, quarantine and the G-22 inventory in one session, decided by 2026-11-27.

#### J-U03

**Single-signer control 2 becomes an admission dwell**

Affects: [LB-10-D10-1](#lb-10-d10-1).

**Problem found.** Control 2 was changed from the packet's mandatory STAGED observation to a 24-hour cooling-off 'before STAGED to ENABLED of any manifest that adds an operation' (also written into ADR-007-A5). The first-school cohort manifest never leaves STAGED (D10-3) and goes DISABLED to STAGED at T0+15 with no dwell, so the control never applies to the only manifest that exposes real data or to later successors such as the F12 increment; only the empty baseline is covered. One of the four compensating controls of a single-signer quorum is therefore vacuous where it matters.

**Corrected decision (operative).** Redefine control 2 (and the A5 text) as a dwell of at least 24 hours between admission (the admission receipt timestamp) and the first selectable transition, for any manifest that adds an operation relative to its predecessor: DISABLED to STAGED for cohort manifests, STAGED to ENABLED for baselines. Same-set re-binds to a new commit stay exempt (still attested, receipted and noticed). Schedule it: admit the baseline by 12-09 for the 12-10 STAGED step and the cohort manifest by 12-11 for T0+15 on 12-12; plan the F12 increment's day the same way.

## Open gaps

No inventory ID is undecided (116 of 116 have a decision). The gaps below are things the decisions themselves require and no record decides.

These are gaps, not decisions: no decider decided them, and the judge's wording is a proposal with planning values. A lane or the owner has to close each.

### J-G1

**Provisioning defaults and reference data for the new production project**

Provisioning defaults and reference data for the new production project. BP-TENANT-PROVISION-001, LB-19 and the reviewed reference-data allowlist must set explicitly: country_code and currency (schema default 'KES'), max_students and max_staff to the profile limits 1,500 and 150 (schema defaults 100 and 20; the quota fallback fails closed at the tenant's cap, so learner 101 or staff 21 would be refused), max_schools 1, and the plan_catalog row(s) the entitlement resolver needs (empty plan data denies every plan-gated feature). No tenant_subscription row exists until BP-SAAS-ACTIVATE-001 creates it with the end date: SubscriptionGuard reads tenant_subscription (absent means 402) and never consults tenants.subscription_status (default 'active'). The activated smoke must create the 101st learner and the 21st staff account. Verified in code on feature/launch-integration.

### J-G2

**Retention of copies outside GitHub**

Retention of copies outside GitHub. Legal's deletion-versus-backup arithmetic assumes OPS-BACKUP-002 fixes it, but it fixes none: the weekly encrypted copy on the owner's Mac has no age-out, nor do the monthly rehearsal restores, the 2026-09-11 dump (488 tenants and 70 profiles of unconfirmed real or test origin) and the paused old project. Planning values for counsel to confirm or replace: keep 8 weekly copies; destroy each rehearsal restore the day after its receipt; destroy both dump copies after cutover verification (target 2026-12-19) unless the owner or counsel records a reason to keep them. The deletion period promised to the school must exceed the longest age-out or include purging these copies.

### J-G3

**Backup credential**

Backup credential. The nightly workflow holds a production database URL in GitHub and no record says which database role it uses. Specify a dedicated read-only role (reads public and auth including RLS-protected rows, no write, no DDL, never the postgres or service_role password) stored as an environment-scoped secret usable only by the backup workflow on main and rotated on the 90-day cycle; INV-SEC-029 forbids production values for the e2e probes, so this is a named exception.

### J-G4

**MFA profile naming**

MFA profile naming. SECURITY_SPEC 1.6 requires the profile to name the provider configuration and version in addition to factor types, recovery ceremony, assurance mapping, support owner and evidence. LB-06-F08 names all but the provider configuration; record the Supabase Auth MFA settings (TOTP enrol and verify on; phone, WebAuthn and email OTP off; factor limit) and the date and version read, in the profile text and the staging evidence.

### J-G5

**Environment-name inventory**

Environment-name inventory. Cutover sections 11.2 and 11.3 (the R7 absence check) predate these decisions and the auth-ceremonies branch: add BFF_CEREMONIES_ENABLED and its values, TRANSACTIONAL_MAIL_PROVIDER and TRANSACTIONAL_MAIL_FROM (the runbook still says MAIL_FROM), the Supabase SMTP settings, the staging bypass secret and AUTH_HOOK_SECRET (only if the hook is admitted), and confirm VITE_ANALYTICS_ENDPOINT, VITE_SENTRY_DSN and VITE_POSTHOG_KEY are absent.

## Inventory notes

Provenance and crosswalk from the inventory pass: scope, items not itemized and why, the LB-06 crosswalk, facts that changed since the packets, and the coupling rules.

Method and scope: read-only. 116 items (product 30, identity-data 18, release-trust 18, ops-infra 33, legal-security 17); kinds: decidable 69, needs-owner-act 31, needs-owner-fact 10, needs-payment 6. Read in full: origin/feature/release-profile-review (queue, 19 packets, LB-06-REVIEW-DECISIONS, FIRST_SCHOOL_PORTAL_V1, subset review brief and result with K-01..K-15 and F-01..F-20), release-authority (LB-10, ADR-007 amendments, plan), ops-readiness (OPS-\*, cutover, staging, backup, readiness, branching), D3-SESSION and D3-FILE DELIVERY_PLAN checkpoints, auth-ceremonies and portal-release-discovery commits, launch-integration, the census (bn4tt34bm.txt and census_owner-gates.json G-01..G-69), OWNER_ACTIONS and OWNER_PENDING_MIGRATIONS. Sources not in git use the private paths given in each item.

Deps packets 1-6 are NOT in the git tree of origin/feature/deps-security (git grep for Packet finds nothing relevant; its commit bodies 07022c1a9 and fc2a88417 only cite them). Their final rewritten text is in ~/.claude/projects/-Users-milto-Projects-BrightPath/146244c5-0b98-4220-bcf7-b37be033900f/workflows/wf_2ff9c894-552.json at result.lanes\[2\].fixed.owner_decisions_needed\[0..5\]; the options are inlined in the DEPS-PACKET items.

Not itemized, with reason: LB-01 (done under D7; only the residual copy and passphrase custody is LB-01-COPY); LB-02 (decided D6); G-03 (settled D5); G-12 detector quota, G-13 GIT-AUTHORITY and G-14 R1 (later by-design graph gates, not launch gates); G-69 (superseded); native items G-29..G-36, OWNER-NATIVE-SECURITY-001, OWNER-NATIVE-DISTRIBUTION-001 and the native part of OWNER-STAFFING-001 (D3.6; its portal part - security, accessibility, release and on-call capacity - is settled for portal-only by OWNER-OPS-001-ONCALL plus the OPS-ALERTING-001 backup contact); OWNER-PILOT-001 (superseded) and OWNER-BLUEPRINT-SCOPE-001 (global gate for GA only, D6); G-27, G-66 and G-68 are consequences of OWNER-IDENTITY-001 A, OWNER-PROVIDER-001 A and OWNER-UX-001 A (English only) and are folded into those items. Engineering lanes with no separate owner decision beyond the listed packets: LB-09, LB-11, LB-12, LB-15 to LB-17, LB-19 to LB-25, LB-30, LB-32, LB-33.

Crosswalk: LB-06 K-01 = OWNER-DOC-001-Q1/Q2 + LB-06-F02; K-02 = OWNER-DOC-001-Q4 + LB-06-F02; K-03 = F01; K-04..K-09 = F04..F09; K-10 = F03 (with F-18); K-11 = LB-06-K11; K-12 = LB-26 + LB-08-INTERIM; K-13 = F12, F13, F15, F16, F20 and LB-10-ACCEPT (F-14); K-14 = LB-06-K14; K-15 = PENDING-BOUND-EDITS. The review result has F-01..F-20, not F-01..F-18; F-14 and F-18 are folded. Folded sub-items (ids appear in the parent title): OPS-STAGING-001-DATA, OPS-BACKUP-002-KEY, OPS-ALERTING-001-CONTACT, LB-29-HSTS, DEPS-PACKET-1-CLAUSE-ORDER, DEPS-PACKET-6C, LB-26-LOG-FIELDS, D3-FILE-SCANNER, D3-FILE-MSG-ROLES, OWNER-OPS-001-ABORT, G-05, G-11, LB-08-AI; also G-17 into OPS-BACKUP-001, G-19..G-22 into LB-31, G-24 into OPS-KEYS-001-CUSTODY, G-37 and OWNER-RELEASE-TRUST-001 into LB-10-ACCEPT, G-02 into G-01, G-67 into LB-29. Queue rows: LB-04=1, LB-08=2, OWNER-DOC-001=4, OWNER-IDENTITY-001=5, OWNER-COMMERCIAL-001=6, LB-28=7, LB-29=8, OWNER-PROVIDER-001=9, OWNER-INVITE-001=10, OWNER-GRANT-001=11, LB-07=12, OWNER-FILE-001=13, OWNER-API-001=14, LB-26=15, OWNER-UX-001=16, OWNER-EXPORT-001=17, OWNER-OPS-001=18, OWNER-ARTIFACT-001=19; LB-10 is row 3.

Facts that changed since the packets: all five Supabase projects are paused (production not resumed; resume and quarantine are one action); LB-01 is complete and a restore rehearsal passed, but the dashboard banner deadline is unread (plan for 2026-12-04); the one active production QA admin cannot be rotated without that resume; GitHub Actions billing status is unverified and recurring (census: jobs ran 2026-10-01..07; ops pack: 66 of 92 failed runs never started); the backup failure itself is a database/pooler error, not billing; the queue says do not take rows 4 and 13 through the fast path.

Coupling rules: LB-06-K14 first (no receipt binds the record before it); LB-06-F01 and LB-06-F09 are one decision in two places and conflict with OWNER-FILE-001 option A as drafted; OWNER-DOC-001 q2/q4 and LB-06-F02 must agree; under LB-10-D10-9 (a) every LB-10 receipt is due before staging on 2026-11-28 (D10-5 and D10-8 move earlier) and ADR-007-A6 is the same choice as D10-9 (b); OPS-ROLLBACK-001 implements D10-6 option 3 and OPS-KEYS-001 covers G-24; deciding any ADR-007 amendment now supersedes mandate D3.5; INV-SEC-029 is claimed by both deps-security and portal-release-discovery and must be renumbered in the G-08 transaction; the planned 503 window starts at the first carrier merge to main (LB-35), so LB-08-INTERIM, OPS-ROLLBACK-001 and CUTOVER-VERCEL-FACTS precede it; mutual depends_on links mark decisions to answer together or amendments (F01/F09, F01/FILE, F02/Q4, F05/COMMERCIAL, F08/IDENTITY and INVITE, F17/ARTIFACT, A6/D10-9). Dates: LB-01-COPY by 2026-10-10 21:17 CDT; D10-1..4 and D10-9 by about 2026-11-01; ADR-007 checkpoint 2026-11-15; OPS-BACKUP-001 banner read before about 2026-11-14 and recovery before 2026-12-04; staging about 2026-11-28; production cutover about 2026-12-12. No secret or password was read or recorded.

## Recorder notes

These are the recorder's observations, not decisions. Each flags something the decisions or the judge left open.

- **RN-1, GitHub Actions budget: stop usage or alerts only.** G-16 sets a USD 40 monthly Actions budget with 'stop usage on', which halts hosted CI when it is reached. J-C20 describes the usage-based items as 'alerts at 40 each, not hard caps'. This record keeps G-16 as decided; if the owner prefers alerts only for Actions, G-16 has to be amended.
- **RN-2, Invalidating the committed QA credential under Option C.** DEPS-PACKET-5 says the secret-scan baseline records the hit as invalidated only after the ban is executed. Under Option C the ban is an 'N/A by construction' receipt that runs only if the contingency fires, so the decision text names no invalidating event. Until one is decided, treat the credential as burned and the old project as paused and never resumed.
- **RN-3, Owner dates the judge moved but did not pin to a day.** The judge requires PROFILE-R1 on a day other than the day of TRUST-R1 (2026-10-30) with latest 2026-11-06; the checklist suggests Tue 2026-11-03, which has no other owner act. The judge's staging chain still lists 'key ceremony 10-30', while its owner-load advice moves the key ceremony, the backup key and the domain into the window 2026-10-23..28; the checklist uses the window (by 2026-10-28).
- **RN-4, Dates that fall on a weekend.** 2026-10-10 (Sat, the LB-01-COPY deadline), 2026-10-11 (Sun, Dependabot), 2026-10-24 (Sat, row freeze), 2026-11-14 (Sat, region choice; counsel's draft analysis is due Fri 2026-11-13), 2026-11-15 (Sun, ADR-007 checkpoint, flagged by the judge) and 2026-12-05 (Sat, production secrets).
- **RN-5, Prices and platform facts are not re-verified here.** Vendor prices, plan limits and platform behaviour quoted in the decisions were read by the deciders on 2026-10-09 or taken from the packets. The recorder did not re-verify them. Verify at purchase.
- **RN-6, The queue's LB-10 packet link.** OWNER_DECISION_QUEUE.md row 3 links to LB-10-RELEASE-TRUST.md, which lives on branch feature/release-authority and is not in this branch's folder.
- **RN-7, Which receipt carries the delegate-granted authorizations.** The judge says the first receipt should countersign the delegate-granted authorizations (global assumption 1) and that the G-18 amendment of D3.3 is recorded in TRUST-R1 and PROFILE-R1 (J-C06). LB-06-ACCOUNT-STATUS says its acceptance is carried by the PROFILE receipt that approves the LB-06 subset. The checklist puts the authorizations and the G-25 residual-risk line in TRUST-R1 (the first receipt by date) and the ACCOUNT-STATUS line in PROFILE-R1.

## Global assumptions

The judge's consolidated list. The deciders' own domain-level lists are in the JSON under `domain_assumptions`; where they differ from this list or from a judge resolution, this list and the resolutions govern.

1. Authority: every decision is a delegate decision under D7 and enables nothing; it becomes the owner's only through owner-authored Verified signed commits (PROFILE-R1/R2, TRUST-R1/R2, the backup-contact addendum). The first receipt should also countersign the delegate-granted authorizations that no packet recommended or that amend an owner rule: G-04 (agents may open draft PRs, the one decision where the delegate authorizes agents), the LB-14 outside-graph fallback, DEPS-PACKET-1's ordering exception to the CLAUDE.md clause-before-fix rule, the G-18 amendment of D3.3's literal text, no third-party penetration test for V1, and the LB-06-ACCOUNT-STATUS residual risk.
2. Independence: every 'independent' review or assessment (the K14 second record, the ADR-007 edit review, LB-34) is a separate AI session, a different model where available, plus the owner's signature; no human independent reviewer exists and the receipts must say so. This judgment shares the parent session and cannot serve as the K14 record.
3. Cohort: one standalone, staff-only, English-medium, fee-charging day school (root organization is the leaf) in one African country, about 300-800 learners and at most 60 staff (profile limits 1,500 and 150), portal only, online only, no files, exports, guardians, learners, AI, SMS, push or payment providers. The school is unnamed until the owner supplies the country by 2026-10-16 and the full identity by 2026-10-23; no legal conclusion is drawn about its jurisdiction.
4. Calendar vocabulary, to be used consistently: S-day 2026-11-28 (staging opens); stage-complete and go/no-go 2026-12-07; T0 2026-12-12 (technical cutover: baseline ENABLED, cohort STAGED, entitlement activated); S3 = first qualifying teaching day on or after 12-14 (planning 2027-01-11); observation S3 to S3+28 (planning about 2027-02-08); agreement end 2027-04-30; entitlement expiry and Q-A sunset 2027-06-30; data return and deletion within 60 days of the agreement end (counsel may change).
5. Data plane: new migrations-built Supabase projects for staging and production; the old BrightpathDB (goyccjlekcczyyjipcqx) stays paused, is never resumed and is not deleted without the owner's explicit line; the encrypted 2026-09-11 dump is an archive and local rehearsal corpus only; staging is synthetic only; no real learner or staff data in any environment, staging included, before counsel's matrix, the signed agreement, at least 7 green encrypted backup nights and a real-artifact restore receipt.
6. Region: one Supabase region chosen once by 2026-11-14 (default eu-west-2 with Vercel lhr1; Supabase lists no African region, verified on its regions page); staging mirrors production; counsel can override before any project holds real data.
7. Release-trust model: Q-A (1-of-1 owner) with build attestation, an admission-to-first-selectable dwell, append-only receipts with out-of-band notice to two recipients on different providers, and a sunset on 2027-06-30; boot-root T1/T2, approver T3, emergency-disable T4, spare T5 unregistered; an AWS KMS attester per environment trusted only through GitHub OIDC (AWS KMS Ed25519 since Nov 2025 and YubiKey 5.7 PIV Ed25519 were verified); no agent holds, drives or signs with any key; the baseline is cohort-free ENABLED, the first-school cohort stays STAGED, and the ADR text changes only at TRUST-R2.
8. Telemetry: operational signals only; no client IP in production logs; opaque tenant and user ids inside the platform's 1-day retention; probe and heartbeat results from a synthetic identity; portal Sentry, PostHog and analytics off; the web-vitals reporter is already silent unless VITE_ANALYTICS_ENDPOINT is set (verified); no log drains.
9. Mail: all first-release mail is sent synchronously by the single backend mail operation through Resend from mail.&lt;domain&gt;; the envelope admits no queue jobs and the drain route cannot be enabled (cutover gap D-2), so nothing may rely on a queued email.
10. Custody classes: release-signing keys on hardware tokens only; the attester in KMS; BFF session keys and platform secrets in Vercel Sensitive variables (regenerable); ENCRYPTION_KEY, the backup private key and the LB-01 passphrase in the password manager plus a sealed offline copy in a second location; hardware key or passkey on every trust-path account; no secret in chat, git or an agent session.
11. Evidence identity is the git tree hash plus the catalogue digest, not a commit SHA; staging and production record their own commits.
12. Spend and providers: Vercel Pro, Supabase Pro (staging and production), AWS KMS, Cloudflare Registrar and email routing, Resend (paid from the first production invitation), Checkly plus Pushover, GitHub Actions with a USD 40 budget available from 2026-10-15. Prices come from the decision records and vendor pages read on 2026-10-09 and must be verified at purchase. If hosted CI lapses, admissions stop and the dates move.
13. Owner capacity: one human in US Central Time with a school in Africa (about UTC+3 assumed), so school hours fall in the owner's night; only SEV1 rings the phone; support between T0 and S3 is best effort. Owner acts cluster on 10-10..10-16 and on 10-30.
14. Recommended tightening, not required by any clause and not treated as unsound: extend TOTP MFA to the finance approver (fee publication, reversals, corrections) and to any grade approver or exam officer, a handful of accounts; the identity record already lists widening as a reversal trigger.
15. No decision in these records is a legal conclusion. Every numeric legal period (retention, notification, deletion, data return) is counsel's; the figures in the records are planning values.

## Date impact

The judge's statement of what the decisions do to the D3 dates, split at its own headings.

- **Do first.** Do first (sub-48 h, the owner is pausing tonight): LB-01-COPY by Sat 2026-10-10 21:17 CDT (second encrypted copy, sealed paper passphrase, hash check); the same day disable the failing plaintext backup workflow and do the DEPS-PACKET-5 personal-reuse check; Sun 10-11 close the four Dependabot PRs. After 10-10 the Mac folder is the only copy.
- **Verdict versus D3.** No decision moves a D3 date by itself, but together they make both dates strictly conditional and leave zero float.
- **Staging 2026-11-28.** STAGING 2026-11-28 holds only if: GitHub Actions is fixed by 10-15; TRUST-R1 is signed by 10-30 and the backup-contact addendum by 11-06 (tokens ordered 10-14, acceptance test 10-23, key ceremony 10-30, AWS KMS and OIDC 11-06); signed window T1 runs 11-04..06 and Stage A lands 11-09; the import is merged by 11-13; TRUST-R2 is signed by 11-16, T2 runs 11-18..21 (latest 11-24), the main-to-dev reconcile and the lock-opening change reach dev, and the staging baseline goes STAGED 11-25. That chain has no slack and is the primary 11-28 risk.
- **Engineering.** The plan's NEXT range (25-42 engineer-days, assuming A1, A2, A4) now also carries A7(i) (2-3 days), the F-15 build-time exclusion of roughly 1,700 operations from controllers, OpenAPI and clients (unpriced), the D10-1 out-of-band notice sender (unpriced; no sender means no manifest is admitted), the fallback manifest, the BFF MFA ceremony with principal-scoped enforcement, BFF lockout, per-identifier throttles, hashed invitation tokens, the onboarding rows and the PRE_PRINCIPAL class. LANE-RELEASE prices these by 10-30; the 11-15 checkpoint (a Sunday; hold it Fri 11-13 or Mon 11-16) then moves staging day for day if they do not fit, and never weakens a gate.
- **Cutover 2026-12-12.** CUTOVER 2026-12-12 is staging plus 14 days with no float (7-day canary to 12-05, pass 2 to 12-04, game day to 12-05 with receipt 12-07, production queue 12-05..09, change freeze from 12-10): any tree change after about 12-01 breaks it, so hold a go/no-go on Mon 2026-12-07. The agreement must be signed by 12-04, which needs the school's country by 10-16 and counsel engaged by 10-23; each week of slip moves the cutover about a week.
- **Database rebuild before 12-04.** Met in substance, because the new production project is created and quarantined empty on 11-23 and the old project is abandoned; the 12-04 deadline now guards only the old project, the contingency decision moves to 11-27, and the queue (12-05..09) follows the staging receipts.
- **LB-10 receipts before staging.** TRUST-R1 10-30, addendum 11-06, TRUST-R2 11-16, activation receipts 11-25, all before 11-28 (AC-012).
- **First real school use.** FIRST REAL SCHOOL USE moves from T0+1 school day to S3 (planning 2027-01-11, about four weeks after cutover): observation ends about 2027-02-08, F12 exit operations are due at S3+28 (latest 2027-03-01) instead of 2027-01-09, and the Q-A sunset moves from 2027-03-31 to 2027-06-30.
- **Can slip without weakening a control.** CAN SLIP WITHOUT WEAKENING ANY CONTROL, to protect the dates: the Supabase auth hook, the fallback manifest, and the F12 operations past S3+28 (but before any exit request).
- **Owner load.** More than a dozen acts on 10-10..10-16 and eight or more on Fri 10-30 (TRUST-R1, PROFILE-R1 target, key ceremony, backup key, domain, import merge, marketing PR, MFA checks); move the domain, backup key and key ceremony to 10-23..28 and sign PROFILE-R1 (latest 11-06) on a different day from TRUST-R1.

### Cost figures (J-C20)

Tell the owner one figure set (vendor prices to be verified at purchase): fixed run-rate about USD 100 per month (Vercel 20, Supabase 35, Checkly about 24, Resend 20, KMS about 2) plus usage-based GitHub Actions and Vercel overage (alerts at 40 each, not hard caps); one-offs about USD 275-375 for five tokens (55-75 more per extra token or sixth emergency-suspend token), up to 150 for the Android phone, about 5 Pushover, about 11 per year for the domain, Checkly possibly billed annually (about 288 upfront); PITR about 100 per month plus compute from S3+28 if paper stops; counsel fees are unquoted and likely the largest item.

## Owner actions (only physical, payment, legal or fact items)

Ordered by date, using the dates after the judge's corrections. PHYSICAL includes dashboard, account, hardware and merge acts that only the owner's own login or hands can do; LEGAL includes counsel, the agreement and the owner's signed receipts. Nothing here has been done. Details are in the entries named at the end of each line.

- [ ] **Sat 2026-10-10, before 21:17 CDT** [PHYSICAL] TIME-CRITICAL. Put a second copy of the encrypted 2026-09-11 dump (.gpg) on a drive kept in another building and check its SHA-256; hand-write the passphrase on sealed paper kept apart from the drive (read it in Keychain Access or a plain Terminal outside any agent session); prove the paper by decrypting a copy. After this time the Mac folder is the only copy. ([LB-01-COPY](#lb-01-copy))
- [ ] **Sat 2026-10-10** [PHYSICAL] Disable the failing plaintext 'Database Backup' workflow (artifacts are kept). ([OPS-BACKUP-001](#ops-backup-001))
- [ ] **Sat 2026-10-10** [FACT] If the committed browser-QA password, or its pattern, is used on any other account, change it there. Never paste it anywhere. ([DEPS-PACKET-5](#deps-packet-5))
- [ ] **Sun 2026-10-11** [PHYSICAL] Comment '@dependabot close' on PRs #270, #272, #273 and #274, before Dependabot's Monday run. ([DEPENDABOT](#dependabot))
- [ ] **from Mon 2026-10-12, twice a week** [PHYSICAL] Approve Graph Engineering plans in batches (about 15 minutes, at most 10 plans; plans touching auth, authz, RLS, money, release authority or governance one at a time; the LB-14 plan by 2026-10-20). Merge reviewed draft PRs to dev when their required checks are green (agents open drafts only). ([G-01](#g-01), [LB-14](#lb-14), [G-04](#g-04))
- [ ] **Wed 2026-10-14** [PAYMENT] Order five YubiKey 5C NFC (firmware 5.7.4 or later) from Yubico direct, about USD 55-75 each (verify at checkout). ([LB-10-D10-2](#lb-10-d10-2))
- [ ] **Wed 2026-10-14** [PHYSICAL] Start the independent LB-06 review: one new Claude Code conversation (not --resume) on a clean checkout, from brief v2 (ready by 2026-10-13). Record due 2026-10-20; reconciliation by 2026-10-23. ([LB-06-K14](#lb-06-k14))
- [ ] **Thu 2026-10-15** [PAYMENT] GitHub Actions: confirm usage, set a USD 40 monthly budget (stop usage on; alerts at 50, 75, 90 percent), check the card, disable the five non-required workflows; check usage every Monday. ([G-16](#g-16))
- [ ] **Thu 2026-10-15** [PHYSICAL] Finish PR #267 once Actions work: close and reopen it, wait for the executor's success, mark ready, merge with a merge commit. ([G-10](#g-10))
- [ ] **Fri 2026-10-16** [FACT] Give the lane the school's country (its full identity follows on 2026-10-23). ([LB-04-FACTS](#lb-04-facts))
- [ ] **Fri 2026-10-16** [LEGAL] Send the counsel RFQ to up to three firms in the school's country (LB-08 packet, draft profile, this decision, the OWNER-COMMERCIAL-001 term sheet); say whether the entity named on the public privacy page exists. ([LB-08](#lb-08), [OWNER-COMMERCIAL-001](#owner-commercial-001), [LB-08-PUBLIC-TEXT](#lb-08-public-text))
- [ ] **Fri 2026-10-16** [PAYMENT] Upgrade the Vercel team to Pro (about USD 20 a month), set spend management (USD 40; alerts at 50, 75, 100 percent; auto-pause off), send a Billing screenshot, and pause the backend project. ([LB-28](#lb-28), [OPS-ROLLBACK-001](#ops-rollback-001))
- [ ] **Fri 2026-10-16** [FACT] Read the settings of the three Vercel projects (portal Root Directory, Production Branch, system environment variables, Deployment Protection, Preview-variable names but not values) and send them as text; set Deployment Protection to Standard or stronger on all three (about 10 minutes). ([CUTOVER-VERCEL-FACTS](#cutover-vercel-facts))
- [ ] **Fri 2026-10-16** [PHYSICAL] Ruleset edit S1: add the three Code Quality Gates contexts (about 5 minutes). ([G-07](#g-07))
- [ ] **Fri 2026-10-23** [FACT] Give the lane the school's full identity: legal name and principal. This is the hard stop for the 2026-12-12 cutover. ([LB-04-FACTS](#lb-04-facts))
- [ ] **Fri 2026-10-23 (latest Sat 2026-10-24)** [LEGAL] Sign one counsel engagement letter and record 'Engaging &lt;firm&gt; in &lt;country&gt; on &lt;date&gt;'. ([LB-08](#lb-08))
- [ ] **Fri 2026-10-23** [PHYSICAL] Run the YubiKey acceptance test that LANE-RELEASE supplies; return any token that fails. ([LB-10-D10-2](#lb-10-d10-2))
- [ ] **Mon 2026-10-26** [FACT] Send the LB-07 questionnaire to the principal (within one working day of the identity) and ask the school to name its policy contact. ([LB-07](#lb-07))
- [ ] **by Wed 2026-10-28 (window 2026-10-23..28; deadline 2026-10-30)** [PHYSICAL] Key ceremony: generate the signing keys on-token, record serials and public keys, place token T2 at the separate location. Backup key: generate the pair, set BACKUP_GPG_PUBLIC_KEY, keep the private key in two places and decrypt a test file from each. ([LB-10-D10-2](#lb-10-d10-2), [OPS-BACKUP-002](#ops-backup-002))
- [ ] **by Wed 2026-10-28 (window 2026-10-23..28; deadline 2026-10-30)** [PAYMENT] Register the .com at Cloudflare Registrar (about USD 11 a year; registrar lock, DNSSEC, hardware-key or passkey login) and reply 'Domain: &lt;name&gt;.com, registrar Cloudflare; Option A'. ([LB-29](#lb-29))
- [ ] **Fri 2026-10-30** [LEGAL] Sign TRUST-R1 (one signed commit; about one page). In it, countersign the delegate-granted authorizations (G-04 draft PRs; the LB-14 outside-graph fallback; the DEPS-PACKET-1 clause-order exception; the G-18 amendment of D3.3; no third-party penetration test for V1) and the G-25 residual-risk line (direct provider password guessing bypasses the lockout). ([LB-10-ACCEPT](#lb-10-accept), [G-04](#g-04), [LB-14](#lb-14), [DEPS-PACKET-1](#deps-packet-1), [G-18](#g-18), [LB-34-SCANS](#lb-34-scans), [G-25](#g-25))
- [ ] **Fri 2026-10-30** [PHYSICAL] Merge the import PR (merge commit) when its checks are green and the composition summary matches (20-30 minutes). Merge the marketing PR that pauses the contact form and strips the privacy and terms bodies to a placeholder; it must precede the promotion that carries the guard. ([G-09](#g-09), [LB-08-INTERIM](#lb-08-interim), [LB-08-PUBLIC-TEXT](#lb-08-public-text))
- [ ] **Fri 2026-10-30** [FACT] From the school: term and holiday dates for 2026-12-01 to 2027-04-30, time zone, currency, staff and learner counts, support hours. S3 is computed from the calendar. ([LB-04-FACTS](#lb-04-facts), [LB-06-F13](#lb-06-f13))
- [ ] **Fri 2026-10-30** [PHYSICAL] Confirm hardware-key or passkey login (TOTP only as a recovery factor) on GitHub, Vercel, Supabase, Cloudflare, your email account and the password manager; do the same for AWS, Resend and Checkly as each account is created. Buy two FIDO2 account keys plus spares if missing. ([LB-10-D10-7](#lb-10-d10-7), [OPS-KEYS-001-CUSTODY](#ops-keys-001-custody), [LB-29](#lb-29))
- [ ] **Mon 2026-11-02** [PHYSICAL] Ruleset session (about 25 minutes): S2 (add 'PR specification contract' with the PR-spec App as its source once the executor has posted success on a real PR; remove the two scan contexts) and create BRANCH_GOVERNANCE_TOKEN (fine-grained PAT, environment secret in 'branch-governance', main-only, 90-day expiry, reminder on day 75). Everything for T1 is frozen today. ([G-06](#g-06), [G-07](#g-07))
- [ ] **any day except 2026-10-30, latest Fri 2026-11-06 (suggested Tue 2026-11-03)** [LEGAL] Sign PROFILE-R1 (about an hour) after the second review is reconciled, with the LB-06-ACCOUNT-STATUS countersignature; it excludes the two privacy-rights cells, and its N/A groups take effect only once TRUST-R2 has landed. ([LB-05](#lb-05), [LB-06-K11](#lb-06-k11), [LB-06-F03](#lb-06-f03), [LB-06-ACCOUNT-STATUS](#lb-06-account-status))
- [ ] **Wed 2026-11-04 to Fri 2026-11-06** [PHYSICAL] Signed window T1 (owner attended, at most 3,600 s): planning issue as the pinned maintainer, two GitHub-signed commits, the unedited seven-line comment, the tool without --apply and then with the live-write interlock, and the same-day reconcile PR. Merge the ordinary deps-security PR before Stage A when it is open. ([G-08](#g-08), [DEPS-PACKET-1](#deps-packet-1))
- [ ] **Fri 2026-11-06** [FACT] Name the backup contact (name, phone, consent to be called, RUNBOOKS/README.md handed over) or sign the one-line addendum recording 'none'. If named, order the sixth YubiKey by 2026-11-09. ([LB-10-D10-6](#lb-10-d10-6), [OPS-ALERTING-001](#ops-alerting-001))
- [ ] **Fri 2026-11-06** [PHYSICAL] AWS: create a dedicated account (hardware-key MFA, no access keys), the two KMS keys and the GitHub OIDC roles to LANE-RELEASE's spec; pass the AWS half of the acceptance test. ([LB-10-D10-2](#lb-10-d10-2))
- [ ] **Fri 2026-11-06** [PAYMENT] Buy one new entry-level Android phone (2-3 GB RAM class, up to about USD 150), keep it dedicated and unmodified, and send its model name (provisional if the country was unknown on 2026-10-30). ([OWNER-UX-001-Q1](#owner-ux-001-q1))
- [ ] **Fri 2026-11-06** [FACT] From the school: its written assessment and grading policy and academic calendar, or confirmation that none exists (then grades are deferred and the eight grade rows leave the profile). ([LB-07-ACADEMIC](#lb-07-academic))
- [ ] **Mon 2026-11-09 (latest 2026-11-27)** [PHYSICAL] Stage A (about 90 minutes): merge the dev-to-main promotion (merge commit); watch the three Vercel deployments; delete the pre-guard production builds and previews listed in OPS-ROLLBACK-001; unpause the backend just before the merge; record the rollback floor; screenshot the Instant Rollback list; merge the reconcile PR. ([LB-35](#lb-35), [OPS-ROLLBACK-001](#ops-rollback-001), [LB-13](#lb-13))
- [ ] **Fri 2026-11-13** [FACT] From the school: written attendance rules (or a one-page description of its register practice); fee schedule, accepted payment methods and the roles that prepare, approve and reverse; school hours; how many staff sign in in the first ten minutes and whether they share one public address. ([LB-07-ATTENDANCE](#lb-07-attendance), [LB-07-FINANCE](#lb-07-finance), [OPS-ALERTING-001](#ops-alerting-001), [D3-SESSION-NAT-BUDGETS](#d3-session-nat-budgets))
- [ ] **Fri 2026-11-13** [FACT] Read the restore deadline in the paused production project's dashboard banner and send a screenshot (do not click Restore). ([OPS-BACKUP-001](#ops-backup-001))
- [ ] **Fri 2026-11-13** [LEGAL] Confirm in writing that you will be reachable by phone in school hours (your time zone) from S3 to the end of the observation window; agree the on-call wording with counsel. ([OWNER-OPS-001-ONCALL](#owner-ops-001-oncall))
- [ ] **by Sat 2026-11-14 (counsel's draft transfer analysis is due Fri 2026-11-13)** [FACT] Choose the one Supabase region from counsel's draft transfer analysis (default eu-west-2 with Vercel lhr1) and give the exact region string to the lane. ([LB-28](#lb-28), [LB-08-SUBPROCESSORS](#lb-08-subprocessors))
- [ ] **by Mon 2026-11-16** [LEGAL] Sign TRUST-R2 (ADR-007 to Accepted) after the independent review of the ADR edit, which finishes by 2026-11-13. ([LB-10-ACCEPT](#lb-10-accept))
- [ ] **Mon 2026-11-16** [PAYMENT] Supabase (about half a day): create the Pro organisation (payment card, spend cap on) and the STAGING project in the chosen region; apply the quarantine before any schema; link; enable leaked-password protection and keep a screenshot. ([LB-28](#lb-28), [LB-31](#lb-31), [G-18](#g-18), [G-26](#g-26), [DEPS-PACKET-5](#deps-packet-5))
- [ ] **Mon 2026-11-16** [PHYSICAL] Create the two staging Vercel projects (dev as Production Branch), the GitHub environment 'staging' (three secrets, two origin variables, owner as required reviewer) and the bypass secret (about 45 minutes). Create the backup heartbeat monitor and set BACKUP_HEARTBEAT_URL. Open free-tier Checkly and Pushover accounts and run the capability test. ([OPS-STAGING-001](#ops-staging-001), [OPS-BACKUP-002](#ops-backup-002), [OPS-ALERTING-001](#ops-alerting-001))
- [ ] **Wed 2026-11-18** [PHYSICAL] Resend: create the account, add the sending subdomain and its SPF, DKIM and DMARC records until it shows Verified, and create sending-only keys (staging, production) held only in the matching Vercel project. Dispatch the full scan set on the dev candidate (or ask the agent lane). ([OWNER-PROVIDER-001](#owner-provider-001), [LB-34-SCANS](#lb-34-scans))
- [ ] **Wed 2026-11-18 to Sat 2026-11-21 (hard latest Tue 2026-11-24)** [PHYSICAL] Signed window T2 (owner attended, at most 3,600 s) and the same-day reconcile PR; main is then reconciled to dev before the 2026-11-25 transition. ([G-08](#g-08), [DEPS-PACKET-1](#deps-packet-1))
- [ ] **Fri 2026-11-20** [LEGAL] Sign the addendum receipt for the two privacy-rights cells (after counsel's draft matrix of 2026-11-13), then PROFILE-R2 once the governed rebind has landed. ([LB-06-K11](#lb-06-k11), [PENDING-BOUND-EDITS](#pending-bound-edits))
- [ ] **Fri 2026-11-20** [PHYSICAL] Set DAST_TARGET_URL and DAST_ALLOWED_HOSTS to the staging host. ([LB-34-SCANS](#lb-34-scans))
- [ ] **Mon 2026-11-23** [PAYMENT] Create the PRODUCTION Supabase project (same region), quarantined and left empty; link; enable leaked-password protection (latest 2026-12-04, before any user exists); re-enable the backup workflow once DATABASE_URL points at it and install the weekly pull job. Upgrade alerting to the paid tier if the capability test passed (Checkly about USD 24 a month, Pushover about USD 5 once). ([LB-28](#lb-28), [OPS-BACKUP-001](#ops-backup-001), [OPS-BACKUP-002](#ops-backup-002), [OPS-ALERTING-001](#ops-alerting-001), [G-26](#g-26), [DEPS-PACKET-5](#deps-packet-5))
- [ ] **by Tue 2026-11-24** [PHYSICAL] Staging secrets: generate and paste the session keys and ENCRYPTION_KEY, record fingerprints, keep ENCRYPTION_KEY in two places, enter the five session-lifetime variables. Run the two-network forwarding measurement on the staging echo (window 2026-11-17..24). ([OPS-KEYS-001-CUSTODY](#ops-keys-001-custody), [OPS-KEYS-001](#ops-keys-001), [D3-SESSION-FORWARDING](#d3-session-forwarding))
- [ ] **Wed 2026-11-25** [LEGAL] Sign the staging baseline activation receipt (DISABLED to STAGED, labelled 'rehearsal') and the approver signature. ([LB-10-D10-8](#lb-10-d10-8))
- [ ] **Fri 2026-11-27** [FACT] Run the Storage eTag check on the staging bucket with a disposable object and send the printed lines (about 10 minutes). Only if the old production project holds real school data created after 2026-09-11, say so (silence keeps it paused). ([G-23](#g-23), [OPS-BACKUP-001](#ops-backup-001))
- [ ] **Sat 2026-11-28 (S-day)** [LEGAL] Sign the staging baseline ENABLED receipt (rehearsal). At the first staging sign-in, enrol your operator account with two TOTP factors on two devices and confirm your Supabase dashboard account has a registered backup factor. ([LB-10-D10-8](#lb-10-d10-8), [LB-06-F08](#lb-06-f08))
- [ ] **Fri 2026-12-04** [LEGAL] Sign the agreement with the school, after counsel's final matrix (2026-11-27) and before any real data; name the school's rights and incident contact in it. ([OWNER-COMMERCIAL-001](#owner-commercial-001), [LB-08](#lb-08), [LB-08-RIGHTS-INCIDENT](#lb-08-rights-incident))
- [ ] **Fri 2026-12-04** [PHYSICAL] Run the breach tabletop on staging (about 90 minutes) and file the staging scan receipts. ([LB-08-RIGHTS-INCIDENT](#lb-08-rights-incident), [LB-34-SCANS](#lb-34-scans))
- [ ] **by Sat 2026-12-05** [PHYSICAL] Production secrets: generate and paste the production session keys and ENCRYPTION_KEY (different values), record fingerprints, keep ENCRYPTION_KEY in two places and put the 90-day rotation date in the calendar. ([OPS-KEYS-001-CUSTODY](#ops-keys-001-custody))
- [ ] **Sat 2026-12-05 to Wed 2026-12-09** [PHYSICAL] Production maintenance window (about half a day, after the staging receipts exist): apply the reviewed migration queue to the production project. ([LB-31](#lb-31))
- [ ] **Mon 2026-12-07** [LEGAL] Go/no-go. Sign the compromise game-day receipt (staging keys). ([LB-10-D10-7](#lb-10-d10-7))
- [ ] **Mon 2026-12-07** [PAYMENT] Before the first production invitation, upgrade Resend to the entry paid plan (about USD 20 a month). ([OWNER-PROVIDER-001](#owner-provider-001))
- [ ] **Thu 2026-12-10** [LEGAL] Sign the production baseline STAGED activation receipt (the baseline is admitted by 2026-12-09). ([LB-10-D10-8](#lb-10-d10-8))
- [ ] **Sat 2026-12-12 (T0)** [LEGAL] Sign the production baseline ENABLED receipt and the first-school cohort STAGED receipt (T0+15 min; the cohort manifest is admitted at least 24 hours earlier, by 2026-12-11); activate the entitlement as operator. ([LB-10-D10-8](#lb-10-d10-8), [OWNER-COMMERCIAL-001](#owner-commercial-001))
- [ ] **from Sat 2026-12-19** [PHYSICAL] Only once the new production project is verified, a real-artifact restore receipt exists and both dump copies are verified: sign one explicit line that the old production project holds no real school data, then delete it. Silence keeps it paused. ([OPS-BACKUP-001](#ops-backup-001))
- [ ] **S3 (planning Mon 2027-01-11)** [PHYSICAL] Roster onboarding on the morning of S3 (or the last non-teaching day) with the owner present; solo on-call and the 28-day observation start. ([LB-06-F13](#lb-06-f13), [LB-06-F01](#lb-06-f01), [OWNER-OPS-001-ONCALL](#owner-ops-001-oncall))
- [ ] **S3+28 (planning Mon 2027-02-08)** [PAYMENT] Buy PITR (about USD 100 a month plus a compute add-on) if the school wants to stop paper registers; hold the exit review. ([OWNER-OPS-001-TARGETS](#owner-ops-001-targets))
- [ ] **about 2027-03-08 and about 2027-06-03** [LEGAL] Sign the two successor-manifest activation receipts. ([LB-10-D10-8](#lb-10-d10-8))
- [ ] **Fri 2027-04-30 (agreement end)** [PHYSICAL] Restrict the tenant as operator (BP-TENANT-RESTRICT-001), lifting the restriction for data return. The entitlement expiry and the Q-A sunset are 2027-06-30. ([LB-06-F05](#lb-06-f05), [LB-10-D10-1](#lb-10-d10-1))
