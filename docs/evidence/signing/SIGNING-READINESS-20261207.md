# Signing readiness — 2026-12-07

Status: read-and-record evidence and owner-only signing preparation, NOT an
approval. Source baseline: `744c0648c6eae4f773729a9765290713aed15eec` (local
`origin/dev`). Worker branch: `docs/p11-sign-readiness-20261207`. No canonical
receipt, register, ADR, threat-model status or release profile is changed by
this work.

## Answer for the owner

The owner can review two narrow decision texts now. Owner-run SIGN remains gated
on independent re-verification of the R2 identity/key-binding correction below
and an absolute allowed-signers path supplied by the owner:

1. The 126-cell receipt, accepting APPLIES evidence obligations only.
2. `OWNER_DECISIONS_2026-11-19.md`, confirming its three recorded direction and
   delegation decisions, not completion of those decisions.

PROFILE-R2, ADR-012 custody acceptance, its threat model, the second ADR-007
launch amendment, and the native profile approval are NOT YET signable.
File/exposure exclusions and the per-cell R2 draft receipts are also NOT YET. No
script is supplied for a blocked object. A design signature is not activation;
conversely, an explicit pre-signature condition cannot be deferred to
activation.

“SIGNABLE NOW” means the document can be offered for the owner's decision, not
that this worker has inspected a signing key, verified the owner's
configuration, or established release readiness. Only the owner can perform the
actual signature.

## Basis, authority and evidence limits

- Read both complete model scripts named in the task, `sign-trust-r3.sh` and
  `sign-trust-r4.sh`, in the external `tools/session-20261127/` directory. They
  are historical models, not commands to rerun: R3/R4 already read SIGNED and R4
  expects ADR-007's superseded `0bebb15a…` digest.
- Applied `CTO-PLAN100-RULINGS-001`, line 294 of the supplied external
  `roadmap/decisions.jsonl`, together with section 4 of the supplied
  `roadmap/evidence/plan-to-100-20261207.md`. The rulings are delegated design
  decisions, not signatures or evidence closure. In particular D1–D3 APPLY,
  sign-in needs one session per declared attempt, Q12 uses school-scoped typed
  duplicate conflicts without merge, Q13 separates data classes, Q16 reuses the
  five outcomes, and BP-RECON-001 attaches reviewed allocation to row 793. Lease
  values still require measurement; deferred provider revocation must implement
  the capability/tombstone flow. Do not re-ask these ruled choices.
- Task names below are the exact plan labels, not invented job identifiers. The
  plan calls its table proposed work (lines 266–274); it does not establish
  which worker is running. Live assignment/ETA is NOT DECIDABLE from this repo
  or that plan. “Not assigned in supplied plan” is an orchestration gap, not
  permission to omit the precondition.
- Existing test source and historical result records are identified as such. No
  backend, portal, Flutter, device, provider, staging or full-gate pass is
  claimed from this session. Actual checks here: the read-only source audit,
  reconciliation `--check`, nine preview-only tests, and both scripts' `show`.
- No private key, `.env`, keychain, hosted service or GitHub write was used. A
  read-only historical Git signature query reported
  `error: gpg.ssh.allowedSignersFile needs to be configured and exist for ssh signature verification`.
  That original query did not establish key matching. The original substring
  guards did not establish the exact owner principal or registered fingerprint;
  the independent verifier's AST counterexamples did not create or verify any
  signature. The R2 correction below pins the historical receipt fingerprint,
  checks the configured public key and runtime-supplied allowed-signers entry,
  and compares the exact principal AND fingerprint at all four verification
  guards. It does not establish that the owner's actual configuration or
  allowed-signers file is ready; those remain owner-only runtime checks.

Citation aliases used below (all repository-relative):

- R2 = `docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md`.
- Owed = `docs/evidence/profile-r2-owed-before-signature-20261202.md`.
- Answer = `docs/product/owner-decisions/PROFILE_R2_ANSWER_SHEET_20261129.md`.
- Corrected = `docs/product/receipts/PROFILE-R2-REBIND-PROPOSAL-20261202-R2.md`.
- Control = `docs/evidence/r2-response-control-evidence-20261202.md`.
- ADR12 = `docs/architecture/ADR/ADR-012-NATIVE-SESSION-CUSTODY.md`.
- TM = `docs/security/threat-models/TM-NATIVE-SESSION-CUSTODY.md`.
- Native-readiness = `docs/evidence/adr012-f1-f15-readiness-20261130.md`.
- Native-followup = `docs/evidence/adr012-open-findings-20261130.md`.
- Plan = the supplied external `roadmap/evidence/plan-to-100-20261207.md`.

## 1. PROFILE-R2 / FIRST_SCHOOL_PORTAL_V1 — NOT YET

Its binding rule is explicit: R2:332–398 and :509–510 require all section 8
engineering/review work and exact-byte checks before offering it to sign.
`CONFIRM WITH CHANGES` is not an escape from that rule (Answer:292–303). It is
design confirmation only even when signed (R2:287–308).

### Required work, including every numbered Owed item

| Precondition                                                                                                                           | Met?                                                | Evidence / precise missing work                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Task that closes it                                                                                             |
| -------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Historical classification/amendment texts exist; 55-row/three-row split and own AC definitions                                         | MET as text only                                    | R2:141–149, :334–339; `PROFILE-R2-PER-ID-TRACEABILITY-DRAFT.md:7–38` names six classifications and thirteen control cells. DEFINED is not satisfied.                                                                                                                                                                                                                                                                                                                                                     | R2-review verifies current evidence, not a new owner decision                                                   |
| Owed 1: durable per-ID/profile receipts after classification, including control D1–D3                                                  | UNMET (drafts exist)                                | R2:342–348. `docs/product/receipts/drafts-20261202/INDEX.md:3–6,12–33` explicitly says none accepted/applied; all twenty cell drafts say independent review NOT PERFORMED. D1–D3 are now APPLIES under the CTO ruling, but that neither signs nor supplies evidence. Four register rows 790–793 still have thirteen PENDING cells each. Whether the other 36 AC-001..012 cells on rows 790–792 need their own receipts remains undecided (Owed:19); do not conflate the 16-cell draft with all 52 cells. | R2-review; canonical integrator; owner competent receipts after review                                          |
| Owed 2: row 16 and 17 AC-005/006 evidence and competent durable receipts                                                               | UNMET                                               | R2:349–354. Both register lines 5/6 still have AC-005/006 PENDING. Four CELL-016/017 drafts are PARTIAL; their money-absence/calendar and device-side evidence/review remain owed (`INDEX.md:28–31`). Owner APPLIES answers exist (Answer:20,34,48,62), not a signature.                                                                                                                                                                                                                                 | R2-review; physical-device evidence owner; canonical integrator                                                 |
| Owed 3: both accepted-offer and existing-roster enrolment routes, governing qualification of AC 0470-R04                               | UNMET                                               | R2:355–363; Owed:47–66; `docs/evidence/profile-r2-independent-review-20261201.md:73–81` is explicitly PARTIAL / NOT VERIFIED. Existing-roster HTTP/concurrency proof and the governed qualification of PRODUCT_SPEC:10316 are not supplied by a predicate read. Keep both routes.                                                                                                                                                                                                                        | R2-review; real-PG enrolment/HTTP proof needs assignment (PG-auth-effects is auth, not an enrolment-race proof) |
| Owed 4: independently reclassify/dispose of parent BP-ENROLMENT-CREATE-001 REJECT                                                      | UNMET                                               | `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.md:49` retains REJECT; R2:359–363. The 12-01 ACCEPT_WITH_CHANGES recommendation is not a competent disposition (Owed:68–82). Register APPROVED_REQUIREMENT does not silently repair the disagreement.                                                                                                                                                                                                                        | R2-review; competent governed disposition; owner receipt                                                        |
| One versioned prerequisite default used by single, batch and promotion                                                                 | PARTLY MET at source                                | `backend/src/enrolment-create/enrolment-prerequisite-policy.helper.ts:14–24` defines v1 and active/admitted/enrolled; `docs/evidence/profile-r2-packet-status-20261202.md:25–35` records promotion wiring. Complete-route independent acceptance is still owed; LB-07 is not invented by this default.                                                                                                                                                                                                   | R2-review                                                                                                       |
| Owed 5: BP-RECON-001 review allocation on existing control row 793                                                                     | Decision MET; reviewed artifact UNMET               | CTO ruling selects allocation, not a new requirement. `docs/product/receipts/drafts-20261202/BP-RECON-001-review-entry-DRAFT.md:5,30` is not an independent review and has no named reviewer. R2:377–382 still applies.                                                                                                                                                                                                                                                                                  | R2-review; serialized integrator                                                                                |
| Owed 6: reviewed admission tuples/issuer independence and exact-artifact response, key and mutation proof; explicit G-3/G-4 allocation | UNMET; ordering issue NOT DECIDABLE                 | R2:377–382; Owed:104–121. Control:19–27 retains cross-scope and real-PG gaps. A concrete signed profile's D cannot precede that signed artifact, while R2 says all section 8 work precedes offering signature. No governed ordering resolution was found. Do not synthesize D or sign early; have competent governance resolve this dependency without weakening the condition.                                                                                                                          | R2-review + PG-auth-effects; exact-artifact rehearsal/issuer review; ordering decision needs assignment         |
| Owed 7: ended/archived period refusal in shared create and promotion, with independent review                                          | Implementation present; acceptance UNMET            | `docs/evidence/r2-closed-period-refusal-20261202.md:59–84` describes the scoped FOR SHARE effect-time check used by single/batch/promotion; :160–169 expressly leaves real-PG scheduling, HTTP and independent/CTO review unproven. Do not repeat the older claim “no period-state check exists”.                                                                                                                                                                                                        | R2-review; real-PG/HTTP follow-on not assigned in supplied plan                                                 |
| Owed 8: preserve/govern every legacy composite-writer assertion before removal, or record why retained                                 | UNMET                                               | `docs/evidence/r2-dead-legacy-writer-20261202.md:7–14,118–135`: writer and learnerOnly flag remain; six section-scoped assertions have no row-55 carrier. CTO ruling requires preservation or governance before removal, not deletion.                                                                                                                                                                                                                                                                   | R2-review; canonical governance/integrator; bounded writer lane needs assignment                                |
| Owed 9: independently justify/remove the published-policy gate on learner-only onboarding                                              | UNMET                                               | `backend/src/learner-onboard/learner-onboard.service.ts:93–102` still refuses without published membership prerequisite policy. Ruling permits removal only after independent review confirms no approved prerequisite. No self-authorized refusal change.                                                                                                                                                                                                                                               | R2-review; follow-on onboarding lane after review                                                               |
| Row-50/51 learner-only split, row-55 independent membership path, absent side effects                                                  | Source work present; full review/evidence UNMET     | R2:364–372 is partly historical. `docs/evidence/profile-r2-packet-status-20261202.md:52–64` records learner-only writer and separate batch route; Owed:165–169 corrects the stale membership-create description. Keep exact absent membership/file/guardian/payer/login/history proofs, batch restart and concurrent duplicate-rule proof in the reviewed packet.                                                                                                                                        | R2-review; governed changes for Q12/Q13/Q16; exact candidate proofs                                             |
| Owed 10: row-9 scope/reason/audit/sibling grants; separate Q22 confirmation                                                            | Source evidence exists; final confirmation UNMET    | R2:373–376; `backend/src/staff/staff-offboarding.school-exit-audit.spec.ts`; `docs/evidence/profile-r2-packet-status-20261202.md:66–70`. School-scoped exit is not unconditional global session termination. Q22 is separate from implementation evidence.                                                                                                                                                                                                                                               | R2-review; owner Q22 at signing                                                                                 |
| Owed 11: remove contradictory “Q27 still open” descriptions and rebind answer bytes                                                    | UNMET text; answer already MET as provenance        | Answer:340 records 11-30 answer; R2:386–391 agrees, but :455–458 and :489–492 still call it open. Corrected:116–156 supplies proposed fixes only. Do not re-ask Q27 or treat missing LB-08 matrix as permission to collect DOB/sex.                                                                                                                                                                                                                                                                      | R2-review; governed correction/rebind; owner confirms existing answer                                           |
| Owed 12: full catalogue delta review, duty-separation acceptance and rebind                                                            | UNMET                                               | Corrected:51–76 corrects twelve to fourteen additions; :78–114 names duty provenance and narrower per-record meaning; :166–172 does not apply the rebind. The owner's duty decision exists at `OWNER_DECISIONS_2026-11-30-DUTY-SEPARATION.md:3–5,26,30–40`, but it is confirmed through R2, not by a shortcut standalone signature.                                                                                                                                                                      | R2-review; canonical integrator; owner R2                                                                       |
| Owed 13: finance.reversal.list complete authorization battery plus review                                                              | NOT VERIFIED for this candidate                     | Owed:223–233 requires exact-artifact canonical finance receipt, not one queue assertion. No fresh finance run was made here.                                                                                                                                                                                                                                                                                                                                                                             | R2-review + canonical gate/finance verification lane                                                            |
| Owed 14: independently verify drafter/reviewer engine provenance                                                                       | NOT DECIDABLE from repo                             | Corrected:10–13, :168–172 explicitly says supplied metadata does not prove engine separation; drafter cannot independently certify it.                                                                                                                                                                                                                                                                                                                                                                   | R2-review / orchestrator supplies actual job metadata to independent reviewer                                   |
| Owed 15: all owner ratifications/confirmations and owner block                                                                         | UNMET owner act; not new choices for ruled items    | R2:423–483. Preserve Q20 twenty historical digests, Q21 NOT RATIFIED account-status risk, Q22 separate Q1/Q2/Q3 confirmations, Q23 timing/narrowing, Q24 final packet choice, Q25/26 storage and Q27 provenance. CTO rulings settle delegated choices, not the signature. R1 erratum must be shown (R2:329–330; `profile-r1/ERRATA-2026-11-25.md:7,28–41,68–75`).                                                                                                                                        | Owner only, after R2-review; no worker signs                                                                    |
| Owed 16: one sign-in session per declared attempt                                                                                      | Decision MET; implementation/proof UNMET            | CTO ruling replaces the old open question. `backend/src/auth/adr007-preprincipal-effect-cardinality.spec.ts:16,355` explicitly uses an in-process bff_* model and still titles the concurrent case “two concurrent identical sign-ins each create a session … NOT a single-effect guarantee”.                                                                                                                                                                                                            | PG-auth-effects + implementation owner; R2-review                                                               |
| Exact section 5/10 committed bytes, fresh reconciliation, canonical integration                                                        | UNMET overall; reconciliation MET only structurally | Source audit here: 22/23 section-5 hashes match; catalogue bound `0c4c5361…` versus actual `7f71f669…`. Answer bound `70bade7c…` versus actual `eacd930f…`. `reconcile.py --check` returned CHECK OK, which is not semantic acceptance, input-to-brief agreement, or a signature. All three rebind proposals are proposals/history, not current receipt bindings.                                                                                                                                        | R2-review; serialized integrator; exact-tree canonical run in reserved quiet window (Plan:240–260)              |
| Privacy-rights addendum and owner-attended R2 window                                                                                   | UNMET / owner scheduling unknown                    | `docs/product/receipts/profile-r1/RG-C3.md:21–23,59–62` requires counsel-backed addendum after draft matrix and before PROFILE-R2; R2:304–305 does not settle it. `profile-r1/ERRATA-2026-11-25.md:72–75` retains owner-attended governed window. The 126 APPLIES receipt is NOT this N/A addendum.                                                                                                                                                                                                      | Owner/counsel legal packet + R2-review; window scheduling not decidable                                         |

### New response control: no criterion disappears

Every row below is required by R2:377–382 and the per-ID draft:69–89. Control:5
says PARTIAL pending review; none of the following historical tests is reported
as run in this session.

| Cell on row 793 | Met?                           | Evidence / missing acceptance                                                                               | Task                                                       |
| --------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| AC-001          | PARTIAL                        | Control:15: boundary success proof; complete exact-artifact outcomes still absent                           | R2-review / artifact rehearsal                             |
| AC-002          | PARTIAL                        | Control:17: hostile login/malformed-cookie mocks; remaining operation inputs/artifact proof                 | R2-review                                                  |
| AC-003          | PARTIAL                        | Control:19–25: opacity and tenant-refresh model, not exhaustive account/scope/provider boundary proof       | R2-review + Stage-auth-storage / Scope-census              |
| AC-004          | UNMET                          | Control:27; one-attempt sign-in contract and real bff_* concurrency/lost-ack proof                          | PG-auth-effects                                            |
| AC-005          | PARTIAL                        | Control:29–35: offline/no-replay and model reconstruction; real commit-before-response loss missing         | PG-auth-effects + Stage-auth-storage                       |
| AC-006          | Decision MET; evidence PARTIAL | APPLIES under ruling; Control:37–39 absence bodies do not cover all headers/subcases                        | R2-review                                                  |
| AC-007          | PARTIAL                        | Control:41–45: limited redaction/schema; success sinks, retention, recovery remain                          | R2-review / Security-uniform as applicable                 |
| AC-008          | Decision MET; evidence PARTIAL | APPLIES; Control:47–49 axe/jsdom is not attended screen-reader/scaling/keyboard evidence                    | R2-review + physical-device accessibility leg              |
| AC-009          | Decision MET; evidence PARTIAL | APPLIES; Control:51–53 synthetic navigator/Accept-Language shapes, not full enabled locale fixtures         | R2-review / profile fixture owner                          |
| AC-010          | UNMET rehearsal                | Control:55–57: digest binding only; mixed-version/rollback/restore/topology missing                         | R2-review + artifact rehearsal / PG-restore where relevant |
| AC-011          | PARTIAL                        | Control:59: tokens exist; named owner/threshold/runbook and actual signals missing                          | R2-review + Tripwires / on-call owner                      |
| AC-012          | PARTIAL                        | Control:61–63: one checker mutation; exact production-mode artifact and other controlling mutations missing | R2-review / artifact rehearsal                             |
| AC-013          | UNMET                          | Control:65; explicit competent per-profile receipt, BP-RECON-001 review, concrete tuple/D binding missing   | R2-review + canonical integrator + owner                   |

No R2 signing command is provided. The old `...-DRAFT.md` is historical
(R2:28–31), not an alternative path around section 8. The 12-01, 12-02 and
corrected R2 rebind proposals explicitly approve/bind nothing; selecting their
new hashes alone would not repair the packet.

## 2. ADR-012 native custody acceptance — NOT YET

The actual status is Proposed. O11 is not satisfied by the 11-20 policy answers
or the 11-30 chat acceptance: ADR12:589–601 requires an Accepted threat model,
F1–F15 passing and D1–D6 evidence. Only then may acceptance add the custody
marker (ADR12:605–609). CI logic tests are not device custody (ADR12:506–510).

| Precondition                                                                   | Met?                                             | Evidence / missing work                                                                                                                                                                                                                      | Task                                                                                                    |
| ------------------------------------------------------------------------------ | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| O1–O7, O9, O10 policy answers recorded                                         | MET as policy                                    | ADR12:591–601; O10 is Yes, not permission for stale-generation authority without its clause/recheck                                                                                                                                          | No re-asking; Native-O10 implements                                                                     |
| Threat model Accepted                                                          | UNMET                                            | TM:3 is Proposed; see section 3 below                                                                                                                                                                                                        | Native-falsifiers / Native-harness / device owner, then owner TM acceptance                             |
| F1–F15 pass on admitted source/versions                                        | NOT VERIFIED as a complete current battery       | Table below distinguishes newer wiring from stale readiness assertions; no fresh Flutter/backend run here                                                                                                                                    | Native-falsifiers and exact-tree verification lane                                                      |
| D1–D6 complete real-OS/package evidence                                        | UNMET                                            | Device table below; a file for D5 with extraction only is not a completed D5 acceptance                                                                                                                                                      | Native-harness, Native-O10, physical-device owner                                                       |
| Conditional T3 residual mitigation live; O2 provider settings recorded         | UNMET / actual provider state NOT DECIDABLE here | ADR12:165–168,295–298,579–580; `OWNER-NATIVE-001.md:28–37`; D5 must demonstrate revoke then one failed refresh. Local config is not provider evidence.                                                                                       | Deferred-revocation implementation not separately assigned; Native-harness D5 + owner provider evidence |
| O3 measured per-journey RPO/loss/lease values, consistent read/capture custody | UNMET                                            | ADR12:366,581; `docs/evidence/adr012-lease-push-20261130.md:26,79–80` admits unmeasured one-hour capture and separate seven-day read lease. CTO ruling says measure before freezing, not bless either number.                                | Native-harness + physical-device measurement / competent profile approval                               |
| O8 no dual-key build distributed                                               | MET as repository-recorded owner confirmation    | `docs/evidence/native/adr-012-o8-store-consoles-20261127.md:10–20,24–39` records both console read and owner yes covering removed apps/out-of-store distribution. Native-readiness:74's “not recorded” is stale. No consoles revisited here. | No new O8 task absent new contrary evidence                                                             |
| Independent review of changed custody evidence/implementation                  | UNMET for final current package                  | Native-readiness:114–115 requires review newer than the 11-25 audit; Native-followup:36–40 leaves mutation/review work open                                                                                                                  | Native-falsifiers + independent reviewer                                                                |
| Actual owner acceptance of ADR and OWNER-IDENTITY-001-NATIVE-CUSTODY           | Owner act pending, only after above              | ADR12:599–601,612–613; no agent changes Status or marker                                                                                                                                                                                     | Owner only after prerequisites                                                                          |

### F1–F15 evidence inventory (existence is not a current pass)

All F definitions are ADR12:516–530. “Historical” below refers to the precise
source-bound results in Native-readiness:19–39, not fresh session results.

| F                                                     | Met?                                      | Evidence / gap                                                                                                                                                                                                                                                                                              | Task                                                                   |
| ----------------------------------------------------- | ----------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| F1 one authority/writer                               | NOT VERIFIED today                        | Historical scanner proof, Native-readiness:25                                                                                                                                                                                                                                                               | Native-falsifiers / current scoped verification                        |
| F2 pinned SDK no independent refresh/delete           | NOT VERIFIED today                        | Native-readiness:26; `adr_012_f2_f4_custody_gate_test.dart`, `adr_012_f2_sdk_runtime_test.dart`; upgrades reopen it                                                                                                                                                                                         | Native-falsifiers / pinned SDK review                                  |
| F3 isolate/process single flight                      | PARTIAL                                   | Cross-process source exists; Native-followup:17,38 still owes lock-removal failing proof and restored pass                                                                                                                                                                                                  | Native-falsifiers                                                      |
| F4 disabled-profile sign-in/persistence refusal       | NOT VERIFIED today                        | Native-readiness:28; empty-profile gate source/test exists                                                                                                                                                                                                                                                  | Native-falsifiers / exact build                                        |
| F5 replay matrix                                      | NOT VERIFIED today                        | Native-readiness:29 corrects the older missing-generation claim; `SyncReplayBinding.sessionGeneration` exists                                                                                                                                                                                               | Native-falsifiers / current scoped verification                        |
| F6 outage preserves credentials/queue                 | NOT VERIFIED today                        | Native-readiness:30; `offline/custody/f6_outage_never_signs_out_test.dart`                                                                                                                                                                                                                                  | Native-falsifiers / current scoped verification                        |
| F7 stale generation at all entry points               | New source present; refreshed proof UNMET | Native-followup:18 records typed wiring; `apps/flutter/test/core/offline/custody/f7_typed_entry_points_test.dart:181` contains legitimate-generation control. Killed-app no-op and app-root widget coverage limits remain disclosed. Do not repeat “no typed dispatcher wiring”.                            | Native-falsifiers                                                      |
| F8 logout matrix/count/sync-first/deferred revocation | PARTIAL                                   | Native-followup:19 records three screen fixes and sync-first. `apps/flutter/test/features/auth/f8_sync_first_offer_test.dart:105` exercises drain before sign-out. `backend/src/auth/native-provider-revocation-helper.ts:13–16` is still disabled. CTO ruling selects capability/tombstone implementation. | Native-falsifiers; revocation implementation needs separate assignment |
| F9 reinstall purge                                    | NOT VERIFIED today                        | Native-readiness:33; `f9_reinstall_purge_test.dart`                                                                                                                                                                                                                                                         | Native-falsifiers / device D3                                          |
| F10 server revocation/capability rules                | PARTIAL system evidence                   | Native-readiness:34 has historical backend mocks; disabled deferred-provider revoker is not actual provider revocation                                                                                                                                                                                      | Revocation implementation + Native-harness D5                          |
| F11 sessionless/locked-entry scoped reads             | New source present; refreshed proof UNMET | Native-followup:10,20 corrects old “no locked-entry test”; `apps/flutter/test/core/auth/auth_hydration_locked_entry_test.dart:86` exists. Unauthenticated read-only state does not itself contradict ADR12 section 6.                                                                                       | Native-falsifiers                                                      |
| F12 72 h/outage/lease/reconnect/O10                   | UNMET complete profile proof              | `adr012-lease-push-20261130.md:26,41–50,79–80`: provisional lease and seven-day stand-in are not measured profile evidence. `apps/flutter/lib/core/offline/intent/intent_providers.dart:53–79` remains memory-lease/denied-rebind production wiring.                                                        | Native-falsifiers + Native-O10 + Native-harness/device measurement     |
| F13 Android backup declarations                       | NOT VERIFIED today                        | Native-readiness:37; manifest exclusion test exists; cannot substitute for transfer                                                                                                                                                                                                                         | Native-falsifiers / D3                                                 |
| F14 verifier honesty                                  | NOT VERIFIED today                        | Native-readiness:38; `scripts/verify-session-custody-claims.test.mjs`                                                                                                                                                                                                                                       | Scoped verifier tests, exact source                                    |
| F15 rejected sync visible                             | NOT VERIFIED today                        | Native-readiness:39 records tested new path and unrun legacy companion                                                                                                                                                                                                                                      | Native-falsifiers / current scoped verification                        |

### D1–D7 (acceptance versus activation distinguished)

D1–D6 are O11 acceptance conditions. A1 adds D7 to activation, not silently to
O11's narrower status rule (ADR12:618–643). Incomplete records do not count as
successful device-tier acceptance merely because a Markdown file exists.

| D                                                                   | Met?                      | Evidence / missing leg                                                                                                                                                                                                                | Task                                                                                         |
| ------------------------------------------------------------------- | ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| D1 one entry; no credentials in logs/preferences/Drift/crash report | PARTIAL                   | Native-readiness:58; `docs/evidence/native/adr-012-ios-simulator-20261127.md:45–65` is simulator/fake-provider evidence, not physical iOS Keychain/oslog/crash custody. 11-30 Nokia log scans do not replace skipped root/file scans. | Native-harness + physical iOS/device owner                                                   |
| D2 key events, upgrades, locked background, rotate/persist kill     | PARTIAL                   | `docs/evidence/native/nokia61plus-device-run-20261130.md:41–43,53–60` says PIN steps skipped; Native-readiness:59 lists missing upgrades/locked BGTask and O10 delivery.                                                              | Native-harness + Native-O10 + device owner                                                   |
| D3 backup/transfer/reinstall                                        | PARTIAL                   | Native-readiness:60: reinstall covered, device transfer and encrypted iOS backup restore not run                                                                                                                                      | Native-harness + real-device pair / iOS owner                                                |
| D4 low-end Android with and without secure hardware                 | PARTIAL                   | `docs/evidence/native/adr-012-d4-nokia61plus-20261127.md:22–25,67–87`: hardware-unspecified API29 phone, software-only emulator. Emulator is not a physical no-hardware phone; no invented StrongBox observation.                     | Native-harness + suitable physical hardware owner                                            |
| D5 extract then server revoke then one failed refresh               | UNMET                     | Nokia run:58–59 explicitly says revocation NOT RUN. Same-UID extraction or ciphertext-at-rest is not the post-revoke refresh leg                                                                                                      | Native-harness D5 + revocation implementation + authorized synthetic provider/device session |
| D6 shared A→B→A work custody and delivery                           | PARTIAL                   | Native-readiness:63: isolation/retention observed, `o10_delivered=false`. Production rebind provider still denied at `intent_providers.dart:76–79`                                                                                    | Native-O10 + Native-harness/device repeat                                                    |
| D7 Android user CA / iOS full-trust interception                    | UNMET activation evidence | Native-readiness:66, ADR12:546. Static TLS checks cannot supply the phone/proxy observations                                                                                                                                          | Native-harness + dedicated Android/iOS device owner                                          |

No ADR-012 signing script is provided.

## 3. Native threat model — NOT YET

TM:288–298 specifies its own conditions; do not replace them with a general
owner “accept” statement. Its old G1–G23 “today” rows are historical, not a new
inventory of 744c0648c6.

| Precondition                                                              | Met?                                         | Evidence / missing work                                                                                                                                                                                                             | Task                                                                |
| ------------------------------------------------------------------------- | -------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| Section 9 items 1–3 answered in ADR or TM                                 | MET as accepted amendment text               | ADR12:156–163,531–546,611,629–650 contains A1 actors, falsifiers and filename pattern. TM Appendix A still calls it draft; ADR12 is the later acceptance record. TM only requires items 1–3, not invented closure of all items 4–7. | Packet reconciler updates stale descriptions without changing gates |
| F1–F15 pass, D1–D6 real versions recorded                                 | UNMET                                        | Section 2's F/D inventory; especially D5 no revoke leg and D2/D6 no O10 delivery; incomplete physical iOS/transfer evidence                                                                                                         | Native-falsifiers + Native-O10 + Native-harness/device owner        |
| O8 no distributed dual-key build recorded                                 | MET                                          | Native O8 record:34–39, not the stale readiness:74 statement                                                                                                                                                                        | None unless new evidence                                            |
| Owner records acceptance; keep TM filename and cite id in native approval | Owner act pending; dependent approval absent | TM:290,296–298; native approval JSON does not exist on this checkout                                                                                                                                                                | Owner only after evidence; native-profile packet integrator         |

No threat-model signing script is provided. A1's policy acceptance is not TM
acceptance and does not satisfy D5 or enable bearer custody.

## 4. Second ADR-007 launch amendment (MFA/setup/recovery/invitation/version) — NOT YET

This is NOT TRUST-R4, already signed. ADR-007:748–753 admits exactly login,
refresh and logout, and :809–817 requires a second amendment before launch. MFA
verification is currently described at stage two (:803–807); adding its entry
does not justify moving all MFA into the pre-principal class.

| Precondition                                                                                                            | Met?                                | Evidence / missing work                                                                                                                                                                                                                                                     | Task                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------- | ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| Exact reviewed amendment names each additional id and LB-06 classification                                              | UNMET                               | ADR-007:809–817; `ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md:53`. Checkout ADR directory has no second-amendment draft/acceptance receipt. Old `ADR007_PREPRINCIPAL_OWNER_QUESTIONS_DRAFT.md` and `...ACCEPTANCE.patch` are the first-amendment history, not a second package. | No dedicated second-amendment task in supplied plan; orchestrator must assign one                                       |
| Second-factor verification entry with correct authentication stage, MFA prerequisites and ceremony scope                | UNMET amendment text                | ADR-007:803–813. `backend/src/release-catalogue/release-catalogue-rows-views.spec.ts:154–179` enumerates handlers; handler/tests alone do not amend the closed ADR list                                                                                                     | New amendment lane + independent LB-06 review; Stage-auth-storage supplies provider/browser proof, not policy authority |
| Recovery request/complete, setup complete, invitation preview/accept, version check each explicitly classified/admitted | UNMET                               | ADR-007:738–747,809–817. `meta.version_policy.check` exists at catalogue entries:470; invitation issue/revoke at :1827/:1869 are not preview/accept. Entry existence never supplies missing signed scope.                                                                   | New amendment lane; principal-binding packet remains closed until designed (CTO ruling); Stage-auth-storage             |
| Preserve opacity, server-bound single-use-token scope, budgets, channels, existing three-operation response/key rules   | Not reviewed for any new bytes      | ADR-007:738–782; no reviewed new tuple/schema/response package exists                                                                                                                                                                                                       | New amendment lane + independent review + Scope-census                                                                  |
| Owner's exact-byte amendment acceptance and any changed digest bindings                                                 | UNMET owner act, no packet to offer | R4:17–19 and :53–54 are the model for superseding only a named ADR digest; not permission for an agent to insert ids/sign                                                                                                                                                   | Owner after reviewed new package                                                                                        |

No script, placeholder signature or guessed operation identifier is supplied.
The practice-transition/session/context-source and practice-key-custody
questions in `docs/evidence/practice-path-to-enabled-20261129.md:183–211` are
also only questions. They require explicit competent disposition, not borrowing
an existing signer or inventing a practice-only bypass.

## 5. PENDING-CELLS-126 receipt — SIGNABLE NOW (APPLIES obligations only)

Object:
`docs/product/receipts/PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1-DRAFT.md`. Its
own acceptance boundary differs from R2: receipt:161–170 and disposition
sheet:17–19 say APPLIES creates owed evidence, supplies none, and makes no
register/code edit. They do NOT require that all implementation evidence pass
before accepting the applicability obligation. Neither G06 counsel acceptance
nor G13 zero-account inventory is asserted: both remain APPLIES, not N/A.

This fresh-session review checked the complete receipt and disposition sheet,
their restrictive rule, every table membership/group reference against the
reconciliation, the current register values and both bound document hashes. It
does not claim that every AC is implemented. The original drafter's own
limitations at `docs/evidence/fixq-pending-cells-126-20261129.md:297–301` remain
limits on implementation evidence, not a reason to invent an N/A.

| Precondition                                                                         | Met?                                                          | Evidence                                                                                                                                                        | Task                                                         |
| ------------------------------------------------------------------------------------ | ------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Exact 126-cell scope and proposed value per cell                                     | MET                                                           | Fresh `check_signing_inputs.py`: 126 unique receipt/sheet/reconciliation members, all APPLIES; 78 DISAGREE + 48 K14_ONLY; no N/A, no current non-PENDING member | This readiness audit; owner decides                          |
| Exact recommendations and sheet digests                                              | MET                                                           | Receipt:15–16 match `402fbe31…` and `601b4c75…`, freshly computed; full digests in show output                                                                  | Script rechecks before signing                               |
| Preserve all thirteen group obligations, G06 privacy block, G13 evidence requirement | MET as prospective obligation                                 | Receipt:166–170; sheet:62–68,112–117. Counsel/legacy-inventory work is still owed, NOT represented as completed                                                 | Owner accepts obligations; evidence lanes later satisfy them |
| Do not decide O-1/other K14 items or mutate register                                 | MET in prospective change                                     | Receipt:169–170; preview tests compare all 126 decision rows and acceptance-limit text unchanged                                                                | Script stages only this receipt                              |
| Owner makes own signed commit using registered key                                   | Remaining signing act, not a missing engineering prerequisite | Receipt:5,154–159; SIGN checks terminal, completely clean tree, exact digests, owner identity and matching public key, then verifies new commit                 | Owner only; not exercised here                               |

Exact owner commands, from the root of the orchestrator-installed clean `dev`
checkout, after its integration/review (not from this worker's `docs/*` branch):

    python3 -B docs/evidence/signing/sign_pending_cells_126.py show --allowed-signers "<absolute path the owner supplies>"
    python3 -B docs/evidence/signing/sign_pending_cells_126.py SIGN --allowed-signers "<absolute path the owner supplies>"

At the prompt the owner types `ACCEPT 126 APPLIES`. SIGN creates only a local
signed commit on `feature/owner-pending-cells-126-20261207`; intended PR is that
branch → `dev` in `MILTONADINA/BrightPath`. This does not approve PROFILE-R2,
clear G1.3's entire applicability universe, settle any canonical cell or provide
the privacy addendum. The original show output is retained in Appendix A; rerun
show for the actual signing day's UTC date and resulting digest.

## 6. OWNER_DECISIONS_2026-11-19 record — SIGNABLE NOW (direction only)

This additional unsigned object was found in the required owner-decisions
inventory. Its own text:3,8–20,28,60,84 makes the owner's signature on THIS
record the authority step. It has no requirement to finish all features, buy
hosting or finish measurements before accepting the direction to do so.

| Precondition                                                                  | Met?                                          | Evidence                                                                                                                                                                                                                                         | Task                                                                               |
| ----------------------------------------------------------------------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| Fixed dated decisions and exact limits exist                                  | MET                                           | Record:22–52 managed Supabase/Vercel/native stores, all-feature scope, no plan/price/cap; :54–76 provisioning deferred until ship-ready, no date claim; :78–104 delegated defaults only within MASTERPIECE, no signature/legal/secret delegation | Owner reviews/ratifies these exact entries                                         |
| Reconcile recorded host direction with prior record without rewriting history | MET as text                                   | Prior `OWNER_DECISIONS_2026-11-07.md:77` and `LB-28-HOSTING.md:11` point to this direction/timing; signature changes no ADR or earlier signed receipt                                                                                            | Later profile/launch reconciliation remains separate work (Launch-facts)           |
| Exact bytes; preserve quotations/decides/does-not-decide sections             | MET                                           | Before hash `56230c8ad5b977897eaf1ceafaa02a9a3269545372954df80e2d6666ab45e901`; preview tests preserve everything from first dated entry onwards                                                                                                 | Script checks bindings and changes only acceptance header/provenance clarification |
| Verify historical chat transcript externally                                  | NOT DECIDABLE here; NOT a stated prerequisite | Record:8–12 explicitly says transcript retained outside repository. Owner ratifies the record as their decision; this review does not attest an external transcript or recreate its words                                                        | Owner can correct/reject the record instead of signing                             |
| Owner's signature on this record                                              | Remaining owner act                           | Record:12,28,60,84; same interactive/clean-tree/digest/owner-key safeguards as section 5                                                                                                                                                         | Owner only                                                                         |

Exact owner commands from the orchestrator-installed clean `dev` checkout:

    python3 -B docs/evidence/signing/sign_owner_decisions_20261119.py show --allowed-signers "<absolute path the owner supplies>"
    python3 -B docs/evidence/signing/sign_owner_decisions_20261119.py SIGN --allowed-signers "<absolute path the owner supplies>"

At the prompt the owner types `ACCEPT RECORDED DIRECTION`. Local branch:
`feature/owner-direction-record-20261207`; intended PR: that branch → `dev` in
`MILTONADINA/BrightPath`. No plans, spend caps, ship-ready declaration,
preflight pass, legal approval, release profile or activation is signed by this
command. The original show output is retained in Appendix B; rerun show for the
actual signing day's UTC date and resulting digest.

## 7. Other drafted/pending objects in owner-decisions and receipts — NOT YET where pending

The directory survey included the one-page LB/OWNER packets, the dated
provenance records, both answer/disposition sheets, all top-level receipt
proposals, the `profile-r1/` receipts and the `drafts-20261202/` inventory. Do
not infer “only needs a signature” from an old OPEN header in a question packet:
`OWNER_DECISION_QUEUE.md:8–19,41–64` routes those decisions to named receipts
and distinguishes actual facts, purchases and school/counsel acts.

### 7.1 File/export/signed-URL exclusions — NOT YET as a fixed acceptance package

| Precondition                                                           | Met?                                              | Evidence / missing work                                                                                                                                                                                                                                                                  | Task                                                                          |
| ---------------------------------------------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Exact E1–E7 exclusion/gap choices resolved for the packet being signed | UNMET                                             | `PROFILE-EXCLUSIONS-FIRST_SCHOOL_PORTAL_V1-DRAFT.md:11,34–44,83–88,118–124` has unresolved GAP-A/B/C owner choices and an untraced exchange route. Do not sign it as if exclusions are enforced. Existing no-upload/no-export direction is not a decision to accept every disclosed gap. | R2-review / Portal-state; owner bounded exposure decision if ever enabling    |
| Refreshed enforcement/evidence/bindings                                | NOT VERIFIED for current artifact                 | Draft:57–81 binds old source hashes; :90–116 lists NOT RUN staging probes. Missing browser-built-export and untraced E7 proof needs fresh authoritative trace rather than trusting historical grep                                                                                       | Stage-auth-storage + Portal-state / exact artifact owner                      |
| G4.5/G4.6 closure                                                      | UNMET (distinct from merely accepting a decision) | Draft:6 explicitly requires both signature AND staging probes; :53 says PARTIAL. Never infer green preflight from a design exclusion alone                                                                                                                                               | Stage-auth-storage; owner exclusion receipt only after fixed reviewed choices |

No exclusion script is provided. In particular the listed 3600-second ceiling is
not a newly approved exposure window.

### 7.2 Twenty per-cell drafts, per-ID traceability, BP-RECON entry and Q27 correction — NOT YET

| Precondition                                                        | Met?                                     | Evidence / missing work                                                                                                                                                                                                                                                                                                                                                                                                                      | Task                                                           |
| ------------------------------------------------------------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| Each individual draft's named evidence and independent review       | UNMET                                    | `drafts-20261202/INDEX.md:12–31` names all twenty cell files. The four CELL-016/017 drafts owe device/money/calendar evidence; CELL-790 owes parent disposition; CELL-791/792 owe reviewed split/restart/absent-effects evidence; CELL-793-AC-001..013 owe the control matrix in section 1. Each draft's “Independent review: NOT PERFORMED” / “Re-open condition” remains explicit. Later Control evidence is PARTIAL, not blanket closure. | R2-review, PG-auth-effects, artifact and device lanes as above |
| Correct decisions and durable per-profile traceability              | Decision progress, no competent receipts | Per-ID draft:5,42–67 is proposed only and stale on D1–D3 after CTO ruling; original blind reviews stay historical. Three own AC definitions are not register cells.                                                                                                                                                                                                                                                                          | R2-review + serialized integrator + competent owner receipt    |
| BP-RECON and Q27 correction accepted through governed review/rebind | UNMET                                    | Both correction drafts are DOCUMENT artifacts (Owed:84–102,193–207); neither is an independently reviewed decision receipt or standalone owner acceptance                                                                                                                                                                                                                                                                                    | R2-review                                                      |

No script is supplied for any of these drafts. The 126-cell script does not
cover these different cells or promote a draft into a satisfied criterion.

### 7.3 Duty-separation record and R2 answer sheet — NOT YET independently

Their signature route is explicitly the bound PROFILE-R2 packet:
`OWNER_DECISIONS_2026-11-30-DUTY-SEPARATION.md:3–5` and Answer:6,10,16,299–303.
R2's blocking engineering/review/rebind conditions remain. No separate script is
supplied to detach those decisions from their required packet.

### 7.4 Historical draft artifacts — no new acceptance to offer

`ADR007_RECEIPT_DRAFT.md` stays unsigned by design: TRUST-R1:10–18,34–36
ratifies its exact RC text in a separate signed receipt and says the draft stays
a draft. TRUST-R2:49–60 records design acceptance while retaining Proposed
runtime status. TRUST-R3:3 and TRUST-R4:3 are already SIGNED. R1 and its RG
receipts/acknowledgement are already labelled SIGNED, with the disclosures in
the R1 erratum; this audit neither retries nor repairs their history by signing
again. The old R2 DRAFT, old rebind proposals and first-amendment
`ADR007_PREPRINCIPAL_ACCEPTANCE.patch` are history, not unsigned alternatives.

`OWNER-RELEASE-001` policy ratification is carried by the existing TRUST-R1/R2
receipts; its sections 6–8 still require actual ceremonies, cohort facts and
per-manifest live approvals. `OWNER-NATIVE-001` policy is not native custody
acceptance (its :7–9,77–85); it routes to ADR12/TM/profile evidence, not a new
signature-only shortcut. The older October/November decision records and
question packets are not additional unbounded whole-file approvals to sign.

## 8. Native release-profile approval and ADR-007 runtime status — NOT YET

These are separate from the requested design signatures, but cannot be hidden
inside them.

| Object / precondition                                                                    | Met?                                                   | Evidence / missing work                                                                                                                                                                                                                     | Task                                                                                |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| Native approval: Accepted correctly named TM, owner ADR12/custody acceptance             | UNMET                                                  | ADR12:610–613; TM/ADR remain Proposed                                                                                                                                                                                                       | Sections 2–3 owners/lanes                                                           |
| Native approval: ADR-011 encryption built and real custody/performance evidence          | Source work exists; full profile evidence NOT VERIFIED | ADR12:614; ADR-011 is a different key/custody topic, never substitute session proof; Plan:227 retains physical key-loss/backup/performance legs                                                                                             | Native-harness/device owner + independent review                                    |
| Native approval: O10 clause + production rebind + live NestJS recheck                    | UNMET                                                  | ADR12:615–617; O10 Yes recorded, `intent_providers.dart:76–79` denied. Do not replace Yes with a convenient “without O10” RPO fallback                                                                                                      | Native-O10 + review/integrator                                                      |
| Native approval: F1–F16/F18/F19 passing; D1–D7 real versions; F17 or inert build proof   | UNMET complete package                                 | ADR12:618–622; Native-readiness:41–48 has historical component results; no-push inert proof is permitted, test-mode fake FCM is not admitted-provider delivery evidence                                                                     | Native-falsifiers + Native-harness/device owner; provider owner if push admitted    |
| Native approval: actual signed JSON + both checkers accepting exact file                 | UNMET; JSON absent                                     | Source audit: NATIVE APPROVAL EXISTS: False; ADR12:623–625. `scripts/check-native-release-approval.sh:10` still does not resolve ADR id to file despite O9 policy; that checker gap must be fixed, not bypassed by writing approved strings | Native release-gate/O9 lane needs assignment; owner signing after package           |
| ADR-007 Proposed→Accepted runtime evidence                                               | NOT VERIFIED, not a signature-only act                 | `docs/evidence/adr007-status-readiness-20261130.md:10–38`; TRUST-R2:49–51 requires independent runtime envelope. This audit does not reassert the old “runtime not started” code census as current.                                         | Scope-census / clean-build / exact artifact and independent runtime-envelope review |
| Root/online/emergency custody, protected boot installation, real per-manifest activation | UNMET / external state not decidable here              | `OWNER-RELEASE-001.md:54–71`; ADR-007:385–392. Owner real-key ceremonies are not performed by any script in this package                                                                                                                    | Owner ceremonies; no worker substitutes                                             |

No signing scripts are supplied for these objects. Missing legal/country,
provider, physical-device, store-signing, on-call or actual target facts remain
owner/competent-authority acts, not guessed deployment-only leftovers.

## 9. Script safety, verification, and handoff

The two scripts follow the model's local signed-commit boundary, not its old
untracked-file allowance or key scanning. `show` lists the exact changed file,
each bound sha256, resulting bytes digest, complete commit message, full diff,
new feature branch and intended PR route. The original bound text plus the
unabridged diff specifies every resulting byte; no cell/decision body is hidden
behind an ad hoc generated recommendation.

`SIGN` requires interactive stdin/stdout/stderr, completely clean tree/index
including untracked files, local dev equal to local origin/dev and descended
from the reviewed baseline, a new feature branch, unchanged source digests,
recorded owner name/email, SSH commit signing enabled, an absolute public `.pub`
key path with no symlink components, and an owner-supplied `--allowed-signers`
argument (absolute, regular, with no symlink components). The configured
`gpg.ssh.allowedSignersFile` is not used as a fallback. The owner supplies the
file; its absence is a refusal, not permission to generate one. This
intentionally narrow input contract accepts exactly one key entry total, whose
principal field is exactly `owner`, not a wildcard, list or prefix. Empty files,
two entries for `owner`, extra key entries and fingerprint mismatches are
refused. OpenSSH `-Y match-principals` checks the actual principal field, not a
spoofable key comment; OpenSSH `-l -E sha256` checks that file and the
configured `.pub` key against the pinned ED25519 fingerprint. Python checks path
metadata and tool results, never opens either file or derives public bytes from
private material. Git receives the paths and verifies TRUST-R2 and the new
commit; each guard requires exit 0 and one exact
`Good "git" signature for owner with ED25519 key SHA256:sYw5s4aqGAQ9TqFdgI6oCX8K8F978kICyJhTMHArGJQ`
line, with no case folding or trailing-text tolerance. Inline `key::` signing
keys remain refused. The scripts do not scan private keys or the keychain.
`show` accepts the argument without inspecting it and remains read-only. The
owner must confirm the exact displayed decision. Staged and committed receipt
bytes and exact one-file scope are rechecked, and the resulting signature is
verified. On an error, stop and inspect; no reset/restore/force undo is
attempted. Git/hooks/SSH/Python and the owner's Git configuration are trusted
local tooling, not proved secure by this report.

As in both historical model scripts, SIGN creates a LOCAL commit only. The
printed feature→dev PR is the intended PR for the owner/orchestrator to open
later, not a fictitious already-created PR number/URL. These scripts never push,
merge, deploy or make a GitHub API call. Opening the PR is deliberately outside
the signing command; GitHub Verified/CI verification is still owed. The
orchestrator must install and independently review the scripts, then offer only
the applicable package from a clean dev checkout. After one signature, integrate
it before returning to clean dev for another; do not sign on the worker's docs
branch or stack an unexplained owner commit.

Actual session commands/results:

- `python3 -B docs/evidence/signing/check_signing_inputs.py`:
  `PENDING126: receipt=126 unique=126 sheet=126 reconciliation=126 APPLIES=126 N/A=0 nonpending=0`;
  `PROFILE-R2: section 5 matches=22/23`; complete stale hashes printed.
- `python3 -B docs/product/release-profiles/k14-tools/reconcile.py --check`:
  `CHECK OK`. No regeneration/write was requested.
- `python3 -B docs/evidence/signing/test_signing_preview.py`:
  `SIGNING PREVIEW TESTS: 9 passed; SIGN never invoked`. These test exact
  membership/bindings, both preview scopes, preservation of decision rows and
  limits, duplicate draft-field refusal, in-memory digest tampering refusal and
  read-only show (Git status, input hashes, directory entries unchanged). No
  file/guard was mutated on disk. This is NOT a mutation proof of the
  owner-signing execution path.
- Each `show` returned
  `SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`.
- One early preview rerun failed after adding type annotations because the
  terminal's Python needed postponed annotation evaluation:
  `TypeError: unsupported operand type(s) for |: 'type' and 'NoneType'`. Both
  scripts now use postponed annotations; the later shows/tests above are the
  retained successful runs. No failed run is represented as a signature.

SIGN itself was NEVER invoked, even with a synthetic key; interactive/key/
commit/PR behavior is source-reviewed, not execution-proven in this job. No full
CI, production build, canonical backend receipt, artifact rehearsal,
physical-device run, release readiness or signature is claimed.

R1 key-path correction evidence (separate from the historical preview run):

- First ran
  `python3 -B docs/evidence/signing/test_signing_key_paths.py PendingKeyPathTests.test_public_key_is_never_opened_by_python PendingKeyPathTests.test_symlinked_public_key_is_refused DirectionKeyPathTests.test_public_key_is_never_opened_by_python DirectionKeyPathTests.test_symlinked_public_key_is_refused`
  against the original scripts: `FAILED (failures=4)`, exit 1. Both
  configured-key reads reached patched `Path.read_text`; no fixture bytes were
  read.
- After correction, `python3 -B docs/evidence/signing/test_signing_key_paths.py`
  ran 16 tests successfully, exit 0. Tests compile only the key-path validation
  statements from each script's AST, never call `sign`, patch Python file-read
  entry points and subprocess execution to fail, and use empty path fixtures.
  They cover direct/parent symlinks, non-`.pub`/relative/inline keys, missing
  key files, missing/invalid owner-supplied signers paths and Git path wiring.
- Mutation: replaced each script's public-key symlink guard condition with
  `True`, then ran the corresponding `test_symlinked_public_key_is_refused`:
  each returned `FAILED (failures=1)`, `RuntimeError not raised`, exit 1.
  Restored both guards and reran all 16 tests successfully, exit 0.
- This is a mutation proof of the isolated path checks only, not of signing,
  cryptographic verification, owner confirmation, hooks or commit creation.

R2 identity/key-binding correction evidence (this round, not the R1 run):

- Source selection: ADR-007's trust-root contract describes a separately
  installed protected input (D-AC12-1), not a committed decision-receipt
  allowed-signers record. TRUST-R4 says no key is trusted by that acceptance
  (`ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md:46`). The permitted historical
  fallback is its status-changing commit on dev,
  `e66bf478190f6d722a7c077a9589ba638a8a7271`, identified by that receipt's
  signature field (:5). `git merge-base --is-ancestor` against local
  `origin/dev` returned `trust_r4_on_dev_exit=0`. Later receipt changes in the
  inspected dev history are unsigned drafts/proposals/provenance, not new
  acceptances.
- `git -c gpg.ssh.allowedSignersFile=/dev/null -c gpg.format=ssh verify-commit e66bf478190f6d722a7c077a9589ba638a8a7271`
  reported
  `Good "git" signature with ED25519 key SHA256:sYw5s4aqGAQ9TqFdgI6oCX8K8F978kICyJhTMHArGJQ`
  and `No principal matched.`, exit 1. This exposes the existing signature's
  public fingerprint; it is NOT an owner-principal verification pass. Both
  scripts now pin that fingerprint with the full source commit in a comment. It
  is a decision-receipt key, not a boot-root or runtime-release authority.
- First, `python3 -B docs/evidence/signing/test_signing_identity.py` against the
  unchanged four verification guards ran four tests and returned
  `FAILED (failures=20)`, `identity_before_fix_exit=1`. These AST-isolated
  counterexamples use supplied subprocess results, not new signatures. The
  separately added allowed-signers tests initially returned `FAILED (errors=10)`
  because the new helper did not exist; that missing-import run is not
  represented as a behavioral rejection proof.
- After the fix, the complete identity suite returned
  `IDENTITY CONTRACT TESTS: 16 passed; isolated checks only, SIGN never invoked`,
  `identity_complete_exit=0`. It covers all four guards, the five requested
  rejection cases, case/whitespace/trailing-text variants, wildcard/list and
  key-comment spoofing, configured public-key equality, both scripts' constant
  and call wiring, and the runtime argument parser. Only the parser prefix is
  executed for argument tests; neither `main` in SIGN mode nor `sign` is called.
  Public-only fixtures are temporary, not an owner allowed-signers installation.
  The suite also verifies the EXISTING TRUST-R4 and TRUST-R2 commits using the
  public key extracted from TRUST-R4; it neither creates nor replaces a
  signature.
- Mutation: replaced each of the four verification guard conditions with `True`
  and ran its corresponding `VerificationGuardTests.test_*` method in
  `test_signing_identity.py`. Each failed with `FAILED (failures=9)` and exit 1:
  `mutation_direction_historical_exit=1`, `mutation_pending_historical_exit=1`,
  `mutation_direction_new_commit_exit=1`, `mutation_pending_new_commit_exit=1`.
  Restored all four conditions and reran the complete suite:
  `IDENTITY CONTRACT TESTS: 16 passed; isolated checks only, SIGN never invoked`,
  `identity_restored_exit=0`.
- Additional helper mutations removed fingerprint equality and the exact
  allowed-signers principal check separately. The two selected rejection tests
  for each mutation returned `FAILED (failures=2)`, respectively
  `mutation_public_fingerprint_exit=1` and `mutation_allowed_principal_exit=1`.
  Restoring both helpers and rerunning the full identity suite returned
  `IDENTITY CONTRACT TESTS: 16 passed; isolated checks only, SIGN never invoked`,
  `identity_all_mutations_restored_exit=0`.
- Preservation: `test_signing_key_paths.py` returned
  `KEY-PATH CONTRACT TESTS: 16 passed; isolated checks only, SIGN never invoked`,
  `key_path_preservation_exit=0`; `test_signing_preview.py` returned
  `SIGNING PREVIEW TESTS: 9 passed; SIGN never invoked`,
  `preview_preservation_exit=0`. The existing path-test fixture now passes its
  supplied allowed-signers value as the runtime argument; all assertions remain.
- No owner SIGN, new signature, signing-configuration change or private-key
  access is established or attempted by these checks. Independent
  re-verification remains owed before owner SIGN. The actual absolute
  allowed-signers path is deliberately unknown here: the owner supplies it,
  replacing the literal `<absolute path the owner supplies>` in the commands
  above. No worker guesses it.
- Both documented `show --allowed-signers "<absolute path the owner supplies>"`
  commands returned
  `SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network`,
  with `pending_show_exit=0` and `direction_show_exit=0`. Their current preview
  date is 2026-12-08 UTC; the appendices below retain the original 2026-12-07
  UTC output as history.
- The requested supplementary repository checks returned
  `spec_traceability_exit=0`, `tenancy_invariants_exit=0`,
  `openapi_breaking_exit=0`, `openapi_response_schemas_exit=0`. The first
  OpenAPI freshness run placed its scratch build below the repository's
  `type: module` boundary and failed with
  `ReferenceError: exports is not defined in ES module scope`,
  `openapi_freshness_exit=1`. A fresh temporary CommonJS package boundary inside
  the allowed evidence directory fixed only that runner placement: the unchanged
  gate then returned
  `PASS: backend/openapi.json exactly matches a fresh deterministic export`,
  `openapi_freshness_isolated_commonjs_exit=0`. Scratch files were not retained.
  These checks do not constitute a full backend suite or canonical receipt.

## Appendix A. Historical exact pending-126 show output (original 2026-12-07 run)

Command: `python3 -B docs/evidence/signing/sign_pending_cells_126.py show`. Also
retained verbatim in `PENDING126-SHOW-20261207.txt` beside this report.

```text
Object: PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1 (applicability obligations only)
Current branch: docs/p11-sign-readiness-20261207
SIGN start: clean dev at local origin/dev, descended from 744c0648c6eae4f773729a9765290713aed15eec
SIGN creates local branch: feature/owner-pending-cells-126-20261207
Intended pull request: MILTONADINA/BrightPath feature/owner-pending-cells-126-20261207 -> dev
Pull request title: docs(owner): accept 126 applicability obligations; no activation
No push or pull request is performed by this script; the owner/orchestrator opens that PR after verification.
Exact changed-file list (one file):
  docs/product/receipts/PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1-DRAFT.md
Reviewed input file list and sha256:
  802d597bb927d951628099f663a16999d18131f432b5c1c1faeb32e06d919c5d  docs/product/receipts/PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1-DRAFT.md
  601b4c75dc46ecb9868d4ea2856e5835f942b91e0b6951c4d6935319311c939f  docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md
  402fbe3140b1dbdd6a4fa6337f000adf2cb5a89a0ebf5e17f05162d2e47bb2ea  docs/evidence/fixq-pending-cells-126-20261129.md
  6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f  docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json
  1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9  docs/product/PRODUCT_REQUIREMENT_REGISTER.csv
  1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb  docs/product/PRODUCT_SPEC.md
  004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77  docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md
  b3e267cff9157040de03a1a37540a2166543b178b467fb1d52217979a2b949a0  docs/evidence/signing/check_signing_inputs.py
Resulting receipt sha256: a9821b1f6e85b8ee57cd063a4fab06043a4d38bca3093f3d372d2e0d1e905247
Exact commit message:
docs(owner): accept 126 applicability obligations; no activation

The owner accepts exactly the 126 APPLIES dispositions in the receipt, including G06 and G13 as obligations, not N/A exclusions. The signature supplies no missing evidence, settles no canonical cell, approves no release profile, grants no key and activates nothing.

Receipt before sha256: 802d597bb927d951628099f663a16999d18131f432b5c1c1faeb32e06d919c5d
Receipt after sha256: a9821b1f6e85b8ee57cd063a4fab06043a4d38bca3093f3d372d2e0d1e905247
Reviewed bindings (sha256):
802d597bb927d951628099f663a16999d18131f432b5c1c1faeb32e06d919c5d  docs/product/receipts/PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1-DRAFT.md
601b4c75dc46ecb9868d4ea2856e5835f942b91e0b6951c4d6935319311c939f  docs/product/owner-decisions/PENDING_CELLS_DISPOSITION_SHEET_20261129.md
402fbe3140b1dbdd6a4fa6337f000adf2cb5a89a0ebf5e17f05162d2e47bb2ea  docs/evidence/fixq-pending-cells-126-20261129.md
6aa2f801ee942a5af21392896eb05106340aeeaccaddc5e006b05eb5f8dbfd1f  docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1_SUBSET_RECONCILIATION.json
1eec1122bd5a798ac6aabec2c12f4794ff4bbccf3bbea4ff3b079ca85c54dbc9  docs/product/PRODUCT_REQUIREMENT_REGISTER.csv
1fcd65e4d1b8a04827a30799403a3200fddef40e0a05233a8ff6bb41041fe9fb  docs/product/PRODUCT_SPEC.md
004d69fb2fc01521e5abf1f35a575a68c4402debf1e877e936eea6e57f2f3d77  docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md
b3e267cff9157040de03a1a37540a2166543b178b467fb1d52217979a2b949a0  docs/evidence/signing/check_signing_inputs.py
Exact receipt diff (all other bytes stay unchanged):
--- a/docs/product/receipts/PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1-DRAFT.md
+++ b/docs/product/receipts/PENDING-CELLS-126-FIRST_SCHOOL_PORTAL_V1-DRAFT.md
@@ -1 +1 @@
-# PENDING cells receipt (126): FIRST_SCHOOL_PORTAL_V1 (DRAFT)
+# PENDING cells receipt (126): FIRST_SCHOOL_PORTAL_V1 (signed applicability decision only)
@@ -3 +3 @@
-Status: DRAFT — NOT SIGNED
+Status: SIGNED — 126 APPLIES obligations accepted; no satisfaction or activation
@@ -5 +5 @@
-Signature: none. This draft was prepared by a worker session. Under ADR-007 an agent drafts a receipt and never signs it; the owner makes the signed commit that changes the status line with the owner's registered signing key.
+Signature: the owner's signed commit changing this status. Prepared as a draft by a worker session. Under ADR-007 an agent drafts a receipt and never signs it; the owner makes the signed commit that changes the status line with the owner's registered signing key.
@@ -154 +154 @@
-## Owner block (blank; to be completed only by the owner's signed commit)
+## Owner block
@@ -157,3 +157,3 @@
-- Decision: ____________ (accept all 126 as APPLIES / other)
-- Date: ____________
-- Signed commit: ____________
+- Decision: accept all 126 as APPLIES; evidence obligations only
+- Date: 2026-12-07 (UTC)
+- Signed commit: this owner-authored signed commit
Owner signing configuration: NOT INSPECTED in show; verified only by owner-run SIGN.
SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network
```

## Appendix B. Historical exact owner-direction show output (original 2026-12-07 run)

Command:
`python3 -B docs/evidence/signing/sign_owner_decisions_20261119.py show`. Also
retained verbatim in `OWNER-DIRECTION-SHOW-20261207.txt` beside this report.

```text
Object: OWNER_DECISIONS_2026-11-19 (three recorded policy decisions only)
Current branch: docs/p11-sign-readiness-20261207
SIGN start: clean dev at local origin/dev, descended from 744c0648c6eae4f773729a9765290713aed15eec
SIGN creates local branch: feature/owner-direction-record-20261207
Intended pull request: MILTONADINA/BrightPath feature/owner-direction-record-20261207 -> dev
Pull request title: docs(owner): confirm managed/full-scope direction and workflow boundaries
No push or pull request is performed by this script; the owner/orchestrator opens that PR after verification.
Exact changed-file list (one file):
  docs/product/owner-decisions/OWNER_DECISIONS_2026-11-19.md
Reviewed input file list and sha256:
  56230c8ad5b977897eaf1ceafaa02a9a3269545372954df80e2d6666ab45e901  docs/product/owner-decisions/OWNER_DECISIONS_2026-11-19.md
  4b7d7a2da89d4f3ba87ac7f664fafd3c01e3f7f7e46ebc80a2bd4c9e80a57d53  docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md
  22e096b1e6a647f953689866de7e62edd0ef5d238dfed8d8683391d1db0db8a0  docs/product/owner-decisions/LB-28-HOSTING.md
  92ed6c3b9f8cfbaaea884f7f07611a4a3aa56078126b21e7e60610ac1b50a349  docs/architecture/MASTERPIECE_WORKFLOW.md
  980d76ca22e7614e1e09042cccddcfa0c4179da76f13611176f0ed6b95773bc6  docs/architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md
Resulting receipt sha256: b9185c383b223b8f87f2d280e6b46bfe31ea34143418339310d74a24a4593b04
Exact commit message:
docs(owner): confirm managed/full-scope direction and workflow boundaries

The owner confirms OWNER-2026-11-19-A (managed services, all features), OWNER-2026-11-27-A (no hosted production provisioning before ship-ready), and OWNER-2026-11-29-A (delegated platform defaults only within MASTERPIECE_WORKFLOW). No plan, price, spend cap, ship-ready date, missing signature, legal approval, secret, preflight pass or release activation is supplied. No ADR or earlier signed receipt is changed.

Record before sha256: 56230c8ad5b977897eaf1ceafaa02a9a3269545372954df80e2d6666ab45e901
Record after sha256: b9185c383b223b8f87f2d280e6b46bfe31ea34143418339310d74a24a4593b04
Reviewed bindings (sha256):
56230c8ad5b977897eaf1ceafaa02a9a3269545372954df80e2d6666ab45e901  docs/product/owner-decisions/OWNER_DECISIONS_2026-11-19.md
4b7d7a2da89d4f3ba87ac7f664fafd3c01e3f7f7e46ebc80a2bd4c9e80a57d53  docs/product/owner-decisions/OWNER_DECISIONS_2026-11-07.md
22e096b1e6a647f953689866de7e62edd0ef5d238dfed8d8683391d1db0db8a0  docs/product/owner-decisions/LB-28-HOSTING.md
92ed6c3b9f8cfbaaea884f7f07611a4a3aa56078126b21e7e60610ac1b50a349  docs/architecture/MASTERPIECE_WORKFLOW.md
980d76ca22e7614e1e09042cccddcfa0c4179da76f13611176f0ed6b95773bc6  docs/architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md
Exact receipt diff (all other bytes stay unchanged):
--- a/docs/product/owner-decisions/OWNER_DECISIONS_2026-11-19.md
+++ b/docs/product/owner-decisions/OWNER_DECISIONS_2026-11-19.md
@@ -3 +3,4 @@
-DRAFT — NOT SIGNED
+SIGNED — owner decision record; no release approval
+Signer: Milton Adina
+Signature: the owner's signed commit changing this status
+Signature date: 2026-12-07 (UTC)
@@ -17 +20 @@
-This is provenance, not a signature. It does not sign anything. It changes no
+The quotations remain provenance; the owner's signed commit is the acceptance. It changes no
Owner signing configuration: NOT INSPECTED in show; verified only by owner-run SIGN.
SHOW COMPLETE: nothing changed; no key/config inspection, no signature, no network
```
