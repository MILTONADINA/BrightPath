# ADR-007 amendment: sign-in, refresh and logout before a principal exists

Version 4: single path, from the answer sheet of 2026-11-28. UNSIGNED.

- Proposes only. It changes no ADR, receipt, key, profile, catalogue entry or code. The owner's
  acceptance is a signed commit the owner makes later; no agent signs.
- Amends, when accepted: `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` ("ADR:line").
  That file is not edited by this draft. Its SHA-256, recomputed for this version, is
  `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`, the value
  `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:15` binds.
- Every choice comes from `docs/product/owner-decisions/ADR007_PREPRINCIPAL_ANSWER_SHEET_20261128.md`
  ("sheet:line"). "Brief:line" is `ADR007_PREPRINCIPAL_OWNER_QUESTIONS_DRAFT.md` beside it,
  "OD:line" is `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`, "ADR5:line" is
  `docs/architecture/ADR/ADR-005-WEB-SESSION-BFF.md`. Code paths are on this branch.
- Replaces version 3 in full (review: `docs/evidence/adr007-preprincipal-draft-review3-20261128.md`).
  Notes: `docs/evidence/adr007-preprincipal-amendment-draft-v4-notes-20261128.md`.
- This file has no status line on purpose: `scripts/verify-session-custody-claims.mjs:157` reads every
  `ADR-[0-9]{3}-*.md` file in this folder and would take this one as `ADR-007`. Never mark it accepted.
- One stop-rule hit (sheet:31, "an `ENABLED` cohort") was raised by the drafter and corrected by the
  CTO in the sheet and in section 4 ("the first-school cohort, once its manifest is `STAGED`").
  Nothing in section 3 depended on it.

## 1. What this amendment is for

Today a backend in production mode signs nobody in. Sign-in, refresh and logout run before the
server knows who the caller is, so there is no principal yet. ADR-007 already names these steps as
members of the `PRE_PRINCIPAL` class (ADR:723-725) but does not say which operation ids they are,
which signed list serves them, what their answers may carry, or what must be true before a school's
list can go live. This amendment says exactly that for three operations: sign-in, refresh and
logout. It admits nothing else. Recovery, setup, invitations, the version check and MFA wait for a
second amendment, which is required before launch. Development mode does not use these rules.
Accepting the amendment switches nothing on; every `ENABLED` step still needs its own owner receipt.

## 2. The readings adopted

1. What sign-in may read. Signed: "Its membership constraints are binding too (D10-9): the baseline
   reads no tenant data, answers no enumeration question because its responses are opaque, is
   rate-limited, and carries its declared effect and idempotency contract." (ADR:670-673)
   Reading: sign-in may read only the signing-in subject's own tenant link, to bind the session to
   it; it reads nothing else a tenant owns and its answer carries no tenant, school or role content.
   Reason (sheet:10, verbatim): "B is ruled out by ADR:728-730 ("Its responses are opaque ..."). C is
   NOT ruled out by another signed sentence (ADR:726-728 speaks of the token-bound operations, not of
   sign-in); C is rejected because ADR:723-725 names sign-in as a member of the closed list, and a
   sign-in that may read no tenant link cannot produce the tenant-bound session that refresh and
   stage two then check, so C would empty a member the signed list names. A is the narrowest reading
   under which that member exists."
2. `ENABLED` on practice or staging stacks. Signed: "no manifest reaches `ENABLED`, no key is
   treated as trusted and no production claim is made until all owner decisions at the top of this
   ADR have immutable decision receipts." (ADR:999-1001)
   Reading: nothing reaches `ENABLED` on any stack until all owner decisions have receipts.
   Reason (sheet:12, verbatim): "rule 1, not only rule 2. The practice-stack receipt the owner
   signed on 2026-11-28 (TRUST-R3, commit `b01ee64e02`, line 32) says of the practice stack: "no
   manifest reaches `ENABLED`; no profile is approved; nothing is activated (RELEASE-AUTH-AC-012)".
   Reading B would contradict it. A later owner receipt can relax this; an enabled practice baseline
   could not be taken back."
   Note on that citation, as found in this clone: the quoted words are at line 31 of
   `ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md`, that file reads "Status: DRAFT — NOT SIGNED", and
   commit `b01ee64e02` is not in this clone's history. The reading itself does not rest on TRUST-R3:
   it is ADR:999-1001 read with no scope limit.
3. "Environment". Signed: "Option (a): a cohort-free ENABLED publication baseline per environment
   before any cohort is STAGED; do not build the publication-context selector (A6)." (OD:1108)
   Reading: one environment is one deployment target; practice stacks are environments.
   Reason: sheet:13 states the answer and no separate reason; it adopts the brief's recommendation
   at brief:61.
4. Order. Signed: the same OD:1108 sentence quoted in reading 3.
   Reading: the target's baseline must be `ENABLED` when a cohort manifest goes
   `DISABLED → STAGED`.
   Reason: sheet:14 states the answer and no separate reason; it adopts brief:71.
5. Fixed label. Signed: "the exact environment and tagged profile scope selector; no
   publication-host or publication-channel selector field exists, because A6 is not adopted, and no
   caller-supplied value may select it; the `credential_channel` set below is a different dimension,
   is required by A7(i) and is not such a field;" (ADR:550-553) and "Public/pre-auth traffic is
   served by that cohort-free `ENABLED` `PUBLICATION` baseline, never by a publication-host or
   publication-channel selector: A6 is not adopted and the manifest schema gains no such field (A6
   non-adoption; D10-9 option (a))." (ADR:664-667)
   Reading: the baseline carries the existing `surface_channel` field
   (`backend/src/release-authority/release-authority.types.ts:171`) fixed to
   `PORTAL`/`web-production`; no field is added; no caller-supplied value selects it.
   Reason: sheet:15 states the answer and no separate reason; it adopts brief:81.
6. "Refresh" and the CSRF read. Signed: "`PRE_PRINCIPAL` is a first-class authentication class
   inside `PUBLICATION` scope for exactly recovery request and complete, setup complete, invitation
   preview and accept, plus sign-in, refresh, revoke and version check (J-C11, D10-9)."
   (ADR:723-725) and "An operation outside that closed list is not `PRE_PRINCIPAL`, and a
   `PRE_PRINCIPAL` operation that accepts a caller-supplied scope identifier fails admission."
   (ADR:730-732)
   Reading: "refresh" includes no separate token read; the status read runs at stage two; no new
   operation id.
   Reason: sheet:16 states the answer and no separate reason; it adopts brief:91.

## 3. The amendment text, paste-ready

Paste order: T1, T2, T3, T4, T5. Every other ADR-007 sentence stays as it is, including the Status
line (ADR:3-4). The three operation ids are quoted from
`backend/src/release-catalogue/release-catalogue.entries.ts`: line 464
"catalogue_operation_id: 'auth.bff.web_session_login'," (binding at :467
"binding: 'POST /api/v1/auth/web-session/login',"), line 518
"catalogue_operation_id: 'auth.bff.web_session_refresh'," (binding at :521) and line 545
"catalogue_operation_id: 'auth.bff.web_session_logout'," (binding at :548).

### T1. Replaces ADR:637-638

Anchor, replaced: "- an explicit `PUBLICATION`, `TENANT(tenant_id)` or
`SCHOOL(tenant_id, leaf_school_id)` scope;" (ADR:637-638)

```text
- an explicit `PUBLICATION`, `TENANT(tenant_id)` or
  `SCHOOL(tenant_id, leaf_school_id)` scope; the `PUBLICATION` scope value is the
  deployment-target key of the first bullet, so "one baseline per environment"
  (D10-9 option (a)) means one baseline per deployment target, and a practice
  stack's target is such a target;
```

### T2. Inserted after ADR:602

Anchor: "Each `STAGED → ENABLED` still needs its own receipt; there is no standing activation
permission (RC-7)." (ADR:601-602)

```text
A transition of the `PUBLICATION` baseline to `ENABLED` is refused until the
artifact set it binds serves the response rule for sign-in, refresh and logout
stated in §7 (the subject-reference rule included).
```

### T3. Inserted after ADR:667

Anchor: "Public/pre-auth traffic is served by that cohort-free `ENABLED` `PUBLICATION` baseline,
never by a publication-host or publication-channel selector: A6 is not adopted and the manifest
schema gains no such field (A6 non-adoption; D10-9 option (a))." (ADR:664-667)

```text
For the three `PRE_PRINCIPAL` operations listed in §7: (i) a request to any of
them is served by the cohort-free `ENABLED` `PUBLICATION` baseline of the
deployment target that receives it, and by no other manifest; (ii) the baseline
and every cohort manifest each list all three, because manifests are complete,
never merged, and a cohort manifest's enabled set contains the baseline's
`PUBLICATION` set; (iii) a cohort manifest whose enabled set lacks any of the
three is refused admission, and a cohort manifest's `DISABLED → STAGED`
transition is refused unless the baseline of the same deployment target is
`ENABLED` at that moment.
```

### T4. Inserted after ADR:732

Anchor: "An operation outside that closed list is not `PRE_PRINCIPAL`, and a `PRE_PRINCIPAL`
operation that accepts a caller-supplied scope identifier fails admission." (ADR:730-732)

```text
This ADR admits exactly three operations as `PRE_PRINCIPAL`:
`auth.bff.web_session_login` (sign-in), `auth.bff.web_session_refresh` (refresh)
and `auth.bff.web_session_logout` (revoke). No other operation is `PRE_PRINCIPAL`
until an amendment of this ADR names its id; a catalogue `scope_kind` of
`PRE_PRINCIPAL`, an operation class, a route prefix or a decorator never makes
an operation `PRE_PRINCIPAL` on its own.

The three are portal-only: each declares `BFF_SESSION` as its only
`credential_channel`. The baseline's existing `surface_channel` field is fixed
to `{ surface: PORTAL, channel: web-production }`, and a request to any of the
three is compared against that fixed value, set by its operation id and never
read from the request; no field is added to the manifest schema and no
caller-supplied value selects it.

Sign-in reads only the signing-in subject's own tenant link, to bind the session
to it, and refresh checks that binding; none of the three reads anything else a
tenant owns.

A response of any of the three carries nothing beyond an opaque per-account
subject reference, the CSRF token and the outcome; it carries no tenant, school
or role content. The subject reference is derived with a server-held key. That
key is held only in the deployment's server-only secret store and does not
rotate during release 1. A rotation is its own owner act, and its stated
consequence is that every subject reference changes and each portal wipes its
local data once.

Refresh includes no separate read of the CSRF token. The session status read
(`auth.bff.web_session_status`) is not one of the three: it runs at stage two,
and no operation id is added for it.

Revoke in this class is logout of the session in hand and nothing else. Revoke
of a session by reference and a self-service "end all my sessions" stay
disabled (LB-06-F11). While recovery is deferred, a person who fails stage two
has no self-service way to end their other sessions until the second amendment.

A request to any of the three that carries both the portal cookie and a Bearer
token is refused as ambiguous first, before any other channel check (ADR-005).

A request to any of the three that carries a Bearer token and no portal cookie
is denied at stage two, before the handler, with the registered 503 (AC-006).

Verification of a second factor is not part of sign-in in this class: it runs
at stage two. Until it has a catalogue entry, a principal in the MFA population
of LB-06-F08 (operator and administrators) can sign in but is denied every
protected operation, because LB-06-F08 allows no protected operation until the
session is aal2.

Recovery request and complete, setup complete, invitation preview and accept,
and version check stay named in the class above, but this ADR admits no id for
any of them; each is served only after an amendment of this ADR names its id
with its LB-06 classification.
```

### T5. Inserted after ADR:1018

Anchor: "AC-012 trust ("no key is treated as trusted") refers to production boot policies only."
(ADR:1017-1018)

```text
  AC-012's `ENABLED` clause has no such limit: no manifest reaches `ENABLED` on
  any deployment target, staging and practice targets included, until all owner
  decisions at the top of this ADR have immutable decision receipts.
```

Points the sheet does not settle, so this text does not settle them either (each reported, none
designed here; repeated in section 5 and in the notes):

- D-1. ADR:708 requires "the operation's declared credential channel matches the derived channel".
  A sign-in request presents no credential yet. Today the guard lets such a request pass untouched
  (`backend/src/common/guards/credential-channel.guard.ts`, comment "A request with no credential
  material at all passes untouched"). The sheet does not say how the channel term holds for it.
- D-2. T2 refuses `ENABLED` "until the artifact set it binds serves the response rule". The sheet
  (sheet:22) requires the refusal but does not say which check proves it.
- D-3. T3 (iii) checks the three ids at cohort admission. ADR:663-664 also compares a cohort
  manifest with "the publication baseline's `PUBLICATION` set"; when no baseline is admitted for the
  target at that moment, neither text says what admission compares against.
- D-4. The catalogue gives `scope_kind: 'PRE_PRINCIPAL'` to `auth.bff.web_session_status`
  (`release-catalogue.entries.ts:499`) and to health, version check, contact and the provider
  callback (:360, :387, :415, :443, :583). T4 makes that value confer nothing; the stage-two scope
  kind of status is not given.
- D-5. Changing the login and refresh answers may be "a changed semantic operation" under
  `release-catalogue.entries.ts:13-15` ("mint a new id for a changed semantic operation"). This
  text keeps the existing ids, as the task instructs.

## 4. What accepting this would and would not do

Accepting would add T1 to T5 to ADR-007, change its bytes, and let later work build section 5.

Who can and cannot use production mode after this amendment alone:

- A person in the first-school cohort, once that cohort's manifest is `STAGED`, who already has a
  password and is not in the MFA population can sign in, refresh, sign out and work. (A cohort
  manifest never reaches `ENABLED`: "`DISABLED → STAGED` of the first-school cohort manifest),
  because that cohort never leaves `STAGED` and that transition is the go-live on real data
  (D10-8(b))." (ADR:584-586); the code refuses it with `COHORT_CANNOT_BE_BASELINE`,
  `backend/src/release-authority/release-authority-transition.helper.ts:80-81`. `ENABLED` is the
  baseline's state only. The answer sheet's first wording, "an `ENABLED` cohort", was wrong and is
  corrected in the sheet.)
- Administrators and the operator can sign in but are denied every protected operation, because
  MFA has no catalogue entry (sheet:31; T4).
- Invited staff cannot set a password or accept an invitation, and nobody can recover a password
  (sheet:31; T4).
- After a page reload has lost the CSRF token, a person who fails stage two cannot refresh or sign
  out; the session ends at idle timeout and still reads no school data (brief:89).
- So the first school cannot be onboarded in production mode on this amendment alone: the second
  amendment (MFA entry, setup, recovery, invitation accept and preview, version check, each with its
  LB-06 classification) is required before launch (sheet:31).

Accepting would not:

- enable, admit, stage or sign any manifest, profile, key or receipt on any target;
- change ADR-007's status, which stays Proposed (ADR:3-4), satisfy RELEASE-AUTH-AC-012
  (ADR:999-1011), or stand in for any owner act listed at ADR:10-22;
- meet the baseline's production precondition that every legacy account is disabled or restricted
  (ADR:667-670), which stays with the owner's receipt;
- be needed for local development: nothing in either amendment is (sheet:31).

Proof before launch: production-mode sign-in is proven by fixture tests only (answer 2), and the
2026-11-27 practice run cannot be repeated as it was run once this amendment is accepted (answers 2,
3 and 4 together; sheet:31). The practice generator stages a cohort with no baseline
(`deploy/selfhost/practice/gen-practice-release-root.mjs:186-191`); T3 (iii) refuses that step, and
T5 keeps every practice baseline out of `ENABLED` until all owner decisions have receipts.

## 5. What has to be built after acceptance

- Response rule: drop `tenantId` and `role` from the login and refresh answers and add the subject
  reference: `backend/src/auth/bff-web-session.response.ts` (`principalSummary`, `issueSession`).
- Response DTO and wire contract: `backend/src/auth/dto/bff-web-session.dto.ts`, then
  `backend/openapi.json` through `pnpm --filter backend swagger:export`.
- Subject-reference key read from server-only configuration: `backend/src/auth/bff-web-session.runtime.ts`.
- Portal compares the subject reference where it now compares `userId`:
  `apps/portal/src/lib/web-session/bff-session-client.ts:75`.
- Order check at a cohort's `DISABLED → STAGED` (T3 iii) and the baseline `ENABLED` refusal (T2):
  `backend/src/release-authority/release-authority-transition.helper.ts`; T2's proof is open (D-2).
- Containment at cohort admission (T3 iii): `backend/src/release-authority/manifest-admission.helper.ts`;
  the no-baseline case is open (D-3).
- Fixed label for the three ids (T4): `backend/src/release-authority/release-authority-execution-registry.helper.ts`.
- Bearer-alone refusal as the registered 503 (T4): today it is 403
  `AUTH.CREDENTIAL.CHANNEL_NOT_ADMITTED` (`backend/src/common/errors/error-codes.ts:1719`), raised in
  `backend/src/common/guards/credential-channel.guard.ts`; the no-credential sign-in case is open (D-1).
- Practice generator stops staging a cohort until all owner decisions have receipts (its own lane):
  `deploy/selfhost/practice/gen-practice-release-root.mjs`.
- Tests: fixture tests with signed test lists for production-mode sign-in, refresh and logout, the
  order refusal, the admission refusal and both channel refusals, in a `*.spec.ts` beside each file
  above, each refusal with a mutation proof.

## 6. Acceptance

The owner accepts by one signed commit that pastes T1 to T5 into
`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`. The edited bytes become the
owner-accepted text and replace the TRUST-R2 digest binding for that file
(`ADR007_TRUST_R2_RECEIPT.md:15`). This draft file is withdrawn in the same commit. Everything the
amendment relies on is in T1 to T5; nothing lives only here. Before that commit, sheet:31 needs its
correction (section 4) and D-1 to D-5 need an owner or CTO answer.

## Appendix: consistency checks

One row per pair of a pasted text and an ADR-007 sentence that uses the same term. "Other sense"
means the ADR sentence uses the word about a different thing and nothing conflicts.

| Pasted | ADR-007 sentence (line) | Term | Verdict |
| --- | --- | --- | --- |
| T1 | 632-636 deployment-target identity; "previews and any other deployment target never match" | baseline, environment | Consistent: the scope value is the target key the context already carries. |
| T1 | 335, 370-375 a key is "registered for exactly one environment" | environment | Not reinterpreted: T1 reads "environment" only in D10-9 option (a). |
| T1 | 583, 587 "in any environment"; "the environment and deployment target" | environment | Not reinterpreted; the receipt still names both. |
| T1 | 879-880 "one read-only fallback manifest per environment" | environment | Not reinterpreted by T1. |
| T1 | 1012-1016 AC-013 staging boot policy is environment-bound | environment | Consistent. |
| T2 | 582-583 owner receipt "before every transition to `ENABLED` in any environment" | `ENABLED` | Consistent: T2 adds a refusal; the receipt is still required. |
| T2 | 586-594 contents of the activation receipt, incl. "the LB-06 approval receipt for every enabled row" (593) | `ENABLED`, baseline | Consistent: no receipt field changes; LB-06 approval still covers the three ids. |
| T2 | 601-602 "Each `STAGED → ENABLED` still needs its own receipt" | `ENABLED`, `STAGED` | Consistent. |
| T2 | 607-611 state machine | `ENABLED`, `STAGED` | Consistent: no edge added or removed. |
| T2 | 999-1011 AC-012 | `ENABLED` | Consistent: an added refusal, not a waiver. |
| T3 | 579-580 "An admitted manifest begins runtime life as `DISABLED`." | baseline, `ENABLED` | Consistent: (iii) needs `ENABLED`, which admission alone never gives. |
| T3 | 583-586 production `DISABLED → STAGED` of the first-school cohort needs a receipt | `STAGED` | Consistent: (iii) adds a refusal at the same edge. |
| T3 | 653-658 selection: staged cohort tier, then cohort-free `ENABLED` `PUBLICATION` baseline | `PUBLICATION`, `ENABLED`, `STAGED`, baseline | Consistent: (i) names the second tier for the three. |
| T3 | 661-662 "A staged profile replaces the enabled baseline for its cohort" | baseline, `STAGED` | Consistent: pre-auth traffic is served by the baseline (664-665); (i) states it for the three. |
| T3 | 662-664 never merged; cohort set "contains the publication baseline's `PUBLICATION` set" | containment, baseline | Consistent: (ii) restates it; (iii) adds the id check. Gap D-3. |
| T3 | 664-667 pre-auth traffic served by the baseline; no selector field | `PUBLICATION`, `ENABLED` | Consistent. |
| T3 | 667-670 legacy-account precondition | baseline | Unchanged. |
| T3 | 674-675 refused set "username lookup, passkey flows, contact or lead capture and any `TENANT` or `SCHOOL` operation" | baseline | Consistent: none of the three is in it. |
| T3 | 697-699 stage one admits only `PUBLICATION` scope | `PUBLICATION` | Consistent. |
| T3 | 112, 129-134, 358-359 who signs `DISABLED → STAGED` and `STAGED → ENABLED` | `STAGED`, `ENABLED` | Consistent: signers unchanged. |
| T3 | 114, 213 cohort changes must not expose or select "a wider baseline" | baseline | Consistent. |
| T3 | 748-750 emergency stop `STAGED → DISABLED`, `ENABLED → SUSPENDED` | `STAGED`, `ENABLED` | Consistent: (iii) checks only at the cohort's `DISABLED → STAGED` step. |
| T3 | 922 AC-004 "staged replacement versus enabled baseline" | baseline | Consistent. |
| T3 | 45, 74, 486, 565, 756 "containment" | containment | Other sense (source containment, compromise and incident containment). |
| T4 | 723-725 the closed class list | `PRE_PRINCIPAL` | Consistent: sign-in, refresh, revoke admitted; the rest named, none admitted. |
| T4 | 725-728 no caller-supplied identifier selects anything; token-bound effect | `PRE_PRINCIPAL` | Consistent: the email and password at sign-in authenticate the subject; they select no scope. |
| T4 | 728-730 "Its responses are opaque, per-identifier plus coarse per-address budgets apply" | opaque | Consistent under reading 1: no tenant, school or role content. |
| T4 | 730-732 outside the list is not `PRE_PRINCIPAL` | `PRE_PRINCIPAL` | Consistent: status is outside it and runs at stage two. Gap D-4. |
| T4 | 670-673 "reads no tenant data ... its responses are opaque" | opaque, baseline | Consistent under reading 1. |
| T4 | 550-553 no publication-channel selector field | `surface_channel` | Consistent under reading 5: existing field, fixed, not caller-supplied. |
| T4 | 554-556 per-operation `credential_channel` set | `credential_channel` | Consistent: `BFF_SESSION` declared for each. |
| T4 | 639-641 channel derived "after authentication, never from a header" | `credential_channel` | Consistent: the label is fixed by the operation id. Gap D-1. |
| T4 | 567-572 admission refuses "an operation naming no credential channel" | `credential_channel` | Consistent. |
| T4 | 701-713 stage two before the handler; channel term (708) | `credential_channel` | Consistent: the 503 is at stage two, before the handler. Gap D-1. |
| T4 | 956-958 AC-006 503 and "stays rejected as ambiguous (ADR-005)" | `credential_channel` | Consistent: two separate sentences, ambiguity first. |
| T4 | 317 `idempotency_key` "is an opaque replay key" | opaque | Other sense. |
| T4 | 1066 `owner_ref` "Opaque reference to the single human owner who signs" | opaque | Other sense. |
| T5 | 999-1001 AC-012 | `ENABLED` | Consistent: states that the clause covers every target. |
| T5 | 1017-1018 AC-013 trust "refers to production boot policies only" | `ENABLED` | Consistent: that limit stays on the trust clause only. |
| T5 | 1101 BR-17 "Each `STAGED → ENABLED` still needs its own owner receipt." | `ENABLED` | Consistent. |
| T5 | 85-86 "No staging policy, test key or local evidence satisfies RELEASE-AUTH-AC-012." | `ENABLED` | Consistent. |
