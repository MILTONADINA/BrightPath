NOT READY. Blockers: (1) NEW: the paste-ready text already answers the three new owner questions, P-6 taking O-4b, P-1 taking O-5a and P-3 taking O-3a, while the draft says it "does not pick a reading" and that accepting would not "answer O-1 to O-5". (2) NEW: "environment" in the same OD:1108 sentence is read as "deployment target" in Decision 6 but asked as an open question in O-4. (3) NEW: "What stays open" says that under O-4a the practice generator must emit an `ENABLED` baseline. No generator can do that (ADR:579-580, ADR:582-583), and it contradicts Q4-C. (4) NEW: O-5 leaves out the deciding fact (the manifest body already has a `surface_channel` field) and the deciding sentence (ADR:665-667 "the manifest schema gains no such field"). (5) NEW: the subject-reference item that "blocks `ENABLED`" exists only in draft prose. No P-text carries it and Decision 14 withdraws the draft, so the block disappears on acceptance. (6) NEW: M-2's LB-06 reason applies equally to the three P-1 ids. The deletion also took the owner's v2 choice away without saying so, and it removes one of OD:745's two self-service paths for ending one's other sessions. (7) NEW: rewritten P-4 still lets a cookie-plus-Bearer request fall under both the 503 clause and the "ambiguous" clause. (8) NEW: Decision 3 asks whether the read is "refresh" "under ADR:730-731", but "refresh" is in ADR:723-725, which Decision 3 and O-3 do not quote. It also states only O-3b's cost. All eight sit in text version 3 changed. None sits only in unchanged text.

# Third independent review: ADR-007 pre-principal amendment draft, version 2 → version 3 change only

- Reviewed: `git diff 46dfa6981a bd857149e5 -- docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md`. Line
  references are `draft:<line>` at `bd857149e5` (1,189 lines; v2 was 1,200, confirmed with `wc -l`). Also read: review 2
  (`docs/evidence/adr007-preprincipal-draft-review2-20261128.md`, "R2"), the v3 change note ("change note"), ADR-007
  (`ADR:<line>`), ADR-005 (`ADR5:<line>`) and `OWNER_DECISIONS_2026-10-07.md` (`OD:<line>`).
- ADR-007 SHA-256 recomputed in this review: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`,
  equal to the required value. `git diff --name-only 46dfa6981a bd857149e5` on ADR-007 is empty.
- I wrote neither the draft nor its revisions. I changed only this file. Nothing was run against a live system.
  Source facts below were read, not executed.

## 1. The diff

### 1.1 Review 2's seven blockers

| R2 blocker | Status | Evidence |
| --- | --- | --- |
| 1 No P-1 id for the Q2-S3 CSRF read | TURNED INTO AN OWNER QUESTION (O-3), defective | O-3 now says the read needs its own id under either reading (draft:186-191). That is right: `release-catalogue.entries.ts:5` "Every entry names ONE exact compiled binding", and `:13-15` covers immutability and minting. P-1 lost the parenthesis (draft:1058-1059), and the note after P-1 says it cannot be pasted with Q2-S3 (draft:1077-1078). Defects: (a) O-3 asks about the word "refresh" (draft:179, 194-195), which is in ADR:723-725. O-3 quotes only ADR:730-732 (draft:191-194). Decision 3 says "is \"refresh\" under ADR:730-731" (draft:1108), a sentence that does not contain the word. The owner text with the same closed list, OD:1119 and OD:2357 ("for exactly ..."), is not quoted (R2 §3 already named it). (b) Decision 3 gives O-3b's cost ("leaves anyone failing stage two unable to sign out or refresh after a reload") but not O-3a's. O-3a costs two new ids, a wire change (draft:596), and a P-1 that "cannot be pasted ... until it is" chosen (draft:1078). (c) P-3 as written takes O-3a. Its second sentence (draft:606-609) is the O-3a text, and the O-3b case is phrased as a deviation: "If the owner takes reading O-3b and Q2-S1 instead" (draft:618). Blocker 1 and blocker 8. |
| 2 P-6 "admitted" vs OD:1108 "ENABLED before any cohort is STAGED" | TURNED INTO AN OWNER QUESTION (O-4), defective | OD:1108's first sentence is quoted in full and verbatim (draft:206-208), and the false enforcement claims are removed (draft:382-383, 927-928). Defects: (a) only O-4b has paste text: "P-6 as written implements this reading" (draft:216; Decision 4, draft:1109). O-4a gets "P-6 as written does not implement it" (draft:212-213) and no replacement text, so an owner who picks O-4a accepts a P-6 that implements the other reading. (b) O-4b's wording argues for itself: "the check that matters is that a baseline is admitted" (draft:214-215). That restates the sentence with both of its state words (`ENABLED`, `STAGED`) replaced. It is not a second reading of them. (c) The second half of the question ("is a practice or self-hosted stack an \"environment\"", draft:204, 1109) has no readings at all. Decision 6 has already answered it (blocker 2). Blockers 1-3. |
| 3 P-4 merges cookie-plus-Bearer into the 503 | CLOSED in intent; the new wording overlaps | The merging sentence is deleted (diff, old P-4). P-4 now reads: "a credential of an undeclared channel is refused with the registered 503, and a request carrying both cookie and Bearer stays rejected as ambiguous (ADR-005)" (draft:736-738), matching ADR:957-958 and ADR5:58-59. But a cookie-plus-Bearer request to a `BFF_SESSION`-only ceremony also presents "a credential of an undeclared channel" (the Bearer), so both clauses apply and no precedence is stated. AC-006 keys the 503 to "a Bearer-authenticated request" (ADR:956-957), not to "presenting". Today the guard answers `AUTH_CREDENTIAL_MIXED` when a `credential_mixed` finding is present (`backend/src/common/guards/credential-channel.guard.ts:113`, `:119-122`). Blocker 7. |
| 4 P-3 decides O-1 and invitation preview | CLOSED | P-3's last sentence now covers only "a response of an operation in the identifier list below" (draft:613-615). After v3 that list is login, refresh and logout (draft:1058-1059). Preview is outside it, and M-3's deferral is unchanged (draft:1028). The Q2-C2 variant is scoped the same way (draft:620-621). Residual, not a blocker: the Q2-S3 read has no id in the list, so until one is chosen P-3's response rule does not reach it. |
| 5 R-2 vs P-1 on the surface/channel pair | R-2 CLOSED; the ADR:550-552 half TURNED INTO AN OWNER QUESTION (O-5), defective | R-2 now reads "never carries a tenant, school, principal, grant or account identifier, and its resolver never reads any of these, or a surface/channel pair, from the request" (draft:86-88), which agrees with P-1 (draft:1065-1067). O-5 quotes ADR:550-553 in full and verbatim (draft:224-228). Defects: (a) the deciding fact is missing. The signed manifest body already has the field: `ProfileManifestBody` has `surface_channel: { surface: string; channel: string }` (`backend/src/release-authority/release-authority.types.ts:171`; the admission contract has it at `:139`). O-5 says only "the code compares it at selection and admission" (draft:228-229). (b) The second sentence that decides the question is missing. ADR:665-667: "never by a publication-host or publication-channel selector: A6 is not adopted and the manifest schema gains no such field". (c) O-5a's stated reason, "the pair is a compiled constant of the operation id and no caller value selects it" (draft:231-232), answers only the caller-supplied clause of ADR:552, which R2 §3 item 3 said was not in dispute. It does not answer "no ... field exists". (d) "M-4 shows the effect of O-5a" is placed under O-5b (draft:235-236). (e) P-1 takes O-5a with no O-5b text (draft:1079, 1110). Blockers 1 and 4. |
| 6 Recovery/setup ids served without LB-06 | CLOSED by deletion; the stated reason is inconsistent | The three ids and the "not served until a catalogue entry ... exists" sentence are deleted (draft:1058-1062). M-2 now gives the LB-06 reason (draft:1014-1017). The same OD:1108 sentence names the sign-in set itself ("the minimal sign-in and version-check set that LB-05 names and LB-06 classifies PUBLICATION (expected: the D3-SESSION BFF create, refresh and revoke, password sign-in, version check)"). P-1 serves login, refresh and logout with no LB-06 condition (draft:1056-1074). Either ADR:593 ("the LB-06 approval receipt for every enabled row", inside every `ENABLED` receipt) already gates serving for every id, or it does not. If it does, recording the M-2 ids never skipped LB-06, and v3 removed the owner's v2 option ("record their ids now", v2 Decision 10) without needing to. Decision 12 (draft:1117) now offers no alternative and does not say an option was withdrawn. If it does not, P-1's three ids carry R2 blocker 6's defect. Blocker 6. |
| 7 `subjectRef` has no key, rotation or custody rule | TURNED INTO AN OPEN ITEM, not binding | The v2 HMAC sketch and "a sequencing fact, not an owner act" are deleted. The item is now "Open item that blocks `ENABLED`" (draft:575-577; "stays open" draft:1164-1166; Decision 8 draft:1113). The ADR5:42-44 quote is verbatim, and ADR-005 has no other server-key custody sentence (`grep -n -i key` on ADR-005 returns :41, :43, :134, :140; :41 is the handle's "keyed hash" with no custody rule). But no P-text carries the block. The `ENABLED` receipt's contents (ADR:586-594) have no field for it, and Decision 14 says "then withdraw this draft file" (draft:1119). After acceptance, ADR-007 would contain P-3's "an opaque per-deployment subject reference" (draft:614-615) with no key rule and no block. The draft also names nobody who settles the key. Blocker 5. |

### 1.2 Review 2's eight owner-list lines

| R2 line | Status | Evidence |
| --- | --- | --- |
| 1 Q2-S3 read has no id | TURNED INTO AN OWNER QUESTION (O-3, Decision 3) | Defects as blocker 1 above (wrong sentence quoted, one-sided costs, P-3 defaults to O-3a). |
| 2 P-6 admitted vs ENABLED; Q4-C relies on it | TURNED INTO AN OWNER QUESTION (O-4, Decision 4) | Q4-C now reads "subject to O-4" (draft:859, 1118), and the interaction note concedes the breach under O-4a (draft:800-801). The draft does not say what Q4-C's practice plan becomes under O-4a when a practice stack is an environment, and "stays open" contradicts Q4-C (blocker 3). |
| 3 P-4 cookie-plus-Bearer | CLOSED in intent | Overlap as above (blocker 7). Q3-A item (b) (draft:687-690) matches P-4. Decision 10 (draft:1115) quotes ADR:956-957 verbatim, and its ADR:957-958 / ADR5:58-59 cites are correct. |
| 4 P-3 decides O-1 and preview | CLOSED | As blocker 4. |
| 5 Pair vs ADR:550-552; R-2 | R-2 CLOSED; O-5 defective | As blocker 5 above. |
| 6 Recovery/setup skip LB-06 | CLOSED by deletion, reason inconsistent | As blocker 6 above, plus the OD:745 consequence in §2 (Decision 9). |
| 7 `subjectRef` key; ordering not enforced | NOT CLOSED for the enforcement half | "Ordering between the response change and the baseline's `ENABLED`" is now named (draft:576-577, 1165-1166). Nothing enforces it, and the block does not survive acceptance (blocker 5). |
| 8 ADR:664-665 settles disagreement 1 | CLOSED | C.5 quotes ADR:664-665 verbatim (draft:965-967). |

### 1.3 What the pass added

Each added or rewritten sentence was checked against ADR-007, ADR-005 and D10-9 (OD:1104-1120).

- Sections: `### O-4` and `### O-5` (draft:204-236). They were allowed as owner questions. Defects: blockers 1, 2 and 4.
- Mechanism: a new precondition on `ENABLED` ("Open item that blocks `ENABLED`", draft:575; draft:1164). ADR:582-594
  and AC-012 (ADR:999-1011) list what an `ENABLED` transition requires. This one is outside them and outside every
  P-text (blocker 5).
- Claim: "under O-4a an `ENABLED` one" (draft:1184). Against ADR:579-580 ("An admitted manifest begins runtime life
  as `DISABLED`") and ADR:582-583 ("A written owner receipt is required before every transition to `ENABLED` in any
  environment"), a generator cannot emit an `ENABLED` baseline. Against Q4-C, "No practice `ENABLED` baseline at all"
  (draft:786) and Decision 13 (draft:1118), the line contradicts the recommended option (blocker 3).
- Claim: Decision 6, "This reinterprets OD:1108 (quoted in 4) \"per environment\" as per deployment target"
  (draft:1111). The reinterpretation is named, as R2 asked. But it now conflicts with:
  - O-4's open "environment" question (draft:204, 219-220, 1109), which is about the same word in the same OD:1108
    sentence;
  - the unchanged "Settled: there is one baseline per environment" (draft:258).

  The code also keeps the two apart. The target key is `self-hosted:<instance_id>:<environment>` or
  `vercel:<project_id>:<environment>` (draft:275, citing `release-authority.types.ts:224-228`). Decision 6 is ordered
  after Decision 4, although it fixes what "per environment" means there (blocker 2).
- Claim: C-A, "neither review found another sentence it weakens" (draft:939-940). This is literally true, but R2 §4.3
  (second bullet) recorded a consequence v3 leaves unstated: P-6 sentence 1 (draft:975-977) together with ADR:663-664
  containment means a baseline that enables any `PUBLICATION` operation outside P-1 makes every cohort on that target
  unadmittable. OD:1108's expected baseline set includes "version check", which is not in P-1 (draft:1060-1061). So
  the version check cannot join a baseline on any target with an admitted cohort until P-1 is amended. Not a blocker,
  because M-4 defers it anyway. It should be stated beside the claim.
- Claim: Q2-C3 "Reads \"Its responses are opaque\" (ADR:728-729) as ..." (draft:587-589). Correct, and verbatim as far
  as it quotes. The owner texts with the same words (OD:1119, OD:2357 "responses are opaque") are still not named
  (R2 §3 item 5). Not a blocker.
- Claim: M-2's consequence, "invited staff cannot set a password and nobody can recover in production mode"
  (draft:1018-1019; Decision 12 draft:1117). Correct as far as it goes. It leaves out the OD:745 effect (§2,
  Decision 9).
- Claim: P-4 rewrite (draft:736-738). Overlap (blocker 7).
- Claim: "Accepting would not: answer O-1 to O-5" (draft:1144; it was "O-1 or O-2"). False for O-3 (P-3 sentence 2),
  O-4 (P-6) and O-5 (P-1) (blocker 1). Also against "This draft does not pick a reading" (draft:114).
- Summary table "Weakens" column (draft:1091-1096). The P-3 cell says "O-3" only. P-3's last sentence also carries
  Decision 8's reading of "opaque" (draft:613-615), which the cell does not name. Not a blocker.
- No new option was added. One owner option was removed: v2 Decision 10's "record their ids now" (blocker 6).

### 1.4 What the deletions left without support

- C-A piece 4 still rests on "(P-1 requires a resolver for each listed id)" (draft:935). P-1 (draft:1056-1074) still has
  no such sentence. This is unchanged and was left on purpose (change note line 65). Recorded only.
- Q3-A part (iii) still names "recovery start" as a ceremony that passes the channel term (draft:683), and O-1a still
  says recovery and setup completion "can be served by the baseline" (draft:135). Both are no longer in P-1. These
  are dangling, but harmless as rationale.
- After the status recommendation was removed (draft:593-596), several lines still assume Q2-S3:
  - Q2-C3's code bullet, "wire change for login, refresh and the Q2-S3 read" (draft:580);
  - "the status split chosen under O-3" (draft:1131);
  - "the new ids of both status halves (O-3)" (draft:1163).

  Under O-3b (Q2-S1) there is no split and no read. The lines need "under O-3a".
- Under O-3a the read's id must be in P-1 before P-1 is accepted (draft:1078). No decision says who mints it or that
  this comes before Decision 14.
- Decision renumbering: every in-text `Decision N` reference (draft:1092, 1094, 1112, 1113, 1118, 1125) points to the
  intended item. No dangling decision number was found.

## 2. Every remaining "Weakens nothing" in "Decisions for the owner"

Two remain: Decision 9 (draft:1114) and Decision 11 (draft:1116).

| Decision | Finding |
| --- | --- |
| 9 Q2-R1, "(logout only; `:ref/revoke` and revoke-all at stage two). Weakens nothing." | The `PRE_PRINCIPAL` part holds: logout-only revoke matches OD:745(a) "the caller's current session (logout)" and OD:1108's "revoke". The parenthesis re-reads OD:745: "No per-session or per-device list and no selective revoke; BP-SESSION-LIST-001 stays disabled". `:ref/revoke` is a selective revoke. The draft classes it, and the self-service `sessions/revoke-all`, as stage-two operations "not yet designed" (draft:1175-1176), where OD:745 leaves them out of release 1. OD:745(b) is revoke-all "of one named principal, by an authorized operator or by a school administrator". OD:745 also says "A user who needs to end their own other sessions does so by changing the password or by recovery, both of which end every other session." v3's M-2 deferral removes recovery in production mode (draft:1018-1019), and password change is a stage-two operation. So a user who fails stage two has no way to end their other sessions. Neither M-2 nor Decision 12 states this. "Weakens nothing" should become a statement that `:ref/revoke` and self revoke-all stay disabled under OD:745, plus the OD:745 consequence on the M-2 deferral. |
| 11 MFA deferred to stage two. "Weakens nothing." | No signed sentence found that it weakens. ADR-005 needs MFA elevation to be "mediated by versioned NestJS auth endpoints" (ADR5:33-36), which a stage-two operation keeps. OD:644 (LB-06-F08): "ENROLMENT: mandatory at first sign-in after setup ... no protected operation until the session is aal2" and "never MFA-off". Under the deferral, enrolment and aal2 cannot be reached in production mode (draft:998-1002), so the MFA population is denied every protected operation. That is denial only, provided stage two enforces OD:644's aal2 rule. The draft does not cite OD:644, and it should, because "denial only" rests on that clause. Note also that OD:2347's residual-risk acceptance lists "TOTP for privileged accounts" as a compensating control, and it holds here only as denial. M-1's reason (draft:995-996) is unchanged and still has R2 §4.6's defect. |

Outside the Decisions list, Q4-C's "Weakens nothing under either reading of O-2; its practice plan depends on O-4"
(draft:791) is accurate only together with its second half: under O-4a its practice plan breaches OD:1108
(draft:800-801).

## The owner's questions, as they would be asked

1. O-1: under ADR:670-673 "Its membership constraints are binding too (D10-9): the baseline reads no tenant data, answers no enumeration question because its responses are opaque, is rate-limited, and carries its declared effect and idempotency contract.", may sign-in read and bind the subject's own tenant (O-1a), may it also return the subject's own tenant and role (O-1b), or may no baseline operation read a tenant-keyed value (O-1c)?
2. O-2: does AC-012's ADR:999-1001 "no manifest reaches `ENABLED`, no key is treated as trusted and no production claim is made until all owner decisions at the top of this ADR have immutable decision receipts." cover practice and staging targets (O-2a) or only production and pilot (O-2b)?
3. Meaning of "environment" (draft Decision 6 plus O-4's second half; must come before O-4): in OD:1108 "Option (a): a cohort-free ENABLED publication baseline per environment before any cohort is STAGED; do not build the publication-context selector (A6).", is "environment" each deployment target (so any practice or self-hosted target counts), or the environment component of the target key?
4. O-4: under the same OD:1108 sentence, must the baseline be `ENABLED` on the target when a cohort goes `DISABLED → STAGED` (O-4a), or is an admitted baseline before cohort admission enough (O-4b)? P-6 as pasted implements O-4b only.
5. O-5: under ADR:550-553 "the exact environment and tagged profile scope selector; no publication-host or publication-channel selector field exists, because A6 is not adopted, and no caller-supplied value may select it; the `credential_channel` set below is a different dimension, is required by A7(i) and is not such a field;" and ADR:665-667 "never by a publication-host or publication-channel selector: A6 is not adopted and the manifest schema gains no such field", may the `PUBLICATION` baseline carry the manifest's `surface_channel` field fixed to `PORTAL`/`web-production` (O-5a), or not (O-5b)? P-1 as pasted takes O-5a only.
6. Q1 (Decision 6): is `publication_id` the deployment-target key (Q1-A), a new boot-policy field (Q1-B) or a fixed literal (Q1-C)? This depends on question 3.
7. Conflict (Decision 7): keep containment with the P-1 exemption (C-A, P-6), or replace it (C-B), which weakens OD:1108 "The cohort manifest also lists those operations (manifests are complete, never merged) and admission checks that the cohort set contains the baseline's PUBLICATION set."?
8. O-3 (Decision 3): is a separate CSRF read, with its own new id, part of "refresh" in ADR:723-725 "`PRE_PRINCIPAL` is a first-class authentication class inside `PUBLICATION` scope for exactly recovery request and complete, setup complete, invitation preview and accept, plus sign-in, refresh, revoke and version check (J-C11, D10-9)." read with ADR:730-732 "An operation outside that closed list is not `PRE_PRINCIPAL`, and a `PRE_PRINCIPAL` operation that accepts a caller-supplied scope identifier fails admission." (O-3a: Q2-S3, two new ids and the id must be in P-1 before acceptance; O-3b: Q2-S1, no new id, and anyone failing stage two cannot sign out or refresh after a reload)?
9. Q2 response (Decision 8): may a `PRE_PRINCIPAL` response carry a stable per-account subject reference under ADR:728-730 "Its responses are opaque, per-identifier plus coarse per-address budgets apply, and it offers no list or search (J-C11)." (Q2-C3), or the subject's own summary (Q2-C2, weakens it)? And who sets the reference's key, rotation and custody, in a text that survives acceptance? The draft asks neither part as a question.
10. Revoke (Decision 9): is "revoke" logout only (Q2-R1), with `:ref/revoke` and self revoke-all left disabled under OD:745 "No per-session or per-device list and no selective revoke; BP-SESSION-LIST-001 stays disabled"?
11. Channel (Decision 10): confirm that for `PRE_PRINCIPAL` operations the AC-006 denial in ADR:956-957 "a Bearer-authenticated request to an operation that names only `BFF_SESSION` is denied at stage two with the registered 503" happens before the handler, while ADR:957-958 "a request carrying both cookie and Bearer stays rejected as ambiguous (ADR-005)" keeps its own refusal.
12. MFA (Decision 11): defer MFA verification to stage two, so that under OD:644 "no protected operation until the session is aal2" the MFA population is denied until MFA has a catalogue entry, or read "sign-in" in ADR:723-725 as including the second factor?
13. Deferrals (Decision 12): defer recovery request and complete and setup complete to a second amendment, accepting that OD:745's "A user who needs to end their own other sessions does so by changing the password or by recovery, both of which end every other session." loses recovery in production mode, or record their ids now with the LB-06 approval of ADR:593 "the LB-06 approval receipt for every enabled row"? Also defer invitation preview and accept and the version check.
14. Q4 (Decision 13): fixtures only (Q4-C), whose practice plan breaches OD:1108 under question 4's O-4a, or an owner-signed practice `ENABLED` (Q4-B, needs O-2b), which weakens ADR:999-1001 "no manifest reaches `ENABLED`, no key is treated as trusted and no production claim is made until all owner decisions at the top of this ADR have immutable decision receipts."?
15. Acceptance (Decision 14): accept the edited ADR-007 bytes as a new owner acceptance replacing the TRUST-R2 digest binding. This can come only after questions 1-14, and under O-3a only after the CSRF read's id is minted and written into P-1.
