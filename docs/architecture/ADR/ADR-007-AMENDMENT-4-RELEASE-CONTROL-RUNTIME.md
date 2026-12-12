# ADR-007 Amendment 4 — release-control runtime

Status: ACCEPTED BY THE OWNER 2026-12-08 (chat); signature receipt PENDING.

Decision id: CTO-RELEASE-CONTROL-PROPOSAL-001. The five answers below were
recommended by the CTO and accepted by the owner on 2026-12-08 at 15:52 CST in
chat ("I accept", in reply to the owner brief that listed them). The chat
acceptance is the decision. It is not the signature: the owner signs a receipt
over the exact bytes of this file, and agents never sign. This file does not
edit `ADR-007-SIGNED-RELEASE-AUTHORITY.md`. It answers the five open decisions
OD-RUNTIME-1..5 recorded in `docs/evidence/release-control-runtime-20261208.md`
(section "Owner decisions needed"). The earlier draft,
`ADR-007-AMENDMENT-4-RELEASE-CONTROL-RUNTIME.draft.md`, is superseded by this
text.

Decision id CTO-RELEASE-CONTROL-RUNTIME-002 completes two of those answers
before the text is signed: ruling R1 (an operation-bound, single-use step-up,
under OD-RUNTIME-1) and ruling R2 (revocable release ownership, under
OD-RUNTIME-2). The owner accepted the five answers on 2026-12-08; the CTO, who
holds the owner's delegated design decisions, ruled R1 and R2 the same day, and
they are part of the text the owner signs. Decision id
CTO-RELEASE-CONTROL-PREREQ-003 adds numbered point 6 below after acceptance;
CTO-RELEASE-CONTROL-PREREQ-004 generalises it in numbered point 7. Both need
the owner's signature with the rest. CTO-RELEASE-CONTROL-PREREQ-005 resolves
the first-baseline bootstrap gap in numbered point 8; it is the most
significant addition after acceptance and also needs the owner's signature.
The baseline-only pre-principal boundary remains unchanged. Implementation
and proof are recorded separately in
`docs/evidence/release-control-runtime-20261208.md`.

ADR-007's own status line still reads "Proposed". Its text is accepted through
the owner's signed receipts
`docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md` and
`ADR007_TRUST_R4_PREPRINCIPAL_RECEIPT.md`; "accepted ADR line" below means a
line of that accepted text.

## Acceptance and what it opens

1. This amendment takes effect in a non-practice runtime only when a receipt
   over the exact SHA-256 of this file exists and verifies against the owner's
   registered SSH signing key: the ED25519 key that signed the TRUST-R2 and
   TRUST-R4 receipt commits. Until then every non-practice runtime keeps the
   release-control authority uninstalled and refusing (INV-AUTHZ-110).
2. A practice runtime may rehearse these answers before that receipt exists: a
   verified practice boot policy on a practice-marked SELF_HOSTED target
   (TRUST-R3,
   `docs/product/owner-decisions/ADR007_TRUST_R3_PRACTICE_STACK_RECEIPT.md`;
   `backend/src/release-authority/practice-release-stack.helper.ts`). Never
   Vercel, never a production-identified target.
3. The answers that change what a boot policy pins (OD-RUNTIME-3, 4 and 5) act
   only under a new boot-policy version. The existing version keeps verifying
   exactly as before and opens nothing new. The new version is a separate owner
   act: every installed target re-installs it through a root-signed
   boot-installation receipt (BR-3, BR-23, BR-24).
4. Nothing here creates a key, signs a manifest, admits, enables or widens
   anything by itself. A session alone still never widens: WIDEN still needs a
   root-signed owner receipt (D-CP-4).

## OD-RUNTIME-1 — release-control step-up purpose

**Decision.** Add one dedicated purpose to the closed elevation catalogue,
`PLATFORM_RELEASE_CONTROL`: one purpose, one power.

- It is a platform purpose: the elevation row has tenant = null.
- It is created and honoured only for a tenant-less session whose principal
  holds BOTH a live platform-operator grant and a live release-owner grant
  (OD-RUNTIME-2), each re-read at use time from the grant store. A role label
  never counts.
- It is proved by the existing ceremony: current password plus fresh TOTP
  (`ELEVATION_METHOD`), bound to session, session generation, principal and
  current factor.
- Its freshness window is 5 minutes, shorter than the general 15-minute window.
- Artifact admission, profile admission, transition, recovery and intent lookup
  all need it. Cohort change and key revocation need it too once they are
  served.
- `PLATFORM_ROLE_GRANT` and `PLATFORM_TENANT_LIFECYCLE` are not reused for
  release control, and `PLATFORM_RELEASE_CONTROL` satisfies no other route.

**Operation-bound and single-use (ruling R1).** A `PLATFORM_RELEASE_CONTROL`
step-up authorizes exactly one control operation, the one the operator approved:

- The step-up request carries the idempotency key and the evidence digest of
  that ONE operation (admit artifact, admit profile, transition, recovery,
  lookup, and, once served, cohort change or key revocation; the issue or
  revocation of a release-owner grant, below, binds its own key and digest the
  same way). Both are required for this purpose. Point 7 additionally requires
  the same binding for first-school `PLATFORM_TENANT_LIFECYCLE` only; every
  other purpose/operation combination refuses it.
- The server stores both on the elevation row. They are immutable once
  written.
- The elevation is spent once: it is consumed in the same transaction as the
  control operation whose key and digest match it, and a consumed elevation is
  also revoked, so no reader honours it again. If that operation rolls back,
  the step-up is not spent. A lookup writes nothing and spends its step-up in a
  transaction of its own.
- The operator-session source reads the binding from the server-side elevation
  row and reads nothing from the control request. The control service compares
  the request's key and digest with the session's, as before. A replayed or
  substituted request therefore finds no matching unconsumed elevation and is
  refused (`OPERATOR_SESSION_REQUIRED`) before any store.
- The session is the server-side web session of the current authenticated
  platform principal: the session id the BFF session intake issued, never a
  bearer token's provider session id.

**Extends.** ADR-007 D-CP-2 ("MFA step-up", no purpose named) and the accepted
line that unsettled authentication details "remain blocked by the decision list
below, not defaulted to an operator session". INV-AUTHZ-044 names exactly two
platform purposes; it is amended, insert-only, to name the third.

**Storage.** One additive migration on `public.session_elevations` extends
`session_elevations_purpose_check` and
`session_elevations_scope_matches_purpose` with `PLATFORM_RELEASE_CONTROL` as a
platform (tenant-null) purpose. Every existing purpose keeps its current scope.
A second additive migration adds the bound idempotency key, the bound evidence
digest and the consumption time: a CHECK requires a well-formed binding exactly
for this purpose and only a consumed row that is also revoked, and a row
trigger keeps the binding immutable and a consumption final.

## OD-RUNTIME-2 — who the release owner is

**Decision.** The release owner is a tenant-less platform principal holding a
dedicated, non-delegable grant: role `platform_release_owner`, scope PLATFORM,
`delegable = false`, MFA REQUIRED.

- Only two acts create it:
  - the first-operator bootstrap ceremony, for the first operator, in the same
    transaction and under the same advisory lock as the first operator grant; or
  - an existing live release owner, under a fresh `PLATFORM_RELEASE_CONTROL`
    step-up, for a principal that already holds a live platform-operator grant,
    with a control-plane audit fact.
- Self-issue is refused. No other route, role, ceiling or delegation can create
  or derive it.
- It is re-read at use time; revocation and profile liveness are honoured as for
  the platform-operator grant.
- It counts only while the same principal also holds a live platform-operator
  grant that took effect no later than the release-owner grant. So revoking or
  ending the operator grant ends release ownership, and issuing the person a new
  operator grant later never revives it (ruling R2).
- It is never derived from a role label (RBAC.md: `platform_admin` does not
  "mint arbitrary release authority") or from the boot receipt's `owner_ref`,
  which "identifies the person; it does not authorize anything" (accepted
  ADR-007 text, boot receipt fields).
- The release owner's session is still only ingress accountability (D-CP-2): the
  owner signature carries the authority.

**Revocation (ruling R2).** Release ownership can be revoked and cannot be
revived by accident.

- A release-owner grant is revocable by a DIFFERENT live release owner, under a
  `PLATFORM_RELEASE_CONTROL` step-up bound to that revocation, with a
  control-plane audit fact. The revocation also ends the revoked owner's
  unspent release-control step-ups.
- Revocation is permanent for that grant row. The revocation fact is
  append-only; reissuing the person's operator grant never revives it; a new
  release-owner grant again requires a live release owner (above).
- Self-revocation is refused, and the last live release owner cannot be
  revoked by this operation: the revoker must be another current release owner.
- Two concurrent revocations of the last two owners cannot both succeed. Both
  the backend and the database guard take the platform-grant advisory lock
  before the check, so the second finds its revoker already revoked and is
  refused.
- Recovery of release ownership when no live release owner remains is NOT
  provided by this amendment. It needs a separate owner-signed ceremony (What
  remains open for the owner, item 1).

**Extends.**

- OWNER-GRANT-001 option A lists five roles
  (`docs/product/owner-decisions/OWNER-GRANT-001.md:28,50`). This adds a sixth,
  platform-only, non-delegable role.
- The rule that "the platform operator role itself is never issued through the
  API ... it is a bootstrap fact" is quoted secondhand: it appears at
  `backend/src/auth/role-grants/platform-operator-bootstrap.helper.ts:17-18`,
  attributed to OWNER-GRANT-001, and not as a line of `OWNER-GRANT-001.md`
  itself. Issuing a release owner through the API by an existing release owner
  extends that rule for this one role.
- INV-AUTHZ-090 says the bootstrap writes "the fixed PLATFORM/platform_operator
  capability binding" and that no "release-control exemption, owner signature"
  is created by it. It is amended, insert-only, to name the second fixed binding
  the bootstrap writes. The release-owner grant is not an exemption and not a
  signature.

**Storage.** One additive migration on `public.access_grants` extends
`access_grants_role_closed`, `access_grants_role_scope` and
`access_grants_scope_shape` so that `platform_release_owner` exists, is
PLATFORM-only, and is never delegable. Every existing row stays valid. A reader
of the platform-operator grant never reads a release-owner row as operator
authority, and the reverse. A second additive migration lets the existing
append-only platform-grant revocation fact name a release-owner grant, with the
guard above (no self-revocation, the revoker another current release owner,
under the platform-grant advisory lock).

## OD-RUNTIME-3 — origin of `observed_build` and `profile_contract`

**Decision.** Both come only from the verified boot installation, never from a
request.

- `observed_build` is the measured artifact members and build-provenance digest
  that the boot installation verifies before recording its receipt.
- `profile_contract` is a reviewed contract file shipped as a separate protected
  installation input, pinned by its own digest and checked before parsing, in
  the same way as the boot policy.
- If either is absent or does not verify, the context is incomplete and
  admission refuses.

**Agrees with.** ADR-007 section 2 ("Neither an artifact manifest nor a profile
manifest may declare ...") and D-AC12-4.

**Boot policy.** Carrying these on the boot source changes measured trusted
computing base modules, so it acts only under the new boot-policy version
(Acceptance, item 3).

## OD-RUNTIME-4 — one route set for the control plane

**Decision.** Add five catalogue entries for the control-plane operations the
release-authority control controller already serves, one-to-one, so no route
moves:

| Route                                                     | Control-plane operation            |
| --------------------------------------------------------- | ---------------------------------- |
| `POST /api/v1/release-authority/manifests/admit-artifact` | `release-authority.admit-artifact` |
| `POST /api/v1/release-authority/manifests/admit-profile`  | `release-authority.admit-profile`  |
| `POST /api/v1/release-authority/manifests/transitions`    | `release-authority.transition`     |
| `POST /api/v1/release-authority/manifests/recover`        | `release-authority.recover`        |
| `GET /api/v1/release-authority/intents/:intentId`         | `release-authority.lookup`         |

- Each entry has scope `CONTROL_PLANE`, idempotency `INTENT_ID`, effect
  `ZERO_OR_ONE` and boot rule `TCB_ONLY`.
- Mapping these routes removes their rows from the release-catalogue unmapped
  baseline, which is shrink-only (INV-AUTHZ-028; INV-VERIFY-038-SHRINK-ONLY in
  `scripts/check-release-catalogue.mjs`). It never grows.
- The feature-39 `/api/v1/release-control/*` routes keep their existing
  `release.control.*` bindings and stay deny-only. Their retirement is a
  separate OpenAPI-breaking change with its own review.
- `change-cohort` and `revoke-key` have service methods but no route. Serving
  them is a later route addition, not part of this amendment.

**Reachability.** Binding alone does not make the routes reachable: the ADR-007
operation gate admits only what a trusted manifest enables, and the first
admission cannot come from a manifest that does not exist yet. ADR-007 makes the
control-plane exemption the boot policy's closed list, replaced only in a new
boot-policy version after the open decisions and owner approval. So the gate
admits these five routes as their control-plane operations (trusted computing
base only, no manifest) only under the new boot-policy version (Acceptance, item
3). Under the existing version they stay refused.

## OD-RUNTIME-5 — first-school provisioning route

**Decision.** `POST /api/v1/platform/tenants/provision` goes on the closed
control-plane list of the new boot-policy version. No new profile scope kind is
added, so `PROFILE_MANIFEST_SCHEMA_DIGEST` does not change and existing signed
profiles stay valid.

Its typed binding:

- a tenant-less platform principal holding a live platform-operator grant with
  the named capability `BP-TENANT-PROVISION-001`;
- a fresh `PLATFORM_TENANT_LIFECYCLE` step-up (the existing purpose);
- a server-derived scope: the new tenant id is minted by the server and never
  selected by the caller;
- idempotency by intent id;
- a control-plane audit record.

**Agrees with.** RBAC.md ("Platform provisioning ... distinct operation
classes") and the rule that a control-plane operation has a closed catalogue
class and server-derived scope.

## 6. Authenticated control-plane prerequisites

**Added after acceptance; needs the owner's signature with the rest.**
CTO-RELEASE-CONTROL-PREREQ-003 (2026-12-08, 22:30 CST) closes the ingress
gap for obtaining the `PLATFORM_RELEASE_CONTROL` step-up. It does not extend
the five accepted answers to another elevation purpose.

1. The routes needed to OBTAIN this step-up form the closed class
   `control_plane_prerequisite`, on the same closed control-plane list as the
   five control operations. Its literal exact method, path and purpose live in
   code and are measured by the trusted-computing-base closure; configuration,
   environment and request values never derive the list.
2. Admission requires ALL four conditions, with a typed refusal and
   deny-by-default behaviour otherwise:
   - an authenticated web session, under the unchanged normal session and CSRF
     contract;
   - its principal is the tenant-less platform principal and holds a live,
     unrevoked release-owner grant, read server-side from the same source the
     control operations use (including the live operator-grant requirement of
     OD-RUNTIME-1/2);
   - for elevation, purpose is exactly `PLATFORM_RELEASE_CONTROL` and the
     request carries ruling R1's operation binding, both the idempotency key
     and evidence digest. Every other purpose on that route remains subject to
     the signed release profile, and answers `RELEASE.OPERATION.DISABLED` when
     no profile admits it;
   - MFA routes admit only the challenge/verify steps required by that
     elevation, for that same session, while an elevation request of this
     purpose is pending. A pending elevation id or equivalent server state
     binds them, never a client flag. Enrolment, recovery, factor removal and
     every other MFA route are outside the class. The first operator's factor
     binding is a protected bootstrap fact, not enrolment admission (point 9).
3. Scope is server-derived platform scope. The request supplies no tenant,
   school or role. A tenant-bound session is refused even if that user also
   holds the grant.
4. Every admission and refusal writes the same audit record kind as the control
   operations, without secrets.
5. Nothing else is admitted before a signed profile exists. HTTP proof through
   the real guard in a practice runtime must cover the release owner obtaining
   this step-up end to end and performing one control operation. It must refuse
   a non-owner platform principal, revoked owner, tenant principal, different
   purpose, missing or mismatched operation binding, replay of a consumed
   step-up, MFA routes outside a pending elevation, enrolment/recovery, and
   every controller route absent from the literal list. Production without the
   owner's signature receipt refuses everything, including this class.
   Removing each of the four admission conditions must make a named test fail.

This changes boot-policy-pinned authority and therefore acts only under the
new v2 boot policy (Acceptance, item 3); v1 opens no prerequisite route.

## 7. Operation-keyed prerequisites, including first-school provisioning

**Added after the owner's acceptance; needs the owner's signature with the
rest.** CTO-RELEASE-CONTROL-PREREQ-004 (2026-12-08, 23:42 CST) generalises
point 6's purpose-specific rule. The accepted answers put SIX operations on
the closed control-plane list: the five release-control operations and
first-school provisioning. A literal table in code, measured by the
trusted-computing-base closure, maps the bound operation to its required
step-up purpose and extra server-side condition:

| Bound operation | Required purpose | Extra server-side condition |
| --- | --- | --- |
| Each of the five release-control operations in OD-RUNTIME-4 | `PLATFORM_RELEASE_CONTROL` | Live release-owner grant, as in point 6 |
| First-school provisioning in OD-RUNTIME-5 | `PLATFORM_TENANT_LIFECYCLE` | Still first school by the same server-side test the operation applies; the principal holds that operation's required grant |

Everything else in point 6 applies unchanged to both rows: an authenticated
tenant-less platform web-session principal; the idempotency key and evidence
digest of the ONE bound operation carried by the step-up request and stored
server-side; single use, consumed with the operation; MFA challenge/verify
only for a pending elevation of this class in that same session;
server-derived scope; admission/refusal audit; and production refusal without
the owner's signature receipt.

This class does NOT admit `PLATFORM_TENANT_LIFECYCLE` for restrictions,
subscription activation, a second school or any other operation. It does not
admit `PLATFORM_ROLE_GRANT` or an operation absent from the literal table.
Those remain subject to the signed release profile. The refusal battery must
include a lifecycle elevation bound to something other than first-school
provisioning, and one requested after a first school exists.

Before building, walk the whole journey over HTTP through the real guard in
practice mode: sign-in, MFA, step-up, each of the five release-control
operations, first-school provisioning, first administrator account/invitation,
and first school sign-in. List EVERY step refused only because no signed
profile exists. If it is one of the six operations or a ceremony strictly
needed to authenticate or step up for one, handle it by this ruling. Anything
else, including the separate invitation-mail path governed by Amendment 3,
must NOT be admitted: record its exact route and refusal code and continue
with the rest. A material contradiction with the unchanged authenticated-only
conditions or the accepted ADR requires resolution before implementation; it
is not permission to invent a pre-principal exemption.

## 8. First baseline enabled by signed boot installation

**Added after acceptance: the most significant added point; needs the owner's
signature.** CTO-RELEASE-CONTROL-PREREQ-005 (2026-12-09, 00:32 CST) adds only
the bootstrap path for the first baseline of a fresh deployment target. The
three `PRE_PRINCIPAL` operations (sign-in, refresh and logout) still require
that target's cohort-free `ENABLED` `PUBLICATION` baseline under ADR-007
section 7 and are served by no other manifest. Nothing is admitted without a
baseline.

1. The v2 boot policy that the owner signs names exactly ONE bootstrap baseline
   manifest for the deployment target by content digest.
2. Boot installs that manifest as the `ENABLED` `PUBLICATION` baseline if and
   only if ALL of the following hold, checked inside the measured trusted
   computing base. Every failure leaves sign-in refused with HTTP 503,
   `RELEASE_AUTHORITY_UNAVAILABLE`, reason `NOT_ENABLED`:
   - the owner's signature receipt over the v2 boot policy verifies in
     production, or the practice key verifies in a practice runtime. No
     receipt means no installation; production without the amendment's owner
     signature receipt still refuses everything;
   - the manifest's content digest equals the digest named by that signed
     policy;
   - its enabled set is EXACTLY the three `PRE_PRINCIPAL` operations of
     ADR-007 section 7, with no operation more or fewer, and it satisfies the
     existing D10-9 membership constraints: no tenant-data reads, opaque
     responses, rate limits, and declared effect and idempotency contracts;
   - D10-9's production precondition is measured at that moment: every legacy
     account is disabled or restricted. A fresh project has none; freshness
     is measured, never assumed;
   - no baseline is or has ever been `ENABLED` for that target. This path is
     once per target, never replacement, re-enable or rollback. All later
     baseline changes use the release-control operations and their step-up.
3. Installation writes an audit record of kind "baseline enabled by signed
   boot installation", with the policy digest and manifest digest and no
   secrets. Across restarts with the same digests it is idempotent: no second
   record and no state change. A restart never re-enables a stopped baseline.
4. The authenticated prerequisite table in points 6 and 7 is unchanged. Its
   session now exists because sign-in is served by the bootstrap baseline.

Practice proof must boot an empty database through operator sign-in; remove
each check in item 2 in turn and show a named test fails. Production without
the receipt still returns 503 for sign-in. A second boot never reinstalls;
wrong-digest and extra-operation manifests refuse. The journey then continues
through MFA, bound step-up, the five release-control operations, first-school
provisioning and the first administrator. For routes outside these rulings,
record each exact route/refusal code together and keep walking; never admit
the separate invitation-mail or administrator-activation paths by inference.

## 9. First operator factor binding at bootstrap

**Added after acceptance; needs the owner's signature with the rest.**
CTO-RELEASE-CONTROL-PREREQ-004 (2026-12-10) closes the first-operator factor
binding gap. This dated ruling concerns bootstrap, not point 7's earlier
operation-keyed prerequisites ruling. No route is added and the pre-profile
class is not widened; enrolment remains outside it.

1. The same protected, once-per-target first-operator CLI records ONE ACTIVE
   application factor binding for that operator, in the SAME transaction and
   under the SAME platform lock as the platform-operator and release-owner
   grants. The operator names only the provider factor id. The CLI reads the
   provider's own schema server-side in the same database and requires exactly
   one VERIFIED TOTP factor of that same user, matching that id. No verified
   factor, ambiguous verified factors, a different user's factor, a non-TOTP
   factor, an unverified factor or a mismatching id refuses the whole ceremony:
   no grants without the binding, no binding without the grants.
2. The existing empty-population refusal applies to this fact too. A repeat
   answers `HOSTED_BOOTSTRAP_REFUSED` and changes nothing, even after grants
   cease to be live. Bootstrap can never add a second binding, replace one or
   bind for a principal other than the one being bootstrapped.
3. Provenance is explicitly `BOOTSTRAP`, distinct from browser enrolment. No
   session, generation, handle, tenant, enrolment intent or pending expiry is
   fabricated. An additive migration admits that shape while preserving the
   existing browser constraints, active-factor ceiling, readers and RLS.
4. One additional control-plane audit fact of the bootstrap grant-fact family
   records the binding atomically, without provider secrets, passwords or codes.
5. Everything after bootstrap is unchanged: the real step-up still verifies a
   live TOTP code with the provider plus the current password, addresses the
   application binding id, binds the one operation and consumes its elevation
   once under points 6 and 7. A bootstrap fact is not step-up authority.

Practice proof replays the migration chain and executes the real CLI entry:
two grants, one ACTIVE binding, three audit facts and one transaction; each
factor refusal leaves zero application rows; retry and concurrent double run
leave exactly one set. The real active-binding reader and step-up path admit
the binding with provider-verified proof and refuse a wrong code, another
user's session and a consumed elevation. Named mutation tests must detect
removal of each admission condition.

## 10. Provisioning after the first school

**Added after the owner's acceptance; needs the owner's signature with the
rest.** CTO-RELEASE-CONTROL-PREREQ-006 (2026-12-10) completes point 7, which
left a second school "subject to the signed release profile" without saying
how. (Section 9, the first-operator factor record at bootstrap, is a separate
ruling; the two do not overlap.)

1. `POST /api/v1/platform/tenants/provision` stays on the closed control-plane
   list (OD-RUNTIME-5). Every provisioning, first or later, requires what
   OD-RUNTIME-5 lists: a tenant-less platform principal holding a live
   platform-operator grant with `BP-TENANT-PROVISION-001`; a fresh
   `PLATFORM_TENANT_LIFECYCLE` step-up bound to that ONE request by its
   idempotency key and evidence digest (point 7) and consumed in the same
   transaction as the provisioning; a server-minted tenant id; idempotency by
   intent id; a control-plane audit record.
2. The first-school condition of point 7 is a condition of provisioning under
   the boot baseline. In a release-restricted runtime it applies whenever the
   release authority admits no more than that baseline: a provisioning
   request, and the issuance of a bound lifecycle step-up for one, is refused
   once a tenant exists. This is unchanged.
3. It is not applied when the ENABLED signed release profile opens the
   operation. That means exactly: the single ENABLED, cohort-free
   `PUBLICATION` manifest for the deployment target is trusted under the
   verified boot policy, is inside its window, is not the boot-installed
   bootstrap baseline of section 8, and lists the operation by its
   build-catalogue id `backend:POST /api/v1/platform/tenants/provision`; and,
   at the guard, the gate's own admission of that request selects that
   manifest. The boot baseline lists exactly the three pre-principal
   operations and can never list this one. A STAGED, expired, untrusted,
   cohort or school-scoped manifest, more than one ENABLED publication
   manifest, an unreadable authority store and an invalid boot policy all
   answer "baseline only", and item 2 applies.
4. An explicit development or test runtime is never production and the release
   authority gates no route there (ADR-007 section 7). The first-school
   condition is not applied in such a runtime; everything in item 1 is.
5. Nothing else changes: point 7's refusal of `PLATFORM_TENANT_LIFECYCLE` bound
   to any other operation, the single use of a step-up, the recorded-recovery
   replay rule, and production refusal without the owner's signature receipt.
6. Proof. With no more than the baseline: a first school is admitted once, and
   a second is refused at issuance, at the guard and at commit. With the
   ENABLED signed profile listing the operation: a further school is admitted
   with a bound step-up, and refused without one, with one bound to a
   different request, and after the step-up is consumed. A STAGED, expired,
   cohort, school-scoped or replaced manifest, and one that does not list the
   operation, leave item 2 in force. Removing the condition at each of the
   three sites, in either direction, must make a named test fail. On the local
   development staging stack the provisioning journey and the two-tenant
   fixture tool must create a further school over HTTP with a bound step-up.

**Known limit, stated so it is not signed by inference.** Today the gate's
execution registry declares no control-plane class operation. In a
release-restricted runtime the gate therefore refuses this route: at the
ingress when no manifest lists it, and when admission is completed even if a
profile does. Item 3 cannot yet be observed end to end there, and neither can
a first school under the boot baseline. This was already so before this
section (reproduced on the integration branch and on this change; rehearsal
gap P10) and is fixed and rehearsed separately. Nothing in this section opens
the route in a restricted runtime by itself.

## What the owner signs, and when

1. Now: a receipt over the exact SHA-256 of this file, with the signing identity
   described under Acceptance, item 1.
2. After the code lands: the new boot-policy version (Acceptance, item 3).
3. At deployment time, never an agent act: root key generation and custody
   (BR-22, BR-23); protected installation of the boot policy, its digest, the
   root public key and the boot-installation receipt per target; real target and
   cohort identities; the per-manifest `STAGED -> ENABLED` owner receipt
   (BR-17); running the first-operator bootstrap.

## What remains open for the owner

1. Recovery of release ownership when no live release owner remains (ruling
   R2). This amendment provides none: it needs a separate owner-signed
   ceremony. Until one exists, losing the last release owner (for example by
   revoking that person's platform-operator grant) permanently stops every
   release-control operation; the runtime fails closed.
2. HTTP routes for issuing and revoking a release-owner grant. The server
   operations exist (with the bound step-up above); serving them is a later
   route addition with its own catalogue entries.
