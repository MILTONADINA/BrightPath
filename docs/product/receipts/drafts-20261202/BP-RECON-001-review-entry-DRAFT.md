DRAFT - UNSIGNED - NOT A DECISION

Item: docs/evidence/profile-r2-owed-before-signature-20261202.md, item 5 (BP-RECON-001: register row or review entry).
Option drafted: (b), a review entry attached to existing register row 793. Option (a), a new register row, is not drafted here: it needs a governed edit and a semantic review that this worker may not perform.
Author: Hermes job 20261202-021508-hermes-r2-packet-corrections, anthropic, claude-haiku-5-5. Not an independent review. Not a disposition. No register cell is changed by this draft.

## Verified facts this draft relies on (session, this tree)

- BP-RECON-001 is not a register row. `grep -c 'BP-RECON-001' docs/product/PRODUCT_REQUIREMENT_REGISTER.csv` returned 0 (session).
- Register line 793 is BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001 with 13 PENDING cells in BP_GLOBAL_AC_001..013 (session csv parse). Its acceptance ID is BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001.
- Requirement text: docs/product/PRODUCT_SPEC.md:577 begins "`BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001` — Control prerequisite under". Acceptance text: docs/product/PRODUCT_SPEC.md:714 begins "`BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001` — Against the exact artifact set the" (session sed).
- Task file: docs/product/BLUEPRINT_RECONCILIATION_TASKS.json:37 lists BP-RELEASE-PRE-PRINCIPAL-RESPONSE-AC-001; :69 lists BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001; :74 reads "review_allocation": "Source-bound review allocation only; it is not a semantic disposition, product approval, or release profile." (session sed).
- Receipt wording, docs/product/receipts/PROFILE-R2-FIRST_SCHOOL_PORTAL_V1.md:377-380: "complete BP-RECON-001's added requirement/AC review, independently reviewed admission-contract tuples and exact-artifact response/key/mutation evidence for the new control."
- Earlier review recommendation, docs/evidence/profile-r2-independent-review-20261201.md:97: attach the reviewed control/AC entry and exact per-ID evidence to existing row 793; described as a recommendation, not a canonical decision.
- Control code and tests exist but were NOT run here: backend/src/release-authority/pre-principal-response-evidence.helper.ts (exists, session ls); backend/src/release-authority/adr007-preprincipal-ac012-receipt.spec.ts:222, test title "userId in a built artifact yields no producer evidence and refuses enablement" (session grep).

## PROPOSED review-entry text (DRAFT - UNSIGNED - NOT A DECISION)

Review item: BP-RECON-001
Attaches to: register row 793 (BP-RELEASE-PRE-PRINCIPAL-RESPONSE-001). No new row.
Reviewed requirement: docs/product/PRODUCT_SPEC.md:577 (quoted above).
Reviewed acceptance: docs/product/PRODUCT_SPEC.md:714 (quoted above).
Review scope: source-bound allocation only, as task JSON:74 says. Not a semantic disposition, product approval or release profile.
Evidence still OPEN and not supplied by this entry (status note, docs/evidence/profile-r2-packet-status-20261202.md:75-76; review docs/evidence/profile-r2-delta-review-20261202.md:109, :112-113, :223, :227):
- concrete first-school admitted tuple set and digest D (not synthesized);
- contract issuer independence;
- exact deployment artifact response and key evidence;
- control-specific mutation proof;
- real PostgreSQL behaviour, lost-response recovery and cross-connection concurrency (the G-4 model is in-process only).
Independent reviewer: [TO BE NAMED; must not be the drafter or the author of this entry]
Reviewer engine: [TO BE RECORDED from job metadata]
Disposition: [BLANK. Set only by the responsible engineer or the owner. This draft does not set it.]
Owner confirmation: [BLANK. Not required for the entry itself; the signature decides the profile.]

## Not claimed by this draft

- No register edit. No cell settled (row 793 stays 13 PENDING). No D digest. No tuple. No mutation proof. No test run.
- No statement that the control is enabled, admitted or release-ready.
