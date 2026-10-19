# FIRST_SCHOOL_PORTAL_V1 — subset review result (census LB-06)

> **Review record, not approval.** This record proposes dispositions for the subset named in the
> [review brief](FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md). It settles no applicability cell in the register,
> edits neither `PRODUCT_SPEC.md` nor the register (both are content-bound), approves nothing, enables
> nothing and creates no decision receipt. The profile stays an unapproved draft. The owner approves or
> rejects it under [OWNER-DOC-001](../owner-decisions/OWNER-DOC-001.md); the governed edit comes after that.
> **Independence is limited:** the preparer's commits and this record carry one `Claude-Session` trailer
> (section 7). Resolve K-14 before any receipt binds this file's digest.

| Field | Value |
| --- | --- |
| Date | 2026-10-07 |
| Reviewer | semantic reviewer: a Claude Code workflow subagent with fresh context (model `claude-sonnet-5-5`), lane LANE-SUBSET-REVIEW, branch `feature/release-profile-review`. A different lane from the preparer (lane LANE-PROFILE: the ten commits `1741a818d` to `91176a963` of `origin/feature/release-profile`, listed in section 7) |
| Independence | **Limited.** A different lane and a fresh subagent context, but the same parent session: all ten preparer commits and this record's first commit `11651214e` carry the identical `Claude-Session` trailer (preparer `Claude Opus 5.5`, this record `Claude Sonnet 5.5`). Not yet an independent review in the sense of brief lines 6 and 36-37 and `PRODUCT_SPEC.md` lines 1773-1776; resolve K-14 first (section 7) |
| Base | `91176a963` (`origin/feature/release-profile`); the brief's digests were taken at carrier `e75af030d` |
| Register SHA-256 | `9c2aaefe6aea6df6b2abf9ed3d1a1f0b2614907fef591b866090445149d5f35e` (equals the brief's) |
| PRODUCT_SPEC.md SHA-256 | `c9c430cdbc8f678051d47d51f740d38650213de0cd684e0aaedaa8e7bc978665` (equals the brief's) |
| Draft profile SHA-256 | `44ff67b6052f056ad9b160efc992383554912b79c7911347ba78057ef88cb2b2` |
| Review brief SHA-256 | `2ace0216d9d0686fa0677e8b1217d33d47ef699dab5cc053c05a26c777f23199` |
| Blueprint manifest | `BLUEPRINT_RECONCILIATION.json` SHA-256 `ad03dd1605f5728e09f008de323dd6c28c876473e768dbdec8a853c170edf1d4`, manifest_id `5f3b4e531634754ced0dfced623237e9e201b5b453caa726196c0c1e9a6ebfe6`, status `COMPLETE`, `independent_review` `null`; `BLUEPRINT.md` SHA-256 `35d49fcefff07ce7baad2f8d6529c1039f8eb5e4de185d3cce3cf940c6b66d97` (matches the manifest); 26 trace chapters `docs/architecture/bp-trace/*.md`, concatenated SHA-256 `cc1c038ab7a346522926b97b777192529e21ec4d0f0782eeb1df5d754549a588` |
| Machine record | [`FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json`](FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT.json), SHA-256 `711918dbb776719db3e2e8578c4e48429e1f71568aa7af6b24b032e000603178` |
| Subject reviewed | the **wide reading** (list A, 46 rows, plus control groups C1 to C4, 27 controls), with narrow, wide, wide-with-C5 and conditional list B rows marked on every record so either owner answer to OWNER-DOC-001 q4 is covered |

## 1. Result in one page

- **Independence is limited (K-14).** The ten preparer commits and this record share one `Claude-Session` trailer, so reviewer and preparer have one parent session (verified in git, section 7). The brief asks for a different session; this record is a different lane and a fresh subagent context. Recommended before any receipt binds this file's digest: a second reviewer in a separate session, or the owner's explicit written acceptance of the shared session.
- **Row verdicts (Q7).** 46 rows: **10 ACCEPT, 35 ACCEPT_WITH_CHANGES, 1 REJECT**. The one REJECT is `BP-ENROLMENT-CREATE-001`, and only until finding F-01 is resolved: as submitted the profile has no way to put an existing learner into a school.
- **The 288 cells of the wide subject** (APPLICABLE / NOT_APPLICABLE / BLOCKED): list A 65 / 7 / 0, C1 113 / 45 / 2, C2 0 / 0 / 16, C3 8 / 8 / 0, C4 0 / 24 / 0; wide total **186 / 84 / 18**; narrow (list A only) **65 / 7 / 0**; with C5 (only if list B enables files or exports) 202 / 91 / 18. The six recommended list B rows add 10 cells (9 / 1 / 0). Every NOT_APPLICABLE is a proposal that needs a receipt nobody can issue yet (section 4.1); the 84 in the wide subject, the 15 disputed inherited C4 cells, the 7 conditional C5 cells and the 1 conditional list B cell (107 cells in all) collapse into 10 receipt groups (section 4.7).
- **Inherited APPLIES cells.** List A: 523 of 526 confirmed; 3 disputed (AC-005 on rows 25, 26, 30, which were written for an offline native journey): their value stays APPLIES but the evidence basis is re-scoped to the online-only boundary. Controls: the 15 inherited cells of the three native controls are disputed to N/A with them; the rest are confirmed (section 4.6).
- **Acceptance IDs (Q1).** Of the 263 attached to list A rows, 137 fit, 94 fit in part (a clause has no subject in this profile), 31 have no subject in the row or the profile, and 1 is a process directive; 31 of the 125 non-fits carry offline or native clauses and 14 rows are affected, and those exclusions are conditional on LB-18 evidence (the portal still ships a generic offline queue, F-03). Of the 141 control attachments, 101 fit, 30 fit in part, 10 do not fit. Whether the 125 block approval or only the 31 without a subject depends on how BP-DONE-AC-001 reads 'partial' (F-03).
- **Sources (Q6).** All 217 Blueprint-derived acceptance IDs of the 46 rows resolve to 146 candidates and 160 spans whose digests equal the `BLUEPRINT.md` bytes; the manifest's `independent_review` is `null` and nothing is terminalized.
- **Reading (Q8).** Wide: it is the plan's default and avoids rework at activation. The narrow reading is arguable (D6's literal wording is 'every requirement row its release profile enables', and the profile calls the controls 'referenced, never enabled') but needs a governed clarification of `PRODUCT_SPEC.md` lines 721 and 1857 (F-02). Two full-scope controls that list A acceptance IDs name are outside the 216-cell wide subject (F-02).
- **Blocking approval (9 items, section 2.1):** onboarding existing learners (F-01); reading and receipt form (F-02); acceptance IDs the profile cannot satisfy (F-03); manual settlement without reversal (F-04); the entitlement's end (F-05); fee publication (F-06); topology wording (F-07); MFA gating (F-08, only if MFA is enabled); operator audit search (F-09). **Blocking activation or needing a clarification, not approval** (section 2.2): 11 further items, among them ADR-007 evidence (F-14) and the 'absent, not denied' build rule (F-15).
- **What stays disabled meanwhile:** everything. The profile is not approved, no row is enabled, no register or specification file is touched.

## 2. Blocking items

### 2.1 Decide before the owner can approve the subset

| ID | Finding | Kind | Decision needed | Recommended |
| --- | --- | --- | --- | --- |
| F-01 | Onboarding the first school's existing learners has no prerequisite or row | GAP | Approve a new atomic onboarding requirement and a prerequisite definition for BP-ENROLMENT-CREATE-001, or choose the minimal path (name one approved enrolment authority inside ENROLMENT-CREATE and map a batch operation to it). Also name the batch actor: a school administrator (recommended) or the platform operator, which needs BP-SUPPORT-EXCEPTIONAL-ACCESS-001 from F-09. | Two new atomic rows, drafted below, plus a one-line prerequisite definition on BP-ENROLMENT-CREATE-001 and a qualification of AC 0470-R04. Single-record entry and the bounded batch are different outcomes (the batch has per-item effects and partial and restart semantics; spec section 7: one independently deniable actor/outcome per row), and keeping them out of ENROLMENT-CREATE preserves its admissions invariant for every later profile. Make a school administrator the actor of both: an operator-run batch (OWNER-FILE-001 option A as drafted) writes tenant content that the platform operator has no routine access to (PRODUCT_SPEC.md:227, profile section 2), which conflicts with F-09's recommendation to leave BP-SUPPORT-EXCEPTIONAL-ACCESS-001 disabled. |
| F-02 | The subset reading (OWNER-DOC-001 q4) and the N/A receipt form (q2) gate every proposal in this record | DECISION | Answer q4 (reading) and q2 (receipt form). | q4: Option W (wide). q2: an owner-signed commit or PR approval recording the exact digests, one receipt per RG-* group in section 4.7 (reason, approver, evidence, re-open condition). |
| F-03 | Many acceptance IDs attached to list A rows cannot be satisfied or do not belong in this profile | FIT | Authorize the case-exclusion list (JSON `ac_fit`) as the profile's N/A receipts, make the offline and native exclusions conditional on LB-18 evidence and the RG-C6 conditions, and authorize the MISFIT removals as governed spec edits; state the reading of 'partial' in BP-DONE-AC-001. | Authorize; the owner reads the per-row notes in the JSON, not 263 ACs. Record the reading with q4: under the strict reading the 125 IDs block approval, under the looser one the 31 MISFIT removals do. |
| F-04 | Manual settlement without reversal strands a mis-recorded or dishonoured payment | GAP | Move BP-PAYMENT-REVERSAL-001 into list A, or state in the agreement that only cash is accepted and that FIN-CORRECTION is the reversal mechanism (a spec clarification). | Move it into list A (2 acceptance IDs, 1 PENDING cell; pre-disposed in section 4.5). |
| F-05 | The entitlement's end is ungoverned: SubscriptionGuard answers 402 and list A has no lifecycle row | CONTRADICTION | State in the profile and agreement that the entitlement runs to a date after observation plus data return and that the operator ends it by BP-TENANT-RESTRICT-001, or enable BP-SAAS-SUSPEND-001 (and CANCEL). | State the end date (no row added). Re-open if the term is shorter than observation plus exit. |
| F-06 | Invoices need an 'approved fee version' but the approving (publish) transition is not enabled | GAP | Amend BP-FEE-ITEM-001 to include a separately authorized draft-to-published transition, or enable the two fee-policy rows. | Amend FEE-ITEM-001 (no new row) and keep separation of duties through two capabilities (LB-07). |
| F-07 | Topology wording: 'group root plus one leaf' versus ADR-006's standalone root-is-leaf | CONTRADICTION | Name one shape in LB-04 and in the row text. | Standalone (root is the leaf): fewer rows to isolate, and ADR-006 already defines it; keep the group-of-one shape for a later network profile. |
| F-08 | TOTP MFA recommendation: stale spec stop-condition and an unstated dependency | CONTRADICTION | OWNER-IDENTITY-001: enable MFA (adds 2 rows, 3 cells; pre-disposed in 4.5) or set MFA off for the tenant in writing; fix the stale bullet in the governed edit. | As the packet: enable for operator and administrators; name the factor details in the profile. |
| F-09 | The platform operator's incident search of a tenant's audit facts is the disabled exceptional-support operation | CONTRADICTION | Scope the operator's audit search to platform control-plane facts, or enable BP-SUPPORT-EXCEPTIONAL-ACCESS-001. Decide together with the batch actor in F-01: control-plane scoping and an operator-run onboarding batch cannot both stand. | Scope to control-plane facts for V1 (provisioning, restriction, activation, session operations); school administrators search their own school's facts. With it, a school administrator runs the onboarding batch (F-01). |

### 2.2 Decide before activation, or clarify

| ID | Severity | Finding | Decision / action |
| --- | --- | --- | --- |
| F-11 | S2 (activation) | BP-SESSION-REVOKE-001 'selected sessions and device registrations' without a session list | Confirm the scope. |
| F-12 | S2 (activation) | Exit: data return and deletion have no enabled product operation | Choose: enable TENANT-DELETE and an export row; or a catalogued, audited operator exit operation; or keep the data and restrict the tenant at exit. |
| F-13 | S2 (activation) | A school-year or term boundary inside the observation window needs promotion, repeat or re-enrolment | Confirm the school's calendar against the cutover date and window (LB-04/LB-07). |
| F-14 | S2 (activation) | Release-control evidence cannot exist until ADR-007 is accepted | LB-10. |
| F-15 | S2 (activation) | Profile says 'absent or denied'; BP-RELEASE-AC-001 and ADR-007 require 'absent' for globally unreleased operations | Correct the profile wording and tell LB-09/LB-12 that build-time exclusion, not runtime denial, is the requirement. |
| F-16 | S2 (activation) | The attendance-in-the-portal exception rests on the PWA row that the profile switches off | Record the exception in the profile text. |
| F-18 | S2 (activation) | Control prerequisites carry acceptance IDs that do not fit this profile | As F-03. |
| F-20 | S2 (activation) | The profile says the server holds every acknowledged commit; OWNER-OPS-001 sets a 24-hour recovery point | Reword the profile: acknowledged commits are durable in the primary database; after a database loss the recovery point is the last daily backup (24 hours), covered by the school's paper registers for the first weeks. |
| F-10 | S3 (clarity) | BP-TENANT-RESTRICT-001 names only entering restriction | State 'restrict and lift' in the row outcome. |
| F-17 | S3 (clarity) | 'Marketing outside the product operation set' versus ADR-007's catalogue | Reword the packet. |
| F-19 | S3 (clarity) | 'Payer' and receipts: wording the profile cannot back | State the wording. |

### 2.3 Detail

#### F-01 — Onboarding the first school's existing learners has no prerequisite or row

*S1; blocks approval; gap.*

No atomic row creates a learner record outside the admissions chain (profile section 9). I searched all 173 pilot-template rows and all 614 full-scope rows: none creates, imports or reconciles a learner roster. 'Authorized prerequisite' is defined nowhere: PRODUCT_SPEC.md:988 uses it in the row text, and the ACs attached to BP-ENROLMENT-CREATE-001 (0051-R01 'from an accepted offer', 0204-R01 'changed offer', 0470-R04 'require the separate human decision, offer and capacity/acceptance transitions') presuppose the disabled admissions chain. An existing roster record is therefore not an authorized prerequisite under the current text. The Blueprint span behind 0204 (BP-SPAN-0334, BLUEPRINT.md lines 1725-1730) does say 'an accepted offer or other approved enrolment authority', and that the transaction 'creates or reconciles the learner': the extension point exists, but no such authority has been named, approved or specified, and bulk import (hundreds of records, per-item effects) is a different outcome (and, under OWNER-FILE-001 option A as drafted, a different actor). The nearest existing row, BP-TRANSFER-EXTERNAL-IN-001 (list C), admits a record from an external school and does not fit a school's own roster.

Evidence: docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md section 9; PRODUCT_SPEC.md:988 (singular, in the row text); PRODUCT_SPEC.md:12424 and PRODUCT_DEVELOPMENT_PLAN.md:1836 (plural, BP-CAND-0204 scenario copies, neither defines it); register AC ids BP-BLUEPRINT-0051-R01-AC-001, -0204-R01-AC-001, -0470-R04-AC-001; BLUEPRINT.md lines 1725-1730 (BP-SPAN-0334); OWNER-FILE-001 options A/B/C; PRODUCT_SPEC.md:227 and profile section 2 (the operator has no routine access to tenant content).

Decision: Approve a new atomic onboarding requirement and a prerequisite definition for BP-ENROLMENT-CREATE-001, or choose the minimal path (name one approved enrolment authority inside ENROLMENT-CREATE and map a batch operation to it). Also name the batch actor: a school administrator (recommended) or the platform operator, which needs BP-SUPPORT-EXCEPTIONAL-ACCESS-001 from F-09. Recommended: Two new atomic rows, drafted below, plus a one-line prerequisite definition on BP-ENROLMENT-CREATE-001 and a qualification of AC 0470-R04. Single-record entry and the bounded batch are different outcomes (the batch has per-item effects and partial and restart semantics; spec section 7: one independently deniable actor/outcome per row), and keeping them out of ENROLMENT-CREATE preserves its admissions invariant for every later profile. Make a school administrator the actor of both: an operator-run batch (OWNER-FILE-001 option A as drafted) writes tenant content that the platform operator has no routine access to (PRODUCT_SPEC.md:227, profile section 2), which conflicts with F-09's recommendation to leave BP-SUPPORT-EXCEPTIONAL-ACCESS-001 disabled.

Same gap: three siblings of the same gap: mid-term class change or a mistaken enrolment inside one school and period (no supported path unless the prerequisite is 'an existing learner record whose status permits a membership in the period'); opening balances and prior-period arrears (no row; state 'out of scope, paper' or add one); prior-period grades and attendance (same).

Proposed row drafts (names, wording and applicability are the owner's; the spec edit comes only after approval):

- `BP-LEARNER-ONBOARD-001 (name is the owner's)`: *Create or reconcile one learner record for an existing learner of the named school from an authorized school-supplied roster entry, with duplicate-identity handling and minimum data, creating no membership, guardian, payer, invoice, login or notification.* Acceptance sketch: duplicate or conflicting identity, wrong school, malformed or over-collected fields (protected traits, photo, health, family finance, national ID), concurrent and replayed entry and lost response yield one learner record or a typed refusal; no sibling effect occurs; every record carries provenance and an audit fact. Expected applicability: AC-001..004, 005, 006 (dates of birth, if collected), 007, 008, 009, 010..013 APPLIES; actor: school administrator.
- `BP-LEARNER-ONBOARD-BATCH-001 (name is the owner's)`: *Run one bounded, catalogued, resumable batch of the single-record outcome from a validated roster, with a declared maximum item count (profile limit 1,500) and one effect node per learner.* Acceptance sketch: a partial batch, a restart, a duplicate entry inside the batch and a lost response yield exactly one record per item, a visible per-item outcome list and no item outside the declared set; file handling follows OWNER-FILE-001 (none under option A). Expected applicability: AC-001..007, 010..013 APPLIES; AC-008/009 APPLIES when the batch has a screen (a school-administrator batch does) and N/A with a receipt when it has none; actor: school administrator (recommended) or the platform operator under BP-SUPPORT-EXCEPTIONAL-ACCESS-001 (conflict with F-09).
- `BP-ENROLMENT-CREATE-001`: define 'authorized prerequisite' as 'an accepted offer, or a learner record created by the onboarding rows whose status permits a membership in the period', and qualify AC 0470-R04 so that a direct path is permitted only from those prerequisites.

Cost: 2 new rows to review (13 cells each, 26 in all), LB-08 data-minimization input, LB-22 evidence; blocks every downstream journey (rosters, grades, invoices). This review's recommendations conflict if both are taken as written: OWNER-FILE-001 option A has the operator run the onboarding batch, which writes learner records into the tenant, while F-09 scopes the operator to control-plane facts and leaves BP-SUPPORT-EXCEPTIONAL-ACCESS-001 disabled. Path 1 (recommended): a school administrator runs the batch through a portal screen (typed or pasted entry needs no file; a CSV upload is OWNER-FILE-001 option C), a variant of options A and B that the packet does not list: 2 rows, 26 cells, the batch row's AC-008 and AC-009 apply, F-09 stays at 0 rows. Path 2: keep option A with the operator as actor and also enable BP-SUPPORT-EXCEPTIONAL-ACCESS-001: 3 rows, 39 cells (that row has 13 cells, 12 PENDING in the full-scope register), plus extending its wording, which covers cross-tenant reads and export, to an elevated write. Until decided: no learner can enter the system, so attendance, grades and invoices have no subjects; the profile cannot be approved.

#### F-02 — The subset reading (OWNER-DOC-001 q4) and the N/A receipt form (q2) gate every proposal in this record

*S1; blocks approval; decision.*

Q8: wide is the plan's default, follows PRODUCT_SPEC.md as written and avoids rework at activation; narrow needs a governed clarification of PRODUCT_SPEC.md lines 721 and 1857. The case for narrow starts with D6 itself: the controlled release requires an owner-approved disposition of 'every requirement row its release profile enables' and 'rows the profile does not enable stay disabled and unclaimed', and the draft profile (section 3) calls the controls 'referenced, never enabled', so read literally the subject is the enabled rows and the controls are outside it. It is reinforced by PRODUCT_SPEC.md section 10 (lines 1692-1698): a manifest 'references their approved evidence digests from each dependent atomic requirement', so a control's applicability cells are arguably not 'links' of the dependent chain. The case for wide: line 721 says a control prerequisite 'must be satisfied by dependent rows'; line 1768 says any PENDING cell 'blocks the affected requirement'; BP-DONE-AC-001 (lines 1857-1859) keeps out of the release claim any requirement with a 'PENDING ... owner-gated' link; the register gives each control the same 13 cells as a row and leaves them PENDING; DELIVERY_PLAN.md's R0 exit evidence already names the controls 'unless the owner adopts the narrow subset reading'; and under narrow every list A chain carries 216 PENDING control cells, so the conflict returns at activation. Narrow therefore needs a governed clarification of lines 721 and 1857 that the text does not contain today. Two full-scope control prerequisites that list A acceptance IDs name are outside the 216-cell wide subject, because the subject is the 27 PILOT_TEMPLATE_UNAPPROVED controls the brief names: BP-BLUEPRINT-0381-BFF-001 (same-origin BFF routing, PRODUCT_SPEC.md:2436, named by SESSION-CREATE, SESSION-REFRESH and SESSION-REVOKE) and BP-LEGACY-CREDENTIAL-RETIREMENT-001 (PRODUCT_SPEC.md:6924, named by IDENTITY-PASSWORD). Each has 13 cells, 12 PENDING, in the full-scope register. By the wide reading's own rationale (line 721) they would also have to be satisfied by their dependent rows, so the owner either accepts the disposition in section 4.8 (their obligations are carried by the dependent rows' own ACs and ADR-005, and the profile should cite the BFF control) or brings both into the subject. Separately, the receipt form matters: cell values must be APPLIES, PENDING or N/A:<decision-receipt-ref> (lines 711-715, BP-GLOBAL-AC-013). No approved receipt exists, and the owner cannot issue one under OWNER-DOC-001 q2 until the receipt form is decided and the profile approved, so every NOT_APPLICABLE below is a proposal that stays PENDING in the register until its receipt exists.

Evidence: PRODUCT_SPEC.md:711-715, 721, 1768-1769, 1857-1859; owner mandate D6 (OWNER_MANDATE_DECISIONS_2026-10-07.md); FIRST_SCHOOL_PORTAL_V1.md section 3 (controls 'referenced, never enabled'); PRODUCT_SPEC.md:1692-1698 (section 10); DELIVERY_PLAN.md R0 row; OWNER-DOC-001 q2, q4; PRODUCT_SPEC.md:2436 and 6924 (the two full-scope controls).

Decision: Answer q4 (reading) and q2 (receipt form). Recommended: q4: Option W (wide). q2: an owner-signed commit or PR approval recording the exact digests, one receipt per RG-* group in section 4.7 (reason, approver, evidence, re-open condition).

Cost: Wide adds 216 control cells to the subject (23 more only if list B enables files or exports); this review proposes values for all of them. Bringing the two full-scope controls in would add 24 PENDING cells (12 each), for which no values are proposed here. Until decided: N/A cells stay PENDING; the profile stays unapproved.

#### F-03 — Many acceptance IDs attached to list A rows cannot be satisfied or do not belong in this profile

*S1; blocks approval; fit.*

Counts are in section 4.3 (computed from the JSON). The pattern is systematic: the register fans each Blueprint scenario out to every requirement it names, and the scenarios were written for the full platform (offline native capture, guardians, payment providers, tertiary courses, HR). The spec has a mechanism for the exclusions: BP-PLATFORM-AC-003 ('an inapplicable case has a specific reviewed N/A decision receipt containing its reason, approver and evidence') and BP-RELEASE-AC-002 ('an inapplicable case has a reviewed reason and approver'); the case exclusions are therefore receipts, not spec edits, except for the MISFIT acceptance IDs, which belong to no row of this profile and should leave it in the governed edit. How much of this blocks approval depends on one reading of BP-DONE-AC-001 (PRODUCT_SPEC.md lines 1857-1859), which keeps out of the release claim any requirement with a 'missing, duplicate, PENDING, stale, partial, contradicted, owner-gated or non-replayable link'. Strict reading: an acceptance ID with a clause that has no subject in this profile is a 'partial' link until that exclusion has a receipt, so all 125 non-fits (94 PARTIAL and 31 MISFIT) of the 263 list A acceptance IDs block approval. Looser reading: 'partial' describes a link in the evidence chain whose proof of a clause that applies is incomplete, not an acceptance clause that has no subject in this profile; then only the 31 MISFIT IDs must change in a governed edit before approval, and the 94 PARTIAL exclusions become evidence-stage receipts, needed before journey evidence is accepted. The blocker is therefore 31 to 125 list A acceptance IDs (10 to 40 of the 141 control attachments, F-18), and the owner chooses the reading with the subset reading (OWNER-DOC-001 q4). The offline and native exclusions are conditional, not unconditional: the portal still ships a generic offline mutation queue and a stale service worker that must be disabled and purged before activation (profile section 6, census LB-18). At the base commit useGradeEntry.handleSaveDraft and MarkAttendance queue saves through useOfflineSync, queue-manager.ts stores request headers for replay, and background-sync.ts (queueGradeSync, no non-test caller found) saves grades locally and registers 'grades-sync'. Clauses such as 0185-R01 ('no queued draft may publish a grade'), 0317-R01/R02/R03 ('offline controls cannot moderate, publish, correct or withdraw') and 0123-R01 ('never replay a possibly consumed token through raw fallback HTTP') therefore have a live subject until LB-18 is evidenced. Each such exclusion carries exclusion_conditional_on and reopen_if in the JSON, and the safety-relevant ones (0185-R01, 0317-R01, 0317-R02, 0317-R03, 0154-R01, 0104-R01, 0104-R02, 0123-R01) stay in their rows as explicit absence tests (absence_test) instead of being removed.

Evidence: PRODUCT_SPEC.md:106-108 (BP-PLATFORM-AC-003), 640-644 (BP-RELEASE-AC-002), 1857-1859; docs/architecture/bp-trace/*.md (trace collections state 'all must hold for their part'); apps/portal/src/hooks/useGradeEntry/useGradeEntry.ts (handleSaveDraft queues through useOfflineSync); apps/portal/src/pages/MarkAttendance.tsx (queues through useOfflineSync); apps/portal/src/lib/offline/queue-manager.ts (addRequest stores request headers); apps/portal/src/lib/offline/background-sync.ts (queueGradeSync registers 'grades-sync'); FIRST_SCHOOL_PORTAL_V1.md section 6; launch census LB-18.

Decision: Authorize the case-exclusion list (JSON `ac_fit`) as the profile's N/A receipts, make the offline and native exclusions conditional on LB-18 evidence and the RG-C6 conditions, and authorize the MISFIT removals as governed spec edits; state the reading of 'partial' in BP-DONE-AC-001. Recommended: Authorize; the owner reads the per-row notes in the JSON, not 263 ACs. Record the reading with q4: under the strict reading the 125 IDs block approval, under the looser one the 31 MISFIT removals do.

Cost: one receipt batch plus one governed edit; no new rows. The conditions add no work beyond LB-18, which the profile already requires. Until decided: under the strict reading every row with a PARTIAL or MISFIT AC stays outside the release claim; under the looser reading every row with a MISFIT AC does; offline and native exclusions are void until their conditions are evidenced.

#### F-04 — Manual settlement without reversal strands a mis-recorded or dishonoured payment

*S1; blocks approval; gap.*

BP-FIN-ADJUSTMENT-001 (PRODUCT_SPEC.md:1092) makes refund, reversal, dispute, write-off and correction distinct transitions. List A has FIN-CORRECTION but not BP-PAYMENT-REVERSAL-001 ('record/reconcile one provider or manual reversal as a new ledger transition'). A cheque that bounces or a bank transfer entered against the wrong learner needs a reversal; the profile recommends it only 'if the school accepts bank transfers', but LB-07 lists cash, bank transfer and cheque. The source scenario of AC 0269-R06 (attached to FIN-CORRECTION) lists reversal and correction as separate adjustments 'with distinct authority', and the financial-lifecycle scenario behind AC 0057-R01 (attached to the settlement row) names BP-PAYMENT-REVERSAL-001.

Evidence: PRODUCT_SPEC.md:1092, 1124; FIRST_SCHOOL_PORTAL_V1.md list B row; LB-07 (accepted payment methods).

Decision: Move BP-PAYMENT-REVERSAL-001 into list A, or state in the agreement that only cash is accepted and that FIN-CORRECTION is the reversal mechanism (a spec clarification). Recommended: Move it into list A (2 acceptance IDs, 1 PENDING cell; pre-disposed in section 4.5).

Cost: 1 row, 2 acceptance IDs, 1 PENDING cell. Until decided: a settlement error has no governed undo.

#### F-05 — The entitlement's end is ungoverned: SubscriptionGuard answers 402 and list A has no lifecycle row

*S1; blocks approval; contradiction.*

backend/src/common/guards/subscription.guard.ts returns 402 for expired, cancelled, suspended and missing subscriptions on every authenticated tenant-scoped route that is not marked @Public() or @SkipSubscription(), and the BP-ENTITLEMENT-001 parent (PRODUCT_SPEC.md:823-827) says expiry should 'disable only their dependent capabilities without erasing retained records'. List A enables activation only (BP-SAAS-ACTIVATE-001); BP-SAAS-RENEW/SUSPEND/CANCEL are list C. If the activated term ends inside the four-week observation window or the exit period, the school is locked out, including any data-return path, with no row governing it.

Evidence: backend/src/common/guards/subscription.guard.ts; PRODUCT_SPEC.md:823-827, 866-873; OWNER-COMMERCIAL-001 option A; OWNER-OPS-001 option A (four-week window).

Decision: State in the profile and agreement that the entitlement runs to a date after observation plus data return and that the operator ends it by BP-TENANT-RESTRICT-001, or enable BP-SAAS-SUSPEND-001 (and CANCEL). Recommended: State the end date (no row added). Re-open if the term is shorter than observation plus exit.

Cost: 0 rows, or 2 rows (BP-SAAS-SUSPEND-001 2 IDs and BP-SAAS-CANCEL-001 1 ID, 2 PENDING cells). Until decided: a lapsed term locks the school out with no recovery path.

#### F-06 — Invoices need an 'approved fee version' but the approving (publish) transition is not enabled

*S1; blocks approval; gap.*

BP-INVOICE-ISSUE-001 issues obligations 'from an approved fee version'. ACs 0251-R01/R02 and their source (BLUEPRINT.md line 2062: 'A distinct authorized publish transition freezes the policy version') make publication a separately authorized transition, whose atomic rows are BP-FEE-POLICY-DRAFT-001 and BP-FEE-POLICY-PUBLISH-001 (full scope, disabled; PUBLISH-AC-001: 'a caller holding draft-edit authority alone cannot publish'). BP-FEE-ITEM-001 reads 'create/supersede one fee item' and does not say it includes draft-to-published.

Evidence: PRODUCT_SPEC.md:1110-1111; bp-trace scenario BP-CAND-0251 requirements: BP-FEE-ITEM-001, BP-INVOICE-ISSUE-001, BP-FEE-POLICY-PUBLISH-001; BLUEPRINT.md line 2062.

Decision: Amend BP-FEE-ITEM-001 to include a separately authorized draft-to-published transition, or enable the two fee-policy rows. Recommended: Amend FEE-ITEM-001 (no new row) and keep separation of duties through two capabilities (LB-07).

Cost: 0 rows, or 2 full-scope rows (1 acceptance ID each; 12 PENDING cells each in the full-scope profile, new cells in this one). Until decided: no fee version can be approved, so no invoice can be issued.

#### F-07 — Topology wording: 'group root plus one leaf' versus ADR-006's standalone root-is-leaf

*S1; blocks approval; contradiction.*

ADR-006 decision 4: 'A standalone tenant's root organization is itself the leaf.' Profile section 1 and LB-04 option A say 'one tenant, one ADR-006 group root and one leaf school (standalone)'. BP-TENANT-PROVISION-001 requires 'required group root, one leaf/school pair', and AC 0038-R01 tests 'including standalone one-leaf topology'. Both shapes are valid but are different data (one organization row versus two) and different provisioning and isolation tests.

Evidence: ADR-006 decision 4; FIRST_SCHOOL_PORTAL_V1.md section 1; LB-04 option A; PRODUCT_SPEC.md:839.

Decision: Name one shape in LB-04 and in the row text. Recommended: Standalone (root is the leaf): fewer rows to isolate, and ADR-006 already defines it; keep the group-of-one shape for a later network profile.

Cost: a wording change; changes the LB-19/LB-21 evidence design. Until decided: provisioning evidence cannot be specified.

#### F-08 — TOTP MFA recommendation: stale spec stop-condition and an unstated dependency

*S1; blocks approval (only if MFA is enabled); contradiction.*

OWNER-IDENTITY-001 option A (and list B) recommend TOTP MFA for operator and administrator principals. PRODUCT_SPEC.md section 8.1 bullet 1 still says BP-IDENTITY-MFA-001 stays disabled until the BrightPath-owned TOTP recipe in SECURITY_SPEC.md section 1.6 is superseded. At this base commit section 1.6 is already 'Provider-Owned Authentication Factors' (NestJS must not generate or store TOTP seeds), so the bullet is stale. What still gates the row is an accepted identity decision and the profile naming factor types, provider configuration, recovery ceremony, assurance mapping, support owner and evidence. Also, OWNER-INVITE-001 option A says acceptance 'enrols MFA for administrator roles', which holds only if the MFA row is enabled.

Evidence: PRODUCT_SPEC.md:1575-1580; SECURITY_SPEC.md section 1.6 (SEC-AUTH-AC-001..003); OWNER-IDENTITY-001; OWNER-INVITE-001.

Decision: OWNER-IDENTITY-001: enable MFA (adds 2 rows, 3 cells; pre-disposed in 4.5) or set MFA off for the tenant in writing; fix the stale bullet in the governed edit. Recommended: As the packet: enable for operator and administrators; name the factor details in the profile.

Cost: 2 rows, 13 ACs, 3 cells. Until decided: MfaPolicyGuard denies a tenant with require_mfa unless a BFF MFA path exists.

#### F-09 — The platform operator's incident search of a tenant's audit facts is the disabled exceptional-support operation

*S1; blocks approval; contradiction.*

Profile section 2 gives the operator 'search audit facts for incidents' and 'no routine access to school content'; PRODUCT_SPEC section 3 allows operator access to tenant content only as an explicit, time-bound, least-privilege, audited exception; AC 0079-R01 (attached to BP-AUDIT-SEARCH-001) requires 'exact purpose, approved target scope and unexpired elevation' to read across tenants, and that mechanism is BP-SUPPORT-EXCEPTIONAL-ACCESS-001 (full scope, disabled). The Blueprint source (BLUEPRINT.md lines 683-687) says it 'is never an ordinary repository query with no tenant filter'. An operator-run onboarding batch (F-01, OWNER-FILE-001 option A as drafted) would need the same elevation, because the operator would be writing tenant content, not only searching it.

Evidence: FIRST_SCHOOL_PORTAL_V1.md section 2; PRODUCT_SPEC.md:227, 1351; register AC BP-BLUEPRINT-0079-R01-AC-001; BLUEPRINT.md lines 683-687.

Decision: Scope the operator's audit search to platform control-plane facts, or enable BP-SUPPORT-EXCEPTIONAL-ACCESS-001. Decide together with the batch actor in F-01: control-plane scoping and an operator-run onboarding batch cannot both stand. Recommended: Scope to control-plane facts for V1 (provisioning, restriction, activation, session operations); school administrators search their own school's facts. With it, a school administrator runs the onboarding batch (F-01).

Cost: 0 rows, or 1 full-scope row (1 acceptance ID; 13 cells, 12 PENDING in the full-scope register, new cells in this one). If the operator also runs the onboarding batch (F-01 as drafted) this row is needed for both, and F-01's two rows plus this one cost 3 rows, 39 cells. Until decided: the operator has no governed way to investigate a tenant incident.

#### F-10 — BP-TENANT-RESTRICT-001 names only entering restriction

*S3; needs clarification only; clarity.*

AC 0092-R01 ('each allowed/forbidden edge') implies the way back is in scope, and the Blueprint states each lifecycle transition names 'recovery' (BP-SPAN-0141, BLUEPRINT.md lines 773-777), but the outcome text does not say 'lift'. A containment lever with no stated way back can strand a school.

Evidence: PRODUCT_SPEC.md:840; BLUEPRINT.md lines 773-777.

Decision: State 'restrict and lift' in the row outcome. Recommended: Amend the outcome.

Cost: a wording change. Until decided: ambiguity only.

#### F-11 — BP-SESSION-REVOKE-001 'selected sessions and device registrations' without a session list

*S2; blocks activation; clarity.*

BP-SESSION-LIST-001 (listing) is disabled. Scope the row to self logout plus operator/administrator revoke-all for one principal (which is what staff exit and ADR-005 AC-009 need) and put AC 0154-R01 and the event-poll, push-registration and offline-replay clauses under case exclusions.

Evidence: PRODUCT_SPEC.md:865; ADR-005 AUTH-WEB-AC-009.

Decision: Confirm the scope. Recommended: Self logout plus revoke-all; no per-device list.

Cost: a wording change. Until decided: ambiguity only.

#### F-12 — Exit: data return and deletion have no enabled product operation

*S2; blocks activation; contradiction.*

Profile list B defines BP-TENANT-DELETE-001 'by the agreement's end-of-pilot data return and deletion terms', while exports, files and rights rows are disabled and the operator has no routine access to tenant content. A promised return or deletion would have to be a manual database action outside the operation catalogue (ADR-007 section 3 catalogues selectable data transforms) or use the disabled exceptional-support operation. This is a counsel question (LB-08), but the agreement must not promise what the profile cannot do.

Evidence: FIRST_SCHOOL_PORTAL_V1.md section 3 list B, section 9; OWNER-EXPORT-001 option A; ADR-007 section 3.

Decision: Choose: enable TENANT-DELETE and an export row; or a catalogued, audited operator exit operation; or keep the data and restrict the tenant at exit. Recommended: Decide with counsel (LB-08) before the agreement is signed; prefer a catalogued operator exit operation over manual SQL.

Cost: 0 to 3 rows. Until decided: the agreement's exit terms cannot be honoured.

#### F-13 — A school-year or term boundary inside the observation window needs promotion, repeat or re-enrolment

*S2; blocks activation; gap.*

Cutover targets 2026-12-12 with a four-week window (OWNER-OPS-001). Whether a school-year or term boundary, or school holidays, fall inside that window depends on the named school's calendar (LB-04, LB-07), which is not yet known. The profile enables ENROLMENT-CREATE and WITHDRAW but not promote, repeat, re-enter or graduate. If a boundary falls inside the window, learners must be enrolled again through the onboarding path for the new period, and if the window falls in holidays the attendance, grade and fee journeys would not be exercised.

Evidence: OWNER-OPS-001; DELIVERY_PLAN.md D3.3 dates; PRODUCT_SPEC.md:991-995.

Decision: Confirm the school's calendar against the cutover date and window (LB-04/LB-07). Recommended: Pick a window that contains school days; use the onboarding path for the new period.

Cost: 0 to 4 rows. Until decided: the window may observe nothing.

#### F-14 — Release-control evidence cannot exist until ADR-007 is accepted

*S2; blocks activation; evidence.*

All 8 BP-RELEASE-* controls apply to this profile (40 of their 64 cells are APPLICABLE below, the other 24 NOT_APPLICABLE), but the evidence for the 40 needs the ADR-007 runtime envelope (LB-09) and the owner's trust decisions (LB-10). ADR-007 is Proposed; the 2026-11-15 checkpoint is the decision point. RELEASE-AUTH-AC-012 forbids an ENABLED profile or trusted keys without immutable receipts.

Evidence: ADR-007 header and RELEASE-AUTH-AC-012; DELIVERY_PLAN.md D3.5.

Decision: LB-10. Recommended: n/a (owner packet by the release-authority lane).

Cost: 40 evidence-blocked cells (the APPLICABLE cells of the 8 release controls); the other 24 are NOT_APPLICABLE and need receipts (RG-C2, RG-C4), not evidence. Until decided: no profile can be ENABLED.

#### F-15 — Profile says 'absent or denied'; BP-RELEASE-AC-001 and ADR-007 require 'absent' for globally unreleased operations

*S2; blocks activation; contradiction.*

Profile section 3 says a disabled row's routes are 'absent or denied at the server'. BP-RELEASE-AC-001: 'A globally unreleased operation has no controller, OpenAPI or generated-client publication; a tenant-disabled operation may remain published only when another approved profile has a real supported success path.' ADR-007 section 3 repeats it. This is the only profile, so every non-enabled operation is globally unreleased and must be absent from controllers, OpenAPI and the generated clients (the launch census, a private record, counts 1,728 OpenAPI operations from 479 controllers). 'Denied' is acceptable only for operations another approved profile supports.

Evidence: FIRST_SCHOOL_PORTAL_V1.md section 3; PRODUCT_SPEC.md:627-638; ADR-007 section 3.

Decision: Correct the profile wording and tell LB-09/LB-12 that build-time exclusion, not runtime denial, is the requirement. Recommended: Correct the wording; raise at the 2026-11-15 checkpoint.

Cost: engineering scope (LB-09), not reviewable here. Until decided: the catalogue/OpenAPI design may be built to the weaker rule.

#### F-16 — The attendance-in-the-portal exception rests on the PWA row that the profile switches off

*S2; blocks activation; contradiction.*

Profile section 4 bases portal attendance on CLAUDE.md's 'profile-approved supplemental access when native apps are unavailable' (the PWA-fallback row, which BP-SURFACE-001 defines as 'portal plus service worker and IndexedDB'), while section 6 turns PWA mode off. BP-SURFACE-001's portal row is 'desktop-heavy tenant, finance, configuration, reporting and platform administration'. Daily attendance on a phone in a plain browser is described by no surface row; ROUTE_CLASSIFICATION.md classes /teacher/attendance as APP. OWNER-UX-001 q2 is already open; the answer should be recorded as an explicit profile-approved exception to the surface table, not as use of the PWA row.

Evidence: FIRST_SCHOOL_PORTAL_V1.md sections 4 and 6; PRODUCT_SPEC.md:272-277; ROUTE_CLASSIFICATION.md /teacher/attendance; OWNER-UX-001 q2.

Decision: Record the exception in the profile text. Recommended: Option P with the exception wording.

Cost: a wording change. Until decided: a claim without a spec basis.

#### F-17 — 'Marketing outside the product operation set' versus ADR-007's catalogue

*S3; needs clarification only; contradiction.*

OWNER-ARTIFACT-001 puts marketing 'outside the product operation set'. ADR-007 section 2 says public marketing and leads are not implicitly part of the TCB and 'each has a normal catalogue entry', and BP-RELEASE-OPERATIONS-001 catalogues every executable public type. Static pages are outside; POST /contact and the web-vitals beacon are executable operations.

Evidence: OWNER-ARTIFACT-001; ADR-007 section 2; PRODUCT_SPEC.md:516-533.

Decision: Reword the packet. Recommended: Static pages only.

Cost: a wording change. Until decided: ambiguity only.

#### F-18 — Control prerequisites carry acceptance IDs that do not fit this profile

*S2; blocks activation; fit.*

Counts are in section 4.4: of the 141 control attachments 101 fit, 30 fit in part and 10 do not fit, so the blocker is 10 to 40 attachments under the two readings in F-03. BP-LEGAL-001 carries seven HR, admissions, transfer and specialist ACs; BP-AUDIT-INTEGRITY-001 carries three attached ACs, two of which fit, and its only own (non-Blueprint-derived) AC is the audit-EXPORT criterion although audit export is disabled (BP-AUDIT-AC-001 holds the tamper and restore tests); BP-ERROR-CONTRACT-001, BP-REVOCATION-001 and BP-INT-PROVIDER-001 carry payment-provider and native clauses. Same remedy as F-03, including the LB-18 and RG-C6 conditions on the offline and native exclusions.

Evidence: JSON `ac_fit` entries with group C.

Decision: As F-03. Recommended: As F-03.

Cost: receipts. Until decided: as F-03.

#### F-19 — 'Payer' and receipts: wording the profile cannot back

*S3; needs clarification only; clarity.*

BP-INVOICE-ISSUE-001 issues a 'learner/payer obligation cohort' and the settlement ACs test 'wrong payer', but payer links are disabled and the profile records a payer name as written. AC 0267-R01 (a system-rendered receipt after reconciliation) presumes a receipt-generation operation that no list A row provides; LB-07 asks about receipt numbering. State that obligations bind to the learner, the payer is text on the settlement, and receipts are paper (the school's receipt book), or add a row.

Evidence: PRODUCT_SPEC.md:1111, 1141-1145; FIRST_SCHOOL_PORTAL_V1.md section 5; LB-07.

Decision: State the wording. Recommended: Learner-bound obligations; paper receipts.

Cost: a wording change. Until decided: ambiguity only.

#### F-20 — The profile says the server holds every acknowledged commit; OWNER-OPS-001 sets a 24-hour recovery point

*S2; blocks activation; contradiction.*

Profile section 6 states: 'Recovery point: the server holds every acknowledged commit.' OWNER-OPS-001 option A proposes a recovery point of 24 hours (daily backup) with paper dual-running for four weeks, and point-in-time recovery (minutes) is a deferred $100 per month add-on (LB-28 option C). After a database loss, commits acknowledged since the last backup are gone, which the first sentence denies. BP-PLATFORM-001 requires a profile to state 'the durability boundary and RPO honestly', and BP-GLOBAL-AC-005 calls an unrecoverable window 'an explicit RPO limitation, not a fabricated recovery claim'.

Evidence: FIRST_SCHOOL_PORTAL_V1.md section 6; OWNER-OPS-001 option A; LB-28 option C; PRODUCT_SPEC.md:74-83, 753.

Decision: Reword the profile: acknowledged commits are durable in the primary database; after a database loss the recovery point is the last daily backup (24 hours), covered by the school's paper registers for the first weeks. Recommended: Reword; decide with LB-28 whether point-in-time recovery is bought before go-live.

Cost: a wording change, or $100 per month. Until decided: the profile makes a durability claim its own ops packet contradicts.

## 3. Answers to the eight review questions

### Q1. Fit

The *outcome* of 45 of the 46 rows fits a staff-only, single-school, online-only cohort (the exception is `BP-ENROLMENT-CREATE-001`, F-01). The *acceptance sets* do not. Of 263 acceptance IDs, 137 fit, 94 fit in part, 31 fit nowhere in this profile and 1 is a process directive (`BP-BLUEPRINT-0215-R02-AC-001`, which in fact supports this review: 'each atomic row needs explicit applicability and evidence, not blanket N/A'). Where the non-fits come from (an AC can have several causes; counts are of PARTIAL or MISFIT IDs): offline or device-only 26, needs a disabled sibling 24, tertiary course 17, payment provider 15, learner or guardian audience 14, native 10, export 9, bulk action 9, payer 8, admissions 7, HR or payroll 6, support access 6, notification 4, event or push 4, multi-school 3, file capability 2, another row's outcome 2, gap or process statement 2, LMS 1, analytics 1, cutover hygiene 1, alumni 1.

**Offline and native is the largest single pattern**: 31 acceptance IDs on 14 rows carry offline, device-only-save, process-restart or native clauses (`0316`, `0317`, `0366`, `0473`, `0524`, `0185`, `0054`, `0419-FRESH006`, `0123`, `0104` and the own ACs of `BP-ATTENDANCE-COMMIT-001`, `BP-GRADE-DRAFT-001`, `BP-SESSION-REVOKE-001`, `BP-GRANT-REVOKE-001`). The rows that carry most are `BP-ATTENDANCE-COMMIT-001` (6), `BP-SESSION-REVOKE-001` (4) and `BP-ATTENDANCE-CAPTURE-001` (4), then `BP-ATTENDANCE-CORRECT-001` and `BP-GRADE-DRAFT-001` (3 each); the inherited AC-005 cells written for the offline journey are those of `BP-ATTENDANCE-CAPTURE-001`, `BP-ATTENDANCE-COMMIT-001` and `BP-GRADE-DRAFT-001`. Their own outcome text for CAPTURE ('while retaining local intent/offline provenance') contradicts profile section 6. These exclusions are conditional, not unconditional: the portal still ships a generic offline mutation queue and a stale service worker that must be disabled and purged before activation (profile section 6, census LB-18). At the base commit `useGradeEntry.handleSaveDraft` and `MarkAttendance` queue saves through `useOfflineSync`, `queue-manager.ts` stores request headers for replay, and `background-sync.ts` (`queueGradeSync`, no non-test caller found) saves grades locally and registers 'grades-sync'. Until LB-18 is evidenced, the clauses that forbid something (`0185-R01` 'no queued draft may publish a grade', `0317-R01/R02/R03` 'offline controls cannot moderate, publish, correct or withdraw', `0154-R01`, `0123-R01`, `0104`) have a live subject, and afterwards they stay in their rows as explicit absence tests; every offline or native exclusion carries a re-open condition in the JSON (F-03).

The worked example in the brief: `BP-BLUEPRINT-0050-R01/R02/R03-AC-001` repeat one seat-capacity race text on the calendar, cohort and assignment rows. The cohort copy (R02) fits; the calendar and assignment copies (R01, R03) can satisfy only the 'supersede configuration in use' half; the race itself has homes in rows 18 and 21 (`0204-R01`). This is not a defect by itself: the trace chapters state that 'all must hold for their part of the source composition', so a fan-out copy is a valid attachment even where the row can satisfy only its part. This record still classes such a copy as PARTIAL, not FIT: the cohort copy (R02) is FIT, the calendar (R01) and assignment (R03) copies are PARTIAL because the race clause has no subject in those rows, and a copy with no satisfiable part is MISFIT. Whether a PARTIAL attachment keeps its row out of the release claim depends on the reading of 'partial' in BP-DONE-AC-001 (F-03); the 'for their part' wording is the argument for the looser reading. The same fan-out explains why 46 of the 146 candidates are attached to more than one list A row.

Rows whose own outcome text needs an amendment: `BP-TENANT-PROVISION-001`, `BP-TENANT-RESTRICT-001`, `BP-SESSION-REVOKE-001`, `BP-ATTENDANCE-CAPTURE-001`, `BP-ATTENDANCE-COMMIT-001`, `BP-GRADE-PUBLISH-001`, `BP-FEE-ITEM-001`, plus `BP-ENROLMENT-CREATE-001` (prerequisite definition). The mechanism for the case exclusions already exists in the specification (`BP-PLATFORM-AC-003`, `BP-RELEASE-AC-002`: an inapplicable case needs a reviewed reason and approver), so they are receipts, not spec edits; only the MISFIT IDs should leave the rows (F-03).

### Q2. Safety completeness

| Check named in the brief | Result | Finding |
| --- | --- | --- |
| Manual settlement without `BP-PAYMENT-REVERSAL-001` | **Strands** a mis-recorded or dishonoured payment; reversal and correction are distinct transitions (BP-FIN-ADJUSTMENT-001). Enable reversal (recommended) or restrict to cash and clarify the spec. | F-04 |
| Grade publication without `BP-GRADE-APPEAL-001` | Does not strand a right provided the school's written policy decides: the cohort is staff-only, so an appeal is a paper process and the correction path is `BP-GRADE-CORRECT-001`. If the school has an appeal stage, enable APPEAL as staff-recorded (pre-disposed, section 4.5); otherwise record 'appeals outside BrightPath' in the agreement. | LB-07 |
| Activation without subscription suspension or cancellation | **Strands** the school when the term ends: `SubscriptionGuard` answers 402. Containment itself exists (`BP-TENANT-RESTRICT-001`), but lifting is unstated. | F-05, F-10 |
| Provisioning without `BP-TENANT-DELETE-001` | Nothing strands during the controlled release (restriction keeps the data). The agreement's exit terms (data return, deletion) have no enabled operation. | F-12 |
| Invitations without `BP-ACCOUNT-STATUS-001` | Acceptable if the profile says why: authority derives only from grants (BP-AUTHZ-001), so grant revocation plus session revocation contains staff exit and a compromised account; the residual risk is a still-valid provider credential, which the owner accepts in writing. | section 4.8 |

Gaps the dependency run found beyond the brief's list (all in section 2): onboarding and class change (F-01), fee publication (F-06), operator audit search and exceptional support access (F-09), MFA (F-08), session listing (F-11), year boundary (F-13), restriction lift (F-10), payer and receipt wording (F-19). Each of the 98 sibling rows referenced by list A acceptance IDs has a stated disposition in section 4.8.

### Q3. Onboarding gap

An existing roster record is **not** an authorized prerequisite under the current text. 'Authorized prerequisite' is defined nowhere: `PRODUCT_SPEC.md:988` uses it in the row text, and the plural recurs in the BP-CAND-0204 scenario copies (`PRODUCT_SPEC.md:12424`, `PRODUCT_DEVELOPMENT_PLAN.md:1836`), none of which defines it; the three attached ACs presuppose an accepted offer. A new atomic requirement is needed. The Blueprint span behind the enrolment candidate does leave a door open ('an accepted offer or **other approved enrolment authority**', and the transaction 'creates or reconciles the learner and membership'), so the minimal alternative is to approve and specify exactly one such authority inside `BP-ENROLMENT-CREATE-001`; I recommend against it because it weakens an admissions invariant that three ACs state and because bulk import is a different outcome (and, under OWNER-FILE-001 option A as drafted, a different actor). The batch actor must also be settled with F-09: an operator-run batch conflicts with scoping the operator to control-plane facts. No row among the 787 register rows does the job. Details, draft rows and the cost are in F-01. **This gap blocks the profile.**

### Q4. Staff-only publication

`BP-GRADE-PUBLISH-001` with a staff-only audience satisfies the cases of its AC that have a subject: a draft, rejected, withdrawn or stale grade cannot leak, a partial cohort is explicit, and unpublished values appear in no list, aggregate or report channel. The profile must define 'authorized staff audience' by capability and assignment (OWNER-GRANT-001), not by role label. Two cases have no subject in a staff-only cohort, 'learner/guardian relationship change' and 'notification failure': they are case exclusions under LB-04 option A, not a reason to reject the row. The guardian-cache clauses `0181-R01` and `0181-R02` ('while a guardian caches it') belong to `BP-GRADE-CORRECT-001` and `BP-GRADE-WITHDRAW-001`, where they are PARTIAL for the same reason; `BP-GRADE-PUBLISH-001` carries `0182-R01`, which fits. Verdict ACCEPT_WITH_CHANGES. Note that 'publish' then means 'official internal record': no learner or guardian sees a grade through BrightPath, and a school that expects parents to is LB-04 option B, a different review.

### Q5. Native controls (group C4)

**Confirmed N/A** for `BP-NATIVE-TRANSPORT-TRUST-001`, `BP-NATIVE-LOCAL-AUTH-001` and `BP-NATIVE-DISTRIBUTION-001`: 24 PENDING cells plus the 15 inherited APPLIES cells (AC-007, AC-010 to AC-013), one receipt, RG-C6. Four conditions: (1) the basis, owner mandate D3.6, is a conversation decision and not a receipt (`DELIVERY_PLAN.md` says so), so the receipt is issued under OWNER-DOC-001 q2; (2) no Flutter artifact is in the artifact set, and `BP-RELEASE-ARTIFACT-001` already requires an absent surface to be an explicit N/A; (3) the operation catalogue declares no native-Bearer authentication class for any enabled operation: ADR-005 keeps Bearer tokens valid at the backend for non-browser clients, and a profile is not portal-only if a Bearer-only request can still reach a business operation; (4) the receipt re-opens if a Flutter artifact or a Bearer-class operation is admitted. Native clauses also sit outside C4: `0419-FRESH006` (on SESSION-REFRESH), `0104-R01/R02`, `0123-R01` and the Dart/native halves of the ERROR-CONTRACT, RELEASE-ARTIFACT and RELEASE-COEXISTENCE acceptance IDs.

### Q6. Sources

Confirmed for every list A row (all verified). Each of the 217 Blueprint-derived IDs resolves to a trace chapter, a candidate and its spans; each span is owned by at most one candidate (53 of the 767 candidates own more than one span); every span is `NORMATIVE` and its digest equals the SHA-256 of the exact `BLUEPRINT.md` byte range; each trace statement digest equals the manifest's; each ID's `(owner …)` tag equals its row and each scenario's requirement list names that row. The 217 Blueprint-derived IDs reduce to 146 candidates and 160 distinct spans (per-row lists are in the JSON, `rows[].sources`). What this confirms is identity and trace, not admission: the manifest's `independent_review` is `null`, every candidate's `ACCEPTED` is preparer-terminal, and every list A row's register source class stays `BLUEPRINT_DERIVED_PENDING_RECONCILIATION`. D6 replaces global Blueprint admission for these rows only. I also read the span text behind the contested candidates (`0050`, `0051`, `0079`, `0092`, `0204`, `0218`, `0251`, `0258`, `0269`, `0470`, `0518`); two of them changed my findings (`0204` for F-01, `0251` for F-06).

### Q7. Labels

Fresh verdicts, none inherited from the register's `APPROVED_REQUIREMENT`: **10 ACCEPT, 35 ACCEPT_WITH_CHANGES, 1 REJECT** (section 4.3). ACCEPT means every attached acceptance ID fits and no row-level objection exists; ACCEPT_WITH_CHANGES means the outcome is right but an acceptance ID, the outcome text or a sibling decision must change; REJECT means the row cannot be approved as submitted. Even the accepted rows still wait for their evidence (LB-07, LB-16, LB-20, LB-22).

### Q8. Subset scope

**Recommendation: wide.** D6's own words are the first argument for narrow: the controlled release requires an owner-approved disposition of 'every requirement row its release profile enables', 'rows the profile does not enable stay disabled and unclaimed', and the draft profile (section 3) calls the controls 'referenced, never enabled'; read literally, the subject is the enabled rows and the controls are outside it. The second is `PRODUCT_SPEC.md` section 10 (lines 1692-1698): a manifest 'references their approved evidence digests from each dependent atomic requirement', so a control's applicability cells are arguably not 'links' of the dependent chain. Wide is nevertheless the plan's default and avoids rework at activation: `PRODUCT_SPEC.md` line 721 says a control prerequisite 'must be satisfied by dependent rows'; line 1768 says any PENDING cell blocks 'the affected requirement'; `BP-DONE-AC-001` (lines 1857-1859) keeps out of the release claim any requirement with a PENDING or owner-gated link; the register gives each control the same 13 cells as a row and leaves them PENDING; `DELIVERY_PLAN.md`'s R0 exit evidence already names the controls 'unless the owner adopts the narrow subset reading'. Under narrow, every list A chain carries 216 PENDING control cells and the conflict returns at activation, so narrow needs a governed clarification of lines 721 and 1857 that the text does not contain today. What the wide reading adds is cheap to review: of its 216 control cells, this record proposes 121 / 77 / 18 (APPLICABLE / NOT_APPLICABLE / BLOCKED).

Which controls each list A row depends on: every row depends on 19 of the 20 C1 controls (all but `BP-PAGE-COMPLETENESS-001`), on `BP-PAGE-COMPLETENESS-001` if it lists, reports or counts (rows 24, 28, 37, 41, 42, 43, 45), on the C3 off state profile-wide, on `BP-CRASH-DIAGNOSTICS-001` if LB-26 enables backend diagnostics, and on neither `BP-LEAD-001` nor the C4 controls. The per-row lists are in `rows[].control_dependencies`. Two full-scope controls that list A acceptance IDs name, `BP-BLUEPRINT-0381-BFF-001` (same-origin BFF routing, named by `BP-SESSION-CREATE-001`, `BP-SESSION-REFRESH-001` and `BP-SESSION-REVOKE-001`) and `BP-LEGACY-CREDENTIAL-RETIREMENT-001` (named by `BP-IDENTITY-PASSWORD-001`), are outside the 216 cells: the subject is the 27 `PILOT_TEMPLATE_UNAPPROVED` controls the brief names, and each of the two has 13 cells (12 PENDING) in the full-scope register. By the wide reading's own rationale (line 721) their dependent rows would have to satisfy them, so the owner either accepts the disposition in section 4.8 (obligations carried by the rows' own ACs and ADR-005; the profile should cite the BFF control) or brings both in (24 PENDING cells, no values proposed here; K-02). `BP-PILOT-OUTCOME-001` (C6) gets no row under either reading.

## 4. Dispositions

### 4.1 Vocabulary and the receipt problem

| Disposition | Meaning | Register value on approval |
| --- | --- | --- |
| `APPLICABLE` | the criterion has bite for this row or control in this profile; the cell's `evidence_target` is the proof obligation and `evidence_blocked_on` names the decisions or work the proof waits for | `APPLIES` |
| `NOT_APPLICABLE` | the profile excludes the criterion's subject, for the stated reason; needs its receipt group | `PENDING` until the receipt of its group exists, then `N/A:<decision-receipt-ref>`; the JSON `proposed_value` is `PENDING` and `value_after_receipt` is the template `N/A:<decision-receipt-ref of RG-x>` |
| `BLOCKED` | **applicability itself** (not just evidence) turns on an open owner decision; every answer's value is pre-written in `branches` | stays `PENDING` until the decision |

Applicability and evidence are kept apart. The release, legal and operations controls apply to this profile; what blocks them is evidence (ADR-007, LB-08, OWNER-OPS-001), recorded as `evidence_blocked_on`, so approval of the subset does not wait for them while activation does.

Cell values are exactly `APPLIES`, `PENDING` or `N/A:<decision-receipt-ref>`; a bare `N/A` fails traceability (PRODUCT_SPEC.md lines 711-715, `BP-GLOBAL-AC-013`). The receipt must contain the criterion-specific reason, the accountable approver and the evidence. No receipt exists, the owner cannot issue one under OWNER-DOC-001 q2 until the receipt form is decided, and this record approves nothing, so **every NOT_APPLICABLE below is a proposal that stays `PENDING` in the register until its receipt exists**. They are counted separately from `APPLICABLE` cells, which become `APPLIES` directly on approval and carry an evidence obligation. The machine record never writes a bare `N/A`: `proposed_value` is always `APPLIES` or `PENDING`, and a NOT_APPLICABLE cell carries its receipt group in `value_after_receipt`, to be completed when that receipt exists. A receipt can cover many cells that share a reason; section 4.7 groups them so the owner signs a short list, not 107 cells.

### 4.2 Regenerated counts and tallies

| Brief claim at `e75af030d` | Recomputed here | Match |
| --- | --- | --- |
| list A: 46 rows, 72 PENDING cells | 46 rows, 72 PENDING (AC-005 43, AC-006 25, AC-008 2, AC-009 2) | yes |
| 526 of 598 inherited APPLIES; 263 acceptance IDs | 526 of 598; 263 IDs (217 Blueprint-derived, 146 candidates) | yes |
| groups C1 to C6: 20, 2, 2, 3, 4, 1 rows and 160, 16, 16, 24, 23, 8 cells | C1 20 rows / 160, C2 2 rows / 16, C3 2 rows / 16, C4 3 rows / 24, C5 4 rows / 23, C6 1 row / 8 | yes |
| narrow 72, wide 288, with C5 311 | 72, 288, 311 | yes |
| list B: 45 rows, 232 IDs, 81 PENDING cells | 45 rows, 232 IDs, 81 PENDING | yes |
| lists A, B, C partition the 141 pilot atomic rows (46 + 45 + 50) | parsed from the profile and compared with the register: disjoint, complete | yes |

Proposed dispositions of the PENDING cells (APPLICABLE / NOT_APPLICABLE / BLOCKED):

| Subject | Reading | Cells | APPLICABLE | NOT_APPLICABLE | BLOCKED |
| --- | --- | --- | --- | --- | --- |
| List A (46 rows) | narrow, wide | 72 | 65 | 7 | 0 |
| C1 cross-cutting (20) | wide | 160 | 113 | 45 | 2 |
| C2 owner-decision subjects (2) | wide | 16 | 0 | 0 | 16 |
| C3 kept off (2) | wide | 16 | 8 | 8 | 0 |
| C4 native (3) | wide | 24 | 0 | 24 | 0 |
| **Wide total** | wide | 288 | 186 | 84 | 18 |
| C5 files and exports (4) | only if list B enables them | 23 | 16 | 7 | 0 |
| **Wide with C5** |  | 311 | 202 | 91 | 18 |
| Six recommended list B rows | conditional on the owner enabling them | 10 | 9 | 1 | 0 |

The same wide subject by criterion:

| Criterion | Cells | APPLICABLE | NOT_APPLICABLE | BLOCKED |
| --- | --- | --- | --- | --- |
| AC-001 | 27 | 22 | 3 | 2 |
| AC-002 | 27 | 22 | 3 | 2 |
| AC-003 | 27 | 22 | 3 | 2 |
| AC-004 | 27 | 22 | 3 | 2 |
| AC-005 | 70 | 63 | 5 | 2 |
| AC-006 | 52 | 29 | 21 | 2 |
| AC-008 | 29 | 3 | 23 | 3 |
| AC-009 | 29 | 3 | 23 | 3 |

Cells the 18 BLOCKED entries wait for: 16 on LB-26 and the LB-08 interim question (C2), 2 on LB-08 (`BP-PRIVACY-RIGHTS-001` AC-008, AC-009). Their `branches` in the JSON give the value for every answer, so the owner's answer converts them mechanically.

### 4.3 The 46 list A rows

Columns: acceptance-ID fit (FIT / PARTIAL / MISFIT, plus the process directive where present), PENDING cells proposed (APPLICABLE / NOT_APPLICABLE), main objection. All rows belong to the narrow and the wide reading. `R` after a cell count means the inherited AC-005 cell is re-scoped. The full objections, change classes and per-cell reasons are in the JSON.

| # | Row | Verdict | ACs F/P/M | Cells A/N | Main objection |
| --- | --- | --- | --- | --- | --- |
| 1 | `BP-TENANT-PROVISION-001` | ACCEPT+CHANGES | 6/2/0 | 2/0 | topology shape (ADR-006 root = leaf?); two ACs scoped |
| 2 | `BP-TENANT-RESTRICT-001` | ACCEPT+CHANGES | 1/2/0 | 2/0 | state 'and lift'; no entitlement row (F-05, F-10) |
| 3 | `BP-SAAS-ACTIVATE-001` | ACCEPT+CHANGES | 3/1/0 | 1/0 | 402 lock-out when the term ends (F-05) |
| 4 | `BP-PRINCIPAL-BIND-001` | ACCEPT+CHANGES | 3/4/3 | 1/1 | 3 ACs without a subject (admissions, HR, multi-school) |
| 5 | `BP-IDENTITY-PASSWORD-001` | ACCEPT+CHANGES | 6/2/0 | 1/1 | native clause; legacy-column AC belongs to LB-31 |
| 6 | `BP-IDENTITY-RECOVERY-001` | ACCEPT+CHANGES | 7/1/0 | 2/0 | link/unlink AC is an absence test only |
| 7 | `BP-SESSION-CREATE-001` | ACCEPT | 6/0/0 | 1/0 | fits ADR-005 |
| 8 | `BP-SESSION-REFRESH-001` | ACCEPT+CHANGES | 5/2/0 | 1/0 | two native clauses |
| 9 | `BP-SESSION-REVOKE-001` | ACCEPT+CHANGES | 5/4/1 | 1/0 | scope without a session list (F-11); payroll AC |
| 10 | `BP-INVITATION-ISSUE-001` | ACCEPT | 4/0/0 | 1/0 | fits; MFA enrolment dependency noted (F-08) |
| 11 | `BP-INVITATION-ACCEPT-001` | ACCEPT | 3/0/0 | 1/0 | fits; MFA enrolment dependency noted (F-08) |
| 12 | `BP-INVITATION-REVOKE-001` | ACCEPT | 2/0/0 | 1/0 | fits |
| 13 | `BP-GRANT-ISSUE-001` | ACCEPT+CHANGES | 4/2/0 | 2/0 | notification and HR-hiring clauses |
| 14 | `BP-GRANT-REVOKE-001` | ACCEPT+CHANGES | 1/3/1 | 2/0 | offline/event/file/payroll clauses |
| 15 | `BP-ACADEMIC-CALENDAR-001` | ACCEPT+CHANGES | 2/2/0 | 1/0 | seat race and schedule-collision ACs belong elsewhere |
| 16 | `BP-ACADEMIC-LEVEL-001` | ACCEPT | 2/0/0 | 2/0 | fits |
| 17 | `BP-ACADEMIC-SUBJECT-001` | ACCEPT | 2/0/0 | 2/0 | fits |
| 18 | `BP-ACADEMIC-COHORT-001` | ACCEPT | 2/0/0 | 2/0 | fits; home of the seat-capacity race |
| 19 | `BP-ACADEMIC-ASSIGNMENT-001` | ACCEPT+CHANGES | 2/3/0 | 2/0 | seat race, cross-leaf, payer/support clauses |
| 20 | `BP-ASSESSMENT-POLICY-001` | ACCEPT | 4/0/0 | 2/0 | fits |
| 21 | `BP-ENROLMENT-CREATE-001` | REJECT | 1/4/2+1 | 2/0 | no prerequisite exists for an existing roster (F-01) |
| 22 | `BP-PROGRESSION-WITHDRAW-001` | ACCEPT+CHANGES | 1/4/1 | 2/0 | notice/appeal audience; year boundary (F-13) |
| 23 | `BP-ATTENDANCE-POLICY-001` | ACCEPT+CHANGES | 2/1/1 | 1/0 | tertiary course ACs |
| 24 | `BP-ATTENDANCE-SESSION-001` | ACCEPT+CHANGES | 2/1/1 | 1/0 | offline replay and course ACs |
| 25 | `BP-ATTENDANCE-CAPTURE-001` | ACCEPT+CHANGES | 1/4/2 | 0/0 R | outcome text says offline; no server operation online-only |
| 26 | `BP-ATTENDANCE-COMMIT-001` | ACCEPT+CHANGES | 0/5/2 | 0/0 R | process-restart/offline clauses; reload semantics |
| 27 | `BP-ATTENDANCE-CORRECT-001` | ACCEPT+CHANGES | 0/4/1 | 1/0 | notice/appeal audience; offline/course ACs |
| 28 | `BP-ATTENDANCE-PROJECTION-001` | ACCEPT+CHANGES | 1/5/3 | 1/0 | learner, lecturer, export and course ACs |
| 29 | `BP-ASSESSMENT-DEFINE-001` | ACCEPT | 3/0/0 | 2/0 | fits |
| 30 | `BP-GRADE-DRAFT-001` | ACCEPT+CHANGES | 4/4/0 | 1/0 R | offline drafts; bulk |
| 31 | `BP-GRADE-SUBMIT-001` | ACCEPT+CHANGES | 5/2/0 | 2/0 | offline drafts; bulk |
| 32 | `BP-GRADE-APPROVE-001` | ACCEPT | 5/0/0 | 2/0 | fits |
| 33 | `BP-GRADE-PUBLISH-001` | ACCEPT+CHANGES | 4/2/1 | 2/0 | staff-only audience (Q4); LMS and offline ACs |
| 34 | `BP-GRADE-CORRECT-001` | ACCEPT+CHANGES | 5/1/1 | 2/0 | guardian-cache and transcript ACs |
| 35 | `BP-GRADE-WITHDRAW-001` | ACCEPT+CHANGES | 4/2/0 | 2/0 | notice/appeal and guardian-cache clauses |
| 36 | `BP-FEE-ITEM-001` | ACCEPT+CHANGES | 1/2/0 | 1/0 | publish transition not enabled (F-06) |
| 37 | `BP-INVOICE-ISSUE-001` | ACCEPT+CHANGES | 3/4/1 | 1/0 | approved fee version (F-06); payer wording (F-19) |
| 38 | `BP-FIN-MANUAL-SETTLEMENT-001` | ACCEPT+CHANGES | 4/2/1 | 1/0 | no reversal sibling (F-04) |
| 39 | `BP-PAYMENT-ALLOCATE-001` | ACCEPT+CHANGES | 2/3/2 | 1/0 | provider-side ACs |
| 40 | `BP-FIN-CORRECTION-001` | ACCEPT+CHANGES | 3/3/0 | 1/0 | refund/credit/reversal-race ACs |
| 41 | `BP-STATEMENT-VIEW-001` | ACCEPT+CHANGES | 1/3/1 | 1/0 | receipt, payer and export ACs |
| 42 | `BP-FIN-VIEW-001` | ACCEPT+CHANGES | 1/4/0 | 1/0 | sponsor, export, provider ACs |
| 43 | `BP-REPORT-VIEW-001` | ACCEPT+CHANGES | 3/0/2 | 2/0 | network and lecturer-workload ACs |
| 44 | `BP-AUDIT-WRITE-001` | ACCEPT+CHANGES | 5/1/0 | 1/3 | factor/elevation clause |
| 45 | `BP-AUDIT-SEARCH-001` | ACCEPT+CHANGES | 0/3/0 | 2/0 | operator search needs support access (F-09) |
| 46 | `BP-OPS-SIGNAL-001` | ACCEPT+CHANGES | 6/2/4 | 2/2 | payroll/provider/analytics ACs; web-vitals beacon |

Every PENDING list A cell not named here is APPLICABLE. The seven NOT_APPLICABLE cells: row 4 AC-006 (RG-A1); row 5 AC-006 (RG-A1); row 44 AC-006 (RG-A1); row 44 AC-008 (RG-A2); row 44 AC-009 (RG-A2); row 46 AC-008 (RG-A2); row 46 AC-009 (RG-A2).

Changes each row needs (a row can need several): case exclusion receipts 35 rows; ac remove or rehome 19 rows; row text amendment 7 rows; sibling decision 7 rows; new row 1 row; prerequisite definition 1 row.

### 4.4 Control prerequisites

`reading`: wide for C1 to C4; C5 only if list B enables files or exports. 'Cells' are the control's own PENDING cells (APPLICABLE / NOT_APPLICABLE / BLOCKED). Every control's inherited APPLIES cells (AC-007, AC-010 to AC-013) are confirmed except C4's, which follow the control to N/A. Evidence for the release controls waits for ADR-007 (F-14) and LB-09/LB-10; that is `evidence_blocked_on`, not applicability.

| Group | Control | Cells A/N/B | Criteria not APPLICABLE | ACs F/P/M | Note |
| --- | --- | --- | --- | --- | --- |
| C1 | `BP-IDENTIFIER-CONTRACT-001` | 5/3/0 | N 006+008+009 | 5/0/0 | applies; evidence gated on OWNER-API-001 / LB-11 |
| C1 | `BP-ERROR-CONTRACT-001` | 7/1/0 | N 006 | 2/5/0 | applies; native/provider ACs in part |
| C1 | `BP-REVOCATION-001` | 8/0/0 | - | 2/4/1 | applies; payment/provider ACs in part |
| C1 | `BP-PAGE-COMPLETENESS-001` | 8/0/0 | - | 3/2/0 | applies to every list and report |
| C1 | `BP-AUDIT-ATOMICITY-001` | 5/3/0 | N 006+008+009 | 5/1/1 | applies; admissions AC has no subject |
| C1 | `BP-AUDIT-INTEGRITY-001` | 5/3/0 | N 006+008+009 | 2/1/0 | applies; its only own AC is the disabled audit-export AC |
| C1 | `BP-OPS-TELEMETRY-001` | 6/2/0 | N 008+009 | 2/0/0 | applies; no BrightPath screen |
| C1 | `BP-PRIVACY-RIGHTS-001` | 6/0/2 | B 008+009 | 4/1/0 | applies; screen cells depend on LB-08 |
| C1 | `BP-PRIVACY-INCIDENT-001` | 6/2/0 | N 008+009 | 1/0/0 | applies as a rehearsed runbook |
| C1 | `BP-INT-PROVIDER-001` | 5/3/0 | N 006+008+009 | 5/4/0 | applies to email, identity and hosting; payment is 'none' |
| C1 | `BP-LEGAL-001` | 6/2/0 | N 008+009 | 4/4/5 | applies; evidence gated on LB-08; 7 HR/specialist ACs |
| C1 | `BP-OPS-READINESS-001` | 6/2/0 | N 008+009 | 9/1/1 | applies; evidence gated on OWNER-OPS-001 |
| C1 | `BP-RELEASE-ACTIVATION-001` | 5/3/0 | N 006+008+009 | 9/0/0 | applies; ADR-007 Proposed |
| C1 | `BP-RELEASE-MANIFEST-001` | 5/3/0 | N 006+008+009 | 3/0/0 | applies; ADR-007 Proposed |
| C1 | `BP-RELEASE-ARTIFACT-001` | 5/3/0 | N 006+008+009 | 4/1/0 | applies; native surface is an explicit N/A |
| C1 | `BP-RELEASE-OPERATIONS-001` | 5/3/0 | N 006+008+009 | 8/3/1 | applies; see F-15 (absent, not denied) |
| C1 | `BP-RELEASE-TRUST-001` | 5/3/0 | N 006+008+009 | 4/0/0 | applies; LB-10 decisions open |
| C1 | `BP-RELEASE-TCB-001` | 5/3/0 | N 006+008+009 | 3/0/0 | applies; ADR-007 Proposed |
| C1 | `BP-RELEASE-COEXISTENCE-001` | 5/3/0 | N 006+008+009 | 2/2/0 | applies to the web client only |
| C1 | `BP-RELEASE-RECOVERY-001` | 5/3/0 | N 006+008+009 | 2/0/1 | applies; ADR-007 Proposed |
| C2 | `BP-CRASH-DIAGNOSTICS-001` | 0/0/8 | B 001+002+003+004+005+006+008+009 | 1/0/0 | BLOCKED on LB-26; both branches written |
| C2 | `BP-LEAD-001` | 0/0/8 | B 001+002+003+004+005+006+008+009 | 2/0/0 | BLOCKED on the LB-08 interim form question; both branches written |
| C3 | `BP-PRODUCT-ANALYTICS-001` | 4/4/0 | N 005+006+008+009 | 1/1/0 | kept off: off-state evidence, four cells N/A |
| C3 | `BP-SESSION-REPLAY-001` | 4/4/0 | N 005+006+008+009 | 1/0/0 | kept off: off-state evidence, four cells N/A |
| C4 | `BP-NATIVE-TRANSPORT-TRUST-001` | 0/8/0 | N 001+002+003+004+005+006+008+009 | 2/0/0 | N/A: portal-only (D3.6) |
| C4 | `BP-NATIVE-LOCAL-AUTH-001` | 0/8/0 | N 001+002+003+004+005+006+008+009 | 1/0/0 | N/A: portal-only (D3.6) |
| C4 | `BP-NATIVE-DISTRIBUTION-001` | 0/8/0 | N 001+002+003+004+005+006+008+009 | 2/0/0 | N/A: portal-only (D3.6) |
| C5 | `BP-EXPORT-001` | 8/0/0 | - | 2/0/0 | only if list B enables exports |
| C5 | `BP-EXPORT-DOWNLOAD-001` | 6/2/0 | N 006+009 | 2/0/0 | only if list B enables exports |
| C5 | `BP-FILE-CAPABILITY-CUSTODY-001` | 0/3/0 | N 006+008+009 | 4/0/0 | only if list B enables files or exports |
| C5 | `BP-FILE-REVOCATION-BOUNDARY-001` | 2/2/0 | N 006+009 | 4/0/0 | only if list B enables files or exports |

`BP-PILOT-OUTCOME-001` (C6, 8 cells) is not referenced and gets no row under either reading: it is a `ROADMAP_CANDIDATE` and the controlled release claims no outcome. One inconsistency to remove: OWNER-UX-001 option N cites 'the pilot's measurement instrument (`BP-PILOT-OUTCOME-001`, attendance)' as a reason to prefer portal attendance.

Two C1 items deserve a line each. `BP-AUDIT-INTEGRITY-001` carries three attached acceptance IDs; its only own (non-Blueprint-derived) one, `BP-AUDIT-EXPORT-AC-001`, is the criterion of the *disabled* audit-export row (the other two, `0068-R02` and `0140-R02`, fit): the tamper, truncation and backup/restore cases of that criterion belong to `BP-AUDIT-AC-001`'s mutation tests and should be re-homed. `BP-LEGAL-001` carries seven HR, admissions, transfer and specialist-family IDs; one of them (`0201-R02`, no protected-trait inputs without a field-specific basis) applies directly to the new onboarding rows (F-01).

### 4.5 Conditional list B rows (pre-disposed so either owner choice is covered)

| Row | Enable when | Cells A/N | Verdict | Main objection |
| --- | --- | --- | --- | --- |
| `BP-IDENTITY-MFA-001` | OWNER-IDENTITY-001 option A (TOTP for platform-operator and school-administrator principals) | 2/0 | ACCEPT+CHANGES | spec bullet 8.1 is stale; the profile must name factor details (F-08) |
| `BP-SESSION-ELEVATE-001` | OWNER-IDENTITY-001 option A | 1/0 | ACCEPT+CHANGES | needs the MFA row (F-08) |
| `BP-PAYMENT-REVERSAL-001` | enable whenever the school accepts any non-cash instrument (bank transfer, cheque); recommended regardless (F-04) | 1/0 | ACCEPT+CHANGES | recommend list A (F-04); refund/credit race AC fits in part |
| `BP-GRADE-MODERATE-001` | the school's written policy has a moderation stage (LB-07) | 2/0 | ACCEPT+CHANGES | LMS auto-grading AC has no subject; depends on the school's policy |
| `BP-GRADE-APPEAL-001` | the school's written policy has an appeal stage (LB-07); staff-recorded | 2/0 | ACCEPT+CHANGES | needs a staff-recorded reading; transcript AC has no subject |
| `BP-CRASH-EVENT-001` | LB-26 option A (backend only, scrubbed) | 1/1 | ACCEPT+CHANGES | analytics-consent AC has no subject |

Adding any other row to the subject costs its acceptance IDs and its own PENDING cells. List B rows are in `list_b_cost` (the brief's appendix, recomputed: all 45 rows together are 232 IDs and 81 cells; for example `BP-TENANT-DELETE-001` is 3 IDs and 2 cells). Rows from list C or from the full scope that the findings mention (`BP-SAAS-SUSPEND-001`, `BP-FEE-POLICY-DRAFT-001` and `-PUBLISH-001`, `BP-SUPPORT-EXCEPTIONAL-ACCESS-001`, the proposed onboarding rows) are new subject matter with cells of their own in the register.

### 4.6 Inherited APPLIES cells

| Criterion | Inherited cells | Confirmed | Disputed | Basis and thin rows |
| --- | --- | --- | --- | --- |
| AC-001 | 46 | 46 | 0 | authorized normal, empty and boundary outcomes exist for every row at its authoritative interface |
| AC-002 | 46 | 46 | 0 | every row has an input surface (DTO) or, for views, filters and cursors; row 25 has none of its own online-only (its obligations are carried by rows 24 and 26); thin on rows 25 |
| AC-003 | 46 | 46 | 0 | cross-tenant, cross-school and direct-object attacks are the core of LB-21; evidence needs two tenants and two sibling leaves in test (BP-AUTHORITY-AC-002) even for a one-school cohort; row 25 as for AC-002; thin on rows 25 |
| AC-004 | 46 | 46 | 0 | retry, concurrency and effect cardinality apply to every mutation; for read rows the declared cardinality is NONE and the criterion reduces to safe retry and no invented intent identifiers (BP-IDENTIFIER-CONTRACT-001); thin on rows 25, 28, 41, 42, 43, 45 |
| AC-005 | 3 | 0 | 3 | only the three offline-written cells (rows 25, 26, 30) are disputed; see their rescoping |
| AC-006 | 21 | 21 | 0 | the 21 rows with APPLIES carry money, school-local dates, or expiry windows (sessions, invitations) |
| AC-007 | 46 | 46 | 0 | every row handles personal or school data; minimization and redaction apply |
| AC-008 | 44 | 44 | 0 | every row has a screen or a visible state; for rows 7, 8 and 4 (no dedicated screen) the evidence is the states they cause; thin on rows 4, 7, 8 |
| AC-009 | 44 | 44 | 0 | as AC-008; locale fixtures: long multi-part names, local number/date formats; thin on rows 4, 7, 8 |
| AC-010 | 46 | 46 | 0 | migration, mixed-version coexistence (portal against a newer backend), rollback and restore; evidence LB-31/LB-32 |
| AC-011 | 46 | 46 | 0 | production signals per journey; evidence LB-33 |
| AC-012 | 46 | 46 | 0 | each controlling check must be shown able to fail (mutation proof) |
| AC-013 | 46 | 46 | 0 | this record supplies the explicit entry for every criterion; N/A entries remain proposals until their receipts exist |

List A: **523 confirmed, 3 disputed** (all AC-005, rows 25, 26 and 30: value unchanged, evidence basis re-scoped). Controls: 100 cells in C1, 10 in C2 (confirmed under the enabled branch, thin under the off branch) and 10 in C3 are confirmed (the C3 AC-011 evidence is that the off state holds: egress and CSP violations alert); 15 in C4 are disputed to N/A with the control (receipt RG-C6); 29 in C5 only count if list B enables files or exports.

### 4.7 Proposed N/A receipt groups

One receipt per group: the criterion-specific reason, the accountable approver (the owner named under OWNER-DOC-001 q1), the evidence, and the condition that re-opens it. Cells are listed in the JSON (`receipt_groups[].cells`).

| Group | Covers | Cells | Re-open if |
| --- | --- | --- | --- |
| RG-A1 | List A rows whose only temporal fact is a UTC instant (AC-006) | 3 | the row gains an effective-dated, scheduled or school-local-date behaviour |
| RG-A2 | List A rows with no BrightPath screen (AC-008, AC-009) | 4 | a BrightPath health or audit-write screen is added |
| RG-C1 | Contract and control rows with no school-local date or money (AC-006) | 5 | a payment provider or a calendar-bound behaviour is added to the control's scope |
| RG-C2 | Release controls: control-plane UTC windows (AC-006) | 8 | ADR-007 is amended to evaluate windows in a school calendar |
| RG-C3 | Controls with no BrightPath screen (AC-008, AC-009) | 16 (+2 conditional) | a BrightPath screen is added for the control; for BP-PRIVACY-RIGHTS-001 the cell is BLOCKED on LB-08, not part of this receipt |
| RG-C4 | Release controls with no operator screen (AC-008, AC-009) | 16 | an activation or trust screen is built |
| RG-C5 | Kept-off controls: product analytics and session replay (AC-005, AC-006, AC-008, AC-009) | 8 | LB-26 chooses option C (analytics or replay enabled) |
| RG-C6 | Native controls in a portal-only profile (all criteria, incl. inherited AC-007 and AC-010 to AC-013) | 39 | a Flutter artifact or any native-Bearer operation is admitted to the profile |
| RG-C7 | Conditional C2 branch receipts (crash diagnostics, lead capture) | 0 (+19 conditional) | the branch changes |
| RG-C8 | Conditional C5 receipts (files and exports) | 7 | files or exports stay disabled (the controls then get no row) |
| RG-B1 | List B BP-CRASH-EVENT-001 AC-006 (conditional) | 1 | event fields change |

### 4.8 Sibling rows referenced by list A acceptance IDs

The scenario behind each Blueprint-derived ID names the other rows it spans. 98 rows outside list A are named this way. Their dispositions (class meanings in the JSON, `sibling_class_meaning`):

ABSENCE_TEST 45; OUT_OF_PROFILE 17; CONTROL_IN_SUBJECT 10; DECISION_F13 4; DECISION_F01 3; DECISION_LB07 3; DECISION_F12 3; FULL_SCOPE_CONTROL_COVERED 2; DECISION_F06 2; DECISION_F05 2; ACCEPTED_LIMITATION 1; DECISION_LB26 1; DECISION_F08 1; DECISION_F04 1; SUBSUMED 1; DECISION_F11 1; DECISION_F09 1.

The ones that carry a decision or a limitation:

| Sibling | Register class | Disposition | Referenced by | Note |
| --- | --- | --- | --- | --- |
| `BP-ACCOUNT-STATUS-001` | pilot-atomic | ACCEPTED_LIMITATION | 1 row / 1 ID | acceptable without it, if the profile and runbook say why: authority derives only from grants (BP-AUTHZ-001), so grant plus session revocation contains staff exit and a compromised account; the residual risk is a still-valid provider credential, which the owner accepts in writing |
| `BP-ADMISSION-DECIDE-001` | pilot-atomic | DECISION_F01 | 2 rows / 3 IDs | admissions chain disabled; existing learners enter through the onboarding path |
| `BP-APPLICATION-SUBMIT-001` | pilot-atomic | DECISION_F01 | 2 rows / 4 IDs | admissions chain disabled; existing learners enter through the onboarding path |
| `BP-BLUEPRINT-0381-BFF-001` | full-scope-control | FULL_SCOPE_CONTROL_COVERED | 3 rows / 3 IDs | full-scope control for same-origin BFF routing; its obligations are carried by the rows' own 0381 ACs and ADR-005; the profile should cite it; outside the 216-cell wide subject (F-02): the owner accepts this disposition or brings it into the subject (12 PENDING cells) |
| `BP-CRASH-EVENT-001` | pilot-atomic | DECISION_LB26 | 1 row / 2 IDs | LB-26 option A enables it (pre-disposed in list B) |
| `BP-FEE-POLICY-DRAFT-001` | full-scope-atomic | DECISION_F06 | 2 rows / 2 IDs | fee drafting transition |
| `BP-FEE-POLICY-PUBLISH-001` | full-scope-atomic | DECISION_F06 | 3 rows / 3 IDs | fee publication transition |
| `BP-GRADE-APPEAL-001` | pilot-atomic | DECISION_LB07 | 6 rows / 18 IDs | enable only if the school's policy has an appeal stage (pre-disposed in list B) |
| `BP-GRADE-MODERATE-001` | pilot-atomic | DECISION_LB07 | 6 rows / 18 IDs | enable only if the school's policy has a moderation stage (pre-disposed in list B) |
| `BP-IDENTITY-MFA-001` | pilot-atomic | DECISION_F08 | 3 rows / 4 IDs | owner chooses under OWNER-IDENTITY-001 (pre-disposed in list B) |
| `BP-LEGACY-CREDENTIAL-RETIREMENT-001` | full-scope-control | FULL_SCOPE_CONTROL_COVERED | 1 row / 1 ID | cutover hygiene rehearsal; evidence belongs to LB-31; outside the 216-cell wide subject (F-02): the owner accepts this disposition or brings it into the subject (12 PENDING cells) |
| `BP-OFFER-RESPOND-001` | pilot-atomic | DECISION_F01 | 1 row / 2 IDs | admissions chain disabled |
| `BP-PAYMENT-REFUND-001` | pilot-atomic | DECISION_LB07 | 5 rows / 7 IDs | if the school refunds anything during the window, enable it; otherwise record that no refunds occur |
| `BP-PAYMENT-REVERSAL-001` | pilot-atomic | DECISION_F04 | 2 rows / 2 IDs | enable (pre-disposed in list B) |
| `BP-PROGRESSION-GRADUATE-001` | pilot-atomic | DECISION_F13 | 2 rows / 3 IDs | needed only if a year boundary falls inside the window |
| `BP-PROGRESSION-PROMOTE-001` | pilot-atomic | DECISION_F13 | 2 rows / 3 IDs | needed only if a year boundary falls inside the window |
| `BP-PROGRESSION-REENTER-001` | pilot-atomic | DECISION_F13 | 2 rows / 3 IDs | needed only if a year boundary falls inside the window |
| `BP-PROGRESSION-REPEAT-001` | pilot-atomic | DECISION_F13 | 2 rows / 3 IDs | needed only if a year boundary falls inside the window |
| `BP-RIGHTS-CORRECT-001` | pilot-atomic | DECISION_F12 | 1 row / 1 ID | manual handling through the school if counsel accepts (LB-08) |
| `BP-RIGHTS-ERASE-001` | pilot-atomic | DECISION_F12 | 1 row / 1 ID | manual handling through the school if counsel accepts (LB-08) |
| `BP-SAAS-SUSPEND-001` | pilot-atomic | DECISION_F05 | 1 row / 1 ID | enable, or state the entitlement runs past observation plus exit |
| `BP-SCHOOL-CREATE-001` | full-scope-atomic | SUBSUMED | 1 row / 1 ID | the first school's leaf/school pair is created by BP-TENANT-PROVISION-001; needed only to add a school later |
| `BP-SESSION-LIST-001` | full-scope-atomic | DECISION_F11 | 1 row / 1 ID | not needed if BP-SESSION-REVOKE-001 is scoped to self logout plus operator/administrator revoke-all |
| `BP-SUPPORT-EXCEPTIONAL-ACCESS-001` | full-scope-atomic | DECISION_F09 | 3 rows / 3 IDs | needed if the operator may search a tenant's audit facts |
| `BP-TENANT-CANCEL-001` | pilot-atomic | DECISION_F05 | 1 row / 1 ID | contract end is handled by the entitlement decision |
| `BP-TENANT-DELETE-001` | pilot-atomic | DECISION_F12 | 1 row / 1 ID | exit terms (LB-08) |

## 5. Contradictions between the profile, the specification, the ADRs and the owner decisions

| Finding | Between | Documents |
| --- | --- | --- |
| F-05 | code (SubscriptionGuard 402) vs profile section 3 (activation only) vs BP-ENTITLEMENT-001 | profile / spec / code |
| F-07 | ADR-006 decision 4 vs profile section 1 / LB-04 vs BP-TENANT-PROVISION-001 text | ADR-006 / profile / spec |
| F-08 | PRODUCT_SPEC section 8.1 bullet 1 vs SECURITY_SPEC section 1.6; OWNER-INVITE-001 vs OWNER-IDENTITY-001 | spec / spec / owner decisions |
| F-09 | profile section 2 (operator audit search) vs PRODUCT_SPEC section 3 and AC 0079-R01 | profile / spec |
| F-12 | profile list B (TENANT-DELETE by agreement) vs exports and rights disabled vs ADR-007 section 3 | profile / owner decisions / ADR-007 |
| F-15 | profile 'absent or denied' vs BP-RELEASE-AC-001 and ADR-007 section 3 | profile / spec / ADR-007 |
| F-16 | profile section 4 (PWA-fallback basis) vs section 6 (PWA off) vs BP-SURFACE-001 | profile / spec |
| F-17 | OWNER-ARTIFACT-001 (marketing outside the operation set) vs ADR-007 section 2 | owner decisions / ADR-007 |
| F-03 | profile section 6 (online-only) vs the rows' own AC text (offline replay, process restart) | profile / spec |
| F-20 | profile section 6 ('the server holds every acknowledged commit') vs OWNER-OPS-001 (RPO 24 hours) vs BP-PLATFORM-001 (state RPO honestly) | profile / owner decisions / spec |

Not contradictions, but consistent with the owner direction and worth keeping straight: D3.1 and D6 (D6 says the semantic gate is 'every requirement row its release profile enables', which is the first argument for the narrow reading, F-02; `DELIVERY_PLAN.md` R0 already adds the controls unless narrow is adopted, so the wide reading is the plan's default); D3.6 (portal-only) and the profile's attendance exception (F-16); D3.5 (ADR-007 unamended) and F-15.

## 6. Owner approval checklist

Each decision below is also written as a one-page packet (question, options with consequences and cost, recommendation, what stays disabled) in [`../owner-decisions/LB-06-REVIEW-DECISIONS.md`](../owner-decisions/LB-06-REVIEW-DECISIONS.md): K-14 as K14 and F-01 to F-09 as F01 to F09. The packets are the place to answer; this list is the index.

- [ ] **K-01** (OWNER-DOC-001): Name the accountable owner (q1) and the receipt form (q2): an owner-signed commit or PR approval recording the exact digests of the profile, the spec, the register and this record, issued only after K-14 is resolved. Until q2 is answered no N/A cell can be settled: they stay PENDING.
- [ ] **K-02** (OWNER-DOC-001 q4): Choose the subset reading. Recommended: wide (Option W). This record covers it; if the owner picks narrow, the 72 list A cells (65 APPLICABLE, 7 NOT_APPLICABLE) are the complete set and the governed edit must also clarify lines 721 and 1857 of PRODUCT_SPEC.md (finding F-02). Say also whether the two full-scope controls that list A acceptance IDs name (BP-BLUEPRINT-0381-BFF-001, BP-LEGACY-CREDENTIAL-RETIREMENT-001; 24 PENDING cells, no values proposed here) join the subject or stay covered by their dependent rows.
- [ ] **K-03** (F-01): Approve drafting the onboarding rows (or choose the minimal path) and the prerequisite definition for BP-ENROLMENT-CREATE-001; pick OWNER-FILE-001 option A, B or C and name the batch actor together with K-09: a school administrator (recommended) or the operator, which also needs BP-SUPPORT-EXCEPTIONAL-ACCESS-001. Until then the one REJECT stands and no learner can enter.
- [ ] **K-04** (F-04): Move BP-PAYMENT-REVERSAL-001 into list A (recommended), or state that only cash is accepted and a spec clarification makes FIN-CORRECTION the reversal.
- [ ] **K-05** (F-05): State that the activated entitlement runs past observation plus data return and that the operator ends it with BP-TENANT-RESTRICT-001, or enable BP-SAAS-SUSPEND-001 (and CANCEL).
- [ ] **K-06** (F-06): Amend BP-FEE-ITEM-001 to include a separately authorized draft-to-published transition (recommended), or enable the two fee-policy rows.
- [ ] **K-07** (F-07): Name the topology shape in LB-04 and the row text: standalone (root is the leaf, recommended) or group-of-one.
- [ ] **K-08** (F-08): OWNER-IDENTITY-001: enable MFA (2 list B rows, 3 cells, pre-disposed in 4.5) or set MFA off for the tenant in writing; correct the stale section 8.1 bullet in the governed edit.
- [ ] **K-09** (F-09): Scope the operator's audit search to platform control-plane facts (recommended) or enable BP-SUPPORT-EXCEPTIONAL-ACCESS-001; decide together with the batch actor in K-03, because control-plane scoping and an operator-run onboarding batch cannot both stand.
- [ ] **K-10** (F-03, F-18): Authorize the case-exclusion list (JSON `ac_fit`, every PARTIAL entry) as the profile's case-level N/A receipts, conditional on LB-18 evidence for the offline entries and on the RG-C6 conditions for the native ones, and the removal of the MISFIT acceptance IDs from the enabled rows, as one governed edit; state the reading of 'partial' in BP-DONE-AC-001 (strict: 125 IDs block approval; looser: the 31 MISFIT ones).
- [ ] **K-11** (section 4.7): Approve the N/A receipt groups RG-A1, RG-A2, RG-C1 to RG-C6 (RG-C7, RG-C8 and RG-B1 only for the branch the owner chooses). One receipt each: reason, approver, evidence, re-open condition.
- [ ] **K-12** (LB-26, LB-08): Answer LB-26 (crash diagnostics, keep analytics and replay off) and the LB-08 interim contact-form question; they settle the 18 BLOCKED cells (16 in C2, 2 in BP-PRIVACY-RIGHTS-001 depend on LB-08).
- [ ] **K-13** (F-12 to F-16, F-20): Activation-stage items, not approval blockers: exit terms (F-12), school calendar versus the cutover window (F-13), ADR-007 acceptance and LB-10 (F-14), the 'absent, not denied' build requirement (F-15, to LB-09/LB-12), the attendance-exception wording (F-16) and the recovery-point wording (F-20).
- [ ] **K-14** (this record): Resolve the independence limit (section 7) before K-01 and before any receipt binds this file's digest. Recommended: commission a second reviewer in a separate session (the review is repeatable from the brief and the script in section 8), or record the owner's explicit written acceptance of the shared parent session. Accepting this record as the LB-06 independent review without either would contradict the brief (lines 6 and 36-37) and PRODUCT_SPEC.md lines 1773-1776.
- [ ] **K-15** (after approval): The approved dispositions enter the register as new FIRST_SCHOOL_PORTAL_V1 rows (46 list A rows, every enabled list B row, the 27 controls of C1 to C4) in the governed, batched edit with `pending-bound-edits/`; the row-text amendments, the new rows, the MISFIT removals and the stale-bullet fix ride the same edit.

## 7. Method, independence and limits

**What I did.** Read the brief, the draft profile, `OWNER_MANDATE_DECISIONS_2026-10-07.md`, the launch census, all 19 files in `docs/product/owner-decisions/` at the base commit, ADR-005, ADR-006, ADR-007, the document-control, release-profile, global-acceptance, domain, control and owner-decision sections of `PRODUCT_SPEC.md` (lines 1 to 1861), `SECURITY_SPEC.md` section 1.6, the `DELIVERY_PLAN.md` D3/D6 record and the pending bound-edit patches. For every list A row and every control I read the row text, its own acceptance criterion and each attached Blueprint-derived criterion together with its trace chapter (`docs/architecture/bp-trace/*.md`: the source scenario, the requirements the scenario names), and checked its candidate and spans in `BLUEPRINT_RECONCILIATION.json` against the exact `BLUEPRINT.md` bytes. I recomputed every count in the brief from the register, parsed the profile's three lists and compared them with the register, searched all 787 register rows (173 pilot-template, 614 full-scope) for onboarding, import, restore and support-access siblings, and read `subscription.guard.ts` to check the 402 claim.

**What I did not do.** I ran no tests and read no implementation to judge whether a row is met: this is a requirement-subset review, not a code audit. I did not review school policy values (LB-07), legal text (LB-08) or the commercial terms. The AC fit classification (PARTIAL, MISFIT) is my judgment and is reproduced with each criterion's text and a one-line reason in the JSON so any entry can be re-judged; the cell dispositions are proposals. Nothing here is legal or safeguarding advice.

**Independence.** The reviewer is a workflow subagent with a fresh context (model `claude-sonnet-5-5`), spawned by the orchestrating workflow; it received only the inputs above and had no access to the preparer lane's reasoning. The preparer is the LANE-PROFILE documentation lane, whose ten commits on `origin/feature/release-profile` above the carrier `e75af030d` are, oldest first: `1741a818d` (D3/D6 posture, LB-03), `b4e2060f3` (draft profile, LB-05), `ee2c8dcec` (review brief), `9cce7e551` (owner decision packets and queue), `9650b1fab` (marketing claims, LB-27), `f3eecaa17` (INV-VERIFY-056 D6 note), `94e36d226` (marketing claims check), `3b342eb0c` (control prerequisites in the LB-06 question), `10ed681ba` (INV-VERIFY-056 Applies-to line) and `91176a963` (minor findings on the release docs). Of the inputs listed under 'What I did', the profile, brief, owner packets and queue, the DELIVERY_PLAN record and the pending bound-edit patches are outputs of those commits; the marketing code and tests of `9650b1fab` and `94e36d226` are not among the inputs.

**Verified in git.** All ten commits above and this record's first commit `11651214e` carry the identical trailer `Claude-Session: https://claude.ai/code/session_017XCGtKz4w83Z85s6ZKKV7D`; the ten preparer commits carry `Co-Authored-By: Claude Opus 5.5` and this record carries `Claude Sonnet 5.5`. Re-check: `git log --format='%H %(trailers:key=Claude-Session,valueonly)' e75af030d..11651214e`; the script in section 8 re-derives it. An earlier version of this section said the reviewer did not know whether the preparer ran under the same session; git answers it, and the answer is adverse. The trailer names the orchestrating session that every lane shares, so it does not prove one conversation context; it does show that preparer and reviewer have one parent session.

**What that means.** The brief asks for 'a different session' (line 6) and for a reviewer that 'must not be the preparer (this documentation lane and its session)' (lines 36-37); `OWNER_DECISION_QUEUE.md` says LB-06 'is done by a different session'; `PRODUCT_SPEC.md` lines 1773-1776 say the implementer cannot certify their own independent review; owner mandate D6 asks for an 'independently reviewed' disposition. This record meets the different-lane and fresh-context parts and does not demonstrably meet the different-session part. The owner will bind a receipt to this file's digest (OWNER-DOC-001 question 2), so the limit is stated here, in the header, in section 1 and in K-14 rather than left for the receipt to inherit: the independence this record can claim is a different lane and a fresh subagent context under one parent session, not a different session, organisation, model family or human.

**How to prove this review wrong.** F-01 fails if any row creates or imports a learner outside the admissions chain (search the register for `ONBOARD|IMPORT|ROSTER`, as I did, or read BP-SPAN-0334 as already approving a roster authority). F-04 fails if a spec line makes BP-FIN-CORRECTION-001 cover reversal of a manual settlement. F-05 fails if an enabled row governs the entitlement's end or if `SubscriptionGuard` lets expired tenants reach recovery routes. F-06 fails if the BP-FEE-ITEM-001 text includes a separately authorized publish transition. F-09 fails if the profile scopes operator search to control-plane facts. The fit classification fails entry by entry on re-reading the criterion text in the JSON. The independence finding fails if `git log` shows a different `Claude-Session` trailer on any of the ten preparer commits. The tallies fail if the script in section 8 exits 1 (a missing, duplicate or extra cell, a changed tally, digest or line range).

## 8. Regenerating and checking the numbers

From the repository root (Python 3, standard library only). The script is a check, not a printer: it recomputes the register's PENDING cells and every digest, asserts the expected constants as code,
re-derives the Blueprint line ranges and the independence facts, and exits 1 with one line per failure. Optional arguments (result JSON, register, specification, this file) point it at scratch copies,
which is how the mutation proof below drives it.

```sh
python3 - <<'PY'
import bisect, collections, csv, hashlib, json, re, subprocess, sys

# Optional arguments let the mutation proof below run this same code on scratch copies.
a = sys.argv[1:]
base = "docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT"
res = a[0] if len(a) > 0 else base + ".json"
reg = a[1] if len(a) > 1 else "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
spec = a[2] if len(a) > 2 else "docs/product/PRODUCT_SPEC.md"
md = a[3] if len(a) > 3 else base + ".md"

bad = []
def check(ok, msg):
    if not ok:
        bad.append(msg)
sha = lambda p: hashlib.sha256(open(p, "rb").read()).hexdigest()
norm = lambda s: re.sub(r"\s+", " ", s).strip()
R = json.load(open(res, encoding="utf-8"))
MD = open(md, encoding="utf-8").read()
SPEC = norm(open(spec, encoding="utf-8").read())

# 1. Digests: the register and specification the review was bound to, and this JSON as recorded in the Markdown.
check(sha(reg) == R["inputs"]["register"]["sha256"], "register digest differs from the recorded one")
check(sha(spec) == R["inputs"]["product_spec"]["sha256"], "PRODUCT_SPEC.md digest differs from the recorded one")
check(sha(res) in MD, "the Markdown does not record the SHA-256 of this JSON")

# 2. Every PENDING cell of the subject is recorded exactly once, under the right group.
rows = {r["requirement_id"]: r for r in csv.DictReader(open(reg, encoding="utf-8")) if r["profile_id"] == "PILOT_TEMPLATE_UNAPPROVED"}
acs = [k for k in next(iter(rows.values())) if k.startswith("BP_GLOBAL")]
S = R["scope"]
G = {"A": S["list_a"], "C1": S["C1"], "C2": S["C2"], "C3": S["C3"], "C4": S["C4"], "C5": S["C5"], "B-conditional": S["list_b_conditional"]}
want = {(rid, "BP-GLOBAL-AC-" + k[-3:]): g for g, ids in G.items() for rid in ids for k in acs if rows[rid][k] == "PENDING"}
pend = [c for c in R["cells"] if c["current"] == "PENDING"]
got = collections.Counter((c["requirement_id"], c["criterion"]) for c in pend)
check(not set(want) - set(got), "missing cells: %s" % sorted(set(want) - set(got))[:3])
check(not set(got) - set(want), "extra cells: %s" % sorted(set(got) - set(want))[:3])
check(all(v == 1 for v in got.values()), "duplicated cells: %s" % [k for k, v in got.items() if v > 1][:3])
check(all(want.get((c["requirement_id"], c["criterion"])) == c["group"] for c in pend), "a cell's group differs from the group of its requirement")
check(len(want) == 321 and len(pend) == 321, "the subject is %d register cells and %d recorded cells, expected 321" % (len(want), len(pend)))
check(len({c["cell_id"] for c in R["cells"]}) == len(R["cells"]) == 339, "cell ids are not 339 unique records")
inh = [c for c in R["cells"] if c["current"] == "APPLIES"]
check(len(inh) == 18 and all(rows[c["requirement_id"]]["BP_GLOBAL_AC_" + c["criterion"][-3:]] == "APPLIES" for c in inh), "the disputed inherited cells are not 18 APPLIES cells of the register")

# 3. Tallies as constants, and the recorded tallies agree with the cells.
t = collections.defaultdict(collections.Counter)
for c in pend:
    t[c["group"]][c["disposition"]] += 1
tri = lambda g: (t[g]["APPLICABLE"], t[g]["NOT_APPLICABLE"], t[g]["BLOCKED"])
EXPECT = {"A": (65, 7, 0), "C1": (113, 45, 2), "C2": (0, 0, 16), "C3": (8, 8, 0), "C4": (0, 24, 0), "C5": (16, 7, 0), "B-conditional": (9, 1, 0)}
for g, e in EXPECT.items():
    check(tri(g) == e, "group %s tally %s != %s" % (g, tri(g), e))
    jt = R["tallies"]["by_group"][g]
    check((jt["APPLICABLE"], jt["NOT_APPLICABLE"], jt["BLOCKED"], jt["total"]) == e + (sum(e),), "tallies.by_group[%s] differs from the cells" % g)
add = lambda gs: tuple(sum(tri(g)[i] for g in gs) for i in range(3))
narrow, wide, wide5 = add(["A"]), add(["A", "C1", "C2", "C3", "C4"]), add(["A", "C1", "C2", "C3", "C4", "C5"])
check((narrow, sum(narrow)) == ((65, 7, 0), 72), "narrow subject is %s, expected 72 = 65 / 7 / 0" % (narrow,))
check((wide, sum(wide)) == ((186, 84, 18), 288), "wide subject is %s, expected 288 = 186 / 84 / 18" % (wide,))
check((wide5, sum(wide5)) == ((202, 91, 18), 311), "wide subject with C5 is %s, expected 311 = 202 / 91 / 18" % (wide5,))
dd = collections.Counter(c["disposition"] for c in R["cells"])
check(dict(dd) == {"APPLICABLE": 214, "NOT_APPLICABLE": 107, "BLOCKED": 18}, "cell dispositions are %s" % dict(dd))

# 4. Receipt groups: every N/A proposal names a group, and each group lists exactly the cells that name it.
rg = {g["id"]: g for g in R["receipt_groups"]}
na = [c for c in R["cells"] if c["disposition"] == "NOT_APPLICABLE"]
check(all(c["receipt_group"] in rg for c in na), "a NOT_APPLICABLE cell names no defined receipt group")
for gid, g in rg.items():
    members = sorted(c["cell_id"] for c in na if c["receipt_group"] == gid)
    check(sorted(g["cells"]) == members and g["n_cells"] == len(members), "receipt group %s differs from the cells that name it" % gid)
check(len(na) == 107 and sum(1 for g in rg.values() if g["n_cells"]) == 10, "N/A cells are not 107 in 10 receipt groups")

# 5. A bare N/A is never proposed (PRODUCT_SPEC.md lines 711-715, BP-GLOBAL-AC-013).
def proposed(o):
    if isinstance(o, dict):
        for k, v in o.items():
            if k == "proposed_value":
                yield v
            yield from proposed(v)
    elif isinstance(o, list):
        for v in o:
            yield from proposed(v)
check(set(proposed(R)) <= {"APPLIES", "PENDING"}, "a proposed_value is not APPLIES or PENDING: %s" % sorted(set(proposed(R)) - {"APPLIES", "PENDING"}))
check(all(c["proposed_value"] == "PENDING" and c["value_after_receipt"] == "N/A:<decision-receipt-ref of %s>" % c["receipt_group"] for c in na), "a NOT_APPLICABLE cell is not PENDING with its receipt template")
check(all(c["proposed_value"] == "APPLIES" for c in R["cells"] if c["disposition"] == "APPLICABLE"), "an APPLICABLE cell does not propose APPLIES")
check(all(c["proposed_value"] == "PENDING" for c in R["cells"] if c["disposition"] == "BLOCKED"), "a BLOCKED cell does not stay PENDING")

# 6. Row verdicts, acceptance-ID fit, and the register's acceptance IDs and texts.
check([r["requirement_id"] for r in R["rows"]] == S["list_a"], "rows are not the 46 list A rows in order")
check(dict(collections.Counter(r["verdict"] for r in R["rows"])) == {"ACCEPT": 10, "ACCEPT_WITH_CHANGES": 35, "REJECT": 1}, "row verdicts are not 10 / 35 / 1")
fit = collections.Counter(e["fit"] for e in R["ac_fit_list_a"])
check(dict(fit) == {"FIT": 137, "PARTIAL": 94, "MISFIT": 31, "META": 1}, "list A acceptance-ID fit is %s, expected 137 / 94 / 31 / 1" % dict(fit))
fitc = collections.Counter(e["fit"] for e in R["ac_fit_controls"])
check(dict(fitc) == {"FIT": 101, "PARTIAL": 30, "MISFIT": 10}, "control acceptance-ID fit is %s, expected 101 / 30 / 10" % dict(fitc))
check(dict(R["tallies"]["acceptance_id_fit_list_a"]) == {"FIT": 137, "PARTIAL": 94, "MISFIT": 31, "META": 1, "total": 263}, "tallies.acceptance_id_fit_list_a differs from the entries")
for coll, table in (("rows", "ac_fit_list_a"), ("controls", "ac_fit_controls")):
    for r in R[coll]:
        if "acceptance_ids" not in r:
            continue
        rid = r["requirement_id"]
        ids = rows[rid]["acceptance_ids"].split("|")
        es = [e for e in R[table] if e["requirement_id"] == rid]
        c = collections.Counter(e["fit"] for e in es)
        check(r["acceptance_ids"] == ids and sorted(e["ac_id"] for e in es) == sorted(ids), "%s: acceptance IDs differ from the register" % rid)
        check(all(r["ac_fit"][k] == c[k] for k in ("FIT", "PARTIAL", "MISFIT", "META")) and r["ac_fit"]["total"] == len(es), "%s: ac_fit counts differ from its entries" % rid)
        if coll == "rows":
            check(("CASE_EXCLUSION_RECEIPTS" in r["changes"]) == (c["PARTIAL"] > 0) and ("AC_REMOVE_OR_REHOME" in r["changes"]) == (c["MISFIT"] > 0), "%s: change classes differ from its entries" % rid)
for e in R["ac_fit_list_a"] + R["ac_fit_controls"]:
    tx = norm(e["text"])
    check(tx in SPEC, "%s: text is not in PRODUCT_SPEC.md" % e["ac_id"])
    if e["ac_id"].startswith("BP-BLUEPRINT-"):
        check(tx.startswith("%s (owner %s): " % (e["ac_id"], e["requirement_id"])), "%s: text does not name its ID and owner" % e["ac_id"])

# 7. Offline and native exclusions carry their LB-18 or RG-C6 condition; the safety-relevant clauses stay as absence tests.
SAFETY = ["BP-BLUEPRINT-0185-R01-AC-001", "BP-BLUEPRINT-0317-R01-AC-001", "BP-BLUEPRINT-0317-R02-AC-001", "BP-BLUEPRINT-0317-R03-AC-001",
          "BP-BLUEPRINT-0154-R01-AC-001", "BP-BLUEPRINT-0104-R01-AC-001", "BP-BLUEPRINT-0104-R02-AC-001", "BP-BLUEPRINT-0123-R01-AC-001"]
byid = {e["ac_id"]: e for e in R["ac_fit_list_a"]}
for e in R["ac_fit_list_a"] + R["ac_fit_controls"]:
    if e["fit"] != "FIT" and {"OFFLINE", "NATIVE"} & set(e["tags"]):
        check(e.get("exclusion_conditional_on") and e.get("reopen_if"), "%s: offline or native exclusion has no condition or re-open condition" % e["ac_id"])
for i in SAFETY:
    check(byid[i]["fit"] == "PARTIAL" and byid[i].get("absence_test"), "%s: safety-relevant clause is not a PARTIAL absence test" % i)

# 8. Sources: span digests equal the BLUEPRINT.md bytes and every line range ends on the span's last byte.
M = json.load(open("docs/architecture/BLUEPRINT_RECONCILIATION.json", encoding="utf-8"))
BP = open("BLUEPRINT.md", "rb").read()
check(hashlib.sha256(BP).hexdigest() == R["inputs"]["blueprint"]["sha256"], "BLUEPRINT.md digest differs from the recorded one")
nl = [i for i, b in enumerate(BP) if b == 10]
line = lambda off: bisect.bisect_left(nl, off) + 1
spans = {s["id"]: s for seg in M["segments"] for s in seg["spans"]}
refs = 0
for r in R["rows"] + R["controls"]:
    src = r.get("sources")
    if not src:
        continue
    check(len(src["span_ids"]) == len(src["line_ranges"]), "%s: span and line-range lists differ in length" % r["requirement_id"])
    for sid, lr in zip(src["span_ids"], src["line_ranges"]):
        s = spans[sid]
        refs += 1
        check(hashlib.sha256(BP[s["start"]:s["end"]]).hexdigest() == s["sha256"], "%s: span %s digest differs from BLUEPRINT.md" % (r["requirement_id"], sid))
        check(lr == "%d-%d" % (line(s["start"]), line(s["end"] - 1)), "%s: line range %s of %s is not %d-%d" % (r["requirement_id"], lr, sid, line(s["start"]), line(s["end"] - 1)))
check(refs == 358, "expected 358 span references, found %d" % refs)

# 9. Independence facts (section 7), re-derived from git when the history is present.
def git(*x):
    return subprocess.run(["git"] + list(x), capture_output=True, text=True, check=True).stdout
try:
    revs = git("rev-list", "--reverse", "e75af030d..91176a963").split()
except Exception:
    revs = None
if revs is None:
    print("SKIPPED: git history is not available; run the git command in section 7")
else:
    P, V = R["preparer"], R["reviewer"]
    check(revs == P["commits"] and len(revs) == 10, "preparer.commits differs from git rev-list e75af030d..91176a963")
    for who, cs in ((P, P["commits"]), (V, [V["first_record_commit"]])):
        for c in cs:
            m = git("log", "-1", "--format=%B", c)
            check("Claude-Session: " + V["session_trailer"] in m, "commit %s lacks the shared Claude-Session trailer" % c[:9])
            check("Co-Authored-By: " + who["co_authored_by"] + " <" in m, "commit %s lacks Co-Authored-By: %s" % (c[:9], who["co_authored_by"]))

# 10. The Markdown renders the JSON's findings, checklist and headline numbers.
for f in R["findings"]:
    check(f["summary"] in MD, "%s: summary differs between the JSON and the Markdown" % f["id"])
    check("Decision: " + f["decision"] + " Recommended: " + f["recommended"] in MD, "%s: decision or recommendation differs between the JSON and the Markdown" % f["id"])
    check("Cost: " + f["cost"] + " Until decided: " + f["until_decided"] in MD, "%s: cost or until-decided differs between the JSON and the Markdown" % f["id"])
    check("Evidence: " + "; ".join(f["evidence"]) + "." in MD, "%s: evidence differs between the JSON and the Markdown" % f["id"])
for k in R["owner_checklist"]:
    check("**%s** (%s): %s" % (k["id"], k["ref"], k["action"]) in MD, "%s: checklist item differs between the JSON and the Markdown" % k["id"])
for needle in ("**10 ACCEPT, 35 ACCEPT_WITH_CHANGES, 1 REJECT**", "wide total **186 / 84 / 18**", "137 fit, 94 fit in part", "31 have no subject",
               "523 of 526 confirmed", "107 NOT_APPLICABLE cells"):
    check(needle in MD, "the Markdown lacks the headline %r" % needle)

if bad:
    print("FAILED: %d check(s)" % len(bad))
    for b in bad:
        print(" -", b)
    sys.exit(1)
print("OK: %d PENDING cells in scope, each recorded once; narrow %d, wide %d %s, wide with C5 %d" % (len(want), sum(narrow), sum(wide), wide, sum(wide5)))
print("    verdicts %s; list A fit %s; %d N/A cells in %d receipt groups; %d line ranges re-derived" % (dict(collections.Counter(r["verdict"] for r in R["rows"])), dict(fit), len(na), sum(1 for g in rg.values() if g["n_cells"]), refs))
PY
```

On success it prints the headline line and exits 0. The constants it asserts: 72 + 216 + 23 + 10 = 321 PENDING cells in scope, none missing, extra or duplicated, each under the group of its requirement; narrow 72 = 65 / 7 / 0,
wide 288 = 186 / 84 / 18, wide with C5 311 = 202 / 91 / 18; row verdicts 10 / 35 / 1; list A acceptance-ID fit 137 / 94 / 31 / 1 and control fit 101 / 30 / 10; 107 NOT_APPLICABLE cells in 10 receipt groups;
358 Blueprint line ranges re-derived from the manifest and `BLUEPRINT.md`. The brief's own script (`FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW.md`, last section) reproduces its counts unchanged.

### Mutation proof

The checker is evidence only if it can fail. This second script extracts the checker from this file, runs it on scratch copies (in the system temporary directory) of the JSON, the register and this file, and requires
exit 0 for the two baselines and exit 1 for each mutation. Each scratch copy's digests are re-signed first, so the mutated assertion itself has to catch the change; the two digest mutations are the exception.
It leaves the repository untouched and needs the git history for the independence mutation.

```sh
python3 - <<'PY'
import copy, csv, hashlib, io, json, re, subprocess, sys, tempfile

D = "docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_REVIEW_RESULT"
REG = "docs/product/PRODUCT_REQUIREMENT_REGISTER.csv"
SPEC = "docs/product/PRODUCT_SPEC.md"
FENCE = "`" * 3
md_text = open(D + ".md", encoding="utf-8").read()
checker = re.findall(FENCE + r"sh\npython3 - <<'PY'\n(.*?)\nPY\n" + FENCE, md_text.split("\n## 8. ")[1], re.S)[0]
R0 = json.load(open(D + ".json", encoding="utf-8"))
reg_bytes = open(REG, "rb").read()
sha = lambda b: hashlib.sha256(b).hexdigest()
json_sha0 = sha(open(D + ".json", "rb").read())
assert md_text.count(json_sha0) == 1, "the Markdown must record the JSON digest exactly once"

def run(label, R, reg_rows=None, expect=1, sign_register=True, sign_markdown=True):
    """Write scratch copies, optionally re-sign the digests, run the checker, require the expected exit code."""
    with tempfile.TemporaryDirectory() as d:
        regp, resp, mdp = d + "/register.csv", d + "/result.json", d + "/result.md"
        if reg_rows is None:
            open(regp, "wb").write(reg_bytes)
        else:
            out = io.StringIO()
            w = csv.DictWriter(out, fieldnames=list(reg_rows[0].keys()), lineterminator="\n")
            w.writeheader()
            w.writerows(reg_rows)
            open(regp, "w", encoding="utf-8", newline="").write(out.getvalue())
        if sign_register:
            R["inputs"]["register"]["sha256"] = sha(open(regp, "rb").read())
        open(resp, "w", encoding="utf-8").write(json.dumps(R, indent=1, ensure_ascii=False) + "\n")
        open(mdp, "w", encoding="utf-8").write(md_text.replace(json_sha0, sha(open(resp, "rb").read())) if sign_markdown else md_text)
        p = subprocess.run([sys.executable, "-I", "-", resp, regp, SPEC, mdp], input=checker, capture_output=True, text=True)
    first = next((l[3:] for l in p.stdout.splitlines() if l.startswith(" - ")), p.stdout.strip().splitlines()[0] if p.stdout.strip() else p.stderr.strip()[-120:])
    ok = p.returncode == expect
    print("%-4s %-58s exit %d  %s" % ("ok" if ok else "FAIL", label, p.returncode, first[:96]))
    return ok

def register_rows():
    return list(csv.DictReader(io.StringIO(reg_bytes.decode("utf-8"))))

def cell(R, pred):
    return next(c for c in R["cells"] if pred(c))

results = []
M = lambda *a, **k: results.append(run(*a, **k))
M("baseline: the committed record", copy.deepcopy(R0), expect=0, sign_register=False, sign_markdown=False)
M("baseline: re-signed copy with no mutation", copy.deepcopy(R0), expect=0)

R = copy.deepcopy(R0); R["cells"].remove(cell(R, lambda c: c["current"] == "PENDING" and c["group"] == "A")); M("delete a cell", R)
R = copy.deepcopy(R0); R["cells"].append(copy.deepcopy(cell(R, lambda c: c["current"] == "PENDING" and c["group"] == "A"))); M("duplicate a cell", R)
R = copy.deepcopy(R0); x = copy.deepcopy(cell(R, lambda c: c["current"] == "PENDING" and c["group"] == "A")); x["criterion"] = "BP-GLOBAL-AC-003"; x["cell_id"] = x["requirement_id"] + "/AC-003"; R["cells"].append(x); M("add an extra cell", R)
rr = register_rows(); r = next(r for r in rr if r["requirement_id"] == "BP-TENANT-PROVISION-001" and r["profile_id"] == "PILOT_TEMPLATE_UNAPPROVED"); assert r["BP_GLOBAL_AC_005"] == "PENDING"; r["BP_GLOBAL_AC_005"] = "APPLIES"
M("settle a PENDING cell in the register", copy.deepcopy(R0), reg_rows=rr)
rr = register_rows(); r = next(r for r in rr if r["requirement_id"] == "BP-TENANT-PROVISION-001" and r["profile_id"] == "PILOT_TEMPLATE_UNAPPROVED"); assert r["BP_GLOBAL_AC_001"] == "APPLIES"; r["BP_GLOBAL_AC_001"] = "PENDING"
M("add a new PENDING cell in the register", copy.deepcopy(R0), reg_rows=rr)
R = copy.deepcopy(R0); R["inputs"]["register"]["sha256"] = "0" * 64; M("corrupt the recorded register digest", R, sign_register=False)
R = copy.deepcopy(R0); R["statement"] += " "; M("edit the JSON without updating the digest in the Markdown", R, sign_markdown=False)
R = copy.deepcopy(R0); cell(R, lambda c: c["current"] == "PENDING" and c["disposition"] == "APPLICABLE")["disposition"] = "NOT_APPLICABLE"; M("flip a cell disposition", R)
R = copy.deepcopy(R0); R["rows"][0]["verdict"] = "REJECT"; M("flip a row verdict", R)
R = copy.deepcopy(R0); cell(R, lambda c: c["group"] == "C1" and c["current"] == "PENDING")["group"] = "C4"; M("relabel a cell's group (C1 to C4)", R)
R = copy.deepcopy(R0); R["ac_fit_list_a"][5]["text"] += " (edited)"; M("tamper with an ac_fit text", R)
R = copy.deepcopy(R0); next(e for e in R["ac_fit_list_a"] if e["fit"] == "PARTIAL")["fit"] = "FIT"; M("flip an acceptance-ID fit class", R)
R = copy.deepcopy(R0); cell(R, lambda c: c["disposition"] == "NOT_APPLICABLE")["proposed_value"] = "N/A"; M("emit a bare N/A as a proposed value", R)
R = copy.deepcopy(R0); g = next(g for g in R["receipt_groups"] if g["id"] == "RG-C1"); g["cells"].pop(); M("drop a cell from its receipt group", R)
R = copy.deepcopy(R0); del next(e for e in R["ac_fit_list_a"] if "OFFLINE" in e["tags"] and e["fit"] != "FIT")["reopen_if"]; M("remove an offline exclusion's re-open condition", R)
R = copy.deepcopy(R0); next(e for e in R["ac_fit_list_a"] if e["ac_id"] == "BP-BLUEPRINT-0185-R01-AC-001")["fit"] = "MISFIT"; M("send a safety clause back to MISFIT removal", R)
R = copy.deepcopy(R0); s = R["rows"][0]["sources"]; a, b = s["line_ranges"][0].split("-"); s["line_ranges"][0] = "%s-%d" % (a, int(b) + 1); M("move a Blueprint line range one line late", R)
R = copy.deepcopy(R0); R["preparer"]["commits"].pop(); M("drop a preparer commit from the independence record", R)
R = copy.deepcopy(R0); R["findings"][0]["cost"] += " (edited)"; M("change a finding's cost in the JSON only", R)

print("%d of %d runs behaved as required" % (sum(results), len(results)))
sys.exit(0 if all(results) else 1)
PY
```

The mutations: delete, duplicate or add a cell; settle a PENDING cell or add a new PENDING cell in the register copy; corrupt the recorded register digest; edit the JSON without updating its digest here;
flip a cell disposition, a row verdict or an acceptance-ID fit class; relabel a cell's group; tamper with an ac_fit text; emit a bare `N/A`; drop a cell from its receipt group; remove an offline exclusion's
re-open condition; send a safety clause back to MISFIT; move a Blueprint line range one line late; drop a preparer commit from the independence record; change a finding's cost in the JSON only.

JSON map: `scope` (including `not_in_subject_full_scope_controls`), `regenerated_counts`, `tallies`, `findings`, `rows` (verdict, objections, change classes, fit counts, sources with re-derived line ranges, control
dependencies), `controls`, `list_b_conditional`, `list_b_cost`, `cells` (one record per PENDING cell and per disputed inherited cell: `disposition`, `proposed_value` which is only `APPLIES` or `PENDING`,
`value_after_receipt`, `receipt_group`, `applicability_blocked_on`, `evidence_blocked_on`, `evidence_target`, `reason`, `branches`), `ac_fit_list_a` and `ac_fit_controls` (every attached acceptance ID with its text,
fit class, tags and note; offline and native non-fits add `exclusion_conditional_on` and `reopen_if`, and the safety-relevant ones `absence_test`), `siblings`, `inherited_list_a`, `receipt_groups`,
`owner_checklist`, and `reviewer`, `preparer` and `independence` for the section 7 facts.
