# ADR-007: Signed operation-level release authority

- **Status:** Proposed. This is an implementation contract, not evidence that
  release authority exists and not authorization for any production profile.
- **Technical owner:** BrightPath architecture owner
- **Content date:** 2026-09-04
- **Depends on:** ADR-002, ADR-003, ADR-004, ADR-005 and ADR-006
- **Product requirements:** `BP-RELEASE-ACTIVATION-001` through
  `BP-RELEASE-RECOVERY-001`
- **Owner decisions still required:** immutable ratification receipts for the
  reconciled signing, promotion, disable/recovery, compromise and revocation
  policies in OWNER-RELEASE-001; actual root and online key custody ceremonies,
  exact staged deployment selectors/cohort, and each live activation approval.
  Delegated policy is not an owner signature (TRUST-R1 remains pending).

The owner-directed full shipping target and engineering order are recorded in
[`SHIPPING_SCOPE_DECISION.md`](../../product/SHIPPING_SCOPE_DECISION.md).
Choosing a narrow pilot is not a prerequisite to implementation. Deployment
selectors govern controlled activation, not a reduction in required shipping
coverage or an exemption for dormant admitted code.

> **Current containment, not implementation:** in the checked-in source,
> `ReleaseAdmissionGuard` is the first global NestJS guard; only the two marked,
> tenant-data-free Nest liveness/readiness methods pass, and detailed readiness
> reports release authority down. Every independently served Supabase Edge
> entrypoint imports the shared outer `release-contained-serve` boundary, which
> denies a missing, malformed or hosted `SUPABASE_URL` before CORS/auth/body/DB/
> provider work and permits only literal-loopback local development/test. This
> prevents those source surfaces from masquerading as released. It does not
> implement the catalogue, manifests, selector, fence, signatures, profile state
> machine, or owner approval described below. It is also `FIXED_NOT_LIVE` for
> Edge until `docs/OWNER_ACTIONS.md` records exact redeployment and orphan-removal
> receipts; source and tests are not claims about the currently deployed bytes.

## Reconciled local implementation contract (2026-11-21)

The CTO reconciliation rule of 2026-11-21 under owner delegation makes
`OWNER-RELEASE-001.md` (2026-11-18) govern conflicts with LB-10-D10-1.
Owner ratification is pending as TRUST-R1; this amendment is not an owner
receipt. Status remains Proposed. Only local implementation with disposable
test keys is authorized. Non-conflicting LB-10-D10-1 clauses still apply.
The exact supersessions are recorded below and repeated in OWNER-RELEASE-001;
the unsigned receipt and exhaustive decision classification are in
`docs/product/owner-decisions/ADR007_RECEIPT_DRAFT.md`.

| Clause | Superseded LB-10-D10-1 text (verbatim excerpt) | Replacement under the CTO reconciliation rule of 2026-11-21 |
| --- | --- | --- |
| RC-1 | "build-attester (CI-bound KMS key; signs only the artifact-digest statement)"; "admission requires a matching build-attester statement for the exact commit and catalogue digest"; "If the build-attester cannot run (G-16 recurs) admissions stop; control 1 is never waived." | No automated process holds signing material or signs. CI produces unsigned digest/provenance evidence for owner review and human signing; exact commit/catalogue binding and admission validation remain mandatory. No CI signing-key dependency survives. |
| RC-2 | "Q-A is bound to the profile ID FIRST_SCHOOL_PORTAL_V1 and to a production cohort of exactly one tenant"; "Replace the Q-A expiry 2027-03-31 with 2027-06-30 (the entitlement expiry), keeping the second-tenant and other-profile triggers."; "a release-trust key is lost or suspected compromised a second time" | Single human signer, not a compensated/time-limited quorum. A second trusted human triggers 2-of-N through a new boot-policy version. Dates, tenant count, profile count and compromise count do not create another signer or an automatic quorum change. Compromise containment remains mandatory. Independent manifest validity/entitlement caps and per-successor receipts remain. |
| RC-3 | "a dwell of at least 24 hours between admission (the admission receipt timestamp) and the first selectable transition"; "Same-set re-binds to a new commit stay exempt (still attested, receipted and noticed)." | No mandatory admission dwell or cooling-off gate, including inherited A5/J-U03 text. Admission remains distinct from activation; every widening requires the owner, and production promotion is owner-only. Same-set rebinds retain evidence and receipt requirements, not CI attestation or notice prerequisites. |
| RC-4 | "sends a notice to two recipients on different providers"; "If no sender exists, control 3 fails and no manifest is admitted" | Out-of-band notices are not a compensating authority or admission prerequisite. Append-only transition receipts and atomic audit/outbox remain mandatory; any notice delivery cannot sign, promote or widen authority. This does not waive compromise notification obligations under counsel review. |

The historical cooling-off text already struck by J-U03 remains superseded;
RC-3 replaces the operative admission-dwell correction too. RC-2 also replaces
the corresponding A5 sunset and single-signer reversal triggers, not independent
profile/entitlement limits. Root registration remains owner-protected; runtime
registry changes may only reduce authority. Recovery/widening requires the owner
with the root key under OWNER-RELEASE-001 §3, never autonomous signing. Automation
may disable under bound abort signals, never re-enable. Owner-only promotion
uses the canonical dev-to-main merge-commit PR. No staging policy, test key or
local evidence satisfies RELEASE-AUTH-AC-012.

## Control-plane operation contract (proposed 2026-11-22)

Status: Proposed; this section is not an owner receipt. TRUST-R1 and AC-012
remain pending. The table is a proposed closed semantic catalogue, not evidence
of implemented endpoints or approval to install a boot policy. New identifiers
below are proposed spellings; the governing sources require the effects, not
these spellings. Authentication details not settled by those sources remain
blocked by the decision list below, not defaulted to an operator session.

In the source column, A means this ADR's pre-existing named section and O means
OWNER-RELEASE-001.md's numbered item. Each quotation is a verbatim source line
(indentation omitted); section/item locators survive insertion of this section.
The single human signer is the owner, not several approvals counted by key.
Submitting already signed evidence is not signing it or permission to promote.

| operation id | effect | who may invoke it | how it is authenticated | what it may never do | verbatim source line requiring the effect |
| --- | --- | --- | --- | --- | --- |
| `backend:GET /api/v1/health` | Tenant-data-free liveness | Probe caller; precise publication class open | Probe publication class, not owner signature; public versus operator session open | No tenant data or effects; no widening without owner authority | A §2: “8. tenant-data-free liveness/readiness probes.” |
| `backend:GET /api/v1/health/detailed` | Tenant-data-free readiness | Probe caller; detailed disclosure policy open | Probe publication class; public versus operator session open | No tenant data or effects; no widening without owner authority | A §2: “8. tenant-data-free liveness/readiness probes.” |
| `control-plane:release-authority.admit-artifact` | Admit exact artifact evidence, never activate | Owner supplies signatures; submitter/session policy open | Owner-signed artifact evidence, single human signer; transport authentication open | No activation, CI signing, or widening without owner authority | A §5: “immutable admission receipt proving schema, signature, provenance, catalogue,” |
| `control-plane:release-authority.admit-profile` | Admit profile initially DISABLED | Owner supplies signatures; submitter/session policy open | Owner-signed profile evidence, single human signer; transport authentication open | No implicit activation or widening without owner authority | A §5: “runtime life as `DISABLED`.” |
| `control-plane:release-authority.transition` | Activate/stage; suspend/disable; revoke/expire/supersede, only along §5 edges | Owner for widening; owner or manifest-bound abort signal for disable; other terminal initiators open | Owner-signed receipt for widening/live activation; owner with root key for re-enable; bound automated disable-only signal needs no fresh signature; owner disable session/receipt format open | No forbidden edge, terminal resurrection, or widening without owner authority; automation never re-enables and never widens | O §3: “Re-enabling, recovery to a successor manifest and any widening of authority” |
| `control-plane:release-authority.exclude-selector` | Enforce exclusion during selectable-state CAS | Transition engine only, inheriting authorized transition | Same authenticated transition, not independent operator authority | No overlap, union of profiles, or widening without owner authority | A §6: “concurrent transitions cannot create overlapping selectable manifests. A staged” |
| `control-plane:release-authority.change-cohort` | Record server-owned cohort revision/effective interval | Owner records actual identities; transport submitter open | Owner authority required for widening; exact signed receipt/session binding open | No caller-chosen membership or widening without owner authority; removing a staged member must not expose a wider baseline | O §7: “records the list at activation time.” |
| `control-plane:release-authority.fence` | Monotonic fence increment atomic with transition | Transaction engine only | Inherits authorized mutation; no standalone operator session | No fence rollback, independent grant, or widening without owner authority | A §5: “state, monotonic fence and append-only audit/outbox receipt in one transaction.” |
| `control-plane:release-authority.audit` | Append immutable control-plane audit/outbox | Transaction engine only | Inherits authenticated admission/transition; no standalone operator session | No audit replacement, signing, or widening without owner authority | A §5: “state, monotonic fence and append-only audit/outbox receipt in one transaction.” |
| `control-plane:release-authority.revoke-key` | Revoke affected key via recovery root; disable dependent profiles | Owner through recovery root; automatic dependent disable only under bound abort policy | Root-authorized owner authority; exact revocation envelope open, never an ordinary operator session alone | No key registration, unrevocation, or widening without owner authority; automation never re-enables and never widens | O §4: “whose admission depends on the key; (b) revoke the key through the recovery” |
| `control-plane:release-authority.recover` | Recover using admitted compatible successor and anti-rollback approval | Owner with root key only | Owner-signed receipt with root authority, single human signer; root/online role mapping open | No terminal resurrection, autonomous signing, or widening without owner authority; automation never re-enables and never widens | O §3: “require the owner with the root key (§10).” |
| `control-plane:release-authority.lookup` | Resolve existing admission/transition intent/effect receipt after uncertain outcome | Original authorized principal or separately authorized recovery principal; exact policy open | Read authentication/scope open; possession of an intent id is not authority | No new decision, duplicate effect, tenant data, or widening without owner authority | A §9: “typed `INDETERMINATE`; status lookup uses the existing transition, intent or” |

Automation never re-enables and never widens. Automation may disable only under
the abort signals bound in the exact manifest; it cannot hold signing material.
An operator session alone never authorizes widening, re-enabling, recovery, key
registration or production promotion. No widening without owner authority.
The continuation of O §3 is “require the owner with the root key (§10).”;
O §1 states “automated process ever holds signing material or signs. The quorum rule”.
The reconciled contract above supersedes CI signing, admission dwell and notice
prerequisites. It does not supersede root custody or per-activation receipts.
All effectful operations retain §1 identity binding, §5 serializable CAS,
atomic audit/outbox and fence, exact target/scope, and §9 unavailable versus
indeterminate behavior. Internal exclusion/fence/audit nodes are not remotely
invocable endpoints; independently executable bindings require their own gates.

### Exact boot-policy list change (proposal, not installation)

After the open decisions and required owner approval, replace the health-only
`RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS` with exactly the table's operation
ids in table order (the two existing probe ids followed by the ten proposed
ids). Bind the identical ordered array in `control_plane_operations` in a new
content-addressed, separately authenticated boot-policy version with owner
receipt, verifier/build provenance and the complete TCB adversarial suite.
Keep `CONTROL_PLANE_LIST_NOT_EXACT` for every omission, addition, duplicate or
reordering, and `CONTROL_PLANE_NOT_CATALOGUED` for every missing catalogue id.
Require exact per-operation authentication classes and no wildcard, prefix,
manifest-supplied addition or tenant-profile exemption. Preserve the eight TCB
components; these nodes refine them, not add a ninth. Root registration, boot
policy replacement, key rotation/custody and dev-to-main promotion stay protected
owner deployment acts, not runtime exemptions. This documentation changes no
backend constant and does not bypass today's health-only refusal.

### CTO decisions under delegation (2026-11-22)

These resolve the technical items below for local implementation only. They
are CTO decisions under the owner's delegation, not owner receipts; TRUST-R1
ratification, AC-012 and every custody act remain owner acts. Where two
readings existed, the more restrictive one was chosen.

- D-CP-1 Granularity: exclusion, fence and audit are internal transactional
  steps of `release-authority.transition` (and of admission), never separately
  invocable or separately catalogued. They are never gated independently, so
  A §3 does not require distinct nodes. The externally invocable control-plane
  list is therefore the two probes plus `admit-artifact`, `admit-profile`,
  `transition`, `change-cohort`, `revoke-key`, `recover` and `lookup`, in that
  order (nine ids).
- D-CP-2 Submission authentication: both are required. The owner signature
  carries authority, and an authenticated platform-operator session carries
  ingress accountability (MFA step-up, CSRF on the BFF channel, rate limit, and
  an idempotency key bound to the evidence digest). A relayed machine
  submission without an operator session is refused. A session alone never
  authorizes widening, re-enable, recovery or key registration.
- D-CP-3 Owner disable and abort signals: an owner disable needs an MFA
  stepped-up owner operator session and no fresh signature (O §3). An automated
  abort is accepted only as a server-observed signal named in the exact
  admitted manifest. Its provenance is the server's own measurement, never a
  caller-supplied flag, and a replay of the same signal id is a no-op. Expiry
  and supersession happen only by server clock and admitted successor, with no
  other initiator.
- D-CP-4 Root versus online keys: following O §3 literally, widening, re-enable,
  recovery, cohort widening and key revocation require a receipt verifiable
  against the root key. An online owner key may sign only narrowing transitions
  and disable receipts. Helpers that accept OWNER_APPROVER for WIDEN or
  ANTI_ROLLBACK must require the root-key class.
- D-CP-5 Cohort changes: classification uses the resulting effective authority,
  not list size. A change that selects any wider baseline, profile or
  population for any principal is widening (D-CP-4). Each revision updates the
  revision, fence and exclusion atomically in one serializable transaction.
- D-CP-6 Read scope: liveness is public and tenant-free. Detailed readiness and
  `lookup` are operator-only. `lookup` returns only intents created by the
  same principal, unless a separately authorized recovery operator is named in
  the admitted manifest. There is no audit browsing endpoint.
- D-CP-7 Key revocation envelope: a revocation is admitted only as a
  `brightpath.release-key-revocation.v1` document signed by a key of the root
  class. It names the revoked key id, a reason (`COMPROMISED` or `RETIRED`),
  the deployment target key, the expected control fence and an idempotency
  key bound to the document digest. The server records the time; there is no
  caller-supplied effective time. In one serializable transaction, admission
  marks the key revoked, disables every admitted profile and artifact that
  depends on it (with no re-enable path except D-CP-4 recovery), advances the
  fence and appends audit and outbox. An operator session alone never revokes.
- D-CP-8 Cohort change receipt: a cohort revision is admitted only as a
  `brightpath.release-cohort-change.v1` document naming the target key, the
  cohort id, the expected and new revision, and the digest of the new
  membership. The server, never the document, classifies the change by D-CP-5
  effective authority. A widening needs a root-class signature (D-CP-4). A
  change that is pure narrowing for every principal needs an online owner-key
  signature; an owner session alone is never enough. The revision, the fence
  and exclusion update atomically, and a stale expected revision is refused.
- D-CP-9 Recovery-operator lookup: no admitted manifest field names a recovery
  operator yet, so `lookup` stays limited to the original principal until a
  manifest schema version adds that field under owner authority.
- Still owner acts (not decided here): the custody ceremony,
  suspected-compromise cutoff evidence, real deployment and cohort identities,
  TRUST-R1 ratification and the AC-012 boot-installation receipt.

### Open for owner/CTO decision

- Identifier granularity: the table proposes separate exclusion/fence/audit and
  recovery nodes; §3 permits equivalent aliases and requires distinct nodes for
  independently gated effects. The alternative is internal transactional steps
  under one transition node. Approve exact catalogue bindings before installing
  this proposed list; neither reading permits independently callable raw writes.
- Submission authentication: signed immutable evidence may be relayed by a
  machine without signing, versus requiring an owner/operator session as well.
  The sources settle signature authority, not ingress/session protocol, MFA,
  session lifetime, CSRF, rate limits or replay envelope for these operations.
- Owner disable: §3 allows no fresh signature; an authenticated owner operator
  session versus a signed disable receipt is not settled. Bound abort signals
  likewise need an exact authenticated provenance/replay protocol, not an
  unauthenticated boolean. Other expiry/supersession initiators are unspecified.
- Root versus online roles: current transition helpers check WIDEN and
  ANTI_ROLLBACK receipts against OWNER_APPROVER; O §3 requires the root key for
  re-enable/recovery/any widening. Direct root signing versus root-authorized
  online signing, including cohort changes and revocation envelopes, needs an
  explicit decision; existing helper behavior does not resolve this difference.
- Cohort narrowing versus widening: removing cohort membership can select a
  wider baseline. Classify the resulting effective authority, not list size;
  decide receipt binding and atomic revision/fence/exclusion update semantics.
- Read/status scope and probe disclosure: public tenant-free probes versus
  operator-only detailed readiness; original principal versus scoped recovery
  operator for intent lookup. No source grants arbitrary audit browsing.
- Compromise rotation uses protected root registration plus re-admission, not a
  runtime grant. Exact custody ceremony, suspected-compromise cutoff evidence,
  real deployment/cohort identities and owner ratification remain owner acts.

## Context

BrightPath deploys independently versioned marketing, portal/PWA, NestJS,
Flutter, database-migration and generated-client artifacts. The current backend
has a broad **development** controller/OpenAPI surface, while routes, jobs,
callbacks, provider adapters and client discovery are not yet governed by one
exhaustive release contract. No production release profile is approved, so the
checked-in temporary boundaries are designed to deny that product surface. The
measured stale Edge deployment remains an explicit production blocker rather
than being relabelled by this source repair. A feature-name flag cannot safely
authorize those independent reads, writes and effects.
Client navigation is not an authority boundary, and process-local state on a
warm Vercel instance cannot be release authority.

The platform therefore needs evidence of both:

1. which exact operation types exist in an exact artifact set; and
2. which of those operation types may execute for one exact deployment scope.

The design must have an external boot trust root rather than letting a manifest
authorize its own verifier. It must also distinguish revoking future authority
from erasing an external action or bearer capability that already exists.

## Decision

BrightPath will use an independently anchored boot policy, a content-addressed
artifact manifest and a signed profile manifest. No layer may expand the
authority granted by the layer above it.

### 1. Identifier contract

The following namespaces are disjoint and MUST NOT be aliased:

- `catalogue_operation_id` identifies one immutable operation **type** in the
  build catalogue and release allowlist;
- `intent_id` identifies one logical mutation requested by a user or machine;
- `request_id` identifies one transport or worker attempt;
- `idempotency_key` is an opaque replay key bound to
  `catalogue_operation_id + intent_id + actor/principal + tenant/resource scope
  + canonical semantic-request digest`; and
- `effect_id` identifies one durable server-side effect node admitted for that
  intent. Each catalogue operation declares `NONE`, `ZERO_OR_ONE` or a bounded
  per-item/effect-graph cardinality. Retry reproduces or reconciles the same
  server-issued effect identity/set and cannot add an undeclared effect.

A route parameter, request field, provider value or client-supplied identifier
never selects a `catalogue_operation_id` or grants release authority.

### 2. Independently authenticated boot policy and fixed TCB

An immutable boot-policy bundle is provisioned independently of both manifests.
Its exact bytes and digest bind:

- the verifier executable/bundle digest and accepted manifest-schema digests;
- trusted key IDs, algorithms and **public verification material**;
- action-specific signer roles and quorum rules;
- the key-registry/revocation root and recovery-root identity;
- the exact Vercel project/environment identities to which it applies; and
- the closed list of trusted control-plane `catalogue_operation_id` values.

The boot-policy digest and root verification material are installed through an
owner-controlled protected Vercel configuration/release path and are checked
against the reviewed source/build receipt before readiness. Neither an artifact
manifest nor a profile manifest may declare a new trusted key, algorithm,
quorum, verifier, schema, environment or control-plane operation. Updating the
boot policy requires a separately authenticated, content-addressed deployment
and owner receipt; it is never an ordinary profile transition.

Public verification material is deliberately available to verifiers. Private
signing material is never stored in the repository, artifact, manifest, log or
ordinary Vercel runtime configuration. OWNER-RELEASE-001 §6 requires an offline
hardware root and backup plus non-exportable human signing custody; actual key
generation, custody evidence and protected installation remain owner acts.

The trusted computing base (TCB) is exactly:

1. the strict schema/signature/boot-policy verifier;
2. the boot-policy, key-revocation and authoritative clock/effective-window
   reader;
3. the deployed-artifact/catalogue identity probe;
4. the manifest admission and activation compare-and-swap engine;
5. the durable profile-generation/fence reader and operation gate;
6. the append-only control-plane audit/outbox writer;
7. the disable-only incident recovery path; and
8. tenant-data-free liveness/readiness probes.

The corresponding control-plane operations are authenticated under their exact
boot-policy class; they are not tenant-profile operations. They cannot read or
mutate ordinary tenant business data, initiate a provider effect, issue a byte
capability or expand their own list. Adding a ninth component or a new exempt
operation requires a new boot-policy version, provenance, owner approval and the
complete TCB adversarial suite.

Public marketing, leads, login/recovery, version policy, provider callbacks,
reconciliation and bootstrap are **not** implicitly part of the TCB. Each has a
normal catalogue entry and a least-privilege publication/authentication class.

### 2a. Local staging boot policy (amendment 2026-11-20, INV-AUTHZ-045)

Decided under the owner's delegation of 2026-11-20 (decision D2). A local
staging stack may boot under a **staging boot policy** so the release-gated
journeys can be exercised before production trust decisions exist. It is a
separate boot policy, never a weaker path through the production one:

- its bytes, digest and signing key live outside the repository on the staging
  host only; the repository holds neither the private key nor a default policy;
- it binds exactly one explicit development/test environment identity, and the
  runtime classifier that decides release restriction
  (`isReleaseRestrictedRuntime`) is the only gate; a release-restricted runtime
  that is offered a staging boot policy refuses to become ready;
- its trusted keys, manifests and admitted requirements have no effect in any
  other environment, and no evidence produced under it is a production claim or
  satisfies RELEASE-AUTH-AC-012;
- it is verified by a separate, minimal staging verifier
  (`staging-boot-policy.loader.ts`: SHA-256 pin, Ed25519 over canonical JSON,
  key id, environment binding, expiry). It does NOT use the production
  `verifyBootPolicy` / `admitProfileManifest` schema or envelope, so a passing
  staging run is no evidence that production verification works; those helpers
  are proven only by their own tests and by the RELEASE-AUTH-AC-012 production
  path. There is no environment flag, default admitted set or unsigned shortcut.
- a staging manifest carries `not_after` and is refused once expired; the
  resulting admission set is immutable after startup, and a restricted runtime
  offered any staging release variable (policy, digest, manifest or
  environment identity) refuses to become ready.

### 3. Build-time operation catalogue and artifact manifest

Every executable entry point and independently authorizable effect has one
stable `catalogue_operation_id`, including:

- public, pre-authenticated, authenticated and BFF HTTP routes;
- sync commands and pull datasets;
- upload reserve/confirm/attach/read/cleanup and export operations;
- event publication/delivery and push registration/delivery;
- provider initiation, callback, status and reconciliation;
- scheduled/queued jobs and each independently executable downstream effect;
- migrations and operational data transforms where execution is selectable; and
- administrative, bootstrap, control-plane and recovery operations.

The catalogue is a graph, not a flat route list. One semantic operation node
may enumerate multiple equivalent transport/handler bindings only when their
authentication, scope, canonical input and effect semantics are identical.
Those aliases share its `catalogue_operation_id`, intent/idempotency namespace
and result. A route/job that may trigger independently gated downstream effects
references distinct child operation nodes; execution gates and records the root
and every reached child. A repeated binding is valid only when declared as an
alias of that node; an accidental duplicate or an unbound entry fails.

The catalogue maps each ID to an atomic product requirement and acceptance set,
owning artifact, profile-scope kind, authentication class, actor/resource
authorization, data class, identifier/idempotency/effect behavior, dependencies,
provider/legal/operational gates, compatible client contracts, signals and
containment/recovery path. A parent feature, wildcard, controller prefix, role or
UI flag cannot substitute for an atomic entry.

Missing, duplicate, unrecognized, cyclic, family-only or orphan metadata fails
the production build and startup. A globally unreleased candidate is absent
from deployable controllers, OpenAPI/generated SDK discovery and the executable
catalogue. An operation present for another supported profile may be compiled
but is undiscoverable and denied in a profile that does not enable it.

The signed artifact manifest binds the complete immutable deployable set:
backend functions/build/runtime configuration, portal/PWA and marketing assets,
Android/iOS artifacts and channels, ordered migrations, Edge Functions/jobs,
OpenAPI and generated clients, lockfiles/SBOM, provenance, compatibility bounds,
the complete catalogue digest and every applicable configuration/profile-schema
digest. A mutable tag, branch, URL or repository commit alone is insufficient.

### 4. Signed profile manifest

A profile manifest references exactly one admitted compatible artifact manifest
and contains:

- schema version, profile-manifest ID/digest, predecessor, monotonic sequence and
  effective/expiry interval;
- exact environment, surface/channel and tagged profile scope selector;
- for a staged profile, the exact server-owned cohort selector and revision;
- the complete enabled `catalogue_operation_id` set and dependency closure;
- atomic requirement, acceptance and evidence bindings;
- configuration, provider, legal and operational evidence digests;
- quotas and measured policy values that are legitimately profile-specific;
- issuer, key IDs, algorithm references, signatures and approval receipt;
- compatibility window, rollout signals/abort thresholds and recovery identity;
  and
- suspension, revocation, compromise and containment controls.

It does not contain trusted public keys, choose its verifier/quorum or introduce
an operation absent from the artifact catalogue. Unknown fields or versions,
duplicate operations, incomplete dependencies, wrong artifact/environment/
scope, stale evidence, a non-monotonic sequence, an invalid time window, a
revoked/unauthorized signer or insufficient quorum fails admission closed.

### 5. Admission is not activation

Authoring and admission are evidence production, not runtime activation states.
A candidate manifest is either rejected with typed findings or receives an
immutable admission receipt proving schema, signature, provenance, catalogue,
dependency, compatibility and policy validation. An admitted manifest begins
runtime life as `DISABLED`.

The runtime state machine is exactly the product contract:

```text
DISABLED → STAGED | REVOKED | EXPIRED | SUPERSEDED
STAGED → ENABLED
STAGED → DISABLED | REVOKED | EXPIRED | SUPERSEDED
ENABLED → SUSPENDED | REVOKED | EXPIRED | SUPERSEDED
SUSPENDED → ENABLED | REVOKED | EXPIRED | SUPERSEDED
```

`NOT_LISTED` is catalogue absence, not a state. `REVOKED`, `EXPIRED` and
`SUPERSEDED` are terminal for that manifest version. Restoring old behavior
requires an admitted successor manifest (which may bind the prior artifact set)
and anti-rollback approval; a terminal row is never resurrected.

Each transition is an effectful catalogue mutation with one stable `intent_id`,
bound `idempotency_key`, per-attempt `request_id` and server `effect_id`/receipt.
Its durable compare-and-swap covers manifest identity, sequence, current state,
selector exclusion constraints and profile generation. It commits the new
state, monotonic fence and append-only audit/outbox receipt in one transaction.
A failed transition retains the last committed state. A lost response is looked
up by the same intent/effect identity; it is not repeated as a new decision.

### 6. Deterministic selection; no caller-chosen profile

Every catalogue entry declares one tagged `profile_scope_kind`. Null never means
global. The gate derives one selection context from trusted server state:

- the Vercel environment and deployed artifact-set digest;
- a configured publication host or native distribution channel;
- an explicit `PUBLICATION`, `TENANT(tenant_id)` or
  `SCHOOL(tenant_id, leaf_school_id)` scope;
- the current authorized resource relationship; and
- an optional server-owned cohort assignment, revision and effective interval.

Request headers, query parameters, token custom claims, object paths and callback
payloads cannot override that context. Tenant or school switching and resource
movement recompute the context from current durable relationships; stale cohort
membership or a former scope cannot follow the actor.

Each manifest is a complete profile, never a delta to union with another
manifest. For one exact selection context the algorithm is:

1. select the one compatible `STAGED` manifest only when the current durable
   cohort assignment exactly matches its scope and revision;
2. otherwise select the one compatible cohort-free `ENABLED` manifest; and
3. deny when there is no match or more than one match at either tier.

The database uses serializable/CAS admission plus exclusion/uniqueness rules so
concurrent transitions cannot create overlapping selectable manifests. A staged
profile replaces the enabled baseline for its cohort; operation sets are never
merged. Public/pre-auth traffic uses its bound host/channel publication context.

A provider callback is first cryptographically authenticated under the
catalogue entry's provider class. Its configured merchant/account/key identity
and durable `effect_id` are then mapped server-side to exactly one provider,
tenant, school and profile scope. Callback fields cannot confer actor authority
or select a more permissive profile.

### 7. Enforcement and Vercel cross-instance fencing

The server/worker derives the `catalogue_operation_id` from the invoked handler
or job definition and evaluates, in order:

```text
exact operation is present in the deployed catalogue
AND exactly one current manifest is selected from trusted context
AND that manifest and every required dependency enable the operation
AND the catalogue entry's declared authentication class succeeds
AND its actor/resource authorization and relationship scope succeeds
AND entitlement, quota, elevation and data-policy checks succeed
AND provider, legal and operational gates permit this execution
AND the current durable profile generation/fence still permits the boundary
```

“Authentication class” is operation-specific: public, pre-authenticated, user,
machine, provider-callback, control-plane and reconciliation classes do not all
require or trust the same kind of principal. All still receive the declared
rate-limit, scope and abuse controls.

The authoritative durable activation row lives in shared storage, never only in
Vercel process memory. A transition increments a monotonic profile generation
and commits its revocation fence. Until an owner approves and evidences a bounded
revocation SLO/coherency design, positive authorization decisions are not cached
across protected boundaries; every protected existence read, reservation,
enqueue and effect-admission boundary checks current durable state. Negative
cache entries may reduce load but cannot widen authority.

Effect admission and revocation serialize on the same profile fence. The winner
of the durable transaction is unambiguous: either revocation commits first and
no new effect can be admitted, or an effect records `DISPATCH_COMMITTED` with
its `effect_id` and profile generation first and is thereafter an already-started
fact subject only to reconciliation/containment.

A protected read records the generation at admission, performs its scoped query
and serialization, then rechecks the durable generation immediately before the
first response byte. A mismatch discards the result. Streaming/ranged responses
also recheck between profile-bounded chunks and cancel the upstream stream on a
mismatch. Revocation cannot recall bytes already buffered or in flight, so every
profile must declare and evidence the maximum encoded non-streamed response,
stream chunk/range size and check interval for each protected data class; the
path remains disabled when those bounds are absent. Thus a warm Vercel instance
holding an older generation cannot **begin** a protected response, reservation,
enqueue or new effect after the newer fence is acknowledged, and any response
already in flight is limited to the declared byte/time exposure rather than
misrepresented as recallable.

Workers carry the exact catalogue, intent and effect identities, then rederive
resource scope and recheck the fence at every new-effect boundary. Client
capability projections are UX hints only.

### 8. Signed byte capabilities have a bounded revocation window

NestJS gates reserve/issue, confirm, scan, attach, read and cleanup as distinct
catalogue operations. It may issue an exact staging-object, one-purpose,
short-lived bearer URL only after an authorized reservation. The approved client
uses that capability for one streamed request, but BrightPath treats the token as
replayable to that exact staging object until expiry unless retained provider
evidence proves a one-use/write-once guarantee.

Suspension/revocation stops **new issuance**. It cannot make an already-issued
external storage URL consult the BrightPath manifest. Until that URL expires,
the provider may still accept an authorized upload; those bytes remain
quarantined, unlinked and unreadable. Normal confirm/attach is denied after its
operation or reservation is revoked. A separately catalogued reconciliation or
cleanup operation may inspect, quarantine, retain or delete the object without
making it a usable attachment.

Confirmation binds the observed size, detected type/signature, digest and any
provider version identity. A replay or overwrite of the staging key can never
change a confirmed attachment: before `USABLE`, the implementation must either
(a) prove provider-enforced one-use/write-once semantics, (b) promote the exact
confirmed version to a new immutable final object that the upload token cannot
address, or (c) wait for token expiry and reverify unchanged bytes. Otherwise
scan/attach remains denied and reconciliation quarantines the conflict.

Likewise, an already-issued private-read bearer URL cannot be revoked live. Its
expiry is the declared exposure bound. A data class requiring tighter revocation
uses the NestJS byte proxy instead of a direct read URL. The proxy rechecks before
each profile-bounded request/range/chunk and cancels on a fence mismatch; bytes
already buffered or in flight remain a declared bounded exposure, not an
“immediate recall” guarantee.

### 9. Already-started effects and uncertain outcomes

Suspension/revocation prevents new reads, reservations and effects but cannot
erase external reality. A separately catalogued least-privilege reconciliation
operation may authenticate a late callback, query provider status, record the
one factual outcome, release/retain a reservation, notify the incident path or
perform an explicitly approved compensation for an `effect_id` whose durable
admission predates the fence. It cannot initiate an unrelated charge, message,
export or grant user access.

Database/store failure before any reservation or effect could commit returns a
typed unavailable/refused result without inventing an `effect_id` or
reconciliation claim. Only when a named durable transition/reservation/effect
may have committed and its outcome cannot yet be proven does the response become
typed `INDETERMINATE`; status lookup uses the existing transition, intent or
effect identity and never authorizes a duplicate.

### 10. Compatibility, provenance and recovery

The artifact/profile pair declares compatible portal/PWA/native/API/SDK,
database and manifest versions plus the measured old-client coexistence window.
Unknown or expired clients receive a typed recoverable response. Staging and
canary exercise the exact promoted artifacts.

Promotion provenance binds the reviewed PR evidence, canonical `dev` head and
the two-parent `dev → main` merge required by ADR-004. A valid signature cannot
legitimize invalid ancestry, mutable build inputs, stale generated contracts,
incompatible migrations or missing evidence.

Clock rollback, replay and sequence downgrade are rejected using shared durable
state. Recovery chooses an admitted compatible successor and its rehearsed
rollback or forward-recovery plan; it never guesses a nearest profile. Key
compromise follows the separately protected recovery root and owner-approved
policy, preserving evidence while preventing affected new admissions.

## Failure behavior

- Missing, corrupt, stale or ambiguous authority denies the dependent operation
  while retaining only independently healthy TCB paths.
- Failure before a durable transition/effect can commit is typed unavailable;
  uncertainty after a possible commit is typed indeterminate and reconciled by
  the existing identity.
- A bad rollout signal suspends the exact manifest/scope and invokes its bound
  abort and recovery decision.
- Artifact/profile incompatibility fails readiness before traffic.
- Boot-policy, verifier, key-registry, clock, fence-store or audit inconsistency
  prevents new admission/activation/effects; it never falls back to an older
  cached allow decision.

## Acceptance criteria

- **RELEASE-AUTH-AC-001 — Identifier and total-catalogue proof:** an independent
  inventory enumerates every route and non-route effect under one immutable
  `catalogue_operation_id`; mutation of any mapping or substitution with an
  `intent_id`, `request_id`, `idempotency_key` or `effect_id` fails the applicable
  build/startup/publication gate. Alias-equivalence and multi-effect graph
  mutations prove each invocation gates the root and exact bounded child effect
  set without duplicate or extra effects.
- **RELEASE-AUTH-AC-002 — Independent trust root:** replacement of verifier,
  boot-policy, schema, public verification material, key ID, algorithm, quorum,
  project/environment or catalogue bytes without the separately authenticated
  boot-policy update fails readiness. A self-declared manifest key proves
  nothing.
- **RELEASE-AUTH-AC-003 — Exact state machine:** every permitted and forbidden
  product transition—including terminalizing a never-staged `DISABLED`
  manifest—terminal-state replay, lost response, partial persistence,
  successor/anti-rollback path and concurrent CAS has deterministic evidence.
- **RELEASE-AUTH-AC-004 — Deterministic selection:** tests cover overlapping
  selectors, concurrent activation, staged replacement versus enabled baseline,
  tenant/school switching, resource movement, cohort revision, host/channel
  mismatch and caller-supplied selector attempts. Ambiguity always denies.
- **RELEASE-AUTH-AC-005 — Fixed TCB:** removing/corrupting each of the eight TCB
  components—including clock denial, rollback and boundary skew—fails safely;
  attempts to add an exempt operation, perform a tenant effect, widen scope or
  let the TCB authorize itself fail mutation/adversarial tests and boot-policy
  verification.
- **RELEASE-AUTH-AC-006 — Full execution envelope:** direct HTTP, same-origin
  BFF, native Bearer, sync, event, push, cron, queue, public/pre-auth,
  control-plane, reconciliation, provider callback and outbound-provider paths
  enforce their declared class and deny a disabled operation.
- **RELEASE-AUTH-AC-007 — Cross-instance revocation:** adversarial Vercel-instance
  tests revoke between read admission, database read, serialization, first byte,
  chunk/range boundaries and last byte. A warm stale process cannot begin a new
  protected response, reservation, enqueue or effect after the durable fence;
  already in-flight bytes stay within the declared bounds, and the
  effect/revocation race has exactly one transactionally recorded winner.
- **RELEASE-AUTH-AC-008 — Byte-capability reality:** revocation before and after
  URL issuance, token replay/staging overwrite, upload acceptance until external
  expiry, denied confirmation, immutable promotion or expiry/reverification,
  quarantine/cleanup and private-read/proxy mid-stream revocation prove the
  declared bounded exposure without claiming live recall.
- **RELEASE-AUTH-AC-009 — Provider mapping and reconciliation:** forged,
  replayed, wrong-account, cross-tenant and ambiguous callbacks fail before
  profile selection; a valid late outcome updates only its prior `effect_id`, and
  no new provider effect begins after the fence.
- **RELEASE-AUTH-AC-010 — Uncertainty semantics:** failure before possible commit
  is unavailable and creates no fake reconciliation identity; failure after a
  possible commit is indeterminate and converges through the original identity
  without a duplicate effect.
- **RELEASE-AUTH-AC-011 — Coexistence and provenance:** supported old/new clients
  are tested across old/new server/schema/profile states, while exact Vercel,
  web, native, migration, generated-contract, protected-branch, rollout and
  recovery receipts are content-addressed and replayable.
- **RELEASE-AUTH-AC-012 — Owner gate:** no manifest reaches `ENABLED`, no key is
  treated as trusted and no production claim is made until all owner decisions
  at the top of this ADR have immutable decision receipts.
- **RELEASE-AUTH-AC-013 — Staging boot policy is environment-bound:** a
  release-restricted runtime offered a staging boot policy refuses readiness; a
  development/test runtime admits only the requirements of a manifest verified
  against that staging policy; a manifest signed by an untrusted key or bound to
  another environment admits nothing. Each clause is mutation-proven
  (INV-AUTHZ-045). AC-012 trust ("no key is treated as trusted") refers to
  production boot policies only.

## Consequences

- Release authority is operation-level and mechanically exhaustive rather than
  a feature-name convention.
- Build publication, manifest admission and profile activation are separate
  facts; none is evidence for another.
- The explicit boot root terminates recursive trust, at the cost of a deliberately
  small independently governed TCB.
- Revocation fences and cuts off access at the declared BrightPath-controlled
  request/range/chunk boundaries; external
  bearer URLs and already-started provider effects use bounded exposure and
  reconciliation rather than impossible guarantees.
- Implementation is substantial. Until the catalogue, boot root, selector,
  fence, full execution envelope and evidence suite exist, this ADR remains a
  proposed release blocker rather than a production capability.

## Falsification

This decision is false if an executable effect lacks a catalogue entry, a caller
can choose or ambiguously match authority, a manifest can replace its trust root,
a warm instance can act after the committed fence, a disabled path works through
another transport, a bearer URL is described as live-revocable when it is not,
an uncertain pre-effect failure invents reconciliation, or signatures bypass
artifact compatibility, provenance, evidence or owner authority.
