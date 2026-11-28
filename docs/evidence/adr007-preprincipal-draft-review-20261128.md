# Independent review: ADR-007 Amendment PP draft (pre-principal execution identity)

- Reviewed file: `docs/architecture/ADR/ADR-007-AMENDMENT-PREPRINCIPAL-DRAFT.md` (727 lines, commit `6641b31e35`).
- Against: `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` (SHA-256
  `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`, the digest bound by
  `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:15`; recomputed in this review and equal),
  `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md` (D10-9 at `:1102-1120`, J-C11 at `:2349-2357`),
  and the source on this branch.
- Reviewer: independent worker. I did not write the draft. Read-only except this file.
- Citation form as in the draft: `ADR:<line>`, `OD:<line>`. Code paths are repository-root-relative and describe
  this branch, not deployed bytes. Nothing here was executed against a live system; every runtime statement is
  read from source.

## Verdicts

| Point | Verdict | One-line reason |
| --- | --- | --- |
| Q1 (`publication_id`) | SOUND WITH CHANGES | The value choice is right; the identity's other selection key (`surface_channel`) is left undecided, and "stricter" is wrong. |
| Q2 (status, logout, response content) | UNSOUND as recommended (S1+R1+C1) | Q2-R1 is sound. Q2-S1 breaks logout after a reload and, with C-B, makes status unadmittable. Q2-C1 does not make login satisfy "reads no tenant data". |
| Q3 (channel term) | SOUND WITH CHANGES | Refusal-only discharge is right. Part (i) already exists in code but is keyed to a decorator, not to the signed manifest's set. |
| Q4 (practice ENABLED stand-in) | UNSOUND | Its "This weakens:" line under-reports: P-5 also conflicts with RC-7 (ADR:601-602) and AC-012 (ADR:999-1001, 1008-1009). It also adds a path to sign-in on real data that needs no owner receipt. |
| Conflict (C-B, drop containment) | UNSOUND | No request is protected by containment (I could not construct one), but C-B makes every cross-scope dependency unadmittable, including the draft's own Q2-S1. C-A weakens no ADR or owner-decision sentence and was available. |
| P-1 (closed id list) | SOUND WITH CHANGES | The literal id list is right. Missing: the surface/channel source, the sign-in credential identifier, and ids for the ceremonies J-C11 already decided. |

Exact wording changes are given at the end of each section below.

## 1. Quotation check

I opened every `ADR:` and `OD:` line that the draft cites. The digest matches. Verbatim matches, with correct line
numbers: ADR:723-725, 725-728, 730-732, 655-658, 664-665, 697-699, 670-675, 637-638, 550-553, 632-636, 554-556,
571, 639-641, 688-695, 708, 715-716, 582-583, 600-602, 64-65, 85-86, 1100, 1010-1011, 417-457, 438-440,
370-375, 661-664, 629, 656-657, 569-570, 381-383, 568-572, 1064, 1095, 667-670, 729, 3-4, and OD:1108,
OD:2357. The defects:

1. **Meaning changed: OD:1110.** Q2-S1 (draft line 233-236) says a legacy account that signs in and then gets a
   stage-two 503 "is the state D10-9 already accepts". OD:1110 says the opposite. The same sentence
   continues: "an unplanned state with a known-compromised credential in active use for authentication, hence the
   precondition". D10-9 names that state as the reason for the legacy-account precondition (OD:1108 last
   sentence, ADR:667-670). It does not accept it. Q2-S1's "Could admit: nothing new" rests on this misreading.
2. **Qualifier left out: AC-006 (ADR:952-958).** The draft quotes "public/pre-auth ... paths enforce their
   declared class and the per-operation `credential_channel`" and "ambiguous (ADR-005)". It leaves out the
   sentence between them: "a Bearer-authenticated request to an operation that names only `BFF_SESSION` is
   denied at stage two with the registered 503" (ADR:956-957). P-4 moves that denial "before the handler" and
   names no code. Today's refusal of a Bearer on the BFF ceremonies raises `AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED`
   (`backend/src/common/guards/credential-channel.guard.ts:119-123`), not the registered 503. P-4 changes where
   and how AC-006's denial happens, and the draft does not say so.
3. **Qualifier left out: ADR:728-730.** Section 0 quotes ADR:725-728 up to "server-held single-use token". It
   omits the next sentence of the same paragraph: "Its responses are opaque, per-identifier plus coarse
   per-address budgets apply, and it offers no list or search (J-C11)." Q2-C2's "This weakens:" line names only
   ADR:671. A response carrying the principal's tenant id and role also strains "Its responses are opaque" at
   ADR:728-729, which is the J-C11 owner text (OD:1119, OD:2357).
4. **Weakening under-reported: Q4-A / P-5.** The draft names only ADR:582-583. Three nearby sentences are
   affected too:
   - ADR:601-602: "there is no standing activation permission (RC-7)". P-5 is a standing rule that covers every
     future practice target.
   - ADR:999-1001 (AC-012): "no manifest reaches `ENABLED` ... until all owner decisions at the top of this ADR
     have immutable decision receipts". This clause has no environment qualifier. TRUST-R2 item 2 scopes only the
     key-trust clause to production: "the AC-012 rule that no key is treated as trusted refers to production
     boot" (`ADR007_TRUST_R2_RECEIPT.md:35-36`). The owner acts reserved at ADR:15-18 ("each live activation
     approval", key custody ceremonies) have no receipts yet.
   - ADR:1008-1009: "an enablement attempted without its own receipt is refused by the transition
     compare-and-swap".
5. **Characterisation wrong: Q1 §1.3.** The draft says reading "per environment" (OD:1108) as "per deployment
   target" "is stricter". It is stricter only when an environment has exactly one target. If an environment has
   two targets, per-target allows two baselines where D10-9 says one. The database already enforces one serving
   baseline per `target_key`, not per environment
   (`supabase/migrations/20261118140000_release_authority_control_plane.sql:229-231`).
6. **Omitted from OD:1108 (not meaning-changing, but relevant to §5 below).** The quote "a cohort-free ENABLED
   publication baseline per environment" stops before "before any cohort is STAGED". That phrase is the
   boot-order requirement.
7. **Paraphrase presented as a quote: Q3-B.** The draft attributes "derived only after authentication" to both
   ADR:555 and ADR:640. ADR:555 says "derived only after authentication". ADR:640 says "derives after
   authentication". The meaning is the same, but the wording is not.
8. **Code statement contradicted by source: C.2.** The draft says the cohort's copy of a `PUBLICATION`
   operation is "a list nobody reads". Two readers exist:
   - The pre-authentication ingress admits an operation listed in any trusted `STAGED` or `ENABLED` manifest of
     the target (`backend/src/release-authority/release-authority-decision.helper.ts:74-84`, in particular `:78`
     and `:81`).
   - Dependency closure is checked against the same manifest, at admission
     (`backend/src/release-authority/profile-dependency-admission.helper.ts:59-61`,
     `CATALOGUE_DEPENDENCY_NOT_ADMITTED`) and at runtime
     (`backend/src/release-authority/release-authority-execution-boundary.helper.ts:180-185`).

   See §2.

The code citations I checked are correct, apart from the draft's description of what some of that code does,
covered in §2 and §5. Checked: `release-catalogue.entries.ts` lines 360-583 and `:409`, `:560-564`;
`bff-web-session.controller.ts:73/85/101/104/109/117/121/135/146`; `bff-web-session.response.ts:30-32`;
`release-authority.types.ts:113, 224-228`; `release-authority-execution-boundary.helper.ts:23, 107-111,
126-130, 157-161, 186-191`; `profile-selector.helper.ts:64-68, 91, 94`;
`release-authority-decision.helper.ts:57-61, 93-101`; `profile-evidence-admission.helper.ts:167-168, 173-175`;
`credential-channel.ts:17-22`; `practice-release-stack.helper.ts:9-17, 73-80`;
`gen-practice-release-root.mjs:309`; `verify-session-custody-claims.mjs:157`;
`check-release-authority-readiness.mjs:62-66`; `FIRST_SCHOOL_PORTAL_V1.md:95`.

## 2. Refuting "protects nothing" / "changes nothing"

### 2.1 D10-9 containment "protects no request" (C.2, C.4)

I could not construct a request that containment stops and nothing else stops. What I tried:

- **Serving a `PUBLICATION` operation from the cohort's copy.** A `PRE_PRINCIPAL` identity is
  `PUBLICATION`-scoped. `executionProfiles` keeps only manifests whose `scope` and `surface_channel` equal the
  identity's (`release-authority-execution-boundary.helper.ts:157-161`). A `SCHOOL` cohort manifest never
  passes that filter. The copy is never served at stage two.
- **Baseline suspended or revoked.** With an execution identity, login selects the baseline or nothing. Without
  one, production mode refuses (`EXECUTION_IDENTITY_UNRESOLVED`, practice run finding 1). Containment changes
  neither outcome.
- **Stage-one ingress.** The ingress does read the cohort's list (`release-authority-decision.helper.ts:74-84`).
  With containment, a `STAGED` cohort listing login lets login pass ingress even when the baseline is
  `SUSPENDED`. Stage two then denies it. So at ingress containment loosens rather than protects. Without
  containment (C-B), ingress for login follows the baseline alone.
- **Operator removes an operation from the baseline.** Containment checks cohort ⊇ baseline. Narrowing the
  baseline keeps the inclusion true, so the check never fires.
- **Operator adds an operation to the baseline.** An already-admitted cohort manifest no longer contains the
  baseline set. Neither the ADR nor the code re-checks it, and selection is unaffected.

So the draft's claim holds for requests. Its conclusion still does not follow, for two reasons it does not
mention:

1. **Containment is what makes a cohort operation's dependency on a `PUBLICATION` operation admissible.** The
   catalogue gives `auth.bff.web_session_status` the dependency `['auth.bff.web_session_login']`
   (`backend/src/release-catalogue/release-catalogue.entries.ts:500`; refresh `:526` and logout `:553` have the
   same edge). Admission requires every dependency of an enabled operation to be enabled in the same manifest
   (`profile-dependency-admission.helper.ts:59-61`). Runtime checks the same (`release-authority-execution-boundary.helper.ts:180-185`).
   Under Q2-S1, status moves into the `SCHOOL` cohort manifest. Under C-B, login cannot be listed there
   (`OPERATION_SCOPE_MISMATCH:<op>`, `profile-evidence-admission.helper.ts:173-175`). The cohort manifest
   carrying status then always fails with `CATALOGUE_DEPENDENCY_NOT_ADMITTED:auth.bff.web_session_status->auth.bff.web_session_login`.
   The draft's two recommendations (Q2-S1 and C-B) cannot both be implemented without also changing the
   catalogue's dependency graph. That change is not in the draft. C-B's "Code: none" and "Could admit: nothing"
   are therefore incomplete: C-B also refuses every future `TENANT`/`SCHOOL` operation that declares a
   `PUBLICATION` dependency.
2. **Containment is not implemented in code today.** No non-spec file under `backend/src/release-authority/`
   other than `profile-selector.helper.ts` mentions the baseline at all, and nothing compares a cohort manifest's
   set to a baseline's. Today's state is therefore "ADR requires containment; code enforces the opposite
   (`OPERATION_SCOPE_MISMATCH`) and never checks containment". ADR:715-716 calls that a code defect. C-A needs
   two pieces of code: the exemption and the containment check. The draft prices only the first.

### 2.2 Other "nothing" claims

- **Q1-A "Could admit that is not admitted today: nothing".** Holds. `publication_id` comes from the booted
  target, which a request cannot set. A wrong target fails `BOOT_RECEIPT_WRONG_TARGET` (ADR:1095) and the target
  filter (`profile-selector.helper.ts:64-68`).
- **Q2-R1 "Could admit: nothing new; logout already accepts no identifier".** Holds. Logout reads only the
  cookie's handle (`bff-web-session.controller.ts:146`). It is `BffRoute('handle')` (`:136`), which requires
  CSRF and Origin (`backend/src/auth/bff-intake.gate.ts:106-110`, `bff-http-policy.helper.ts:117-133`).
- **Q2-S1 "Could admit: nothing new".** Refuted on availability, not on confidentiality. See §4: after a reload,
  the portal gets its CSRF value only from status. With status at stage two, a user who fails stage two cannot
  send logout. That is the shared-device failure the draft uses to reject Q2-R2 (draft lines 272-277).
- **Q2-C1 "Could admit: nothing; it removes data from the baseline".** Holds for the response. But it does not
  make login "read no tenant data" (ADR:671). Login reads the principal's `tenant_id` and binds the session to
  it (`backend/src/auth/bff-session-lifecycle.helper.ts:121-133`). Refresh compares it
  (`bff-session-lifecycle.helper.ts:169-173`), and so does every authentication of the handle
  (`backend/src/auth/bff-session-authenticator.ts:20-27`). ADR:671 constrains what the baseline reads, not only
  what it returns. No response option settles that; the owner has to interpret "reads".
- **Q3-A "Could admit: nothing; it only adds refusals".** Holds. But part (i) is not new code. The global
  `CredentialChannelGuard` already refuses a Bearer, or a Bearer plus a cookie, on an operation whose
  `@CredentialChannels` metadata names only `BFF_SESSION` (`backend/src/common/guards/credential-channel.guard.ts:50-52, 73-89`).
  The BFF controller carries that metadata (`bff-web-session.controller.ts:57`). `sessionHandle` denies cookie
  plus `Authorization` (`backend/src/auth/bff-http-policy.helper.ts:104`). The missing piece is the binding to
  the signed manifest's `credential_channels[op]` (§3).
- **Q4-A "If wrong ... the stand-in still cannot enable anything there [on a real target]".** True for hosted
  targets. Not true for a real self-hosted installation; see §6.
- **C-B "If wrong: none at runtime".** Refuted: see 2.1(1).

## 3. Alternatives to the "This weakens:" recommendations

### 3.1 Conflict: keep containment without weakening (instead of C-B)

C-A as the draft writes it weakens no ADR or owner-decision sentence. The draft's own "This weakens:" line for
C-A names only "the code's per-operation scope check (not an ADR sentence)". The draft's objection is that C-A
keys the exemption on "another manifest's current set". That objection goes away if the exemption is keyed on
the closed literal list that P-1 already puts in the ADR. An implementable form:

1. `OPERATION_SCOPE_MISMATCH` keeps refusing every mismatch. It has one exception: in a `TENANT` or `SCHOOL`
   manifest, an operation whose reviewed scope kind is `PUBLICATION` and whose id is in the P-1 literal list.
   The list is a compiled constant, so admission depends on no other manifest.
2. Containment check at cohort admission: the cohort's enabled set ⊇ the enabled set of the target's
   currently admitted cohort-free baseline. If no baseline is admitted, the cohort is refused
   (`BASELINE_NOT_CONTAINED`). This also enforces OD:1108's "before any cohort is STAGED" mechanically.
3. A runtime invariant with a mutation test: a `PRE_PRINCIPAL` identity never selects a manifest whose scope is
   not `PUBLICATION`. This already follows from `release-authority-execution-boundary.helper.ts:157-161`; the
   test pins it.
4. The ingress at `release-authority-decision.helper.ts:74-84` admits an operation if any trusted `STAGED`
   manifest lists it. That is harmless only while every P-1 operation also passes stage-two selection. P-1
   already requires a resolver for each listed id, so the invariant is "P-1 ids never stop at ingress-only
   admission", and it needs a test.

This keeps D10-9's text, lets the cohort manifest satisfy status→login (2.1(1)), and needs no owner amendment
of D10-9. Its cost is more code than C-B. ADR text for it is the draft's own C-A sentence (draft line 623-626),
with "those `PUBLICATION` operations" changed to "the `PUBLICATION` operations named in the `PRE_PRINCIPAL` list
below".

### 3.2 Q4: get a practice `ENABLED` baseline without a stand-in

No option gives end-to-end production-mode sign-in on practice material without either an owner act or a
weakened sentence. What exists:

- **Q4-B, with the receipt label the ADR already defines.** ADR:587 makes the receipt name "the environment and
  deployment target". ADR:594 makes it carry "the `staging rehearsal` or `production` label". That answers the
  draft's "a later reader could mistake [it] for production evidence" (draft line 484-486) with ADR text, not
  with a new rule. It weakens no sentence of ADR:582-602. Its blocker is the one the draft missed: AC-012's
  `ENABLED` clause (ADR:999-1001) is unscoped. Until the owner scopes it the way TRUST-R2 item 2 scoped the
  key-trust clause, no manifest may reach `ENABLED` in any environment, practice included. The owner's choice is
  therefore narrower and more honest than P-5: "the AC-012 rule that no manifest reaches `ENABLED` refers to
  production and pilot targets only". That is a clarification of the IP-3 kind. Each practice
  `STAGED → ENABLED` still needs its own owner-signed receipt (RC-7). Cost: one owner signed commit per practice
  stack.
- **Q4-C (fixtures only).** Weakens nothing. It leaves the deployed boot-to-sign-in path unexercised until a
  real target. The draft states that correctly.
- **Not available:** reusing one owner receipt across practice stacks. Each stack is a new transition, and
  ADR:601-602 forbids standing permission.

My recommendation to the owner is Q4-C now, and Q4-B (plus the AC-012 scoping sentence) only if a practice
end-to-end run is worth one owner act per run. Q4-A/P-5 should not be accepted (§6).

### 3.3 Q2-C2 (the draft's fallback that weakens ADR:671)

See §4.4. There is an option between C1 and C2 that does not return tenant or role data.

## 4. The real cost of Q2-C1

### 4.1 Where the portal reads the principal from a login or refresh response

| # | file:line | What it does with the principal | Safety logic? |
| --- | --- | --- | --- |
| 1 | `apps/portal/src/lib/bff/web-session/contract.ts:130-159` | `parseSessionStatus` throws a `contract` error unless `principal.userId`, `tenantId`, `role`, `mustChangePassword` and a CSRF value are present. Used for login, refresh and status (`apps/portal/src/lib/bff/web-session/client.ts:68-84, 103-121`). | Gate: a C1 body is rejected as malformed. |
| 2 | `apps/portal/src/lib/web-session/bff-session-http.ts:65-75` | Re-validates `userId` (UUID), `tenantId`, `role`. A malformed body means "no session". | Gate. |
| 3 | `apps/portal/src/lib/web-session/bff-session-client.ts:73-88` | `#authenticated`: if `prior !== principal.userId`, purges the prior principal's local state (`principal-changed`), clears CSRF, sets anonymous, then records the new `userId`. Called from login (`:160-165`), refresh (`:191-196`) and status (`:126-130`). | Yes: "a sign-in replacing a session as another user" depends on `userId` in the login response. |
| 4 | `apps/portal/src/lib/web-session/sign-in-flight.ts:59-68` | `sharedRefresh`: a refresh asked during a sign-in returns `refreshed` (the transport replays the refused request on the new cookie) only if `result.principal.userId === holderId`, else `reauth_required`. Holder comes from `bff-session-client.ts:177`. | Yes: "replay as a different principal" depends on `userId` in the login response. |
| 5 | `apps/portal/src/lib/web-session/bff-session-client.ts:90-98, 174-185` | Single-flight refresh (`#refreshing`) and fence. Single-flight itself is keyed on the in-flight promise, not on `userId`. The fence passes `#lastPrincipalId` (set from #3) as purge owner. | Single-flight: no. Purge ownership: yes. |
| 6 | `apps/portal/src/lib/api/auth/web-session-core.ts:33-36, 46-49` | Emits `SIGNED_IN` vs `REFRESHED` by comparing `userId`; `webSessionLogin` returns the projected principal. | Event semantics depend on `userId`. |
| 7 | `apps/portal/src/lib/bff/web-session/auth-adapter.ts:50-65` and `apps/portal/src/contexts/bff/useBffAuthSession.ts:124-126` | Sign-in fails unless `result.principal` is present; `acceptPrincipal` consumes it. | Gate. |
| 8 | `apps/portal/src/lib/web-session/BffAuthProvider.tsx:30-38, 60-62, 104, 159, 172` | `user.id` from `userId`; loads profile/roles for that id; `getCurrentTenantId` falls back to `principal.tenantId`; remounts the tree keyed on `principalId`. | Remount-on-principal-change is a custody control and depends on `userId`. |
| 9 | `apps/portal/src/lib/web-session/bff-principal-data.ts:81-85` | Refuses to render a profile whose `id !== userId` (cross-principal guard). | Yes, compares against `userId`. |
| 10 | `apps/portal/src/lib/web-session/bff-sessions-client.ts:273-277` | `currentUserId` for purge ownership. | Yes. |
| 11 | `apps/portal/src/lib/auth/terminal-unauthorized-handler.ts:134-135` | `principalSeen` set from principal events. | Revocation handling. |
| 12 | `apps/portal/src/lib/web-session/bff-session-client.ts:243-246` and `apps/portal/src/lib/bff/web-session/client.ts:86-92` | After a reload the CSRF value exists only server-side; logout and refresh obtain it from `GET status`. `csrf-proof.ts:7`: "a page reload re-reads it from `GET /auth/web-session/status`". | Yes: logout after reload depends on status. |

Not used for safety: `mustChangePassword` from the response. Gating reads `fetchPasswordChangeStatus()`
(`apps/portal/src/components/ProtectedRoute.tsx:57-58`). `assurance` and `mfaRequired` are projected
(`web-session-core.ts:14-15`), and the MFA gate learns from a 403 `MFA_REQUIRED`
(`apps/portal/src/lib/web-session/mfa-requirement.ts:9-11`).

### 4.2 What Q2-C1 would force

- Rows 1, 2 and 7: change the wire contract and both parsers; regenerate OpenAPI and the shared client.
- Rows 3, 4, 6, 8, 9, 10: after a login or refresh with no principal, the client has nothing to compare. It
  must either call status before publishing the new session, or lose the "different principal" and "replay as
  a different principal" protections. Calling status first puts a stage-two operation inside the sign-in
  critical path, between `signIns.replaced()` (`bff-session-client.ts:163`) and `#authenticated`. A user who
  fails stage two then has a cookie but no client session. The single-flight sharing of
  `sign-in-flight.ts:59-68` has no principal to compare and must return `reauth_required` for every refresh
  during a sign-in. That reintroduces the staging-run-5 invitation-rebind failure the comment at
  `sign-in-flight.ts:14-16` records.
- Row 12 (with Q2-S1): a user for whom stage two fails cannot get a CSRF value after a reload. Out-of-cohort,
  legacy and grant-only administrators (practice run finding 2) all fail stage two. So they cannot log out and
  cannot refresh. The draft rejects Q2-R2 for exactly this ("On a shared device that leaves a live session
  behind", draft line 274-275).

### 4.3 The ADR's words

ADR:670-673: "the baseline reads no tenant data, answers no enumeration question because its responses are
opaque, is rate-limited, and carries its declared effect and idempotency contract." Also ADR:728-729: "Its
responses are opaque".

### 4.4 An option that meets those words and keeps what the session logic needs

**Q2-C3.** A `PRE_PRINCIPAL` response carries `{ subjectRef, csrfToken }`. `subjectRef` is an opaque,
per-deployment keyed digest of the authenticated user id: HMAC under a server key, scoped to the portal origin
the way `BffHttpPolicy.csrfToken` already is (`backend/src/auth/bff-http-policy.helper.ts:151-153`).

- It carries no tenant id, school, grant or role.
- It is returned only after the password or the handle has been verified, so it answers no enumeration question.
- It is stable across refresh, which is the one property rows 3-6 and 10 need.
- Status (stage two) returns the same `subjectRef` alongside the full summary. Row 9's guard then compares the
  profile read against status, not against the login response.
- Rows 3-6 and 10 change only the field name they compare. Row 12 needs a CSRF source that is not stage two:
  either keep `csrfToken` issuance on a `PRE_PRINCIPAL` handle-mode read, or let refresh return it, as today.

The cost is smaller than C1: wire change plus parser changes plus one stage-two field. It weakens nothing in
ADR:670-673 or ADR:728-729.

It does not resolve "reads". Login still reads and binds `tenant_id`
(`bff-session-lifecycle.helper.ts:121-133`). Whatever response option is chosen, the owner has to say whether
"reads no tenant data" (ADR:671) excludes reading the presenting principal's own tenant binding in order to bind
the session. The draft does not raise this.

### 4.5 Wording changes

- Q2-S1 "Could admit" (draft line 233-236): replace "which is the state D10-9 already accepts (...OD:1110)" with
  "which D10-9 calls 'an unplanned state with a known-compromised credential in active use for authentication'
  and prevents only by the legacy-account precondition (OD:1110, ADR:667-670)".
- P-3: the last sentence should allow an opaque subject reference, and the paragraph needs one more sentence:
  "A `PRE_PRINCIPAL` response carries no tenant, school, grant or role data: only an opaque handle, a CSRF
  value, an opaque per-deployment subject reference and the outcome. The CSRF value for an existing session is
  obtainable without stage two."
- Q2-S1 code bullet: add "the catalogue dependency `auth.bff.web_session_status → auth.bff.web_session_login`
  (`release-catalogue.entries.ts:500`) must be satisfiable in the cohort manifest (requires C-A) or removed from
  the catalogue".

## 5. What the draft missed

### 5.1 Operations a real user needs to sign in that are not in the set

- **MFA verification during sign-in.** Privileged accounts use TOTP (compensating control in OD:2347). The portal
  completes MFA at `POST /api/v1/auth/web-session/mfa/verify` (`apps/portal/src/lib/web-session/bff-ceremonies-client.ts:8, 271`).
  The backend serves `auth/web-session/mfa` (`backend/src/auth/web-ceremonies/mfa-ceremony.controller.ts:65`)
  and `auth/web-session/mfa/challenge` (`backend/src/auth/web-ceremonies/bff-mfa-challenge.controller.ts:49, 79`).
  The catalogue has no MFA entry. Under P-3 MFA is a stage-two authenticated operation. A privileged user who
  fails stage two can enter a password but never reach aal2. That includes the grant-only first-school
  administrator of practice finding 2. The draft does not name MFA anywhere.
- **CSRF bootstrap after a reload.** See §4.1 row 12. Under Q2-S1 there is no `PRE_PRINCIPAL` source of the CSRF
  value for an existing session.
- **Recovery request/complete, setup complete, invitation preview/accept.** These are the routes
  `POST auth/web-session/recovery/start`, `recovery/complete`, `setup/complete` (invitation acceptance runs
  through `setup/complete`, `backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts:70-131`) and
  `POST onboarding/invitation/preview` (`backend/src/onboarding/invitation-preview-body.controller.ts:36-47`).
  The draft lists them as open. Under P-1 each needs a further ADR edit and owner acceptance before invited staff
  can set a password in production mode, which OD:2355 calls the reason J-C11 exists. P-1 could pre-record their
  ids now (catalogue ids are immutable, `release-catalogue.entries.ts:13`) with "not served until a catalogue
  entry with exactly this id exists". That saves a second acceptance.
- **Revoke-all.** `POST auth/web-session/sessions/revoke-all` (`backend/src/auth/web-native-credentials.controller.ts:54, 91`)
  takes no identifier but ends sessions other than the presenting one. P-3's "revoke means ending the presenting
  session only" excludes it, which is fine. P-3 should name it so nobody reads "revoke" as covering it.
  Separately, the portal's `BffSessionClient.revokeAll` posts to `/auth/web-session/revoke-all`
  (`bff-session-client.ts:225` via `bff-session-http.ts:40`). No backend route has that path; the backend path is
  `/auth/web-session/sessions/revoke-all`. The client treats the 404 as `disabled` (`:264-267`). This is not in
  the draft's scope, but it is a dead path in the portal.

### 5.2 In the set but should not be (yet)

`meta.version_policy.check`. The draft already offers to leave it out, and I agree, for a reason the draft does
not give. The pre-principal identity must carry a `surface_channel` pair. Selection filters on it
(`release-authority-execution-boundary.helper.ts:160-161`), and admission requires the manifest's pair to equal
the contract's (`profile-evidence-admission.helper.ts:169-172`). The only installed pair is
`BFF_SESSION → { surface: 'PORTAL', channel: 'web-production' }`, with `BEARER: null`
(`backend/src/release-authority/release-authority-execution-registry.helper.ts:59-64`). The database allows one
serving baseline per `target_key` (`20261118140000_release_authority_control_plane.sql:229-231`). So a native
version check either borrows the PORTAL label or can never match the target's one baseline. That is undecided
design.

### 5.3 Inputs assumed server-held that a request can influence

- **`surface_channel`.** Neither P-1 nor P-2 says where a pre-principal identity's pair comes from. The existing
  USER resolver derives it from the credential channel (`release-authority-execution-registry.helper.ts:105-107`).
  For login there is no channel. If an implementer derives the pair from presented material (a cookie or Origin
  present, or request shape), that is the Q3-B request-shape derivation the draft rejects, entering by the side
  door. P-1 must fix it per operation.
- **The sign-in identifier.** ADR:725-726: "No caller-supplied tenant, school, grant or account identifier
  selects anything in it". Login selects the account by the caller's email (`bff-session-lifecycle.helper.ts:114`,
  `loginIdentity(email)`). `setup/complete` takes a caller-supplied `contact_email`
  (`recovery-ceremony.controller.ts:121-125`). The draft's R-2 covers the resolver only. The ADR sentence covers
  the class. P-1 needs one sentence saying the credential identifier selects only the authentication subject,
  never a scope, profile, cohort or grant. Otherwise the ADR's own words forbid sign-in.
- **Origin.** `recovery/complete` passes the request's `Origin` into the ceremony
  (`recovery-ceremony.controller.ts:138-146`). Intake has already proved it equals the portal origin
  (`bff-http-policy.helper.ts:140-148`), so it cannot be influenced beyond that one value. Noted, not a defect.
- **`publication_id`.** Not influenceable under Q1-A. Confirmed.

### 5.4 Boot ordering

- No circularity through sign-in. The control plane that admits and enables the baseline authenticates with a
  provider Bearer through `SupabaseGuard` (`backend/src/release-authority/release-authority-control.controller.ts:56-60`),
  not through the BFF login that the baseline serves. The baseline can be admitted and enabled before any BFF
  principal exists.
- A cohort-free `STAGED` baseline is never selectable at stage two. The staged tier requires `cohort !== null`
  (`profile-selector.helper.ts:69-71`); the baseline tier requires `ENABLED` (`:88-90`). The ingress still admits
  it (`release-authority-decision.helper.ts:78`). So during the baseline's `STAGED` window, login passes ingress
  and is denied `NO_MATCH` at stage two. That is consistent with "the staged step observed nothing" (OD:1108). The
  draft should state it so nobody "fixes" it.
- "Before any cohort is STAGED" (OD:1108) is not enforced anywhere: no admission or transition check refers to a
  baseline. It is enforced only if containment is implemented (C-A, §3.1 step 2). Under C-B nothing enforces it.

### 5.5 Q3 wording changes (P-4)

- Replace "the operation declares the channel of the credential it consumes or issues" with "the signed
  manifest's `credential_channels[op]` for the operation is exactly the channel of the credential it consumes or
  issues (`BFF_SESSION` for every portal BFF ceremony), and admission refuses a `PRE_PRINCIPAL` operation whose
  manifest set differs from the set compiled into the handler".
- Add: "This refusal is the AC-006 denial for operations that have no stage two before their effect; it answers
  with the registered 503."
- In Q3-A "Code", record that the refusal already exists in `CredentialChannelGuard` and
  `BffHttpPolicy.sessionHandle`, and that the new work is the binding to the manifest set.

### 5.6 Q1 / P-1 wording changes

- Q1 §1.3: replace "which is stricter: a target key includes its environment" with "which equals D10-9 when an
  environment has one target; where an environment has more than one target, each target has its own baseline
  and its own owner receipt".
- P-2 (or P-1): add "The surface/channel pair of a `PRE_PRINCIPAL` identity is the installed pair fixed for that
  operation id, never derived from a request, a presented credential or a header."
- P-1: add "The credential identifier a ceremony consumes (an email, a single-use token) selects only the
  authentication subject; it never selects a scope, profile, cohort or grant."
- P-1: either record ids now for recovery start/complete, setup complete and invitation preview, or say
  explicitly that invited-staff onboarding needs a second owner acceptance.

## 6. The draft as a whole, if accepted and implemented exactly

Baseline for comparison: today production mode signs nobody in (practice run finding 1). Sign-in becoming
possible is the intended change. What follows is what goes beyond that.

- **Unauthenticated caller.**
  - Gains a production-mode password endpoint served to every tenant in the deployment (ADR:668-670). Login
    budgets (`bff-web-session.controller.ts:76-81`) and the provider's own limits are the only brake; direct
    provider guessing bypasses the lockout (OD:2347 residual risk).
  - The legacy-account precondition (ADR:667-670) has no mechanical gate in the draft or the code. Only the
    owner's receipt census (ADR:590) stands for it. If the baseline is enabled before the precondition is met,
    the demo admin whose password is public (OD:1110) can obtain a production-mode session. That is not new to
    the draft, but the draft makes it reachable for the first time.
  - The identity design itself (Q1-A, P-1) gives this caller no new selection input. I found no path to tenant
    data.
- **Caller with one valid password.**
  - Signs in under the baseline whether or not their tenant is in a cohort, and keeps the session alive with
    refresh until absolute expiry.
  - Under Q2-C1 they learn nothing beyond "authenticated". Under the Q2-C2 fallback they learn their own tenant
    id and role.
  - Under Q2-S1 they cannot reach status, MFA or any school read unless stage two passes.
  - The worst availability outcome hits the legitimate holder, not an attacker: after a reload they cannot log
    out or refresh (§4.2), so a shared device keeps a live cookie until idle expiry.
  - No cross-tenant reach found.
- **Operator, one mistake.**
  - P-5 is the serious one. The practice overlay sits on the same base compose file a real self-hosted
    installation uses. Its usage line takes the stack's own env file
    (`deploy/selfhost/docker-compose.practice-release.yml:12-14`).
  - The practice target environment comes from the practice env file (`:35`), not from the data the stack
    points at. `practice-release-stack.helper.ts:70-76` checks only "not Vercel" and the environment name.
  - So an operator who follows the practice runbook with a real installation's env file gets a production-mode
    backend over real accounts and data. Applying the generated stand-in rows to that store then gives it an
    `ENABLED` sign-in baseline that no owner signed. The database checks only that a receipt digest is present
    (`20261118140000_release_authority_control_plane.sql:130-133`).
  - Today the generator emits no baseline (`gen-practice-release-root.mjs:309`), so that mistake ends at
    "nobody can sign in". The draft's "If wrong" for Q4-A considers only real targets whose boot policy trusts
    no practice key. It does not consider real data behind a practice policy. This is reasoning from source; I
    did not run it.
  - Under C-B: an operator who admits a cohort manifest carrying status gets a refusal
    (`CATALOGUE_DEPENDENCY_NOT_ADMITTED`), so the portal is unusable for the cohort. Denial only.
  - Under Q1-A: re-creating the Vercel project changes `project_id` and with it the target key, so the baseline
    stops matching. Denial only.

## What the owner should be told before deciding

1. Q2-S1 and C-B conflict: status depends on login in the same manifest (`release-catalogue.entries.ts:500`) and C-B forbids login there; choose C-A (changes no owner decision) or a catalogue change.
2. P-5 weakens RC-7 (ADR:601-602) and AC-012 (ADR:999-1001, 1008-1009) too, and one operator mistake gives real self-hosted data an unsigned sign-in baseline; prefer Q4-C, or Q4-B labelled `staging rehearsal` (ADR:594) with AC-012's `ENABLED` clause scoped.
3. "Reads no tenant data" (ADR:671) cannot hold for a login that binds a session to a tenant (`bff-session-lifecycle.helper.ts:121-133`); trimming the response does not settle it, so say what "reads" means.
4. Q2-C1 removes the `userId` that the portal's guards against another user's sign-in and replay compare (`bff-session-client.ts:75`, `sign-in-flight.ts:67`); Q2-C3, an opaque subject reference, keeps them without tenant or role data.
5. With status at stage two, anyone who fails stage two (including the invited administrator) cannot log out or refresh after a reload, because CSRF comes only from status (`csrf-proof.ts:7`).
6. MFA verification is in no pre-principal list and has no catalogue entry, so a privileged user who fails stage two can never reach aal2.
7. The identity's surface/channel pair is undecided; only the portal pair is installed and the database allows one baseline per target, so the version check cannot join yet.
8. P-1 as drafted still leaves invited staff unable to set a password; recovery, setup and invitation need another amendment unless their ids are recorded now.
9. The draft misreads OD:1110: D10-9 calls legacy sign-in-then-503 unplanned and compromised and adds a precondition that nothing enforces mechanically.
10. D10-9 containment is not implemented in code today, so C-A and C-B both start from a code defect (ADR:715-716).
