NOT READY. Blockers: (1) P-1's closed id list has no id for the recommended Q2-S3 CSRF read, so the recommended combination cannot be built as pasted; (2) C-A/P-6 claims to enforce OD:1108's boot order but checks "admitted" at admission time, not "ENABLED before any cohort is STAGED", and Decision 4's "Weakens nothing" hides that reinterpretation; (3) P-4 turns the cookie-plus-Bearer "ambiguous" rejection into the registered 503, which AC-006 and ADR-005 keep separate, and no Decision names it; (4) P-3's response sentence decides O-1 and M-3 for invitation preview before the owner answers them; (5) R-2 says the identity never carries a surface/channel pair while P-1 says it does, and Decision 3 does not address ADR:550-552; (6) P-1 lets the M-2 ids be served once a catalogue entry exists, which drops the LB-06 classification step of OD:1108 and OD:2357, and Decision 10 says "Weakens nothing"; (7) the Q2-C3 subject reference has no key, rotation or custody-owner rule, so an engineer must invent one.

# Second independent review: ADR-007 pre-principal amendment draft, version 2

- Reviewed: `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md` (1,200 lines, commit `46dfa6981a`),
  cited as `draft:<line>`. Against `docs/evidence/adr007-preprincipal-draft-review-20261128.md` (cited "R1 §n"),
  `docs/evidence/adr007-preprincipal-amendment-draft-v2-changes-20261128.md` (cited "change note"),
  ADR-007 (`ADR:<line>`, SHA-256 recomputed in this review: `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`,
  equal to `ADR007_TRUST_R2_RECEIPT.md:15`), `OWNER_DECISIONS_2026-10-07.md` (`OD:<line>`), ADR-005
  (`ADR5:<line>`) and the source on this branch.
- I wrote neither the draft nor its revision. Read-only except this file. Nothing was run against a live system.
  Every runtime statement below is read from source, not executed.

## 1. Was every finding of the first review answered?

### Verdict table (R1 lines 16-23)

| R1 point | Status | Where / what is missing |
| --- | --- | --- |
| Q1 SOUND WITH CHANGES | ANSWERED | Q1-A kept, pair fixed per id (draft:293-307), "stricter" replaced (draft:324-328). Decision 2 still says "Weakens nothing" (draft:1115) while the multi-target case reinterprets OD:1108 "per environment". See §3. |
| Q2 UNSOUND | PARTLY | Rebuilt as S3+R1+C3 (draft:555-567). The S3 read cannot be admitted under P-1's literal list (§4.1). |
| Q3 SOUND WITH CHANGES | PARTLY | Bound to the manifest set (draft:645-661). P-4 adds a new error: the mixed-credential refusal becomes the 503 (§4.2). |
| Q4 UNSOUND | ANSWERED | P-5 stand-in withdrawn; Q4-C recommended (draft:827-832). |
| Conflict C-B UNSOUND | PARTLY | C-A adopted, but the boot-order enforcement claim is wrong (§3, §4.3), and piece 4 cites a P-1 requirement that P-1 does not contain (§4.3). |
| P-1 SOUND WITH CHANGES | PARTLY | Pair, identifier sentence and M-2 ids added (draft:1057-1081). The CSRF read id is missing, and the budget sentence is not costed for refresh/logout (§4.1, §5). |

### R1 §1 (quotation check)

1. OD:1110: ANSWERED, correctly (draft:428-434). The quote matches OD:1110 verbatim.
2. AC-006 qualifier: ANSWERED for the quotation (draft:612-618 matches ADR:952-958). The new P-4 sentence is
   wrong in another way (§4.2).
3. ADR:728-730: ANSWERED (draft:67-68, 523-525).
4. Q4-A weakening: ANSWERED (draft:812-817).
5. "Stricter": ANSWERED in wording (draft:324-328, P-2 draft:369-371). Decision 2 still says "Weakens nothing"
   (draft:1115); see §3.
6. "Before any cohort is STAGED": PARTLY. It is now quoted (draft:83-85), but the draft then claims that C-A
   piece 2 and P-6 enforce it (draft:897-898, 934). They do not (§3, item 4).
7. Q3-B paraphrase: ANSWERED (draft:673-676 quotes ADR:555 and ADR:640-641 separately and correctly).
8. "A list nobody reads": ANSWERED (draft:870-878).

### R1 §2

- §2.1(1) status→login dependency: ANSWERED (F-2 draft:387-394; C.3 draft:879-884). Source confirms
  `release-catalogue.entries.ts:500`.
- §2.1(2) containment not implemented: ANSWERED (draft:852-861). The reviser's factual correction is right; see §2.
- §2.2 bullets (Q1-A, Q2-R1, Q2-S1, Q2-C1 "reads", Q3-A part (i), Q4-A, C-B): all ANSWERED (draft:255-256,
  486-488, 426-427, O-1 draft:123-158, 656-657, 818-825, 925-928).

### R1 §3

- §3.1 C-A without weakening: PARTLY. It is adopted (draft:888-914), with two defects introduced in
  transcription. Piece 2 says "currently admitted" baseline (draft:896) where OD:1108 says ENABLED. Piece 4 rests
  on "(P-1 requires a resolver for each listed id)" (draft:905), and P-1 (draft:1057-1081) contains no such
  requirement.
- §3.2 Q4-B with the ADR:594 label and AC-012 scoping: ANSWERED (draft:773-808). Q4-B is still under-specified;
  see §3, Decision 13.
- §3.3 / §4.4 middle option: ANSWERED as Q2-C3 (draft:532-551). It is under-specified; see §5.

### R1 §4

- §4.1/§4.2 portal costs: ANSWERED (F-4 draft:405-414; Q2-C1 draft:510-518). PARTLY for Q2-C3. Its "the
  portal guards in F-4 compare `subjectRef` instead of `userId`" (draft:541) misses that the purge owner is the
  custody-quarantine owner. `apps/portal/src/lib/web-session/local-private-state.ts` documents `ownerUserId` as
  "The principal whose state is being purged (owner of any quarantine)". Changing it to `subjectRef` changes the
  owner identity of every quarantine record.
- §4.5 wording: all three applied (draft:428-434, 574-587, 422-424).

### R1 §5

- MFA: ANSWERED as a deferral (M-1 draft:966-988).
- CSRF bootstrap: PARTLY. The design (Q2-S3) is there; the P-1 text cannot admit it (§4.1).
- Recovery/setup/invitation: ANSWERED (M-2, M-3). P-1's "served once an entry exists" drops LB-06 (§3, Decision 10).
- Revoke-all and the dead portal path: ANSWERED (draft:479-497).
- Version check: ANSWERED as a deferral (draft:309-316, 1047-1051).
- surface_channel source: PARTLY. It is fixed per id in 1.3 and P-1, but R-2 (draft:93-94) says the identity
  "never carries ... a surface/channel pair". The draft contradicts itself.
- Sign-in identifier: ANSWERED (R-4 draft:97-105; P-1 draft:1077-1079).
- Boot ordering: PARTLY. Bullets 1-2 are right (draft:332-341). Bullet 3's "Under C-A ... the containment check
  enforces it" (draft:346-347) is wrong (§3, item 4).
- §5.5, §5.6 wording: applied. The third §5.5 change ("answers with the registered 503") was over-applied to
  the mixed case (§4.2).

### R1 §6 and the ten-line owner list

R1 §6 is ANSWERED (draft:428-434, 265-267, 818-825). On the owner list, items 1, 2, 3, 4, 6, 8, 9 and 10 are
ANSWERED (C-A; Q4-C; O-1; Q2-C3; M-1; M-2/M-3; draft:428-434; C.2). Item 5 (logout after reload) is PARTLY:
Q2-S3 answers it in design, but its read has no P-1 id. Item 7 (surface/channel) is PARTLY because of the R-2
contradiction.

## 2. The two recorded disagreements

1. **"C-A weakens no sentence" vs "ADR:661-662 'replaces the enabled baseline for its cohort' is narrowed"**
   (draft:936-946; change note lines 102-108). The text supports the first review's reading. The sentence that
   decides it is in the same paragraph, and C.5 does not cite it. ADR:664-665: "Public/pre-auth traffic is
   served by that cohort-free `ENABLED` `PUBLICATION` baseline, never by a publication-host or
   publication-channel selector". The selection algorithm runs "For one exact selection context" (ADR:651). The
   context's cohort assignment comes from tenant/school relationships (ADR:643). A pre-principal request has
   neither, and code agrees: `cohortFor` returns `{ kind: 'RESOLVED', assignment: null }` when there is no
   tenant (`backend/src/release-authority/release-authority-decision.helper.ts:140-141`). P-6's "never served
   from it" therefore restates ADR:664-665. C.5 presents both readings, and its runtime remark is correct. It
   should cite ADR:664-665, and the owner should be told that the signed text already settles it.
2. **Factual correction to R1 §2.1(2).** The reviser is right. A case-insensitive search for "baseline" in
   non-spec `backend/src/release-authority/` source returns `release-authority-transition.helper.ts:42` and
   `:81` (`COHORT_CANNOT_BE_BASELINE`) and `release-authority-control.transport.helper.ts:36`, besides the
   selector. `:80-81` refuse `ENABLED`/`SUSPENDED` for a cohort manifest and compare no sets. The conclusion
   ("containment is not implemented") stands.

## 3. "Weakens nothing" items checked against the signed text

| # | Claim | Finding |
| --- | --- | --- |
| 2 | Q1-A weakens nothing (draft:1115) | It reinterprets OD:1108 "a cohort-free ENABLED publication baseline per environment". P-2 (draft:369-371) writes "each target has its own baseline" into the ADR. That allows two baselines in one environment where OD:1108 says one. The draft states this at draft:324-326 but does not carry it to Decision 2. Needs a "This reinterprets:" line. |
| 3 | Fixed pair weakens nothing (draft:1116) | (a) It contradicts the draft's own R-2 (draft:93-94). (b) ADR:550-552: "no publication-host or publication-channel selector field exists ... and no caller-supplied value may select it". ADR-007 never mentions `surface_channel`. P-1 would write into the ADR a channel pair that a `PUBLICATION` baseline must match (selection `release-authority-execution-boundary.helper.ts:159-161`; admission `profile-evidence-admission.helper.ts:169-172`). Read literally, that is a publication-channel field on the baseline. M-4 shows its effect: a native version check cannot join because the baseline is channel-bound (draft:309-316). The caller-supplied half of ADR:552 is kept; the "no ... field exists" half needs an owner ruling. |
| 4 | C-A weakens nothing (draft:1117) | P-6's last sentence (draft:957-958) and piece 2 (draft:895-898) replace OD:1108's "ENABLED ... before any cohort is STAGED" with "admitted ... at cohort admission". Admission is not a transition (ADR:576-580: an admitted manifest "begins runtime life as `DISABLED`"). An admitted-but-`DISABLED`/`STAGED` baseline satisfies P-6, so a cohort can go `DISABLED → STAGED` with no `ENABLED` baseline. The draft's own Q4-C plan does exactly this: "an admitted baseline that stays `STAGED` (never `ENABLED`) for its cohort to be admitted" (draft:768-770, 1194-1195). If a practice stack is an "environment" under OD:1108, that breaches it. Today's practice generator already stages a cohort with no baseline (`gen-practice-release-root.mjs:189`). The claims "enforces OD:1108's 'before any cohort is STAGED'" (draft:897-898) and "enforces the boot order" (draft:934) are false. |
| 5 | Q2-C3 weakens nothing (draft:1118) | Not a breach of ADR:670-673, but a reading of "opaque" (ADR:728-729; OD:1119/OD:2357 "responses are opaque"). `subjectRef` is stable across refresh and sessions by design (draft:538), so it is a linkable per-account pseudonym in a `PRE_PRINCIPAL` response. The owner should be told that "opaque" is being read as "carries no tenant/role content", not as "carries no stable account handle". |
| 6 | Q2-S3 under O-3a weakens nothing (draft:1119) | The reading is coherent. Under O-3a, though, P-1 still lacks an id for the read (§4.1). |
| 7 | Q2-R1 weakens nothing | No sentence found that it weakens. OD:1108's "D3-SESSION BFF create, refresh and revoke" is consistent with presenting-session revoke. |
| 8 | Q3-A weakens nothing (draft:1121) | P-4's "This refusal ... answers with the registered 503" (draft:709-710) covers both refusals of the previous sentence, including "credentials of two channels". AC-006 keeps them apart: Bearer-only "is denied at stage two with the registered 503, and a request carrying both cookie and Bearer stays rejected as ambiguous (ADR-005)" (ADR:956-958). ADR5:58-59: "A request carrying both the portal cookie and a Bearer token is rejected as ambiguous." Today that is `AUTH_CREDENTIAL_MIXED` (`credential-channel.guard.ts:119-122`). P-4 reinterprets "stays rejected as ambiguous". |
| 9 | MFA deferral weakens nothing | No sentence found that it weakens; it causes denial only. |
| 10 | Recording M-2 ids weakens nothing (draft:1123) | P-1: "An id in the list is not served until a catalogue entry with exactly that id exists" (draft:1065-1066), and "would do": served "once each entry exists with exactly its recorded id and both budgets" (draft:1141-1143). OD:1108: the baseline enables only the set "that LB-05 names and LB-06 classifies PUBLICATION". OD:2357: "LB-05 names this set ... and LB-06 classifies each operation." The LB-06 classification step is dropped. Add it, or name the weakening. |
| 13 | Q4-C weakens nothing | True of Q4-C alone. Its interaction note (draft:767-771) carries the OD:1108 problem of item 4. |

Items that name a weakening (is the quote complete, and is it the only sentence affected?):

- **Decision 4, C-B.** The OD:1108 sentence is quoted in full and ADR:661-664 is quoted in full in C-B
  (draft:918-923). Also affected and unnamed: ADR:650-651 ("Each manifest is a complete profile, never a delta
  to union with another manifest"). Under C-B the cohort manifest omits the sign-in operations its members use.
- **Decision 5, Q2-C2.** ADR:728-729 is quoted in full. Unnamed in Decision 5, though named in the Q2-C2 section
  (draft:525-528): ADR:671 under O-1a/O-1c. Also unnamed: the owner text OD:1119 and OD:2357 ("responses are
  opaque").
- **Decision 6 (O-3b) and 9 (MFA alternative).** ADR:730-731 is quoted in full. Also affected: ADR:723-725 ("for
  exactly ...") and the owner text OD:1119/OD:2357 ("for exactly these operations"), which is the same closed list
  in an owner decision.
- **Decision 13, Q4-B.** ADR:999-1001 is quoted in full. Also affected:
  - ADR:1002-1004 ("after those receipts exist, each transition to `ENABLED` still needs that manifest's own
    live-activation receipt"). P-5 permits `ENABLED` before "those receipts exist".
  - ADR:592-593 (the receipt carries "the revocation SLO re-measured on that exact real deployment target").
    P-5's receipt list (draft:805-806) does not say whether a practice target is "real".
  - Undecided: which key signs a practice receipt. The owner's real key on a practice stack sits against ADR:64-65
    ("Only local implementation with disposable test keys is authorized") and ADR:15-18 (the custody ceremonies
    are still reserved). A throwaway key is not an owner signature (ADR:600-601).

## 4. New errors in version 2 material

4.1 **P-1 cannot admit the recommended CSRF read.** P-1 membership is "by `catalogue_operation_id` ... in a
closed literal list" (draft:1058-1059). An operation outside it "is never resolved" (draft:1075). The list puts
the read inside refresh: "(refresh, including the safe read of the presented handle's CSRF value)"
(draft:1061). The catalogue cannot do that:

- "Every entry names ONE exact compiled binding" (`release-catalogue.entries.ts:5`).
- Refresh's binding is `POST /api/v1/auth/web-session/refresh` (`:521`).
- Q2-S3's read is a `GET` (draft:452), so it is a separate entry with its own id. A duplicate binding is refused
  (`scripts/check-release-catalogue.mjs:122`, `DUPLICATE_BINDING`).

So even under O-3a the read needs its own id in P-1. draft:1083-1085 says that is needed "Under reading O-3b"
only, which is wrong. Also, "Which of the two keeps the id `auth.bff.web_session_status` is a catalogue
decision" (draft:457-458) misreads `entries.ts:13-15`: "mint a new id for a changed semantic operation". Both
halves of the split change status's purpose ("report the current portal principal and CSRF value", `:508`).

4.2 **P-4 vs AC-006/ADR-005.** See §3, item 8. P-4 would also make today's
`AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED` refusal non-conforming for the BFF ceremonies. That refusal is keyed to
the controller-wide `@CredentialChannels('BFF_SESSION')` (`bff-web-session.controller.ts:57`), which also covers
the stage-two status read. The guard has no notion of class. P-4 does not say whether the 503 applies outside a
release-restricted runtime.

4.3 **C-A text.**

- Piece 4's parenthesis (draft:905) has no basis in P-1. The real backstop is in code: in a restricted runtime,
  every admitted HTTP request is re-resolved, and an operation with no definition is denied
  `EXECUTION_IDENTITY_UNRESOLVED` (`release-authority-gate.service.ts:102-106`;
  `release-authority-execution-boundary.helper.ts:67-68`). Cite that, or add the resolver sentence to P-1.
- P-6 sentence 1 combined with ADR:663-664 containment implies something unstated: a baseline may enable only
  P-1 ids. If a baseline enables any other `PUBLICATION` operation, a cohort must contain it but may not list it,
  so every cohort on that target is refused.

4.4 **P-3 decides open questions.** "A `PRE_PRINCIPAL` response carries no tenant, school, grant or role data"
(draft:584-586) forbids invitation preview's current response (`role`, `school_name`, `masked_email`,
`expires_at`; `backend/src/onboarding/dto/invitation-preview-body.dto.ts:26, 33, 40, 43`). It also forbids the
O-1b consequence ("a response could carry the subject's own tenant id and role", draft:147-149). Yet M-3 says
preview is "Deferred until the owner answers O-1" (draft:1028-1029). Pasted as written, P-3 answers O-1 for
responses, and against preview, which ADR:724 keeps in the class.

4.5 **R-2 vs P-1.** draft:93-94 says the identity "never carries ... a surface/channel pair". P-1 says it has "the
surface/channel pair fixed for its operation id" (draft:1071-1072). R-2 should say "never reads from the
request".

4.6 **M-1's reason.** "MFA verification presents an already authenticated BFF handle (cookie + CSRF), so it has a
principal" (draft:975-976) is also true of refresh and logout (`BffRoute('handle')`,
`bff-web-session.controller.ts:118, 136`), which stay `PRE_PRINCIPAL`. The only sound reason is that ADR:723-725
does not name MFA.

4.7 **Owner-question options.**

- O-1: a/b/c are not exhaustive. A fourth reading, that "reads" means "returns or uses to select a profile", is
  the one under which today's login (it binds `tenant_id` but selects nothing by it) fits most naturally.
- O-1c's pointer to OD:1112: OD:1112's A6 fallback was "at the 2026-11-15 checkpoint", which has passed. The
  draft should say so.
- O-2: exhaustive as framed (all environments / production+pilot). "Pilot" is not a defined target class in
  ADR-007; it occurs only at ADR:41 and ADR:427.
- O-3: exhaustive. Its follow-on is wrong in one respect: under O-3a the read still needs its own P-1 id (4.1).

Quotations added in version 2 that I checked and found verbatim: draft:59-71 (ADR:723-732), 162-164
(ADR:999-1001), 166-167 (TRUST-R2 `:35-36`), 168-170 (ADR:16-18, truncated before "of D10-8(b)", meaning kept),
396-397 (`csrf-proof.ts:7`), 429-431 (OD:1110), 612-618 (ADR:952-958), 725-726 (ADR:582-583), 838-843
(OD:1108, ADR:661-664). Code citations I checked and found correct: `bff-session-lifecycle.helper.ts:113-114,
121-133, 169-173`; `recovery-ceremony.controller.ts:70-131` (decorators `:71-74, 89-92, 104-107`); `entries.ts:1618-1622`;
`boot-installation-receipt.helper.ts:144-145`; `release-authority.types.ts:113, 224-228`; `execution-registry:59-64, 105-107`.

## 5. Implementability with the first-listed option on every item

The first-listed options are O-1a, Q1-A, the fixed pair, C-A, Q2-C3, O-3a+Q2-S3, Q2-R1, Q3-A, the M-1 deferral,
recording the M-2 ids, the M-3/M-4 deferral, O-2a, Q4-C and the new acceptance. An engineer would still have to
guess in these places:

1. The id of the Q2-S3 read, and whether status's id survives the split (4.1). Either answer edits P-1.
2. The authentication value of a `PRE_PRINCIPAL` identity. The enum is `'PUBLIC' | 'USER' | 'MACHINE' | 'PROVIDER'`
   (`release-authority-execution-boundary.helper.ts:23`), and the boundary refuses anything but PUBLIC/USER/MACHINE
   (`:77`). The draft lists this as open (draft:1166-1169) but fixes no rule.
3. The `subjectRef` key: which key, its custody, rotation, whether it is shared across Vercel instances and
   targets, its input and its encoding. Also whether custody-quarantine ownership (`local-private-state.ts`,
   `ownerUserId`) moves to `subjectRef`, and what happens to existing quarantines owned by `userId`.
4. How the Q2-S3 read authenticates the handle "exactly as refresh does" without rotating it (draft:452-454).
   Refresh calls the provider and re-checks the binding (`bff-session-lifecycle.helper.ts:166-173`). Does the read
   do that, extend idle expiry, or do neither?
5. C-A piece 2's baseline: "currently admitted" when several baselines are admitted (a `DISABLED` successor, a
   `STAGED` one, a `SUSPENDED` or terminal one). Whether a successor baseline with a larger set must be checked
   against already-`STAGED` cohorts, which "never leave `STAGED`" (ADR:585). Whether the check runs at admission
   or at `DISABLED → STAGED`.
6. Per-identifier budgets for refresh, logout and the read. P-1 requires them for every listed op (draft:1079-1080),
   but only login has one today (`bff-web-session.controller.ts:79-81`; refresh `:116-122` and logout `:134-140`
   have none). The identifier (the handle?), the numbers, and where a budget is "declared" are all open; the
   catalogue entry has no budget field. "What stays open" mentions only the M-2 ids (draft:1176-1178).
7. P-4: "the set compiled into the handler" is either the `@CredentialChannels` decorator or a catalogue
   projection (`ProfileAdmissionContract.credential_channels`, `release-authority.types.ts:143`). Also, which code
   the mixed case answers (4.2).
8. The surface/channel rule (R-2 vs P-1).
9. Invitation preview under P-3 (4.4).

The draft's "without inventing design" (draft:1136-1140) is therefore not yet true.

## 6. Worst case with the first-listed options implemented exactly

Baseline for comparison: today, production mode signs nobody in.

- **Unauthenticated caller.**
  - Reaches production-mode login, recovery start, recovery complete and setup complete for every account in
    the deployment (ADR:669-670).
  - Recovery start mails any address. Its only limit today is the route throttle `CEREMONY_THROTTLE`
    (`recovery-ceremony.controller.ts:74`). P-1 requires budgets but sets no numbers.
  - Reading from source, not measured: login returns before any provider call for an unknown email
    (`bff-session-lifecycle.helper.ts:114-115`) and after one for a known email (`:120`). That timing difference is
    a possible enumeration signal against ADR:671. Neither draft addresses it.
  - No path to tenant data found.
- **Caller with one valid password.**
  - Gets a production-mode session in or out of a cohort, and keeps it alive by refresh until absolute expiry.
  - Learns only `subjectRef`, a stable cross-session pseudonym.
  - With the publicly known demo-admin password (OD:1110), if the legacy precondition has not been met when the
    baseline is enabled, they reach the "known-compromised credential in active use" state. No mechanical gate
    stops this (draft:1197-1198).
  - No cross-tenant reach found.
- **Operator making one mistake.**
  - Enabling the baseline (with the owner's receipt) on a build before the Q2-C3 wire change ships. Nothing
    mechanical prevents this (draft:549-551 calls it "a sequencing fact"). Every account in the deployment then
    receives today's body with `userId`, `tenantId` and `role` (`bff-web-session.response.ts:30-32`).
  - Rotating or mis-provisioning the `subjectRef` key, for example a different key per instance. On their next
    refresh every signed-in user then appears as a different principal (`bff-session-client.ts:75-77`). The portal
    purges all local private state and locks custody stores under the wrong owner. This is new; today the
    comparison uses the provider user id.
  - Staging a cohort on top of an admitted but never-enabled baseline: P-6 allows it (§3, item 4). Cohort members
    then cannot sign in at go-live. Denial only.
  - Re-creating the Vercel project: denial only (draft:265-267).

## What the owner should be told before deciding

1. The recommended Q2-S3 read has no id in P-1's closed list, and the catalogue requires a separate id for it (`entries.ts:5`), so P-1 must change before acceptance.
2. P-6 checks "admitted at cohort admission", not D10-9's "ENABLED before any cohort is STAGED" (OD:1108). Decision 4 is a reinterpretation, and the Q4-C practice plan relies on it.
3. P-4 would answer cookie-plus-Bearer with the registered 503, where AC-006 (ADR:956-958) and ADR-005 (ADR5:58-59) keep "rejected as ambiguous".
4. P-3 forbids role and school data in any pre-principal response, so it decides O-1 and invitation preview now, against M-3's deferral.
5. Fixing a PORTAL/web-production pair on the `PUBLICATION` baseline needs a ruling against ADR:550-552 ("no ... publication-channel selector field exists"). The draft's R-2 also contradicts it.
6. P-1 serves the recovery/setup ids once a catalogue entry exists, which skips the LB-06 classification that OD:1108 and OD:2357 require.
7. `subjectRef` needs a key, rotation and custody-owner rule. A key mistake purges every user's local state, and the response change must ship before the baseline is enabled, which nothing enforces.
8. On disagreement 1, ADR:664-665 already says pre-auth traffic is served by the baseline, so C-A's serving rule narrows nothing.
