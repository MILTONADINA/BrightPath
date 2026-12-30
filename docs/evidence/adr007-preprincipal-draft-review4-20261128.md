NOT READY. Blockers: (1) TEXT: T4 binds the session to a tenant link next to the signed rule that the class's tenant effect "derives only from the server-held single-use token" (ADR:727-728), and the reading that reconciles the two lives only in the sheet and in draft section 2. (2) TEXT: T3's anchor "after ADR:667" splits the signed sentence that begins "Its" on that line. (3) TEXT: sign-in has no derived credential channel, so the stage-two term at ADR:708 is never met (D-1). (4) TEXT: "the second amendment" in T4 is never defined in pasted text, and sheet:31's launch consequence is written only in draft section 4, which is withdrawn. (5) DESIGN: the receipt set behind "all owner decisions at the top of this ADR" (T5, sheet:11) is not fixed. Under OD:1110 it is already complete, so T5 does nothing. Under ADR:10-18 it is not, and the rehearsal OD:2685 schedules for today waits. (6) DESIGN: "the outcome" in T4 is undefined, and today's login and refresh answers carry four more fields than the sheet names, one of them a raw user id.

# ADR-007 pre-principal amendment, draft version 4: the one review (2026-11-28)

- Reviewer: an independent worker. I wrote none of the drafts, the brief or the answer sheet. This file is the only change.
- ADR-007 (`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`), SHA-256 recomputed in this session with `shasum -a 256`: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`. That matches the TRUST-R2 binding (`ADR007_TRUST_R2_RECEIPT.md:15`). I did not edit the file.
- Inputs: the sheet `docs/product/owner-decisions/ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md` ("sheet:line"), the draft `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md` ("draft:line"), the notes `docs/evidence/adr007-preprincipal-amendment-draft-v4-notes-20261128.md` ("notes:line"), "OD:line" = `OWNER_DECISIONS_2026-10-07.md` and "ADR5:line" = ADR-005. Branch `feature/p2-gap1-preprincipal-signin-20261128` at `69364d0de8`.
- Paste simulation: I pasted T1 to T5 at their stated anchors into a scratch copy, using lines 1-indexed and inserting from the bottom up. `scripts/adr007-contract.test.mjs`, run on the scratch copy with the three owner-decision files it reads, reports `pass 6`, `fail 0`. The pasted ADR's SHA-256 is `9684fc738e1f99bb5dfb1eb089aaaf0c6f1018b363f604769620831b8c42a096`. That value is only a property of this mechanical paste. It is not a value to sign.

## Blockers in detail, each with its fix

1. TEXT (the fix follows from sheet:10). Signed text: "No caller-supplied tenant, school, grant or account identifier selects anything in it: the tenant or grant effect derives only from the server-held single-use token, a keyed hash bound to email, tenant, school and grant." (ADR:725-728). In the pasted ADR this sits 20 lines above T4's "Sign-in reads only the signing-in subject's own tenant link, to bind the session to it" (pasted lines 745 and 766). Sign-in, refresh and revoke hold no single-use token, and the session binding is a tenant effect. The sheet reconciles the two by reading ADR:726-728 as speaking "of the token-bound operations, not of sign-in" (sheet:10). That reading is not in T1 to T5, so after the draft is withdrawn the accepted ADR states both rules with nothing joining them. The appendix row for ADR:725-728 (draft:335) checks only the "selects" half and misses the "derives only from the ... single-use token" half. Exact sentence to add at the end of T4's third paragraph: "The single-use-token rule above governs the token-bound members of this class (recovery, setup and invitation); sign-in, refresh and revoke carry no such token, the email a sign-in request carries identifies only the account whose password is checked and selects no tenant, school, grant or scope, and the session's binding to the subject's own tenant link is the only tenant effect any of the three has."
2. TEXT. ADR:667 reads "manifest schema gains no such field (A6 non-adoption; D10-9 option (a)). Its". The sentence goes on at ADR:668 with "production enablement has one precondition (D10-9) ...". Pasting "after ADR:667" produces "option (a)). Its", a blank line, then T3 (checked in the scratch paste). Even a sentence-level paste would shift the antecedent of "Its" from the baseline to T3's paragraph. Exact replacement for T3's heading and anchor: "### T3. Inserted after ADR:675. Anchor: "An operation that fails any of those constraints is refused admission to the baseline, and the refused set is exactly username lookup, passkey flows, contact or lead capture and any `TENANT` or `SCHOOL` operation (D10-9)." (ADR:673-675)". That point closes the paragraph, and ADR:676 is blank. T3's body is unchanged.
3. TEXT (the fix follows from sheet:10 and sheet:24). This is D-1; the reasoning is in section 4. Exact sentence to add in T4, right after the Bearer-alone sentence: "Sign-in runs before any credential exists: for it, the stage-two term "the operation's declared credential channel matches the derived channel" is met by the channel of the session it issues, which is `BFF_SESSION` only, and a sign-in request that carries a Bearer token is refused by the two sentences above."
4. TEXT (the fix follows from sheet:29-31). T4 says "until the second amendment" (pasted line 785), but no pasted sentence says what the second amendment is. In the scratch paste, grep finds no "before launch" and no "onboard". Sheet:29 asks for "the second amendment ... is required before launch" to be stated "in the amendment's 'would and would not do' section". That section is draft section 4 (draft:232-269), which is withdrawn at acceptance (draft:299). Exact replacement for T4's last two paragraphs (from "Revoke in this class" to the end of T4):
   "Revoke in this class is logout of the session in hand and nothing else. Revoke of a session by reference and a self-service "end all my sessions" stay disabled (LB-06-F11).
   Recovery request and complete, setup complete, invitation preview and accept, and version check stay named in the class above, but this ADR admits no id for any of them; each is served only after an amendment of this ADR names its id with its LB-06 classification. That second amendment, which also gives second-factor verification its catalogue entry, is required before launch: until it is accepted, invited staff cannot set a password or accept an invitation, nobody can recover a password, a person who fails stage two has no self-service way to end their other sessions, and the first school cannot be onboarded in production mode."
5. DESIGN. Signed text names "Owner decisions still required: TRUST-R2 acceptance of this reviewed ADR edit (RC-8)", then "Separately, the owner acts OWNER-RELEASE-001 §§6-8 reserve: the actual root and online key custody ceremonies, the exact staged deployment selectors/cohort, each live activation approval, and the first-production-exposure receipt of D10-8(b)" (ADR:10-18). AC-012 then says "after those receipts exist, each transition to `ENABLED` still needs that manifest's own live-activation receipt" (ADR:1002-1003), so the per-transition receipts cannot be part of "those receipts". The owner decisions give a narrower set: "Consequence accepted: AC-012 needs every LB-10 receipt before staging, which R1 provides." (OD:1110) and "Every D10-1..D10-9 receipt exists before the first of these (AC-012)." (OD:1087). TRUST-R1 was ratified on 2026-11-24 (ADR:62), and TRUST-R2 reads "Status: SIGNED — TRUST-R2 ACCEPTED" (`ADR007_TRUST_R2_RECEIPT.md:3`).
   - Under OD:1110's reading the gate is already open. T5 and sheet:11 then keep no practice or staging baseline out of `ENABLED`, which defeats the reason sheet:12 gives for choosing them.
   - Under ADR:10-18's reading the gate is still closed, and the staging rehearsal that OD:2685 schedules for today waits.
   The sheet says "all owner decisions have receipts" (sheet:11) and does not pick between the two. Deny-by-default sentence to add at the end of T5: "For this clause, "all owner decisions at the top of this ADR" are TRUST-R2 acceptance and every owner act reserved there other than each live activation approval and the first-production-exposure receipt of D10-8(b), which the next sentence places after them." Cost: staging and practice `ENABLED` wait for the root and online key custody ceremonies and the staged-selector/cohort act. Production does not deadlock (section 3).
6. DESIGN. T4 says an answer carries "nothing beyond an opaque per-account subject reference, the CSRF token and the outcome". Today login and refresh return `principalSummary`, which has six fields: `userId`, `tenantId`, `role`, `mustChangePassword`, `assurance` and `mfaRequired` (`backend/src/auth/bff-web-session.response.ts:29-36`, `backend/src/auth/dto/bff-web-session.dto.ts:27-55`). The DTO describes `mfaRequired` as "True when the server MFA policy (tenant require_mfa) still denies this session", so it is tenant-derived content. Draft section 5 (draft:273-274) drops only `tenantId` and `role`, and it does not say that the raw `userId` goes. The sheet (sheet:22) does not define "the outcome". Deny-by-default sentence to add in T4, right after "or role content.": "The outcome is only whether the step succeeded or its typed refusal; the session's assurance level, a must-change-password flag and an MFA-required flag are not part of it, and a raw account identifier is never returned." Cost: the portal cannot route a must-change-password or MFA prompt from the sign-in answer. Under this amendment those users are denied at stage two anyway (sheet:25).

## 1. Sheet to text

| Sheet line | Where in T1 to T5 | Faithful, complete, once? | Additions or softening |
| --- | --- | --- | --- |
| sheet:9 answer 1 | T4 paragraphs 3 and 4 | Yes, once | "refresh checks that binding" comes from sheet:10's own reason ("the tenant-bound session that refresh and stage two then check"). The reconciling reason is not carried: blocker 1. |
| sheet:11 answer 2 | T5 | The words are carried, but the receipt set is open: blocker 5 | none |
| sheet:13 answer 3 | T1 | Yes. T1 confines the reading to D10-9 option (a), which is what the brief asked about (brief:54) | none |
| sheet:14 answer 4 | T3 (iii), second half | Yes, once | none |
| sheet:15 answer 5 | T4 paragraph 2 | Yes. "set by its operation id and never read from the request" is Reading A as the sheet adopted it from brief:77 ("It is fixed by the operation and never taken from the request") | "each declares `BFF_SESSION` as its only `credential_channel`" spells out sheet:24's "portal-only". It is not new. |
| sheet:16 answer 6 | T4 paragraph 5 | Yes, once | none |
| sheet:20 target key | T1 | Yes | none |
| sheet:21 containment (i), (ii), (iii) | T3 (i), (ii), (iii) | Yes, each once. The word "exempt" does not appear: grep for "exempt" in the draft exits 1 with no match. | (iii) checks the three ids at admission. Containment of the whole set stays at ADR:663-664. |
| sheet:22 answer content and key rule | T4 paragraph 4; T2 | The key rule is carried in full and names no host or vendor. "The outcome" is undefined: blocker 6 | none |
| sheet:23 revoke | T4 paragraph 6 | Yes. It cites LB-06-F11, the same decision as OD:745 | "until the second amendment" refers to something no pasted text defines: blocker 4 |
| sheet:24 channel order | T4 paragraphs 7 and 8 | Yes, two separate sentences, ambiguity first | none |
| sheet:25 MFA | T4 paragraph 9 | Yes | Adds a reason, "LB-06-F08 allows no protected operation until the session is aal2". That reason is exact against OD:644 ("no protected operation until the session is aal2"). |
| sheet:26 deferrals | T4 paragraph 10 | Yes, once | "with its LB-06 classification" comes from sheet:31 |
| sheet:27 practice proof | None. It follows from T3 (iii) plus T5 | Acceptable: the generator change is its own lane | none |
| sheet:29-31 would and would not | Draft section 4 only | No: not carried into paste text. Blocker 4 | none |

T4 paragraph 1 adds one sentence the sheet does not contain: "a catalogue `scope_kind` of `PRE_PRINCIPAL`, an operation class, a route prefix or a decorator never makes an operation `PRE_PRINCIPAL` on its own". It restates ADR:486-487 ("A parent feature, wildcard, controller prefix, role or UI flag cannot substitute for an atomic entry.") together with ADR:730-731. It narrows; it does not widen. I accept it. No operation id, field or exception was added. No sheet line was softened except where blockers 1, 4 and 6 say.

## 2. Text against the signed ADR

Quotation check. A script compared the quotations below with the cited lines, whitespace normalised. These are exact: ADR:670-673, 999-1001, 723-725, 730-732, 637-638, 601-602, 1017-1018, 584-586, 708, 663-664, 550-553, 664-667, 635, 728-730, 579-580, 674-675, 1101, 85-86, 879, 317, 1066, 582-583, 593, 661-662; OD:1108; ADR5:58-59; TRUST-R3:31; `release-catalogue.entries.ts:464`, `:467`, `:518`, `:545`; sheet:10. One is not exact. Draft:51-53 calls its quotation of sheet:12 "verbatim", but it gives "(TRUST-R3, commit `b01ee64e02`, line 32)". Since commit `69364d0de8`, sheet:12 reads "(TRUST-R3, commit `b01ee64e02`; the sentence beginning "No authority is granted")". This is in section 2, which is not pasted, so it blocks nothing. Draft:300-301 is also stale: it still says "sheet:31 needs its correction", which `69364d0de8` already made.

Appendix rows I verified, eleven of them, at the lines quoted:
- T2 at 601-602: consistent.
- T2 at 607-611: no edge is added.
- T3 at 579-580: consistent.
- T3 at 583-586: consistent.
- T3 at 653-658: consistent. A refresh or logout from a cohort member is still a `PUBLICATION`-scope selection context, so tier 1's "cohort assignment exactly matches its scope" never selects the cohort manifest.
- T3 at 661-662: consistent.
- T3 at 674-675: consistent.
- T3 at 697-699: consistent.
- T3 at 748-750: consistent. A baseline `ENABLED → SUSPENDED` now also stops logout and refresh for everyone, and the emergency stop already pairs it with "revoking all sessions".
- T4 at 956-958: consistent.
- T5 at 1017-1018 and 85-86: consistent.

The appendix row for T4 at 725-728 is wrong; see blocker 1.

Pairs the appendix missed:
- T4 against ADR:725-728: blocker 1.
- T3's anchor against ADR:667-668: blocker 2.
- T5 against ADR:10-18 and AC-012:1002-1005: blocker 5.
- T4 paragraph 1 against ADR:482-485 ("The catalogue maps each ID to ... profile-scope kind, authentication class, ..."). The code has no `PUBLICATION` scope kind (`backend/src/common/release-operation-catalogue.helper.ts:53-58`) and uses `PRE_PRINCIPAL` as one. That is a code defect, and T4 does not create it (D-4).
- T4 `surface_channel` against ADR:546-565 and 567-568 (unknown manifest fields fail admission). The signed list of manifest contents does not name `surface_channel`; after acceptance T4 is its only signed mention. That is consistent, because T4 declares the field as fixed and not caller-selected.
- T4 against ADR:730-732 (a caller-supplied scope identifier fails admission): consistent. The login DTO carries only `email` and `password` (`backend/src/auth/dto/bff-web-session.dto.ts:5-21`).

## 3. Sheet against signed text

- Answer 2 against OD:2685. The owner decisions require a staging `ENABLED` rehearsal before production goes live: the first-school `DISABLED → STAGED` step's "precondition is cutover C-1 (staging rehearsal receipts for the same source tree)" (OD:1087), and "S-day = 2026-11-28 (staging baseline ENABLED, cohort STAGED, the stage opens)" (OD:2417). Answer 2 does not contradict this. The rehearsal waits for the receipts. Production does not deadlock, because AC-012 puts the per-transition receipts after the gate ("after those receipts exist", ADR:1002-1003). Which receipts open the gate is still undecided: blocker 5. Answer 2 therefore says neither whether the rehearsal may happen today (OD:1110's reading) nor what it waits for (ADR:10-18's reading).
- Answer 6 against the catalogue. Code marks `auth.bff.web_session_status` as `scope_kind: 'PRE_PRINCIPAL'` (`release-catalogue.entries.ts:499`). The catalogue is code, not signed text. What must change is code, not the reading. Status returns the principal summary, which has tenant and role content, so it must not be in the baseline (ADR:656-657; ADR:674-675 refuses "any `TENANT` or `SCHOOL` operation"). Its entry must take a stage-two kind, `TENANT`, which matches the principal's durable relationship (ADR:705-706). The catalogue vocabulary must also separate profile-scope kind from authentication class, as ADR:482-485 requires. The entries at :360, :387, :415, :443 and :583 (health, readiness, version check, contact, provider callback) must stop carrying `PRE_PRINCIPAL`: contact is in the refused set (ADR:674-675), and version check is named but not admitted (T4).
- Channel sentence against today's behaviour. AC-006 is already signed: a Bearer request to a `BFF_SESSION`-only operation "is denied at stage two with the registered 503" (ADR:956-957). Today the guard throws `AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED`, mapped to 403 (`error-codes.ts:1719`), for that case and for the mixed case alike (`credential-channel.guard.ts:119-122`). This is a code defect against a criterion that is signed today. It is not a contradiction in the text, and the fix need not wait for acceptance. The mixed refusal may stay 403: ADR5:58-59 says only "rejected as ambiguous".
- Answer 1 against ADR:725-728. Read literally, the sentence covers the whole class. Then it also contradicts ADR:723-725's own members sign-in, refresh and revoke, none of which has a single-use token. No reading keeps every signed sentence true without sheet:10's scoping, so this is not a SHEET conflict. The scoping must be pasted (blocker 1).
- Sheet:12's factual premise is false in this clone. TRUST-R3 reads "Status: DRAFT — NOT SIGNED" (`ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md:3`), and `git cat-file` reports commit `b01ee64e02` as "Not a valid object name". TRUST-R3 is not a signed sentence here, and T5 does not cite it, so this is not a SHEET conflict.

## 4. D-1 to D-5

- D-1 is (c), blocker 3. ADR:708 requires "the operation's declared credential channel matches the derived channel". ADR:715-716 says "A term of the conjunction that neither stage evaluates is a code defect to fix, not a text gap". A builder must therefore evaluate the term for sign-in, and with no credential presented the derived channel is none. The code confirms it: the identity resolver returns null with no derived channel (`release-authority-execution-registry.helper.ts:105-107`). The guard's pass-through for a request with no credential (`credential-channel.guard.ts:74-75`) would be the very code defect ADR:715 names. The fix follows from sheet:10: a sign-in that can never run "would empty a member the signed list names".
- D-2 is (b). T2's refusal fails closed as written: until a check exists, the baseline never reaches `ENABLED`, which errs toward denial. The proof can be an existing manifest evidence binding, since the manifest carries "atomic requirement, acceptance and evidence bindings" (ADR:559), keyed by a requirement id. Section 5 must name it. No reader of the ADR needs the mechanism, because the condition and its default are stated.
- D-3 is (a). "Missing, corrupt, stale or ambiguous authority denies the dependent operation" (ADR:887-888), and admission "fails admission closed" (ADR:572). With no baseline admitted, ADR:663-664's containment cannot be shown, so admission refuses. T3 (iii)'s check of the three ids does not depend on any baseline. One residual is not new: containment is not rechecked against a later successor baseline. That is ADR:663-664 as signed.
- D-4 is (b). T4 already says the catalogue value confers nothing, and ADR:656-657 with ADR:674-675 force status out of the baseline. The code change is the one in section 3.
- D-5 is (a). T4 names and binds the three ids, so a re-minted id would not be `PRE_PRINCIPAL` and sign-in would be denied. The signed definition of one semantic operation is "authentication, scope, canonical input and effect semantics are identical" (ADR:474-475), and the response change touches none of those. The code comment at `release-catalogue.entries.ts:13-15` is not signed and yields. The changed wire contract is handled through `client_versions` and the compatibility window (ADR:563), not through a new id.

## 5. What would vanish with the draft

- The reading that confines ADR:726-728 to the token-bound members (draft:41-46): blocker 1.
- The launch consequence, and what "the second amendment" contains (draft:30-31, 238-254): blocker 4.
- The build list (draft:271-292) and D-1 to D-5 (draft:212-230). The notes file keeps D-1 to D-5 (notes:52-58), but no tracked engineering record keeps the build list. Before withdrawal it should be moved into the engineering graph node that will build it.
- The appendix (draft:303-350). It is evidence only; this review keeps its findings.
- The six readings with their reasons (draft:34-88). The reasons also stay in the unsigned sheet. Nothing in T1 to T5 cites the sheet, so after acceptance the readings have no signed home except where the T-text states them.

## 6. Buildability: where an engineer would have to guess

1. The channel term for sign-in (D-1, blocker 3).
2. What "the outcome" contains, and whether `userId`, `mustChangePassword`, `assurance` and `mfaRequired` survive (blocker 6).
3. What check proves T2's refusal (D-2). The text fixes the default; the evidence binding must be chosen.
4. What the "registered 503" is. AC-006 names no code. `RELEASE.AUTHORITY.UNAVAILABLE` (`error-codes.ts:40-41`, mapped to 503 at `:1684`) is the only candidate carrying a stage-two channel comment.
5. How the subject reference is derived: keyed function, input ("per-account" is not defined as the auth user id), encoding. Section 5 can fix these. One rule is needed: a missing key must fail closed and never be generated at boot. Otherwise a redeploy silently rotates the key; see section 7.
6. What "refresh checks that binding" does when the tenant link has gone: refuse and end the session, or refuse only. Ending the session is the fail-closed choice, and section 5 can carry it.
7. The catalogue vocabulary split, and status's new scope kind (D-4): forced by ADR:482-485, but it is a code-wide change the draft's section 5 omits.
8. Section 5 omits removing `userId` from the answer and the status DTO's consumers (`apps/portal/src/lib/web-session/bff-session-client.ts:75` compares `principal.userId`).

## 7. Worst case, with the text accepted and built exactly

Today a backend in production mode signs nobody in (draft:25).

- Unauthenticated caller: online password guessing against sign-in on any target whose baseline is `ENABLED`, bounded only by the per-identifier and coarse per-address budgets (ADR:729). They can also exhaust a named person's per-identifier budget and lock that person out of sign-in, the operator included. They learn nothing more, provided the outcome is opaque (blocker 6 governs what "outcome" may carry).
- Caller with one valid password:
  - A non-MFA cohort member's password gives that member's full role in their school with no second factor. This is the intended effect.
  - An administrator's or the operator's password yields a live session and a confirmed-correct password without any second factor. That is a password-validity oracle that bypasses MFA, though the session can do no protected operation (LB-06-F08).
  - Any password yields a stable, non-rotating per-account subject reference.
  - A person who fails stage two cannot end their other sessions.
- Operator making one mistake:
  - Changing or losing the subject-reference key in the server secret store rotates every reference. Each signed-in portal then wipes its local data once. Nothing in the text detects an accidental change.
  - Enabling a production baseline on a target that still holds legacy accounts. ADR:667-670's precondition is not machine-checked.
  - Suspending the baseline stops logout and refresh for everyone. The signed emergency stop already pairs that with session revocation (ADR:748-750).
  - Targeting the wrong deployment cannot serve another target: the scope value is the target key (T1), and "previews and any other deployment target never match" (ADR:635).

## For the owner, at signing

1. You are accepting that sign-in, refresh and logout are the only pre-principal operations, served only by each server's baseline list.
2. Sign-in answers carry no school, tenant or role content. The portal tells users apart by an opaque reference whose key you own and do not rotate in release 1.
3. A school's list cannot go live until that server's baseline is ENABLED. Nothing is ENABLED anywhere until your owner decisions have receipts.
4. Which receipts those are is still open (blocker 5). Decide it before signing: it settles whether today's staging rehearsal (OD:2685) can happen.
5. Administrators and the operator can sign in but do nothing until MFA gets its catalogue entry.
6. Invited staff cannot set passwords and nobody can recover one: the first school cannot be onboarded on this amendment alone.
7. A second amendment is required before launch. Today the accepted text would not say so (blocker 4).
8. Production-mode sign-in is proven only by fixture tests before launch. The 2026-11-27 practice run cannot be repeated as run.
9. Building it costs the response change, the order and containment checks, the channel fix (403 to 503), the catalogue scope split and the practice-generator change.
10. Fix blockers 1 to 4 as worded above. Blockers 5 and 6 need your decision; each has a deny-by-default sentence ready.
