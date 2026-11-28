# ADR-007 Amendment PP (DRAFT): the execution identity of a pre-principal ceremony in production mode

- **DRAFT. Unsigned. Not accepted. Changes nothing until the owner accepts it.**
- **Amends (when accepted):** `docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md`.
  That file is not edited by this draft. The TRUST-R2 receipt
  (`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md:13-15`) binds its
  exact bytes, SHA-256 `0bebb15a90fb2786136ce5aa7e5f1d9b0a1f97166ccc64c30b81d7263f5ca4a1`,
  which is still the digest of the file on this branch. Any paste below changes
  those bytes, so accepting it needs a new owner acceptance of the edited ADR.
- **Answers:** the four open questions and the finding in
  `docs/evidence/p2-gap1-preprincipal-signin-20261128.md:121-166` (Q1-Q4 and the
  D10-9 / `OPERATION_SCOPE_MISMATCH` conflict), which block finding 5.1 of
  `docs/evidence/p2-production-mode-practice-run-20261127.md:161-165`
  ("Production mode cannot sign anyone in").
- **Drafted:** 2026-11-28 by a worker for the CTO. Nobody has signed it.
- **Does not:** change any status line, receipt, profile, key, digest, catalogue
  entry or code; enable or admit anything; stand in for any owner act.

This file deliberately has no Status line. Its name matches the ADR file pattern
(`ADR-[0-9]{3}-.+\.md`) that `scripts/verify-session-custody-claims.mjs:157`
reads, and that reader would take its id as `ADR-007`. Accepting the draft
therefore means pasting the P-texts into ADR-007 and withdrawing this file.
Never mark this file Accepted.

Citation form: `ADR:<line>` is a line of
`docs/architecture/ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md` at the digest above;
`OD:<line>` is a line of `docs/product/owner-decisions/OWNER_DECISIONS_2026-10-07.md`.
Code paths are repository-root-relative and describe the source on this branch,
not deployed bytes.

## 0. What is already decided, and the one rule that runs through every answer

The ADR already fixes the shape of a pre-principal identity. These sentences are
not reopened here:

- ADR:723-725: "`PRE_PRINCIPAL` is a first-class authentication class inside
  `PUBLICATION` scope for exactly recovery request and complete, setup complete,
  invitation preview and accept, plus sign-in, refresh, revoke and version check
  (J-C11, D10-9)."
- ADR:725-728: "No caller-supplied tenant, school, grant or account identifier
  selects anything in it: the tenant or grant effect derives only from the
  server-held single-use token".
- ADR:730-732: "An operation outside that closed list is not `PRE_PRINCIPAL`, and
  a `PRE_PRINCIPAL` operation that accepts a caller-supplied scope identifier
  fails admission."
- ADR:655-658: the second tier selects "the one compatible cohort-free `ENABLED`
  manifest, which may only be the `PUBLICATION` baseline", and ADR:664-665:
  "Public/pre-auth traffic is served by that cohort-free `ENABLED` `PUBLICATION`
  baseline".
- ADR:697-699: "Stage one admits only `PUBLICATION` scope until stage two
  exists."
- ADR:670-675: the baseline "reads no tenant data, answers no enumeration
  question because its responses are opaque, is rate-limited, and carries its
  declared effect and idempotency contract", and refuses "username lookup,
  passkey flows, contact or lead capture and any `TENANT` or `SCHOOL` operation".

The deny-by-default rule every option below must keep (stated once, then
assumed):

- R-1 A pre-principal identity serves only the named ceremony operations.
- R-2 It never carries, and its resolver never reads from the request, a tenant,
  school, principal, grant or account identifier.
- R-3 It is never reachable for an operation whose class in the catalogue
  computed from the build is not the pre-principal one.

R-3 needs one fact the gap-1 record did not state. The catalogue's
`scope_kind: 'PRE_PRINCIPAL'` value is wider than the ADR's class. Nine entries
carry it (`backend/src/release-catalogue/release-catalogue.entries.ts` lines 360,
387, 415, 443, 471, 499, 525, 552, 583): the two health probes, the version
check, `public.lead.contact_submit` (`:436-443`, `operation_class: 'PUBLIC'`),
the four BFF session entries, and `auth.oauth.provider_callback` (`:573-583`).
Lead capture is on the ADR's refused list (ADR:674-675). So the catalogue value
`PRE_PRINCIPAL` means "runs without a principal". It does not mean "is in the
`PRE_PRINCIPAL` class", and no answer below may treat it as if it did. P-1
records this.

## Q1. What is `publication_id`, and from which server-held input is it read?

### 1.1 What the ADR says

- ADR:637-638 names "an explicit `PUBLICATION`, `TENANT(tenant_id)` or
  `SCHOOL(tenant_id, leaf_school_id)` scope". `TENANT` and `SCHOOL` show their
  parameters; `PUBLICATION` shows none.
- ADR:550-553: the profile manifest carries "the exact environment and tagged
  profile scope selector; no publication-host or publication-channel selector
  field exists, because A6 is not adopted, and no caller-supplied value may
  select it".
- ADR:632-636: the selection context starts from "the exact deployment-target
  identity ... previews and any other deployment target never match".
- OD:1108 (D10-9): "a cohort-free ENABLED publication baseline per environment".
- The string `publication_id` does not occur in ADR-007 (count 0, evidence note
  section 2). It exists only in code:
  `backend/src/release-authority/release-authority.types.ts:113`,
  `{ kind: 'PUBLICATION'; publication_id: string }`.

Settled: there is one baseline per environment; no request value and no host or
channel selector may pick it. Not settled: what the scope's one parameter is.
The code needs one value, because selection keeps only a profile whose `scope`
is canonically equal to the identity's
(`release-authority-execution-boundary.helper.ts:157-161`), admission requires
the profile scope to equal the reviewed contract's
(`profile-evidence-admission.helper.ts:167-168`, `TAGGED_SCOPE_MISMATCH`), and an
empty `publication_id` is refused (`release-authority-execution-boundary.helper.ts:126-130`).

One code fact narrows the choice. Selection already filters every candidate by
the observed deployment target before it looks at scope:
`profile-selector.helper.ts:64-68` keeps only `m.target_key === context.target_key`,
and that key is `deploymentTargetKey(target)` of the booted target
(`release-authority-decision.helper.ts:57-61`; the format is
`self-hosted:<instance_id>:<environment>` or `vercel:<project_id>:<environment>`,
`release-authority.types.ts:224-228`). A missing target already denies with
`DEPLOYMENT_IDENTITY_UNKNOWN` (`release-authority-decision.helper.ts:57-58`).

### 1.2 Options

**Q1-A. `publication_id` is the canonical deployment-target key of the observed target.**

- Code: the pre-principal resolver returns
  `{ kind: 'PUBLICATION', publication_id: deploymentTargetKey(boot.target) }`,
  reading `boot.target` from the installed boot source, never from the request.
  The profile admission contract for the baseline names the same value. No
  schema change: the boot policy already binds `deployment_targets`, and the
  boot-installation receipt already carries `target_key` (ADR:1064, BR-11 ADR:1095).
- Could admit that is not admitted today: nothing. It names a value the boot path
  already proves.
- Fails closed: no target, no identity (`DEPLOYMENT_IDENTITY_UNKNOWN`); a baseline
  signed for another target has a different `publication_id` and a different
  `target_key`, so it fails both the target filter and the scope equality
  (`NO_MATCH`, `profile-selector.helper.ts:94`).
- If the input is wrong or missing: the attacker cannot supply it (it is not read
  from the request). A boot-installation receipt for another target is
  refused (BR-11, `backend/src/release-authority/boot-installation-receipt.helper.ts:145`,
  `BOOT_RECEIPT_WRONG_TARGET`). The worst case is denial of sign-in.

**Q1-B. `publication_id` is a new owner-chosen field of the boot policy, one per target.**

- Code: a new boot-policy schema version with a `publication_id` per
  `deployment_targets` entry; a new content-addressed boot-policy deployment and
  owner receipt (ADR:381-383); the resolver reads it from the verified policy.
- Could admit: one more owner-chosen identifier that is not otherwise bound to the
  target. Two targets could be given the same value by mistake; the target filter
  (`profile-selector.helper.ts:66`) would still keep them apart.
- Fails closed: missing field, empty string or unknown schema version refuses
  (ADR:568-572).
- If wrong: denial of sign-in only. Cost: a boot-policy version and owner act for
  a value that Q1-A gets for free.

**Q1-C. `publication_id` is one fixed literal (for example `baseline`), matching by kind alone.**

- Code: smallest; the resolver returns a constant.
- Could admit: nothing today, because the target filter still applies. But the
  scope then carries no binding of its own, so the per-target uniqueness of the
  baseline rests on one filter instead of two.
- Fails closed: as today; ambiguity at the baseline tier still denies
  (`profile-selector.helper.ts:91`).
- If wrong: a later code change that dropped the target filter would let any
  target's baseline match. That is a defence-in-depth loss, not an open path today.

### 1.3 Recommendation

Q1-A. It is the most conservative because it adds no new input, no new owner
act and no new trust in an owner-typed value, and it binds the baseline to the
target twice (target filter and scope equality) using a value the boot receipt
already proves. It lets a real user sign in as soon as the baseline exists. It
reads "per environment" (OD:1108) as "per deployment target", which is stricter:
a target key includes its environment (`release-authority.types.ts:226-227`).

### 1.4 Paste-ready text

**P-2** — replaces ADR:637-638 (the second bullet of the selection context in §6).

Current text:

```
- an explicit `PUBLICATION`, `TENANT(tenant_id)` or
  `SCHOOL(tenant_id, leaf_school_id)` scope;
```

New text:

```
- an explicit `PUBLICATION(publication_id)`, `TENANT(tenant_id)` or
  `SCHOOL(tenant_id, leaf_school_id)` scope. `publication_id` is exactly the
  canonical key of the observed deployment target above, the same value as the
  boot-installation receipt's `target_key`. It is read only from the installed
  boot source, never from a request, a manifest field other than the scope, or
  a host or channel; a profile whose `PUBLICATION` scope names any other value
  never matches, and an empty or absent value denies;
```

## Q2. Are `GET /auth/web-session/status` and `POST /auth/web-session/logout` in the closed list?

### 2.1 What the ADR says, and what the code already shows

- ADR:723-725 names "sign-in, refresh, revoke and version check"; ADR:730-731
  closes the list. "Status" is not named. OD:1108 lists "the D3-SESSION BFF
  create, refresh and revoke" as *expected*. OD:2357 (J-C11, "Resolution
  (governs)") repeats the same closed list.
- ADR:729-730: "it offers no list or search (J-C11)".
- Status is already a post-authentication read in code. Its handler runs behind
  `SupabaseGuard` (`backend/src/auth/bff-web-session.controller.ts:101`) and
  throws `UnauthorizedException` unless the request has a validated BFF
  principal (`:109`). Login, refresh and logout are `@Public()` (`:73`, `:117`,
  `:135`). So status needs a principal; the other three do not.
- Logout ends only the presenting session: the catalogue says "ends only the
  presenting session" (`release-catalogue.entries.ts:564`) and the handler reads
  only the cookie's handle (`bff-web-session.controller.ts:146`). The other
  revoke in profile row 9 (`BP-SESSION-REVOKE-001`, "Revoke one or all sessions",
  `docs/product/release-profiles/FIRST_SCHOOL_PORTAL_V1.md:95`) is
  `/auth/web-session/sessions/:ref/revoke`, which takes a caller-supplied session
  reference and has no catalogue entry (practice run `:199-200`).
- A response fact the gap-1 record did not note: login, refresh and status all
  return `BffSessionStatusDto` (`bff-web-session.controller.ts:85`, `:104`,
  `:121`), whose principal summary carries `tenantId` and `role`
  (`backend/src/auth/bff-web-session.response.ts:30-32`). ADR:671 says the
  baseline "reads no tenant data". Whether the presenting user's own tenant id and
  role are "tenant data" is not decided. If they are, today's login and refresh
  responses are not admissible to the baseline.

Settled: "revoke" is in the list. Not settled: whether "revoke" means logout,
whether status is a ceremony, and what a ceremony response may carry.

### 2.2 Options for status

**Q2-S1. Status is not `PRE_PRINCIPAL`. It is a post-principal self-session read, evaluated at stage two.**

- Code: the catalogue entry for status changes its class from the pre-principal
  BFF class to the authenticated self-session class (like rows 52-53 in the gap-1
  record, section 3); it gets a USER identity with the principal's durable
  `TENANT`/`SCHOOL` scope, channel `BFF_SESSION`, and is listed in the cohort
  manifest. This is a later backend change under its own gates, not part of this
  amendment.
- Could admit: nothing new. A user outside a STAGED cohort (for example a legacy
  account) can sign in but status then denies, which is the state D10-9 already
  accepts ("can authenticate under the baseline and then receive a stage-two
  503", OD:1110).
- Fails closed: no principal, no channel, no leaf school or no cohort match each
  deny at stage two.
- If wrong: a stolen cookie reads the owner's own summary, as today; no other
  account is reachable.

**Q2-S2. Status joins the closed list as part of "sign-in".**

- Code: smallest; status gets the same `PUBLICATION` identity as login.
- Could admit: a principal-bearing read served by the public baseline to every
  account in the deployment, including legacy accounts outside any cohort. It
  would also make an operation that needs a principal a member of a class defined
  by having none.
- This weakens: ADR:730-731 ("An operation outside that closed list is not
  `PRE_PRINCIPAL`") by widening the closed list, and ADR:671 ("reads no tenant
  data") because status returns `tenantId` and `role`.
- Fails closed: the handler still refuses without a validated principal (`:109`).
- If wrong: any signed-in account in the deployment, including one not in the
  cohort, reads its own summary through the baseline.

### 2.3 Options for "revoke"

**Q2-R1. "Revoke" means ending the presenting session only (`POST /auth/web-session/logout`); revoking a session by reference is post-principal.**

- Code: logout keeps the `PUBLICATION` identity. `/sessions/:ref/revoke`, when it
  gets an entry, is an authenticated self-session operation at stage two,
  because a session reference is a caller-supplied account-side identifier
  (ADR:725-726, ADR:731-732).
- Could admit: nothing new; logout already accepts no identifier.
- Fails closed: no cookie or a dead handle changes nothing ("logout is terminal; a
  repeat finds no session and changes nothing", `release-catalogue.entries.ts:560-561`).
- If wrong: an attacker can end only a session whose cookie it already holds.

**Q2-R2. Logout is post-principal too.**

- Code: logout moves to stage two.
- Could admit: nothing; it removes. But a user whose session is valid at the
  provider but who is outside a cohort, or whose stage-two check fails, could no
  longer end their own session or clear the cookie. On a shared device that
  leaves a live session behind.
- Fails closed in the wrong direction: the safe action (ending a session) is the
  one denied.

### 2.4 Options for what a ceremony response may carry

**Q2-C1. A `PRE_PRINCIPAL` response carries no principal, tenant, school or role data: only the opaque cookie, the CSRF value and the outcome.**

- Code: login and refresh stop returning the principal summary; the portal reads
  it from status (Q2-S1) after sign-in. This changes the portal/BFF wire contract,
  so it needs the OpenAPI regeneration and client change those gates require.
- Could admit: nothing; it removes data from the baseline.
- Fails closed: a user outside the cohort signs in but sees no summary.
- If wrong: nothing about the account leaves through the baseline.

**Q2-C2. A `PRE_PRINCIPAL` response may carry the presenting principal's own session summary.**

- Code: none; today's responses stand.
- This weakens: ADR:671 ("reads no tenant data"), because the baseline would then
  return the presenting account's tenant id and role to any account in the
  deployment, cohort or not.
- If wrong: an attacker with a valid password learns that account's tenant id and
  role, which a successful sign-in reveals anyway.

### 2.5 Recommendation

Q2-S1, Q2-R1 and Q2-C1. Together they keep the closed list exactly as written,
read "revoke" as the one revoke that takes no identifier, and keep every
principal-bearing byte behind stage two. A real cohort user can still sign in
(login sets the cookie), read their summary (status at stage two) and sign out
(logout in the baseline). The cost is a portal/BFF contract change for Q2-C1. If
the owner wants sign-in to work before that change exists, Q2-C2 is the
alternative, and its "This weakens:" line above is the owner's to accept.

### 2.6 Paste-ready text

**P-3** — appended to the `PRE_PRINCIPAL` paragraph of §7, directly after
ADR:732 ("scope identifier fails admission.").

```
In that list, "revoke" means ending the presenting session only, with no
identifier from the request. Revoking a session named by a reference, reporting
the current principal and every other read that needs an authenticated principal
are not `PRE_PRINCIPAL`; they are authenticated operations evaluated at stage two
under the principal's durable scope. A `PRE_PRINCIPAL` response carries no
principal, tenant, school, grant or role data: only an opaque handle, a CSRF
value and the outcome.
```

If the owner chooses Q2-C2 instead, the last sentence of P-3 reads: "A
`PRE_PRINCIPAL` response may carry the presenting principal's own session
summary and nothing about any other account." That is the variant the
"This weakens:" line in 2.4 describes.

## Q3. Which credential-channel term applies to a pre-principal operation?

### 3.1 What the ADR says

- ADR:554-556: "per enabled operation, the `credential_channel` set it serves
  (`BFF_SESSION` and/or `BEARER`), derived only after authentication, never from
  a header, query, claim or payload (A7(i))".
- ADR:571: admission refuses "an operation naming no credential channel".
- ADR:639-641: the selection context includes "the `credential_channel` ... that
  the authentication layer derives after authentication".
- ADR:688-695: the stage-one conjunction, which runs "before authentication, for
  the publication context", has no channel term. The channel term is in stage two
  only: ADR:708 "AND the operation's declared credential channel matches the
  derived channel".
- ADR:715-716: "A term of the conjunction that neither stage evaluates is a code
  defect to fix, not a text gap (A3)."
- ADR:952-958 (AC-006): "public/pre-auth ... paths enforce their declared class and
  the per-operation `credential_channel` (A7(i))", and "a request carrying both
  cookie and Bearer stays rejected as ambiguous (ADR-005)".

The code matches the first half and not the second. Admission requires every
enabled operation to name a non-empty channel set
(`backend/src/release-authority/profile-policy-admission.helper.ts:18-29`,
`:74-85`). At runtime the channel is derived only for a USER definition
(`release-authority-execution-boundary.helper.ts:107-111`) and checked only for a
USER identity (`:186-191`). `deriveCredentialChannel` returns `null` when there is
no principal (`backend/src/auth/web-credentials/credential-channel.ts:17-22`).

So the text says a pre-principal operation must name a channel and AC-006 says the
channel is enforced on pre-auth paths, but the only channel term is in stage two
and a channel exists only after authentication. Login has no authentication
before its effect. Refresh and logout authenticate the presented BFF handle
inside the ceremony itself.

### 3.2 Options

**Q3-A. The declared set names the credential the ceremony consumes or issues; enforcement refuses any other credential and never derives a channel before authentication.**

- Rule: each `PRE_PRINCIPAL` BFF ceremony declares exactly `{BFF_SESSION}`. The
  term is discharged in three parts: (i) before the handler, a request that
  presents a credential of a channel the operation does not declare (an
  `Authorization` Bearer value on a BFF ceremony), or credentials of two
  channels, is refused; (ii) a ceremony that authenticates a presented credential
  (refresh and logout authenticate the BFF handle) accepts only a credential of
  its declared channel and changes nothing when that check fails; (iii) a
  ceremony that consumes none (sign-in) passes the term only by (i). A header
  here can only cause a refusal; no channel or authority is ever derived from it.
- Code: the pre-principal definition carries its declared channel; the boundary
  refuses an undeclared-channel credential before the handler; tests send a Bearer
  to each BFF ceremony and expect refusal with no effect, and send refresh/logout
  without a valid handle and expect no effect.
- Could admit: nothing; it only adds refusals.
- Fails closed: unknown, extra or ambiguous credentials refuse.
- If wrong or missing: a Bearer caller reaching a BFF ceremony is the case it
  prevents; with no enforcement at all, a native token holder could drive the
  web session ceremonies.

**Q3-B. Derive a "transport channel" for pre-auth requests from the BFF intake (same-origin, CSRF, fetch metadata) and match it.**

- Code: a second derivation before authentication.
- This weakens: ADR:555 and ADR:640 ("derived only after authentication"),
  because the channel would then come from request properties before any
  credential is authenticated.
- Could admit: a request that looks like a BFF request but presents nothing.
- If wrong: request-shape properties a caller controls would decide a channel.

**Q3-C. `PRE_PRINCIPAL` operations are exempt from the channel term.**

- Code: none at runtime; admission would accept an empty set or a sentinel.
- This weakens: ADR:571 ("an operation naming no credential channel" fails
  admission) and AC-006 (ADR:952-956) for public/pre-auth paths.
- If wrong: any credential, or both, may reach a ceremony.

### 3.3 Recommendation

Q3-A. It keeps "derived only after authentication" exactly, keeps the admission
rule that every operation names a channel, and makes the AC-006 clause concrete
for pre-auth paths using only refusals. It does not stop a real user signing in,
because the portal's sign-in request carries no Bearer.

### 3.4 Paste-ready text

**P-4** — a new paragraph in §7 after the stage-two block, directly after
ADR:716 ("not a text gap (A3).").

```
A `PRE_PRINCIPAL` operation has no channel before its own authentication, so the
channel term is discharged without deriving one: the operation declares the
channel of the credential it consumes or issues (`BFF_SESSION` for every portal
BFF ceremony); before the handler, a request presenting a credential of an
undeclared channel, or credentials of two channels, is refused; and a ceremony
that authenticates a presented credential accepts only one of its declared
channel and changes nothing when that check fails. A header may only cause such a
refusal. It never establishes a channel, a principal or authority.
```

## Q4. How practice material gets a signed `PUBLICATION` baseline

### 4.1 What the ADR says

- ADR:582-583: "A written owner receipt is required before every transition to
  `ENABLED` in any environment".
- ADR:600-602: "agents may draft the receipt, never sign it. Each
  `STAGED → ENABLED` still needs its own receipt; there is no standing activation
  permission (RC-7)."
- ADR:64-65: "Only local implementation with disposable test keys is
  authorized." ADR:85-86: "No staging policy, test key or local evidence
  satisfies RELEASE-AUTH-AC-012." BR-16 (ADR:1100): "Staging bytes, test keys,
  local evidence and this document never satisfy any step."
- ADR:1010-1011: "A manifest in `ENABLED` state alone, or any staging run, is not
  evidence that this criterion holds."
- §2a (ADR:417-457) defines a staging boot policy with its own verifier, which
  "does NOT use the production `verifyBootPolicy` / `admitProfileManifest`
  schema" (ADR:438-440). The practice stack instead runs the production-format
  loader with throwaway keys (practice run `:1-6`), recognised and fenced by
  `backend/src/release-authority/practice-release-stack.helper.ts:9-17`: practice
  material is accepted only with the exact marker
  `practice-evidence-only-never-ac-012`, off Vercel and on a `practice-` target
  (`:75-76`); a marked runtime refuses every non-practice policy (`:77-78`).
- The practice generator emits one SCHOOL-scoped STAGED cohort profile and no
  `PUBLICATION` baseline (`deploy/selfhost/practice/gen-practice-release-root.mjs:309`),
  and the existing stand-in covers profile admission, `DISABLED → STAGED` and
  cohort rows only (practice run `:58`).

Settled: no practice artefact is an owner receipt or AC-012 evidence. Not
settled: whether anything may take the place of the owner receipt for a practice
`STAGED → ENABLED`, without which a practice baseline cannot exist and sign-in
cannot be exercised end to end in production mode.

### 4.2 Options

**Q4-A. On a practice target only, a labelled stand-in may take the place of the owner receipt for the baseline's `STAGED → ENABLED`.**

- Code (another lane, `deploy/selfhost/practice/`): the generator emits a signed
  `PUBLICATION` baseline (scope per P-2) and a stand-in `STAGED → ENABLED` row
  through the same control-plane triggers, actor `practice-standin-not-owner`,
  receipt text labelled as the existing stand-in is (practice run `:58`). The
  backend accepts it only where the practice marker checks already pass.
- Could admit: an ENABLED baseline on a practice target with no owner receipt.
- This weakens: ADR:582-583 ("A written owner receipt is required before every
  transition to `ENABLED` in any environment"), for practice targets only.
- Fails closed: the practice marker and naming rules
  (`practice-release-stack.helper.ts:73-80`) refuse practice material on any
  hosted or non-practice target, and refuse non-practice material on a marked one;
  practice key ids appear in no other boot policy (ADR:370-375).
- If wrong or missing: if the marker could be set on a real target, the stand-in
  still cannot enable anything there, because a real target's boot policy trusts
  no practice key and a marked runtime refuses every non-practice policy. The
  remaining risk is a reader treating practice output as release evidence; the
  label and BR-16 answer that, not a mechanism.

**Q4-B. The owner signs a real receipt for each practice baseline `STAGED → ENABLED`.**

- Code: none beyond the generator emitting the baseline.
- Could admit: nothing new; it follows ADR:582-583 literally.
- Cost: an owner act for every throwaway stack, and an owner-signed document that
  names practice material, which a later reader could mistake for production
  evidence.
- Fails closed: without the receipt the practice baseline stays `STAGED` and
  sign-in on practice is refused.

**Q4-C. Practice never enables a baseline; pre-principal sign-in is proven only by backend tests against fixtures.**

- Code: unit and integration tests of the resolver, selection and boundary with
  fixture manifests in `ENABLED` state.
- Could admit: nothing.
- Cost: proof 4 of the gap-1 task ("sign in through the real BFF path in
  production mode on practice material") stays impossible; the end-to-end path is
  never exercised before a real target.

### 4.3 Recommendation

Q4-A, bounded by P-5. Q4-C is the most restrictive but leaves the sign-in path
unexercised end to end until a real target, which is the outcome the practice
stack exists to avoid. Q4-B keeps the text literally but makes the owner sign
practice material. Q4-A changes nothing for any non-practice environment, and
its "This weakens:" line is the owner's decision.

### 4.4 Paste-ready text

**P-5** — a new paragraph in §5, directly after ADR:602 ("no standing activation
permission (RC-7).").

```
A practice target is a self-hosted deployment target whose environment
identity begins `practice-`, booted with throwaway keys under the exact practice
marker, and refused everywhere else. On a practice target only, the owner receipt
for `STAGED → ENABLED` of a `PUBLICATION` baseline may be replaced by a stand-in
row labelled "PRACTICE STAND-IN, not an owner receipt, never satisfies
RELEASE-AUTH-AC-012". A stand-in never applies to a `TENANT` or `SCHOOL`
manifest's `ENABLED` transition, to any hosted, pilot, staging-boot-policy or
production target, or to any transition outside the practice target's own
store. Practice output is evidence only: it satisfies no acceptance criterion
that requires an owner receipt, and it is never cited as release evidence.
```

## Conflict. D10-9 containment versus `OPERATION_SCOPE_MISMATCH`

### C.1 The two sides

- OD:1108 (D10-9): "The cohort manifest also lists those operations (manifests
  are complete, never merged) and admission checks that the cohort set contains
  the baseline's PUBLICATION set."
- ADR:661-664 repeats it: "A staged profile replaces the enabled baseline for its
  cohort; operation sets are never merged, and admission checks that a cohort
  manifest's enabled set contains the publication baseline's `PUBLICATION` set
  (D10-9)."
- Code: `backend/src/release-authority/profile-evidence-admission.helper.ts:173-175`
  refuses every enabled operation whose reviewed scope kind differs from the
  profile's (`OPERATION_SCOPE_MISMATCH:<op>`). A `SCHOOL` cohort manifest that
  lists sign-in is therefore refused; the practice run wrote such rows by SQL
  stand-in instead (gap-1 record `:162-166`).

### C.2 Which side the ADR's own text supports

The ADR text supports D10-9: it requires containment in so many words
(ADR:663-664), and no ADR sentence requires an operation's scope kind to equal its
manifest's. The nearest are ADR:629 ("Every catalogue entry declares one tagged
`profile_scope_kind`"), ADR:656-657 (no cohort-free `ENABLED` manifest may serve a
`TENANT` or `SCHOOL` operation, which is the reverse direction), and ADR:569-570
("wrong artifact/environment/scope" fails admission, which is the manifest's
scope). The code is stricter than the text.

But under the ADR's own selection rules the cohort's copy of a `PUBLICATION`
operation can never be served. A `PRE_PRINCIPAL` identity is `PUBLICATION`-scoped
(ADR:723), so it has no cohort (`release-authority-decision.helper.ts:93-101`)
and can match only a manifest whose scope equals its own
(`release-authority-execution-boundary.helper.ts:157-161`). A `SCHOOL` cohort
manifest never has that scope. So the containment check ensures only that a list
nobody reads is complete. It does not stop a cohort member losing sign-in: if the
baseline is suspended, nobody signs in, cohort or not, under either reading.

### C.3 Options

**C-A. Keep containment; relax the code check for exactly the baseline's set.**

- Code: `OPERATION_SCOPE_MISMATCH` exempts, in a `TENANT`/`SCHOOL` manifest, an
  operation whose reviewed scope kind is `PUBLICATION` and which is in the
  admitted baseline's set for the same target; every other mismatch still
  refuses.
- Could admit: `SCHOOL` manifests carrying `PUBLICATION` entries that runtime
  never serves. A later change that let a cohort manifest serve a `PUBLICATION`
  identity would find those entries already enabled there.
- This weakens: the code's per-operation scope check (not an ADR sentence), and
  it introduces an admission dependency on another manifest's current set.
- If wrong: an operation could be listed in the cohort manifest that the baseline
  does not admit, if the exemption were keyed on scope kind alone.

**C-B. Replace containment with exclusion: a cohort manifest enables only operations of its own scope kind; `PUBLICATION` operations are served for everyone, cohort member or not, only by the baseline.**

- Code: none; today's `OPERATION_SCOPE_MISMATCH` stays. The practice generator
  stops listing the BFF ids in the cohort profile (another lane).
- Could admit: nothing; one manifest per scope kind holds each operation.
- This weakens: D10-9's admission check (OD:1108) and ADR:663-664 ("admission
  checks that a cohort manifest's enabled set contains the publication baseline's
  `PUBLICATION` set"), which is removed. It also departs from the D10-9 sentence
  "The cohort manifest also lists those operations", an owner decision, so
  accepting C-B amends that decision too.
- Fails closed: a cohort manifest listing a `PUBLICATION` operation is refused, as
  today.
- If wrong: none at runtime; selection already never served the cohort's copy.

### C.4 Recommendation

C-B. It is the smaller change (no code change, one sentence of ADR text), it
keeps a refusal that exists today, and it leaves one manifest per target as the
only place pre-principal authority can be enabled, suspended or revoked. The
containment check it removes protects no request under the ADR's own selection
rules (C.2). Because it amends an owner decision, it is the owner's choice; C-A is
the alternative that keeps D10-9's text.

### C.5 Paste-ready text

**P-6** — replaces the second half of the sentence at ADR:661-664.

Current text:

```
profile replaces the enabled baseline for its cohort; operation sets are never
merged, and admission checks that a cohort manifest's enabled set contains the
publication baseline's `PUBLICATION` set (D10-9). Public/pre-auth traffic is
```

New text:

```
profile replaces the enabled baseline for its cohort's `TENANT` and `SCHOOL`
operations; operation sets are never merged, and a cohort manifest enables only
operations of its own scope kind. `PUBLICATION` operations, including every
`PRE_PRINCIPAL` one, are served for every actor, cohort member or not, only by
the cohort-free `ENABLED` `PUBLICATION` baseline, because their execution
identity carries no cohort (D10-9 as amended). Public/pre-auth traffic is
```

If the owner chooses C-A, ADR:661-664 stays as written, and this sentence is added
after it instead: "A cohort manifest may list only those `PUBLICATION` operations;
they are never served from it, and every other operation whose scope kind differs
from the manifest's fails admission."

## P-1: the class membership rule (applies to Q1-Q3)

**P-1** — a new paragraph in §7, directly after P-3 (so after ADR:732 and P-3).

```
Membership in `PRE_PRINCIPAL` is by `catalogue_operation_id` from the catalogue
computed from the build, in a closed literal list recorded in this ADR. Today it
is: `auth.bff.web_session_login` (sign-in), `auth.bff.web_session_refresh`
(refresh), `auth.bff.web_session_logout` (revoke of the presenting session) and
`meta.version_policy.check` (version check). Recovery request and complete, setup
complete and invitation preview and accept have no catalogue entry and are not
served until each entry is recorded here. A catalogue `scope_kind` of
`PRE_PRINCIPAL`, an `operation_class`, a route prefix or a handler decorator
alone never confers the class. A `PRE_PRINCIPAL` execution identity is
`PUBLICATION(publication_id)` only, carries no principal, tenant, school, grant or
account, and is resolved without reading any request value; it is never resolved
for an operation outside the list, and an operation in the list is never resolved
to any other identity.
```

Why a literal id list: the catalogue already gives `scope_kind: 'PRE_PRINCIPAL'`
to lead capture, the health probes and the provider callback (section 0), so a
rule keyed on that value would breach ADR:674-675 and ADR:730-731. Adding an id
later is an ADR edit and an owner acceptance, which keeps the list closed.

Whether `meta.version_policy.check` belongs in P-1 now is an owner choice: it is
named in the closed list (ADR:725) and has an entry, but it is
`operation_class: 'PUBLIC'` (`release-catalogue.entries.ts:409`), it is a native
client concern, and it is not needed for portal sign-in. Leaving it out of P-1
until its own identity is designed is the stricter reading.

## Summary of the P-texts

| Label | Section of ADR-007 | Kind | Point |
| --- | --- | --- | --- |
| P-1 | §7, after P-3 | add | Closed id list; identity shape (R-1..R-3) |
| P-2 | §6, replaces ADR:637-638 | change | Q1: `publication_id` = target key |
| P-3 | §7, after ADR:732 | add | Q2: revoke, status, response content |
| P-4 | §7, after ADR:716 | add | Q3: channel term for pre-principal |
| P-5 | §5, after ADR:602 | add | Q4: practice stand-in (weakens ADR:582-583 on practice targets) |
| P-6 | §6, replaces part of ADR:661-664 | change | Conflict: exclusion instead of containment (weakens D10-9 containment) |

Order of paste: P-2, P-6, P-5, P-4, P-3, P-1. Every other ADR sentence is
unchanged, including the Status line (ADR:3-4).

## What accepting this would and would not do

Accepting would:

- add the P-texts to ADR-007 and change its bytes, so a new owner acceptance of
  the edited ADR replaces the TRUST-R2 digest binding for that file;
- let a later backend change, under its own gates and tests, add a pre-principal
  resolver for the P-1 ids and the P-4 refusals, without inventing design;
- let a later practice-generator change (another lane) emit a `PUBLICATION`
  baseline and its labelled stand-in under P-5.

Accepting would not:

- enable, admit, stage or sign any manifest, profile or receipt, in any
  environment;
- change ADR-007's status: it stays Proposed (ADR:3-4), and
  `scripts/check-release-authority-readiness.mjs:62-66` keeps requiring that;
- satisfy or move RELEASE-AUTH-AC-012 (ADR:999-1011), or any owner act listed at
  ADR:10-37, BR-22..BR-24 or OWNER-RELEASE-001 §§6-8;
- make any practice output evidence for production: the practice stack stays
  evidence only (ADR:85-86, BR-16 at ADR:1100), and P-5 says so again;
- decide the production baseline's contents, its `STAGED → ENABLED` receipt, or
  the legacy-account precondition (ADR:667-670), all of which stay the owner's.

## What stays open after acceptance

- The code: the pre-principal resolver, the P-4 refusals and their mutation
  proofs, a distinct authentication value for the class (the boundary's enum is
  `'PUBLIC' | 'USER' | 'MACHINE' | 'PROVIDER'`,
  `release-authority-execution-boundary.helper.ts:23`), and the canonical backend
  run. None is written.
- The status reclassification (Q2-S1) and the response change (Q2-C1): catalogue,
  DTO, OpenAPI, generated client and portal changes, each with its gates.
- The invited administrator's leaf school (practice run finding 2): status and
  every school-scoped read stay refused for a grant-only administrator, so such a
  user can sign in but not use the portal.
- The registered code for build-absent routes (practice run finding 3): they
  answer `404 NOT_FOUND`, not `RELEASE.OPERATION.DISABLED`.
- Recovery request and complete, setup complete and invitation preview and
  accept: no catalogue entries, so invited staff still cannot set a password in
  production mode.
- `/auth/web-session/sessions/:ref/revoke` (row 9): no entry; under P-3 it is a
  stage-two operation, not yet designed.
- The version check's identity, if the owner leaves it out of P-1 for now.
- The practice generator change (another lane) and its labelled `ENABLED`
  stand-in; OPEN-8 (which grant identifies the owner's operator session) is
  unchanged.
- The production baseline itself: its manifest, the owner's `STAGED → ENABLED`
  receipt, the D10-9 legacy-account precondition and the production boot
  installation (AC-012).
- Whether D10-9's owner-decision text is amended separately when P-6 (C-B) is
  accepted, or whether accepting the ADR edit is enough. That is the owner's call.
- The per-identifier and per-address budgets (ADR:729) for recovery and
  invitation, which exist for login only today
  (`bff-web-session.controller.ts:76-81`).
