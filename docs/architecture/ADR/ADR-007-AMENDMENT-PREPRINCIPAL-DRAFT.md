# ADR-007 Amendment PP — DRAFT, version 2: the execution identity of a pre-principal ceremony in production mode

- **DRAFT, version 2. Unsigned. Not accepted. Changes nothing until the owner accepts it.**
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
- **Version 1:** commit `6641b31e35`. It was reviewed independently in
  `docs/evidence/adr007-preprincipal-draft-review-20261128.md` (cited below as
  "review §n"). Version 2 acts on every finding of that review; the row-by-row
  record is `docs/evidence/adr007-preprincipal-amendment-draft-v2-changes-20261128.md`.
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
not deployed bytes. Nothing in this draft was executed against a live system.

## What changed from version 1 (summary)

- Q2 is rebuilt. Version 1 recommended moving status to stage two and stripping
  every principal field from login and refresh. The review showed that this
  blocks sign-out and refresh after a reload for anyone who fails stage two, and
  removes the user id the portal's session guards compare. Version 2 recommends an
  opaque subject reference and a CSRF source that does not need stage two.
- The conflict recommendation changes from C-B (drop containment) to C-A (keep
  containment, exempt exactly the `PRE_PRINCIPAL` ids). C-B made the catalogue's
  status→login dependency unadmittable.
- Q4 no longer recommends a practice stand-in for `ENABLED` (P-5 withdrawn). It
  presents "no practice `ENABLED` baseline" and "an owner-signed baseline labelled
  `staging rehearsal`, with AC-012's `ENABLED` clause explicitly scoped".
- Quotation errors are fixed, most importantly OD:1110.
- Two questions only the owner can answer are added (section O), the missing
  operations (MFA, recovery, setup, invitation, revoke-all) are named or
  explicitly deferred (section M), and a numbered "Decisions for the owner" list
  closes the draft.

## 0. What is already decided, and the rule that runs through every answer

The ADR already fixes the shape of a pre-principal identity. These sentences are
not reopened here:

- ADR:723-725: "`PRE_PRINCIPAL` is a first-class authentication class inside
  `PUBLICATION` scope for exactly recovery request and complete, setup complete,
  invitation preview and accept, plus sign-in, refresh, revoke and version check
  (J-C11, D10-9)."
- ADR:725-728: "No caller-supplied tenant, school, grant or account identifier
  selects anything in it: the tenant or grant effect derives only from the
  server-held single-use token, a keyed hash bound to email, tenant, school and
  grant."
- ADR:728-730: "Its responses are opaque, per-identifier plus coarse per-address
  budgets apply, and it offers no list or search (J-C11)."
- ADR:730-732: "An operation outside that closed list is not `PRE_PRINCIPAL`, and
  a `PRE_PRINCIPAL` operation that accepts a caller-supplied scope identifier
  fails admission."
- ADR:655-658: the second tier selects "the one compatible cohort-free `ENABLED`
  manifest, which may only be the `PUBLICATION` baseline", and ADR:664-665:
  "Public/pre-auth traffic is served by that cohort-free `ENABLED` `PUBLICATION`
  baseline".
- ADR:697-699: "Stage one admits only `PUBLICATION` scope until stage two
  exists."
- ADR:670-675: "the baseline reads no tenant data, answers no enumeration
  question because its responses are opaque, is rate-limited, and carries its
  declared effect and idempotency contract", and the refused set is "exactly
  username lookup, passkey flows, contact or lead capture and any `TENANT` or
  `SCHOOL` operation (D10-9)".
- OD:1108 (D10-9): "a cohort-free ENABLED publication baseline per environment
  before any cohort is STAGED". The last four words are the boot-order
  requirement; section 1.5 says where it is (not) enforced.
- OD:1119 and OD:2357 (J-C11) say the class is "admitted in the cohort-free
  baseline".

The deny-by-default rule every option below must keep (stated once, then
assumed):

- R-1 A pre-principal identity serves only the named ceremony operations.
- R-2 It never carries, and its resolver never reads from the request, a tenant,
  school, principal, grant or account identifier, or a surface/channel pair.
- R-3 It is never reachable for an operation whose class in the catalogue
  computed from the build is not the pre-principal one.
- R-4 (new in version 2, review §5.3) The credential identifier a ceremony
  consumes (an email, a password, a single-use token, a presented BFF handle)
  selects only the authentication subject. It never selects a scope, profile,
  cohort or grant. Without this sentence ADR:725-726 ("No caller-supplied ...
  account identifier selects anything in it") would forbid sign-in itself:
  login selects the account by the caller's email
  (`backend/src/auth/bff-session-lifecycle.helper.ts:113-114`, `loginIdentity(email)`),
  and `setup/complete` takes a caller-supplied `contact_email`
  (`backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts:121-125`).

R-3 needs one fact the gap-1 record did not state. The catalogue's
`scope_kind: 'PRE_PRINCIPAL'` value is wider than the ADR's class. Nine entries
carry it (`backend/src/release-catalogue/release-catalogue.entries.ts` lines 360,
387, 415, 443, 471, 499, 525, 552, 583): the two health probes, the version
check, `public.lead.contact_submit` (`:436-443`, `operation_class: 'PUBLIC'`),
the four BFF session entries, and `auth.oauth.provider_callback` (`:573-583`).
Lead capture is on the ADR's refused list (ADR:674-675). So the catalogue value
`PRE_PRINCIPAL` means "runs without a principal". It does not mean "is in the
`PRE_PRINCIPAL` class", and no answer below treats it as if it did. P-1
records this.

## O. Questions only the owner can answer

These are interpretations of signed text. This draft does not pick a reading.
Each later section says which of its options depends on which reading.

### O-1. What does "reads no tenant data" (ADR:670-671) mean for a sign-in that binds a session to the principal's tenant?

The facts. Login reads the principal's `tenant_id` and binds the new session to
it (`backend/src/auth/bff-session-lifecycle.helper.ts:121-133`; the session scope
is `'identity'` when `tenant_id` is null and `'tenant'` otherwise, `:132`).
Refresh compares that binding (`:169-173`), and so does every authentication of
the handle (`backend/src/auth/bff-session-authenticator.ts:20-27`). Recovery and
setup completion land their effect on a tenant grant derived from the token
(ADR:727-728; OD:2355). Invitation preview returns a role label, a school name
and a masked email (`backend/src/onboarding/dto/invitation-preview-body.dto.ts`,
`Feature96InvitationPreviewResponseDto`: `role`, `school_name`, `masked_email`).
No response option settles this, because ADR:671 constrains what the baseline
reads, not only what it returns (review §2.2, §4.4).

- **Reading O-1a. "Reads" excludes the presenting subject's own binding.** A
  ceremony may read the authenticated subject's own tenant binding (or the
  token's bound tenant and grant) in order to bind a session or land the token's
  effect, and may read nothing else that a tenant owns. Follows: sign-in,
  refresh, recovery and setup completion can be served by the baseline as the
  code works today; responses must still be opaque (Q2-C3 below satisfies that);
  invitation preview's school name and role are still a question for O-1a,
  because they are tenant-owned data returned, not a binding.
- **Reading O-1b. "Tenant data" means tenant-owned business records**
  (students, fees, school content), not identity or authorization bindings.
  Follows: as O-1a for sign-in; additionally a response could carry the
  subject's own tenant id and role without breaching ADR:671 (it would still
  strain "Its responses are opaque", ADR:728-729); invitation preview's school
  name is borderline and would need its own ruling.
- **Reading O-1c. Literal: no baseline operation reads any tenant-keyed value.**
  Follows: today's login cannot be in the baseline, because it reads and binds
  `tenant_id`. Sign-in would have to create an identity-scope session and bind
  the tenant only at stage two, which is a session redesign this draft does not
  cost. It also sits badly with ADR:727-728, which expects a tenant or grant
  effect to derive from the token inside the class. If the owner picks O-1c, the
  D10-9 "Reverses if" clause (OD:1112: LB-05 "cannot produce a PUBLICATION set
  free of tenant data") may be engaged, which points to A6.

### O-2. Does AC-012's "no manifest reaches `ENABLED`" clause cover practice and staging targets?

The facts. ADR:999-1001: "no manifest reaches `ENABLED`, no key is treated as
trusted and no production claim is made until all owner decisions at the top of
this ADR have immutable decision receipts." The clause has no environment
qualifier. TRUST-R2 scoped only the key-trust clause:
`ADR007_TRUST_R2_RECEIPT.md:35-36`, "IP-3: the AC-012 rule that no key is
treated as trusted refers to production boot policies only. Staging evidence
never satisfies AC-012." The owner acts at ADR:15-18 ("the actual root and
online key custody ceremonies, the exact staged deployment selectors/cohort, each
live activation approval, and the first-production-exposure receipt") have no
receipts yet.

- **Reading O-2a. The clause covers every environment.** Follows: no manifest
  may reach `ENABLED` anywhere, practice included, until those receipts exist.
  Only Q4-C below is available; production-mode sign-in is proven before launch
  only by tests against fixtures.
- **Reading O-2b. The clause covers production (and pilot) targets only, as
  IP-3 did for keys.** Follows: an owner may sign a per-transition receipt for a
  practice or staging-rehearsal baseline `STAGED → ENABLED` (Q4-B). RC-7
  (ADR:601-602) still requires one receipt per transition. Adopting this reading
  is itself an owner act of the IP-3 kind and should be recorded as such; it
  narrows a sentence that is unscoped today (see the "This weakens:" line in
  Q4-B).

### O-3. Does "refresh" or "sign-in" in the closed list (ADR:725) cover the safe read that re-issues the CSRF value of the presenting handle?

Added because Q2 depends on it (review §4.1 row 12, §5.1). After a page reload
the portal has no CSRF value; it re-reads it from `GET /auth/web-session/status`
(`apps/portal/src/lib/web-session/csrf-proof.ts:7`). Refresh and logout are
`POST` handle-mode routes and require that value
(`backend/src/auth/bff-http-policy.helper.ts:117-133`), so they cannot bootstrap
it.

- **Reading O-3a. Yes:** proving the presented handle and re-deriving its CSRF
  value, with no rotation and no principal data, is part of the refresh
  ceremony. Follows: Q2-S3 below weakens no sentence.
- **Reading O-3b. No:** it is a separate operation. Follows: Q2-S3 widens the
  closed list ("This weakens:" ADR:730-731), and the non-weakening alternative is
  Q2-S1, which leaves anyone who fails stage two unable to sign out or refresh
  after a reload.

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
- OD:1108 (D10-9): "a cohort-free ENABLED publication baseline per environment
  before any cohort is STAGED".
- The string `publication_id` does not occur in ADR-007 (count 0, evidence note
  section 2). It exists only in code:
  `backend/src/release-authority/release-authority.types.ts:113`,
  `{ kind: 'PUBLICATION'; publication_id: string }`.

Settled: there is one baseline per environment; no request value and no host or
channel selector may pick it. Not settled: what the scope's one parameter is, and
(added in version 2) which surface/channel pair the identity carries.

The code needs one `publication_id` value, because selection keeps only a profile
whose `scope` and `surface_channel` are canonically equal to the identity's
(`release-authority-execution-boundary.helper.ts:157-161`), admission requires
the profile scope to equal the reviewed contract's
(`profile-evidence-admission.helper.ts:167-168`, `TAGGED_SCOPE_MISMATCH`) and the
pair to equal the contract's (`:169-172`, `SURFACE_CHANNEL_MISMATCH`), and an
empty `publication_id` is refused (`release-authority-execution-boundary.helper.ts:126-130`).

Selection already filters every candidate by the observed deployment target
before it looks at scope: `profile-selector.helper.ts:64-68` keeps only
`m.target_key === context.target_key`, and that key is
`deploymentTargetKey(target)` of the booted target
(`release-authority-decision.helper.ts:57-61`; the format is
`self-hosted:<instance_id>:<environment>` or `vercel:<project_id>:<environment>`,
`release-authority.types.ts:224-228`). A missing target already denies with
`DEPLOYMENT_IDENTITY_UNKNOWN` (`release-authority-decision.helper.ts:57-58`). The
database allows at most one serving baseline per `target_key`
(`supabase/migrations/20261118140000_release_authority_control_plane.sql:229-231`).

### 1.2 Options for `publication_id`

**Q1-A. `publication_id` is the canonical deployment-target key of the observed target.**

- Code: the pre-principal resolver returns
  `{ kind: 'PUBLICATION', publication_id: deploymentTargetKey(boot.target) }`,
  reading `boot.target` from the installed boot source, never from the request.
  The profile admission contract for the baseline names the same value. No
  schema change: the boot policy already binds `deployment_targets`, and the
  boot-installation receipt already carries `target_key` (ADR:1064, BR-11 ADR:1095).
- Could admit that is not admitted today: nothing. It names a value the boot path
  already proves (review §2.2 confirms).
- Fails closed: no target, no identity (`DEPLOYMENT_IDENTITY_UNKNOWN`); a baseline
  signed for another target has a different `publication_id` and a different
  `target_key`, so it fails both the target filter and the scope equality
  (`NO_MATCH`, `profile-selector.helper.ts:94`).
- If the input is wrong or missing: the attacker cannot supply it. A
  boot-installation receipt for another target is refused (BR-11,
  `backend/src/release-authority/boot-installation-receipt.helper.ts:145`,
  `BOOT_RECEIPT_WRONG_TARGET`). The worst case is denial of sign-in. One operator
  case to know: re-creating the Vercel project changes `project_id` and so the
  target key; the baseline then stops matching until a new one is admitted
  (review §6). Denial only.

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

### 1.3 The identity's surface/channel pair (new in version 2, review §5.2-5.3)

A `PRE_PRINCIPAL` identity must also carry a `surface_channel` pair, because
selection and admission both compare it (section 1.1). The USER resolver derives
the pair from the credential channel
(`release-authority-execution-registry.helper.ts:105-107`), and for login there is
no channel (Q3). If an implementer derived the pair from presented material (a
cookie or Origin present, or request shape), that would be the request-shape
derivation Q3-B rejects. The only installed pair is
`BFF_SESSION → { surface: 'PORTAL', channel: 'web-production' }`, with
`BEARER: null` (`release-authority-execution-registry.helper.ts:59-64`).

The draft therefore fixes the pair per operation id in P-1: every portal BFF
ceremony carries `{ surface: 'PORTAL', channel: 'web-production' }`, a compiled
constant, never derived from a request, a presented credential or a header.

Why the version check cannot join yet: `meta.version_policy.check` is a native
client concern (`operation_class: 'PUBLIC'`, `release-catalogue.entries.ts:409`).
A native caller has no installed pair (`BEARER: null`), and the database allows
one serving baseline per `target_key` (migration `:229-231`). So a native version
check either borrows the PORTAL label, which would be false, or can never match
the target's one baseline. Which way is undecided design. Version 2 leaves the
version check out of P-1's served list; it stays named in ADR:725 and is not
removed from the class.

### 1.4 Recommendation

Q1-A, with the pair fixed per operation id as in 1.3. It adds no new input, no
new owner act and no new trust in an owner-typed value, and it binds the baseline
to the target twice (target filter and scope equality) using a value the boot
receipt already proves. It lets a real user sign in as soon as the baseline
exists. It reads "per environment" (OD:1108) as "per deployment target", which
equals D10-9 when an environment has one target; where an environment has more
than one target, each target has its own baseline and its own owner receipt. The
database already enforces one serving baseline per `target_key`, not per
environment (migration `:229-231`).

### 1.5 Boot ordering (new in version 2, review §5.4; stated so nobody "fixes" it)

- No circularity through sign-in: the control plane that admits and enables the
  baseline authenticates with a provider Bearer through `SupabaseGuard`
  (`backend/src/release-authority/release-authority-control.controller.ts:56-60`),
  not through the BFF login the baseline serves.
- A cohort-free `STAGED` baseline is never selectable at stage two: the staged
  tier requires `cohort !== null` (`profile-selector.helper.ts:69-71`) and the
  baseline tier requires `ENABLED` (`:88-90`). The stage-one ingress still admits
  it (`release-authority-decision.helper.ts:78`). So during the baseline's
  `STAGED` window login passes ingress and is denied `NO_MATCH` at stage two.
  That is the intended "the staged step observed nothing" (OD:1108).
- "Before any cohort is STAGED" (OD:1108) is enforced nowhere today: no admission
  or transition check refers to a baseline's existence. The only baseline-related
  transition check is that a cohort manifest cannot become `ENABLED` or
  `SUSPENDED` (`release-authority-transition.helper.ts:80-81`,
  `COHORT_CANNOT_BE_BASELINE`). Under C-A (section C) the containment check
  enforces it.

### 1.6 Paste-ready text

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
  never matches, and an empty or absent value denies. Where one environment has
  more than one deployment target, each target has its own baseline;
```

## Q2. Status, logout, and what a ceremony response may carry

Version 1 recommended Q2-S1 + Q2-R1 + Q2-C1. The review found that combination
unsound (review verdicts, §4). Version 2 rebuilds the options around four facts
from source, each checked for this version.

### 2.1 Facts

- F-1 Status is a post-authentication read today. Its handler runs behind
  `SupabaseGuard` (`backend/src/auth/bff-web-session.controller.ts:101`) as a
  `BffRoute('principal')` (`:102`) and throws `UnauthorizedException` without a
  validated BFF principal (`:109`). Login, refresh and logout are `@Public()`
  (`:73`, `:117`, `:135`); refresh and logout are `BffRoute('handle')` (`:118`,
  `:136`).
- F-2 Status declares a catalogue dependency on login:
  `auth.bff.web_session_status` has `dependencies: ['auth.bff.web_session_login']`
  (`release-catalogue.entries.ts:500`); refresh (`:526`) and logout (`:553`) have
  the same edge. Admission requires every dependency of an enabled operation to
  be enabled in the same manifest
  (`profile-dependency-admission.helper.ts:59-61`,
  `CATALOGUE_DEPENDENCY_NOT_ADMITTED:<op>-><dep>`), and runtime checks the same
  (`release-authority-execution-boundary.helper.ts:180-185`).
- F-3 After a page reload the portal has no CSRF value until it calls status.
  `apps/portal/src/lib/web-session/csrf-proof.ts:7`: "a page reload re-reads it
  from `GET /auth/web-session/status`". The value is derived from the handle
  (`bff-web-session.controller.ts:112`, `runtime.policy.csrfToken(handle)`). Every
  non-`GET` handle-mode request, including refresh and logout, must present it
  (`backend/src/auth/bff-http-policy.helper.ts:117-133`). So if status is behind
  stage two, anyone who fails stage two cannot sign out or refresh after a
  reload. That includes out-of-cohort accounts, legacy accounts, and the invited
  grant-only administrator of practice run finding 2. On a shared device the
  session stays live until idle expiry (review §4.2, §6).
- F-4 The portal's guards against another user's sign-in and against a replay
  compare the user id in the login and refresh responses:
  `apps/portal/src/lib/web-session/bff-session-client.ts:75`
  (`prior !== principal.userId` purges the prior principal's state) and
  `apps/portal/src/lib/web-session/sign-in-flight.ts:67` (a refresh shared with an
  in-flight sign-in returns `refreshed` only if `result.principal.userId === holderId`).
  The review lists ten more places that read the principal (review §4.1 rows
  1-12). Login, refresh and status all return `BffSessionStatusDto`
  (`bff-web-session.controller.ts:85`, `:104`, `:121`), whose principal summary
  carries `tenantId` and `role` (`backend/src/auth/bff-web-session.response.ts:30-32`).

### 2.2 Options for status

**Q2-S1. Status is not `PRE_PRINCIPAL`; it is a stage-two self-session read, and nothing else supplies the CSRF value.**

- Code: the status entry changes class to an authenticated self-session class,
  with a USER identity under the principal's durable `TENANT`/`SCHOOL` scope,
  channel `BFF_SESSION`, listed in the cohort manifest. The dependency in F-2
  must then be satisfiable in the cohort manifest, which needs C-A (section C),
  or the edge must be removed from the catalogue.
- Could admit: nothing new for confidentiality.
- Costs availability (F-3): anyone who fails stage two cannot sign out or refresh
  after a reload. Version 1 rejected Q2-R2 for exactly this outcome.
- Correction from version 1: v1 said a legacy account that signs in and then
  gets a stage-two 503 "is the state D10-9 already accepts". It is not. D10-9
  calls it "an unplanned state with a known-compromised credential in active use
  for authentication, hence the precondition" (OD:1110), and prevents it only by
  the legacy-account precondition (OD:1108 last sentence, ADR:667-670). Nothing
  enforces that precondition mechanically today; only the owner's receipt census
  (ADR:590) stands for it (review §6).
- Fails closed: no principal, no channel, no leaf school or no cohort match each
  deny at stage two.

**Q2-S2. Status, unchanged, joins the closed list as part of "sign-in".**

- Code: smallest; status gets the same `PUBLICATION` identity as login.
- Could admit: a principal-bearing read served by the public baseline to every
  account in the deployment, including legacy accounts outside any cohort.
- This weakens: ADR:730-731 ("An operation outside that closed list is not
  `PRE_PRINCIPAL`") by widening the closed list; ADR:728-729 ("Its responses are
  opaque") because status returns `tenantId` and `role`; and ADR:671 ("reads no
  tenant data") under readings O-1a and O-1c.
- Fails closed: the handler still refuses without a validated principal (`:109`).

**Q2-S3. Split status: a `PRE_PRINCIPAL` handle-mode read returns only the CSRF value and the opaque subject reference of Q2-C3; the principal summary is a separate stage-two read.**

- Code: two catalogue entries replace today's one. (a) The `PRE_PRINCIPAL` read:
  `GET`, `BffRoute('handle')`, authenticates the presented handle exactly as
  refresh does, returns `{ subjectRef, csrfToken }` and the outcome, rotates
  nothing, has no effect, depends on `auth.bff.web_session_login` (satisfied in
  the baseline). (b) The summary read: stage two, as in Q2-S1; its dependency on
  login is satisfied in the cohort manifest under C-A. Which of the two keeps the
  id `auth.bff.web_session_status` is a catalogue decision under the immutable-id
  rule (`release-catalogue.entries.ts:13-14`). Portal: the reload path reads its
  CSRF value from (a) instead of status
  (`apps/portal/src/lib/web-session/bff-session-client.ts:243-246`,
  `apps/portal/src/lib/bff/web-session/client.ts:86-92`).
- Could admit: a holder of a valid handle learns the CSRF value for that handle
  and an opaque reference to its own subject. Both are already returned by a
  successful login or refresh with that handle.
- Keeps: sign-out and refresh after a reload for everyone holding a valid handle,
  whether or not stage two passes.
- This weakens: under reading O-3b only, ADR:730-731, quoted in full: "An
  operation outside that closed list is not `PRE_PRINCIPAL`, and a
  `PRE_PRINCIPAL` operation that accepts a caller-supplied scope identifier fails
  admission." Under reading O-3a it weakens nothing. The non-weakening
  alternative under O-3b is Q2-S1, with its F-3 cost.
- Fails closed: no handle, a dead handle, a Bearer, or both credentials refuse
  (Q3, F-1); no principal data is returned on any path.

### 2.3 Options for "revoke"

**Q2-R1. "Revoke" means ending the presenting session only (`POST /auth/web-session/logout`). Revoking by reference and revoke-all are stage-two operations.**

- Code: logout keeps the `PUBLICATION` identity. Two routes are named as not
  `PRE_PRINCIPAL` so nobody reads "revoke" as covering them:
  `POST auth/web-session/sessions/:ref/revoke` (takes a caller-supplied session
  reference, ADR:725-726, ADR:731-732) and `POST auth/web-session/sessions/revoke-all`
  (takes no identifier but ends sessions other than the presenting one)
  (`backend/src/auth/web-native-credentials.controller.ts:54`, `:91`, `:114`).
  Neither has a catalogue entry today.
- Could admit: nothing new; logout reads only the cookie's handle
  (`bff-web-session.controller.ts:146`) and requires CSRF and Origin
  (`bff-http-policy.helper.ts:117-133`).
- Fails closed: no cookie or a dead handle changes nothing ("logout is terminal; a
  repeat finds no session and changes nothing", `release-catalogue.entries.ts:560-561`).
- Depends on Q2-S3 (or a CSRF source like it) to work after a reload for anyone
  who fails stage two (F-3).
- Out of scope, recorded: the portal's `BffSessionClient.revokeAll` posts to
  `/auth/web-session/revoke-all` (`bff-session-client.ts:225`, via
  `bff-session-http.ts:40`); the backend path is
  `/auth/web-session/sessions/revoke-all`. The client treats the 404 as
  `disabled` (`:264-267`). That is a dead portal path (review §5.1).

**Q2-R2. Logout is post-principal too.**

- Code: logout moves to stage two.
- Costs: a user whose session is valid at the provider but who fails stage two
  can no longer end their own session. On a shared device that leaves a live
  session behind. The safe action is the one denied. Not recommended.

### 2.4 Options for what a ceremony response may carry

**Q2-C1. A `PRE_PRINCIPAL` response carries no principal data at all: only the opaque cookie, the CSRF value and the outcome.**

- Costs (F-4, review §4.2): the portal parsers reject the body
  (`apps/portal/src/lib/bff/web-session/contract.ts:130-159`,
  `apps/portal/src/lib/web-session/bff-session-http.ts:65-75`); the
  different-principal purge and the replay guard have nothing to compare, so the
  client must either call status inside the sign-in critical path (a user who
  fails stage two then has a cookie but no client session) or lose both
  protections; the shared refresh must answer `reauth_required` for every refresh
  during a sign-in, which reintroduces the failure recorded at
  `sign-in-flight.ts:14-16`. Not recommended.

**Q2-C2. A `PRE_PRINCIPAL` response may carry the presenting principal's own session summary (today's `tenantId`, `role`, `userId`).**

- Code: none; today's responses stand.
- This weakens: ADR:728-729, quoted in full with its sentence: "Its responses are
  opaque, per-identifier plus coarse per-address budgets apply, and it offers no
  list or search (J-C11)." It also weakens ADR:671 ("the baseline reads no tenant
  data") under readings O-1a and O-1c, because the baseline would return the
  presenting account's tenant id and role to any account in the deployment, cohort
  or not. The non-weakening alternative is Q2-C3.
- If wrong: an attacker with a valid password learns that account's tenant id and
  role.

**Q2-C3. A `PRE_PRINCIPAL` response carries an opaque, per-deployment subject reference, the CSRF value and the outcome; no tenant, school, grant or role.**

- Rule (review §4.4): `subjectRef` is a keyed digest of the authenticated user id
  (HMAC under a server key, scoped to the portal origin the way
  `BffHttpPolicy.csrfToken` already is, `bff-http-policy.helper.ts:151-153`). It
  is returned only after the password or the handle has been verified, so it
  answers no enumeration question. It is stable across refresh. The stage-two
  summary read returns the same `subjectRef` beside the full summary.
- Code: wire change for login, refresh and the Q2-S3 read; both portal parsers;
  the portal guards in F-4 compare `subjectRef` instead of `userId`; the profile
  guard (`apps/portal/src/lib/web-session/bff-principal-data.ts:81-85`) compares
  the profile read against the stage-two summary, not the login response; OpenAPI
  regeneration and the generated client under their gates.
- Could admit: nothing about the account beyond "authenticated as the same
  subject as before".
- Weakens nothing in ADR:670-673 or ADR:728-729 (review §4.4). It does not answer
  O-1: login still reads and binds `tenant_id`.
- Consequence for enablement: under Q2-C3, today's login and refresh bodies do not
  conform, so the production baseline must not be enabled before this response
  change ships. That is a sequencing fact, not an owner act.

### 2.5 Recommendation

Q2-S3 + Q2-R1 + Q2-C3, together with C-A (section C) for the summary read's
dependency on login.

- Under reading O-3a this combination weakens no sentence: the closed list stays
  as written, every principal-bearing byte (tenant, role) is behind stage two, and
  the portal keeps its different-principal and replay guards (by `subjectRef`)
  and its sign-out and refresh after a reload.
- Under reading O-3b, Q2-S3 weakens ADR:730-731 (quoted in Q2-S3). The
  non-weakening alternative is Q2-S1 + Q2-R1 + Q2-C3, which keeps the text and
  accepts F-3: anyone who fails stage two cannot sign out or refresh after a
  reload.
- Cost either way: a portal/BFF wire change, two catalogue entries in place of
  status, and the portal guard changes listed in Q2-C3.

### 2.6 Paste-ready text

**P-3** — appended to the `PRE_PRINCIPAL` paragraph of §7, directly after
ADR:732 ("scope identifier fails admission.").

```
In that list, "revoke" means ending the presenting session only, with no
identifier from the request; revoking a session named by a reference and
revoking all of a subject's sessions are not `PRE_PRINCIPAL`. "Refresh"
includes the safe read that proves the presented handle and returns its CSRF
value without rotating it, so the CSRF value for an existing session is
obtainable without stage two. Reporting the current principal's session
summary, multi-factor verification and every other read or effect that needs
an authenticated principal are not `PRE_PRINCIPAL`; they are authenticated
operations evaluated at stage two under the principal's durable scope. A
`PRE_PRINCIPAL` response carries no tenant, school, grant or role data: only
an opaque handle, a CSRF value, an opaque per-deployment subject reference and
the outcome.
```

If the owner takes reading O-3b and Q2-S1 instead, delete the second sentence of
P-3 ("\"Refresh\" includes ... without stage two."); the rest stands. If the owner
takes Q2-C2 instead of Q2-C3, the last sentence reads: "A `PRE_PRINCIPAL` response
may carry the presenting principal's own session summary and nothing about any
other account." That variant carries the "This weakens:" line in Q2-C2.

## Q3. Which credential-channel term applies to a pre-principal operation?

### 3.1 What the ADR says

- ADR:554-556: "per enabled operation, the `credential_channel` set it serves
  (`BFF_SESSION` and/or `BEARER`), derived only after authentication, never from
  a header, query, claim or payload (A7(i))".
- ADR:571: admission refuses "an operation naming no credential channel".
- ADR:639-641: the selection context includes "the `credential_channel` in
  `{BFF_SESSION, BEARER}` that the authentication layer derives after
  authentication, never from a header, query, claim or payload (A7(i))".
- ADR:688-695: the stage-one conjunction, which runs "before authentication, for
  the publication context", has no channel term. The channel term is in stage two
  only: ADR:708 "AND the operation's declared credential channel matches the
  derived channel".
- ADR:715-716: "A term of the conjunction that neither stage evaluates is a code
  defect to fix, not a text gap (A3)."
- ADR:952-958 (AC-006), in full: "direct HTTP, same-origin BFF, native Bearer,
  sync, event, push, cron, queue, public/pre-auth, control-plane, reconciliation,
  provider callback and outbound-provider paths enforce their declared class and
  the per-operation `credential_channel` (A7(i)): a Bearer-authenticated request
  to an operation that names only `BFF_SESSION` is denied at stage two with the
  registered 503, and a request carrying both cookie and Bearer stays rejected as
  ambiguous (ADR-005)."

The code. Admission requires every enabled operation to name a non-empty channel
set (`backend/src/release-authority/profile-policy-admission.helper.ts:18-29`,
`:74-85`). At runtime the manifest's channel set is checked only for a USER
identity (`release-authority-execution-boundary.helper.ts:186-191`).
`deriveCredentialChannel` returns `null` when there is no principal
(`backend/src/auth/web-credentials/credential-channel.ts:17-22`). Separately, and
not keyed to the manifest, the global `CredentialChannelGuard` already refuses a
Bearer, or a Bearer plus a cookie, on an operation whose `@CredentialChannels`
metadata names only `BFF_SESSION`, before any handler
(`backend/src/common/guards/credential-channel.guard.ts:50-52`, `:73-89`); the BFF
controller carries that metadata (`bff-web-session.controller.ts:57`), and
`sessionHandle` denies cookie plus `Authorization`
(`backend/src/auth/bff-http-policy.helper.ts:104`). That refusal answers
`AUTH_CREDENTIAL_CHANNEL_NOT_ADMITTED` or `AUTH_CREDENTIAL_MIXED`
(`credential-channel.guard.ts:119-123`), not the registered 503 AC-006 names.

So: a pre-principal operation must name a channel, AC-006 says the channel is
enforced on pre-auth paths "at stage two", a pre-principal operation has no stage
two before its effect, and the refusal that exists is bound to a decorator, not to
the signed manifest's set.

### 3.2 Options

**Q3-A. The signed manifest's channel set names the credential the ceremony consumes or issues; enforcement refuses any other credential and never derives a channel before authentication.**

- Rule: for each `PRE_PRINCIPAL` operation the signed manifest's
  `credential_channels[op]` is exactly the channel of the credential it consumes
  or issues (`{BFF_SESSION}` for every portal BFF ceremony), and admission refuses
  a `PRE_PRINCIPAL` operation whose manifest set differs from the set compiled
  into the handler. The term is discharged in three parts: (i) before the handler,
  a request presenting a credential of an undeclared channel, or credentials of
  two channels, is refused; (ii) a ceremony that authenticates a presented
  credential (refresh, logout, the Q2-S3 read) accepts only a credential of its
  declared channel and changes nothing when that check fails; (iii) a ceremony
  that consumes none (sign-in, recovery start) passes the term only by (i). A
  header can only cause a refusal.
- Code: part (i) already exists in `CredentialChannelGuard` and
  `BffHttpPolicy.sessionHandle` (section 3.1). The new work is (a) the admission
  check binding the manifest's set to the compiled set, (b) making that refusal
  answer with the registered 503 for `PRE_PRINCIPAL` operations, and (c) tests
  that send a Bearer to each BFF ceremony and expect refusal with no effect, and
  send refresh/logout without a valid handle and expect no effect.
- Could admit: nothing; it only adds refusals.
- Where AC-006's denial happens: AC-006 says "denied at stage two with the
  registered 503" (ADR:956-957). For a `PRE_PRINCIPAL` operation P-4 places the
  same denial, with the same registered 503, before the handler, because there is
  no stage two before the effect. That is stricter (earlier) than the letter, but
  it is a different place from the one the sentence names, so it is listed for the
  owner in "Decisions for the owner".

**Q3-B. Derive a "transport channel" for pre-auth requests from the BFF intake (same-origin, CSRF, fetch metadata) and match it.**

- Code: a second derivation before authentication.
- This weakens: ADR:554-556 ("derived only after authentication, never from a
  header, query, claim or payload") and ADR:639-641 ("that the authentication
  layer derives after authentication, never from a header, query, claim or
  payload"), because the channel would then come from request properties before
  any credential is authenticated.
- If wrong: request-shape properties a caller controls would decide a channel.

**Q3-C. `PRE_PRINCIPAL` operations are exempt from the channel term.**

- Code: none at runtime; admission would accept an empty set or a sentinel.
- This weakens: ADR:571 ("an operation naming no credential channel" fails
  admission) and AC-006 (ADR:952-958) for public/pre-auth paths.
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
channel term is discharged without deriving one: the signed manifest's
`credential_channels[op]` for the operation is exactly the channel of the
credential it consumes or issues (`BFF_SESSION` for every portal BFF ceremony),
and admission refuses a `PRE_PRINCIPAL` operation whose manifest set differs
from the set compiled into the handler. Before the handler, a request presenting
a credential of an undeclared channel, or credentials of two channels, is
refused; a ceremony that authenticates a presented credential accepts only one
of its declared channel and changes nothing when that check fails. This refusal
is the AC-006 denial for operations that have no stage two before their effect;
it answers with the registered 503. A header may only cause such a refusal. It
never establishes a channel, a principal or authority.
```

## Q4. How production-mode sign-in is exercised before launch

Version 1 recommended Q4-A (a practice stand-in for the owner receipt, P-5). The
review found it unsound: its "This weakens:" line named one sentence where four
are affected, and one operator mistake could give real self-hosted data an
unsigned sign-in baseline (review §1 item 4, §6). Version 2 withdraws P-5 as a
recommendation and keeps Q4-A below only as a rejected option with its full
weakening list.

### 4.1 What the ADR says

- ADR:582-583: "A written owner receipt is required before every transition to
  `ENABLED` in any environment".
- ADR:587 and ADR:594: the receipt names "the environment and deployment target"
  and carries "the `staging rehearsal` or `production` label".
- ADR:600-602: "agents may draft the receipt, never sign it. Each
  `STAGED → ENABLED` still needs its own receipt; there is no standing activation
  permission (RC-7)."
- ADR:999-1001 (AC-012) and ADR:1008-1009: see O-2; and "an enablement attempted
  without its own receipt is refused by the transition compare-and-swap".
- ADR:64-65: "Only local implementation with disposable test keys is
  authorized." ADR:85-86: "No staging policy, test key or local evidence
  satisfies RELEASE-AUTH-AC-012." BR-16 (ADR:1100): "Staging bytes, test keys,
  local evidence and this document never satisfy any step."
- ADR:1010-1011: "A manifest in `ENABLED` state alone, or any staging run, is not
  evidence that this criterion holds."
- The practice stack runs the production-format loader with throwaway keys
  (practice run `:1-6`), fenced by
  `backend/src/release-authority/practice-release-stack.helper.ts:68-80`: the
  marker must be exact, the runtime must not be on Vercel and the observed target
  must be a practice target (`:70`, `:75-76`), and a marked runtime refuses every
  non-practice policy (`:77-78`). The practice target's environment comes from
  the practice env file (`deploy/selfhost/docker-compose.practice-release.yml:35`),
  and the overlay is used on the same base compose file a real self-hosted
  installation uses, with a stack env file the operator names (`:12-14`).
- The practice generator emits one `SCHOOL`-scoped `STAGED` cohort profile and no
  `PUBLICATION` baseline (`deploy/selfhost/practice/gen-practice-release-root.mjs:309`).
  The database checks only that a receipt digest is present on a widening edge
  (`supabase/migrations/20261118140000_release_authority_control_plane.sql:130-133`).

### 4.2 Options

**Q4-C. No practice `ENABLED` baseline at all; pre-principal sign-in is proven before launch only by backend tests against fixtures.**

- Code: unit and integration tests of the resolver, selection and boundary with
  fixture manifests in `ENABLED` state, plus the mutation proofs in "What stays
  open".
- Weakens: nothing. Holds under both readings of O-2.
- Costs: no owner act.
- Leaves unproven before launch: the deployed boot-to-sign-in path in production
  mode (boot source → target key → baseline selection → login through the real
  BFF intake and cookie), i.e. proof 4 of the gap-1 task. Its first end-to-end run
  is on the first real target, after the owner's production receipt.
- Interaction with C-A: if the containment check (section C, step 2) requires an
  admitted baseline before a cohort is admitted, the practice generator must emit
  an admitted baseline that stays `STAGED` (never `ENABLED`) for its cohort to be
  admitted. A `STAGED` baseline is never served (section 1.5), so this does not
  change Q4-C's cost. That generator change is another lane.

**Q4-B. The owner signs a real per-transition receipt for a practice baseline's `STAGED → ENABLED`, labelled `staging rehearsal`, and AC-012's `ENABLED` clause is explicitly scoped to production and pilot targets.**

- Needs reading O-2b first. Under O-2a this option is unavailable.
- Code: the generator emits a `PUBLICATION` baseline (scope per P-2); no backend
  change.
- The receipt uses the fields the ADR already defines: environment and deployment
  target (ADR:587) and the `staging rehearsal` label (ADR:594). That answers
  "a later reader could mistake it for production evidence" with ADR text, not a
  new rule. It weakens nothing in ADR:582-602.
- This weakens: ADR:999-1001, quoted in full: "no manifest reaches `ENABLED`, no
  key is treated as trusted and no production claim is made until all owner
  decisions at the top of this ADR have immutable decision receipts." Scoping its
  `ENABLED` clause to production and pilot targets narrows a sentence that is
  unscoped today, the same way IP-3 narrowed its key clause
  (`ADR007_TRUST_R2_RECEIPT.md:35-36`). The non-weakening alternative is Q4-C.
- Costs: one owner-signed commit per practice stack per transition (RC-7,
  ADR:601-602; one receipt cannot be reused across stacks, review §3.2).
- Leaves unproven before launch: anything specific to the real target (its
  Vercel project, its real accounts, the legacy-account precondition, the
  production receipt checks at ADR:595-599). It does prove the deployed
  boot-to-sign-in path on practice material.
- Operator risk that remains: the owner's receipt is per transition and names
  the target, so a practice receipt cannot enable a different target's store
  without a second owner act.

**Q4-B scoping sentence (paste-ready, only if the owner takes O-2b and Q4-B).**
**P-5** — a new sentence appended to AC-012, directly after ADR:1001 ("immutable
decision receipts."):

```
The rule that no manifest reaches `ENABLED` refers to production and pilot
deployment targets. On any other target a `STAGED → ENABLED` transition still
needs its own owner-signed receipt labelled `staging rehearsal` that names that
environment and deployment target (RC-7), and nothing it produces satisfies this
criterion.
```

**Q4-A (rejected, kept for the record). On a practice target only, a labelled stand-in replaces the owner receipt for the baseline's `STAGED → ENABLED`.**

- This weakens: ADR:582-583 ("A written owner receipt is required before every
  transition to `ENABLED` in any environment"); ADR:601-602 ("there is no standing
  activation permission (RC-7)"), because the stand-in rule is a standing rule for
  every future practice target; ADR:999-1001 (AC-012's unscoped `ENABLED` clause,
  quoted under Q4-B); and ADR:1008-1009 ("an enablement attempted without its own
  receipt is refused by the transition compare-and-swap").
- Operator risk: an operator who follows the practice runbook with a real
  self-hosted installation's stack env file gets a production-mode backend over
  real accounts and data (`docker-compose.practice-release.yml:12-14`, `:35`;
  the marker check at `practice-release-stack.helper.ts:70-76` checks only "not
  Vercel" and the target name). Applying generated stand-in rows to that store
  would give it an `ENABLED` sign-in baseline no owner signed; the database checks
  only that a receipt digest is present (migration `:130-133`). This is reasoning
  from source (review §6); it was not run.

### 4.3 Recommendation

Q4-C. It weakens nothing under either reading of O-2 and costs no owner act; what
it leaves unproven is stated above. Q4-B is the option if the owner wants the
deployed path exercised before launch and accepts O-2b, its "This weakens:" line
and one owner act per run. Q4-A is not recommended.

## C. D10-9 containment versus `OPERATION_SCOPE_MISMATCH`

### C.1 The two sides

- OD:1108 (D10-9): "The cohort manifest also lists those operations (manifests
  are complete, never merged) and admission checks that the cohort set contains
  the baseline's PUBLICATION set."
- ADR:661-664: "A staged profile replaces the enabled baseline for its cohort;
  operation sets are never merged, and admission checks that a cohort manifest's
  enabled set contains the publication baseline's `PUBLICATION` set (D10-9)."
- Code: `backend/src/release-authority/profile-evidence-admission.helper.ts:173-175`
  refuses every enabled operation whose reviewed scope kind differs from the
  profile's (`OPERATION_SCOPE_MISMATCH:<op>`). A `SCHOOL` cohort manifest that
  lists sign-in is therefore refused; the practice run wrote such rows by SQL
  stand-in instead (gap-1 record `:162-166`).

### C.2 State today, stated plainly

D10-9 containment is not implemented in code today. No admission or transition
check compares a cohort manifest's enabled set with a baseline's. The only
non-spec release-authority source that mentions a baseline outside the selector
is the transition refusal `COHORT_CANNOT_BE_BASELINE`
(`release-authority-transition.helper.ts:80-81`, re-exported at
`release-authority-control.transport.helper.ts:36`), which stops a cohort manifest
becoming `ENABLED`; it compares no sets. So the code enforces the opposite of the
ADR (`OPERATION_SCOPE_MISMATCH`) and never checks containment. That is a code
defect under either option below (the code does not conform to ADR:663-664;
compare ADR:715-716 for the same rule about the conjunction).

### C.3 What containment does and does not protect

- No request is protected by containment alone (review §2.1, which tried five
  constructions). A `PRE_PRINCIPAL` identity is `PUBLICATION`-scoped (ADR:723),
  so selection keeps only manifests whose `scope` and `surface_channel` equal its
  own (`release-authority-execution-boundary.helper.ts:157-161`); a `SCHOOL`
  cohort manifest never passes, so the cohort's copy is never served at stage two.
- Correction from version 1: v1 called the cohort's copy "a list nobody reads".
  Two readers exist. The pre-authentication ingress admits an operation listed in
  any trusted `STAGED` or `ENABLED` manifest of the target
  (`release-authority-decision.helper.ts:74-84`, in particular `:78` and `:81`);
  with containment, a `STAGED` cohort listing login lets login pass ingress even
  when the baseline is `SUSPENDED`, and stage two then denies it. And dependency
  closure is checked against the same manifest, at admission
  (`profile-dependency-admission.helper.ts:59-61`) and at runtime
  (`release-authority-execution-boundary.helper.ts:180-185`).
- What containment is needed for: F-2. Status (and any stage-two self-session
  read) depends on `auth.bff.web_session_login` (`release-catalogue.entries.ts:500`).
  Once status is a stage-two operation in the `SCHOOL` cohort manifest (Q2-S1 or
  Q2-S3(b)), login must be enabled in that same manifest, or the manifest fails
  `CATALOGUE_DEPENDENCY_NOT_ADMITTED:auth.bff.web_session_status->auth.bff.web_session_login`.
  Containment is what lets login be listed there.

### C.4 Options

**C-A. Keep containment; exempt exactly the `PRE_PRINCIPAL` ids from `OPERATION_SCOPE_MISMATCH`, and implement the containment check.** (Version 2 form, review §3.1.)

- Code, four pieces:
  1. `OPERATION_SCOPE_MISMATCH` keeps refusing every mismatch, with one exception:
     in a `TENANT` or `SCHOOL` manifest, an operation whose reviewed scope kind is
     `PUBLICATION` and whose id is in the P-1 literal list. The list is a compiled
     constant, so admission depends on no other manifest for this step.
  2. Containment at cohort admission: the cohort's enabled set must contain the
     enabled set of the target's currently admitted cohort-free baseline; with no
     admitted baseline the cohort is refused (`BASELINE_NOT_CONTAINED`). This also
     enforces OD:1108's "before any cohort is STAGED".
  3. A runtime invariant with a mutation test: a `PRE_PRINCIPAL` identity never
     selects a manifest whose scope is not `PUBLICATION`
     (already true by `release-authority-execution-boundary.helper.ts:157-161`;
     the test pins it).
  4. An ingress invariant with a test: every P-1 id that passes ingress because a
     `STAGED` cohort lists it is still decided by stage-two selection of the
     baseline (P-1 requires a resolver for each listed id).
- Could admit: `SCHOOL` manifests carrying the P-1 `PUBLICATION` entries, which are
  never served from them (piece 3). At ingress, login can pass while the baseline
  is `SUSPENDED` and is then denied at stage two (C.3); piece 4 pins that.
- Weakens: no ADR or owner-decision sentence (review verdict). It changes the
  code's per-operation scope check, which is not an ADR sentence. See also the
  recorded observation in C.5.
- Fails closed: any other mismatch still refuses; a cohort with no admitted
  baseline refuses; a cohort missing a baseline operation refuses.
- Cost: more code than C-B (pieces 1-4), all under the backend gates.

**C-B (not recommended). Replace containment with exclusion: a cohort manifest enables only operations of its own scope kind.**

- This weakens: OD:1108, quoted in full: "The cohort manifest also lists those
  operations (manifests are complete, never merged) and admission checks that the
  cohort set contains the baseline's PUBLICATION set." And ADR:661-664, quoted in
  full: "A staged profile replaces the enabled baseline for its cohort; operation
  sets are never merged, and admission checks that a cohort manifest's enabled
  set contains the publication baseline's `PUBLICATION` set (D10-9)." Accepting
  C-B amends an owner decision.
- Breaks: every `TENANT`/`SCHOOL` operation that declares a `PUBLICATION`
  dependency becomes unadmittable, starting with the stage-two status read
  (F-2, C.3), unless the catalogue's dependency graph is also changed. Version 1's
  "Code: none" and "If wrong: none at runtime" were wrong for this reason.
- Leaves OD:1108's "before any cohort is STAGED" unenforced.

### C.5 Recommendation, and one recorded observation

C-A. It weakens no ADR or owner-decision sentence, satisfies the status→login
dependency, and enforces the boot order. Its cost is code, priced above.

Recorded observation (not a change of the review's verdict; the owner decides
whether it matters): ADR:661-662 says "A staged profile replaces the enabled
baseline for its cohort". Under C-A the `PUBLICATION` operations listed in the
cohort manifest are never served from it; cohort members are served those
operations by the baseline. One reading: C-A only states what ADR:723 with
ADR:653-658 already imply (a `PUBLICATION` identity has no cohort), so it weakens
nothing, which is the review's reading. The other reading: "replaces the enabled
baseline for its cohort" means every operation a cohort member reaches, so
stating that the baseline still serves them is a narrowing. Under either reading
the runtime behaviour is the one the signed ADR's selection rules already produce.
C-B would not avoid this: it states the same serving rule explicitly.

### C.6 Paste-ready text

**P-6** — a new sentence added directly after ADR:664 ("`PUBLICATION` set
(D10-9)."); ADR:661-664 stays as written.

```
A cohort manifest may list only the `PUBLICATION` operations named in the
`PRE_PRINCIPAL` list below; they are never served from it, and every other
operation whose scope kind differs from the manifest's fails admission. A cohort
manifest is refused admission while its deployment target has no admitted
cohort-free `PUBLICATION` baseline.
```

## M. Operations a real user needs that the set did not cover (new in version 2, review §5.1)

Each is either named now in P-1 (with identity, budgets and what it may return) or
deferred, with exactly what does not work until then.

### M-1. MFA verification during sign-in — deferred to stage two (P-3 names its class)

- Routes: the portal completes MFA at `POST /api/v1/auth/web-session/mfa/verify`
  (`apps/portal/src/lib/web-session/bff-ceremonies-client.ts:8`, `:271`); the
  backend serves `auth/web-session/mfa` (`backend/src/auth/web-ceremonies/mfa-ceremony.controller.ts:65`)
  and `auth/web-session/mfa/challenge`
  (`backend/src/auth/web-ceremonies/bff-mfa-challenge.controller.ts:49`, `:79`).
  The catalogue has no MFA entry. Privileged accounts use TOTP (OD:2347
  compensating control).
- Why stage two: MFA verification presents an already authenticated BFF handle
  (cookie + CSRF), so it has a principal; it is not named in ADR:723-725. P-3
  classes it as an authenticated stage-two operation.
- What does not work until then: in production mode nobody can reach aal2 until
  MFA has a catalogue entry and is listed in a cohort manifest. After that, a
  privileged user who fails stage two (out of cohort, legacy, or the grant-only
  first-school administrator of practice run finding 2) can enter a password but
  never reach aal2.
- Alternative for the owner: read "sign-in" (ADR:725) as including the second
  factor of the same sign-in. This weakens: under any reading that does not
  include it, ADR:730-731, quoted in full: "An operation outside that closed list
  is not `PRE_PRINCIPAL`, and a `PRE_PRINCIPAL` operation that accepts a
  caller-supplied scope identifier fails admission." The non-weakening option is
  the deferral above.

### M-2. Recovery request, recovery completion, setup completion — named now in P-1

- Routes (`backend/src/auth/web-ceremonies/recovery-ceremony.controller.ts`):
  `POST auth/web-session/recovery/start` (`:70-86`), `recovery/complete`
  (`:88-101`), `setup/complete` (`:103-131`; an invitation setup token runs
  invitation setup completion, `:120-128`). All are `@Public()` and
  `BffRoute('login')` (`:71-72`, `:89-90`, `:104-105`).
- Ids recorded now so the owner need not accept a second amendment for them
  (catalogue ids are immutable once minted, `release-catalogue.entries.ts:13-14`).
  The ids follow the existing `auth.bff.web_session_*` pattern; each is "not
  served until a catalogue entry with exactly this id exists":
  `auth.bff.web_session_recovery_start`, `auth.bff.web_session_recovery_complete`,
  `auth.bff.web_session_setup_complete`.
- Identity: `PUBLICATION(publication_id)` per P-2, surface/channel pair
  `{ surface: 'PORTAL', channel: 'web-production' }` per 1.3, channel set
  `{BFF_SESSION}` per P-4 (they consume no handle; part (i) only).
- Budgets (ADR:729): a per-identifier budget and a coarse per-address budget each.
  The identifier is the submitted email for recovery start and the single-use
  token for completion and setup. Today these routes have only the route throttle
  `CEREMONY_THROTTLE` (`:74`, `:92`, `:107`); the per-identifier budget exists for
  login only (`backend/src/auth/bff-web-session.controller.ts:76-81`). Each entry
  must declare both budgets before admission; the numbers are a catalogue
  decision, not fixed by the ADR or this draft.
- What each may return: exactly today's opaque bodies. Recovery start answers 202
  with the same body for existing, unknown, disabled and throttled accounts
  (`:84-85`). Completion and setup answer the fixed completion message (`:127`,
  `:148`). No session, principal, tenant, school, grant or role.
- Effect: derives only from the server-held token (ADR:727-728). `contact_email`
  on setup is a credential identifier checked against the token's binding; under
  R-4 it selects nothing.
- Depends on: O-1 (these ceremonies land an effect on a tenant grant).

### M-3. Invitation preview and invitation accept — deferred

- Preview: `POST onboarding/invitation/preview`
  (`backend/src/onboarding/invitation-preview-body.controller.ts:36-47`). Its
  response carries a role label, a school name, a masked email and an expiry
  (`Feature96InvitationPreviewResponseDto`). Whether that is admissible depends on
  O-1, and "Its responses are opaque" (ADR:728-729) is strained by a school name.
  Deferred until the owner answers O-1.
- Accept: `POST identity/invitations/accept`
  (`backend/src/identity/identity-invitations.controller.ts:103-112`) runs after
  sign-in and binds a grant to the signed-in subject; the catalogue records that
  it has no entry because "the BUSINESS_HTTP execution adapter cannot model"
  `PRE_PRINCIPAL` (`release-catalogue.entries.ts:1618-1622`). It needs an
  authenticated subject but no grant, which neither the `PRE_PRINCIPAL` identity
  (no principal, R-2) nor a stage-two USER identity (needs a durable scope)
  describes. That identity is undecided design. Deferred.
- What does not work until then: the portal's invitation page
  (`apps/portal/src/pages/identity/IdentityAcceptInvitationPage.tsx:9-16`) runs
  setup completion, signs in, then accepts the invitation and refreshes roles.
  With M-2 named and accept deferred, an invited staff member can set a password
  and sign in, but cannot accept the invitation, so holds no grant and cannot use
  the portal in production mode. The other invitation page uses preview
  (`apps/portal/src/pages/accept-invitation/acceptInvitationApi.ts:73`) and shows
  nothing in production mode until preview is decided.

### M-4. Version check — deferred (section 1.3)

Named in ADR:725 and kept in the class; not in P-1's served list until its
surface/channel pair is designed. What does not work: a native client gets no
production-mode version policy from the baseline.

## P-1: the class membership rule (applies to Q1-Q3 and M)

**P-1** — a new paragraph in §7, directly after P-3 (so after ADR:732 and P-3).

```
Membership in `PRE_PRINCIPAL` is by `catalogue_operation_id` from the catalogue
computed from the build, in a closed literal list recorded in this ADR:
`auth.bff.web_session_login` (sign-in), `auth.bff.web_session_refresh`
(refresh, including the safe read of the presented handle's CSRF value),
`auth.bff.web_session_logout` (revoke of the presenting session),
`auth.bff.web_session_recovery_start` (recovery request),
`auth.bff.web_session_recovery_complete` (recovery complete) and
`auth.bff.web_session_setup_complete` (setup complete). An id in the list is
not served until a catalogue entry with exactly that id exists. Invitation
preview and accept and the version check stay in the class but are not served
until their ids are recorded here. A catalogue `scope_kind` of
`PRE_PRINCIPAL`, an `operation_class`, a route prefix or a handler decorator
alone never confers the class. A `PRE_PRINCIPAL` execution identity is
`PUBLICATION(publication_id)` only, with the surface/channel pair fixed for its
operation id (`PORTAL`, `web-production` for every portal BFF ceremony), never
derived from a request, a presented credential or a header; it carries no
principal, tenant, school, grant or account, and is resolved without reading
any request value. It is never resolved for an operation outside the list, and
an operation in the list is never resolved to any other identity. The
credential identifier a ceremony consumes (an email, a password, a single-use
token or a presented handle) selects only the authentication subject; it never
selects a scope, profile, cohort or grant. Each listed operation declares a
per-identifier and a coarse per-address budget before admission.
```

Under reading O-3b, if the owner chooses Q2-S3 anyway, the CSRF read needs its
own id in this list instead of the parenthesis on refresh, and that is the
"This weakens:" ADR:730-731 case in Q2-S3. Under Q2-S1 the parenthesis is
deleted.

Why a literal id list: the catalogue already gives `scope_kind: 'PRE_PRINCIPAL'`
to lead capture, the health probes and the provider callback (section 0), so a
rule keyed on that value would breach ADR:674-675 and ADR:730-731. Adding an id
later is an ADR edit and an owner acceptance, which keeps the list closed. The
list is also the compiled constant C-A's exemption keys on.

## Summary of the P-texts

| Label | Section of ADR-007 | Kind | Point | Weakens |
| --- | --- | --- | --- | --- |
| P-1 | §7, after P-3 | add | Closed id list; identity shape; surface/channel pair; credential identifier; budgets | none |
| P-2 | §6, replaces ADR:637-638 | change | Q1: `publication_id` = target key | none |
| P-3 | §7, after ADR:732 | add | Q2: revoke, CSRF read, stage-two reads, response content | none under O-3a; ADR:730-731 under O-3b if Q2-S3 is kept |
| P-4 | §7, after ADR:716 | add | Q3: channel term for pre-principal | none; moves where the AC-006 denial happens (Decision 8) |
| P-5 | AC-012, after ADR:1001 | add, only if O-2b and Q4-B | Q4: scope of AC-012's `ENABLED` clause | ADR:999-1001 |
| P-6 | §6, after ADR:664 | add | Conflict: C-A exemption and boot order | none (see C.5 observation) |

Order of paste: P-2, P-6, P-4, P-3, P-1, then P-5 only if chosen. Every other ADR
sentence is unchanged, including the Status line (ADR:3-4).

## Decisions for the owner

In the order they should be made. Recommended option first. Where an option
weakens an ADR or owner-decision sentence, the sentence is quoted beside the
non-weakening alternative.

1. O-1, what "reads no tenant data" (ADR:670-671) means for sign-in: O-1a, O-1b or O-1c (section O). No recommendation; under O-1c sign-in as built cannot be in the baseline.
2. Q1: `publication_id` is the deployment-target key (Q1-A, P-2); alternatives Q1-B, Q1-C. Weakens nothing.
3. The identity's surface/channel pair is fixed per operation id, `PORTAL`/`web-production` for the BFF ceremonies (1.3, in P-1). Weakens nothing.
4. Conflict: C-A (keep containment, exempt the P-1 ids, implement the check, P-6). Weakens nothing; see the C.5 observation. Alternative C-B weakens OD:1108 "The cohort manifest also lists those operations (manifests are complete, never merged) and admission checks that the cohort set contains the baseline's PUBLICATION set." and ADR:661-664, and breaks the status→login dependency.
5. Q2 response content: Q2-C3 (opaque subject reference, CSRF, outcome). Weakens nothing. Alternative Q2-C2 weakens ADR:728-729 "Its responses are opaque, per-identifier plus coarse per-address budgets apply, and it offers no list or search (J-C11)." Q2-C1 is not recommended (breaks the portal guards).
6. O-3, then Q2 status: Q2-S3 under reading O-3a weakens nothing. Under O-3b, Q2-S3 weakens ADR:730-731 "An operation outside that closed list is not `PRE_PRINCIPAL`, and a `PRE_PRINCIPAL` operation that accepts a caller-supplied scope identifier fails admission."; the non-weakening alternative is Q2-S1, which leaves anyone failing stage two unable to sign out or refresh after a reload.
7. Q2 revoke: Q2-R1 (logout only; `:ref/revoke` and revoke-all at stage two). Weakens nothing.
8. Q3: Q3-A (P-4). Weakens nothing; confirm that for `PRE_PRINCIPAL` operations the AC-006 denial "a Bearer-authenticated request to an operation that names only `BFF_SESSION` is denied at stage two with the registered 503" (ADR:956-957) happens before the handler, with the same registered 503.
9. MFA verification: defer to stage two (M-1). Weakens nothing. Alternative "sign-in includes the second factor" weakens ADR:730-731 (quoted in 6) under any reading that does not include it.
10. Recovery start, recovery complete, setup complete: record their ids now in P-1 (M-2). Weakens nothing. Alternative: defer them to a second amendment; invited staff then cannot set a password in production mode until it is accepted.
11. Invitation preview and accept, and the version check: deferred (M-3, M-4). Confirm the deferral, knowing invited staff cannot accept an invitation in production mode until accept's identity is designed.
12. O-2, whether AC-012's "no manifest reaches `ENABLED`" clause covers practice and staging targets: O-2a or O-2b (section O). No recommendation.
13. Q4: Q4-C (no practice `ENABLED` baseline; fixtures only). Weakens nothing. Alternative Q4-B (needs O-2b; P-5) weakens ADR:999-1001 "no manifest reaches `ENABLED`, no key is treated as trusted and no production claim is made until all owner decisions at the top of this ADR have immutable decision receipts." Q4-A is not recommended.
14. Accept the edited ADR-007 bytes as a new owner acceptance, replacing the TRUST-R2 digest binding for that file; then withdraw this draft file.

## What accepting this would and would not do

Accepting would:

- add P-1, P-2, P-3, P-4 and P-6 (and P-5 only if Decision 13 is Q4-B) to ADR-007
  and change its bytes, so a new owner acceptance of the edited ADR replaces the
  TRUST-R2 digest binding for that file;
- let a later backend change, under its own gates and tests, add a pre-principal
  resolver for the P-1 ids with the fixed surface/channel pair, the P-4 admission
  binding and registered-503 refusal, the C-A exemption and containment check,
  the Q2-S3 split of status and the Q2-C3 subject reference, without inventing
  design;
- let later catalogue entries for recovery start, recovery complete and setup
  complete be served without a second amendment, once each entry exists with
  exactly its recorded id and both budgets.

Accepting would not:

- enable, admit, stage or sign any manifest, profile or receipt, in any
  environment;
- change ADR-007's status: it stays Proposed (ADR:3-4), and
  `scripts/check-release-authority-readiness.mjs:62-66` keeps requiring that;
- satisfy or move RELEASE-AUTH-AC-012 (ADR:999-1011), or any owner act listed at
  ADR:10-37, BR-22..BR-24 or OWNER-RELEASE-001 §§6-8;
- make any practice output evidence for production (ADR:85-86, BR-16 at
  ADR:1100); under Q4-C no practice baseline is enabled at all;
- answer O-1 or O-2: those are separate owner rulings, recorded with the
  acceptance;
- make MFA, invitation preview, invitation accept or the version check work in
  production mode;
- decide the production baseline's contents, its `STAGED → ENABLED` receipt, or
  enforce the legacy-account precondition (ADR:667-670), all of which stay the
  owner's;
- fix today's code defect that containment is not implemented (C.2).

## What stays open after acceptance

- The code, none of it written: the pre-principal resolver and a distinct
  authentication value for the class (the boundary's enum is
  `'PUBLIC' | 'USER' | 'MACHINE' | 'PROVIDER'`,
  `release-authority-execution-boundary.helper.ts:23`); the P-4 manifest binding
  and registered 503; the C-A pieces 1-4 with their mutation proofs; the canonical
  backend run.
- The Q2-S3 status split and the Q2-C3 response change: catalogue, DTO, OpenAPI,
  generated client and portal changes (parsers, the F-4 guards, the reload CSRF
  path), each with its gates. Until the response change ships, the production
  baseline must not be enabled (Q2-C3).
- Catalogue entries for the three M-2 ids, with their per-identifier and
  per-address budgets (today only login has a per-identifier budget,
  `bff-web-session.controller.ts:76-81`).
- MFA verification as a stage-two operation (M-1): no catalogue entry; until it
  has one nobody reaches aal2 in production mode, and afterwards a privileged user
  who fails stage two never does.
- Invitation preview (after O-1) and invitation accept (identity undecided)
  (M-3): until both are decided invited staff cannot accept an invitation in
  production mode.
- The version check's identity and surface/channel pair (M-4).
- `/auth/web-session/sessions/:ref/revoke` and `/sessions/revoke-all`: no entries;
  stage-two operations under P-3, not yet designed. The portal's dead revoke-all
  path (Q2-R1).
- The invited administrator's leaf school (practice run finding 2): status's
  stage-two summary and every school-scoped read stay refused for a grant-only
  administrator.
- The registered code for build-absent routes (practice run finding 3): they
  answer `404 NOT_FOUND`, not `RELEASE.OPERATION.DISABLED`.
- The practice generator (another lane): under C-A it must emit an admitted,
  never-enabled baseline for its cohort to be admitted; OPEN-8 (which grant
  identifies the owner's operator session) is unchanged.
- The legacy-account precondition (OD:1108, ADR:667-670) has no mechanical gate;
  only the owner's receipt census (ADR:590) stands for it.
- The production baseline itself: its manifest, the owner's `STAGED → ENABLED`
  receipt and the production boot installation (AC-012).
