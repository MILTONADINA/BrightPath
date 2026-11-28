# ADR-007 pre-principal amendment: the answer sheet the single-path text is drafted from

**NOT SIGNED. NOT AN ACCEPTANCE.** Decided by the CTO on 2026-11-28 under the owner's instruction of 11:28 CST the same day ("for 'ADR answers' i will go with your recommendations"), with the advisor. It changes no ADR, receipt, key, profile or code. The owner's acceptance is a signed commit of the amended ADR-007 bytes, made by the owner; no agent signs.

Source: `ADR007_PREPRINCIPAL_OWNER_QUESTIONS_DRAFT.md` beside this file (six root questions with the signed sentences quoted; three independent reviews behind it). ADR-007 SHA-256 at the time of writing: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`.

## Root answers

1. **What sign-in may read: A.** Sign-in may read only the signing-in subject's own tenant link, to bind the session to it; it reads nothing else a tenant owns and its answer carries no tenant, school or role content.
   Reason, stated exactly: B is ruled out by ADR:728-730 ("Its responses are opaque ..."). C is NOT ruled out by another signed sentence (ADR:726-728 speaks of the token-bound operations, not of sign-in); C is rejected because ADR:723-725 names sign-in as a member of the closed list, and a sign-in that may read no tenant link cannot produce the tenant-bound session that refresh and stage two then check, so C would empty a member the signed list names. A is the narrowest reading under which that member exists.
2. **ENABLED on practice or staging stacks: A.** Nothing reaches `ENABLED` on any stack until all owner decisions have receipts.
   Reason: rule 1, not only rule 2. The practice-stack receipt the owner signed on 2026-11-28 (TRUST-R3, commit `b01ee64e02`; the sentence beginning "No authority is granted") says of the practice stack: "no manifest reaches `ENABLED`; no profile is approved; nothing is activated (RELEASE-AUTH-AC-012)". Reading B would contradict it. A later owner receipt can relax this; an enabled practice baseline could not be taken back.
3. **"Environment": A.** One deployment target; practice stacks are environments.
4. **Order: A.** The target's baseline must be `ENABLED` when a cohort goes `DISABLED → STAGED`.
5. **Fixed label: A.** The baseline carries the existing `surface_channel` field fixed to `PORTAL`/`web-production`; no field is added; no caller-supplied value selects it.
6. **"Refresh" and the CSRF read: B.** No separate token read; status runs at stage two. No new operation id.

## Decisions that follow

- **Deployment-target key:** the baseline's scope value is the server's target key.
- **Containment (write it without the word "exempt"; say these three things, each once):** (i) which list SERVES a `PRE_PRINCIPAL` request: the target's cohort-free `ENABLED` `PUBLICATION` baseline, and only it; (ii) which lists CONTAIN the sign-in, refresh and logout ids: the baseline, and every cohort manifest, because OD:1108 keeps "manifests are complete, never merged" and "admission checks that the cohort set contains the baseline's PUBLICATION set"; (iii) what is CHECKED and when: containment at cohort admission, and "baseline `ENABLED` on this target" at the cohort's `DISABLED → STAGED` step (answer 4). If draft version 3's C-A or P-6 says anything else, the three statements above win.
- **Answer content:** an opaque per-account subject reference, the CSRF token and the outcome; no tenant, school or role content. The key rule goes INTO the amendment text so that it survives acceptance: the key is held in the deployment's server-only secret store (name no host or vendor); it does not rotate during release 1; a rotation is its own owner act with a stated consequence (every reference changes and each portal wipes local data once); switching the baseline to `ENABLED` is refused until the new answers ship.
- **Revoke:** logout of the session in hand only. Revoke by reference and self "end all" stay disabled (OD:745). State plainly that with recovery deferred, a person who fails stage two has no self-service way to end their other sessions until the second amendment.
- **Channel order:** a request carrying both cookie and Bearer is refused as ambiguous first, as today (ADR5:58-59; ADR:957-958). A Bearer alone on a portal-only pre-principal step gets the registered 503 before the handler (ADR:956-957). The two refusals stay separate sentences.
- **MFA:** deferred to stage two. The MFA population is "operator and administrators" (LB-06-F08), so until MFA has a catalogue entry administrators can sign in but can do no protected operation in production mode.
- **Deferred to a second amendment:** recovery request and complete, setup complete, invitation preview and accept, version check.
- **Practice proof:** fixture tests only. The practice generator stops staging a cohort until all owner decisions have receipts (its own change, its own lane, after acceptance).

## What this amendment alone does and does not give (state this in the amendment's "would and would not do" section)

After this amendment alone, in production mode: a person in the first-school cohort, once that cohort's manifest is `STAGED` (ADR:584-586: a cohort manifest never leaves `STAGED`; `ENABLED` is the baseline's state only), who already has a password and is not in the MFA population can sign in, refresh, sign out and work. Administrators and the operator can sign in but are denied every protected operation (MFA has no catalogue entry). Invited staff cannot set a password or accept an invitation; nobody can recover a password. So the first school cannot be onboarded in production mode on this amendment alone: **the second amendment (MFA entry, setup, recovery, invitation accept and preview, version check, each with its LB-06 classification) is required before launch.** Nothing in either amendment is needed for local development. Before launch, production-mode sign-in is proven by fixture tests only (answer 2), and the 2026-11-27 practice run cannot be repeated as it was run once this amendment is accepted (answers 2, 3 and 4 together).

## Rule for the drafter

Write one path: no options, no "alternatively". If any line of this sheet contradicts a sentence of ADR-007, ADR-005 or the owner decisions, STOP on that line, quote the sentence, and report; do not choose a different answer yourself and do not redraft the rest around it.
