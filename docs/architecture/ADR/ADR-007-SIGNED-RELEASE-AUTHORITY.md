# ADR-007: Signed operation-level release authority

- **Status:** Proposed. This is an implementation contract, not evidence that
  release authority exists and not authorization for any production profile.
- **Technical owner:** BrightPath architecture owner
- **Content date:** 2026-09-04
- **Depends on:** ADR-002, ADR-003, ADR-004, ADR-005 and ADR-006
- **Product requirements:** `BP-RELEASE-ACTIVATION-001` through
  `BP-RELEASE-RECOVERY-001`
- **Owner decisions still required:** TRUST-R2 acceptance of this reviewed ADR
  edit (RC-8). When given, R2 accepts this ADR's full text,
  including the two sections marked “proposed 2026-11-22” — “Control-plane
  operation contract (proposed 2026-11-22)” and “Boot-installation receipt
  contract (proposed 2026-11-22)” — with OD-1..OD-8 accepted as the settled
  D-AC12-1..8 answers for local implementation. Separately, the owner acts
  OWNER-RELEASE-001 §§6-8 reserve: the actual root and online key custody
  ceremonies, the exact staged deployment selectors/cohort, each live activation
  approval, and the first-production-exposure receipt of D10-8(b). The
  reconciled policy text is already ratified by TRUST-R1
  (`docs/product/owner-decisions/ADR007_TRUST_R1_RECEIPT.md`, RC-8); delegated
  policy is still not an owner signature. Single-human signing does not defend
  against owner malice or takeover of the owner's accounts plus token (RC-8).
  - TRUST-R2 acceptance confirms whether RC-1's no-automated-holder rule extends
    to disposable staging test keys; until accepted, staging signing is test
    evidence only and never satisfies AC-012.
  - A root threshold above 1 installs only through the new boot-policy version
    that a second trusted human triggers (RC-2, O §1, D10-1). Until such a
    version exists a root threshold other than exactly 1 is refused with
    `QUORUM_UNSATISFIABLE:<action>` (`MAX_THRESHOLD = 1`,
    `boot-policy-verifier.helper.ts`), and that same boot-policy version admits the
    receipt-schema version naming the permitted key set, so no separate owner
    act stands between the second human and the 2-of-N install (BR-2, BR-12).
  - No ratified clause grants a staging manifest authority to publish
    school-scoped capability data, a reconciliation or cleanup operation
    authority to delete or retain the provider object, or a compensation
    effect's approving authority. Each is refused by default until an owner
    decision grants it (§8, §9, §2a).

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
TRUST-R1 ratified this reconciled decision text on 2026-11-24 (RC-8); accepting
this ADR edit is TRUST-R2, a separate owner act, so this amendment is still not
an owner receipt. Status remains Proposed. Only local implementation with
disposable test keys is authorized. Non-conflicting LB-10-D10-1 clauses still
apply.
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

Status: Proposed; this section is not an owner receipt. AC-012 remains open and
TRUST-R1 is ratified (RC-8). The table is a proposed closed semantic catalogue,
not evidence of implemented endpoints or approval to install a boot policy.
The identifiers below are the one exact closed list bound in the boot policy
(A §2, D-CP-1); no other spelling, alias or additional id may be bound, and
`CONTROL_PLANE_LIST_NOT_EXACT` refuses any deviation.
Authentication details not settled by those
sources remain blocked by the decision list below, not defaulted to an operator
session.

In the source column, A means this ADR's pre-existing named section and O means
OWNER-RELEASE-001.md's numbered item. Each quotation is a verbatim source line
(indentation omitted); section/item locators survive insertion of this section.
The single human signer is the owner, not several approvals counted by key.
Submitting already signed evidence is not signing it or permission to promote.

| operation id | effect | who may invoke it | how it is authenticated | what it may never do | verbatim source line requiring the effect |
| --- | --- | --- | --- | --- | --- |
| `backend:GET /api/v1/health` | Tenant-data-free liveness | Probe caller; liveness is public and tenant-free (D-CP-6) | Probe publication class, not owner signature; public and tenant-free (D-CP-6) | No tenant data or effects; no widening without owner authority | A §2: “8. tenant-data-free liveness/readiness probes.” |
| `backend:GET /api/v1/health/detailed` | Tenant-data-free readiness | Probe caller; detailed readiness is operator-only (D-CP-6) | Probe publication class; operator session required (D-CP-6) | No tenant data or effects; no widening without owner authority | A §2: “8. tenant-data-free liveness/readiness probes.” |
| `control-plane:release-authority.admit-artifact` | Admit exact artifact evidence, never activate | Release-approver signer class only, the owner under Q-A (D10-1); submitter also holds an authenticated MFA-stepped-up operator session (D-CP-2) | Release-approver owner-signed artifact evidence, single human signer, plus an authenticated operator session for ingress accountability (D-CP-2, D10-1) | No activation, CI signing, or widening without owner authority | A §5: “immutable admission receipt proving schema, signature, provenance, catalogue,” |
| `control-plane:release-authority.admit-profile` | Admit profile initially DISABLED | Release-approver signer class only, the owner under Q-A (D10-1); submitter also holds an authenticated MFA-stepped-up operator session (D-CP-2) | Release-approver owner-signed profile evidence, single human signer, plus an authenticated operator session for ingress accountability (D-CP-2, D10-1) | No implicit activation or widening without owner authority | A §5: “runtime life as `DISABLED`.” |
| `control-plane:release-authority.transition` | Activate/stage; suspend/disable; revoke/expire/supersede, only along §5 edges | Owner for widening and recovery; the owner's T4 emergency-disable signer for `STAGED → DISABLED`, `ENABLED → SUSPENDED`, `→ REVOKED` and cohort removal; a named stop-only backup-contact emergency-suspend key for `STAGED → DISABLED` and `ENABLED → SUSPENDED` only; or a manifest-bound abort signal for disable; expiry and supersession only by server clock and admitted successor (D-CP-3, D10-1, D10-6) | Owner-signed receipt for widening/live activation; owner with root key for re-enable and recovery; the two stop edges accept either the owner's MFA stepped-up session with no fresh signature or the owner's T4 emergency-disable signature, one owner act read one way (D-CP-3, D10-6, O §3); a cohort removal or `→ REVOKED` transition needs the emergency-disable signature (D10-3, D10-6); bound automated disable-only signal needs no fresh signature | No forbidden edge, terminal resurrection, or widening without owner authority; automation never re-enables and never widens | O §3: “Re-enabling, recovery to a successor manifest and any widening of authority” |
| `control-plane:release-authority.exclude-selector` | Enforce exclusion during selectable-state CAS | Transition engine only, inheriting authorized transition; internal step, never separately invocable and not in the boot-policy list | Same authenticated transition, not independent operator authority | No overlap, union of profiles, or widening without owner authority | A §6: “concurrent transitions cannot create overlapping selectable manifests. A staged” |
| `control-plane:release-authority.change-cohort` | Record server-owned cohort revision/effective interval | Owner records actual identities through an authenticated operator session (D-CP-2) | Root-class signed receipt for widening (D-CP-4, D-CP-8); a narrowing profile transition needs no fresh signature (O §3); a cohort removal needs the emergency-disable signature (D10-3, D10-6) | No caller-chosen membership or widening without owner authority; removing a staged member must not expose a wider baseline | O §7: “records the list at activation time.” |
| `control-plane:release-authority.fence` | Monotonic fence increment atomic with transition | Transaction engine only; internal step, never separately invocable and not in the boot-policy list | Inherits authorized mutation; no standalone operator session | No fence rollback, independent grant, or widening without owner authority | A §5: “state, monotonic fence and append-only audit/outbox receipt in one transaction.” |
| `control-plane:release-authority.audit` | Append immutable control-plane audit/outbox | Transaction engine only; internal step, never separately invocable and not in the boot-policy list | Inherits authenticated admission/transition; no standalone operator session | No audit replacement, signing, or widening without owner authority | A §5: “state, monotonic fence and append-only audit/outbox receipt in one transaction.” |
| `control-plane:release-authority.revoke-key` | Revoke affected key via recovery root; disable dependent profiles | Owner through recovery root; automatic dependent disable only under bound abort policy | Root-authorized owner authority via the `brightpath.release-key-revocation.v1` document (D-CP-7), never an ordinary operator session alone | No key registration, unrevocation, or widening without owner authority; automation never re-enables and never widens | O §4: “whose admission depends on the key; (b) revoke the key through the recovery” |
| `control-plane:release-authority.recover` | Recover using admitted compatible successor and anti-rollback approval | Owner with root key only | Owner-signed receipt with root authority, single human signer; root/online roles fixed by D-CP-4 | No terminal resurrection, autonomous signing, or widening without owner authority; automation never re-enables and never widens | O §3: “require the owner with the root key (§10).” |
| `control-plane:release-authority.lookup` | Resolve existing admission/transition intent/effect receipt after uncertain outcome | Original authorized principal only until a manifest schema names a recovery operator (D-CP-6, D-CP-9) | Operator-only read scope (D-CP-6); possession of an intent id is not authority | No new decision, duplicate effect, tenant data, or widening without owner authority | A §9: “typed `INDETERMINATE`; status lookup uses the existing transition, intent or” |

Automation never re-enables and never widens. Automation may disable only under
the abort signals bound in the exact manifest; it cannot hold signing material.
An operator session alone never authorizes widening, re-enabling, recovery, key
registration or production promotion. No widening without owner authority.
D10-6 decides the T4 role, and the ADR takes it as written: “The
emergency-suspend key may sign the first two; emergency-disable may also REVOKE
(terminal; a successor manifest and anti-rollback approval restore service) and
remove cohort members. The owner holds emergency-disable (T4).” The owner's T4
token is therefore the emergency-disable signer: it may sign `STAGED → DISABLED`
and `ENABLED → SUSPENDED`, `→ REVOKED` — terminal, so a successor manifest and
anti-rollback approval restore service — and cohort removal. Only when the owner
names a backup contact does that contact hold a separate stop-only
emergency-suspend key, which may sign `STAGED → DISABLED` and
`ENABLED → SUSPENDED` and never REVOKE, promotion, cohort change or widening
(D10-6, J-C15; D10-1). A cohort removal uses the emergency-disable signature
(D10-3), not an operator session and not a manifest-bound abort signal. The two
stop edges have one reading: the owner may act through an MFA stepped-up session
with no fresh signature (O §3) or through the T4 emergency-disable signature
(D10-6). Both are the same single owner's narrowing act, so neither reading
widens authority, and the signature is required where the effect is terminal or
changes cohort membership.
The continuation of O §3 is “require the owner with the root key (§10).”;
O §1 states “automated process ever holds signing material or signs. The quorum rule”.
The reconciled contract above supersedes CI signing, admission dwell and notice
prerequisites. It does not supersede root custody or per-activation receipts.
All effectful operations retain §1 identity binding, §5 serializable CAS,
atomic audit/outbox and fence, exact target/scope, and §9 unavailable versus
indeterminate behavior. Internal exclusion/fence/audit nodes are not remotely
invocable endpoints; independently executable bindings require their own gates.

### Exact boot-policy list change (proposal, not installation)

The semantically catalogued set is the twelve-row table above. Three rows -
`exclude-selector`, `fence` and `audit` - are internal transactional steps of
`release-authority.transition` and of admission, never separately invocable and
never separately catalogued as endpoints (D-CP-1). After the open decisions and
required owner approval, replace the health-only
`RELEASE_AUTHORITY_CONTROL_PLANE_OPERATIONS` with exactly the nine externally
invocable ids in table order: the two existing probe ids followed by
`admit-artifact`, `admit-profile`, `transition`, `change-cohort`, `revoke-key`,
`recover` and `lookup`. That is the one exact list; the three internal steps are
not members of it and there is no second reading. Bind the identical ordered
array in `control_plane_operations` in a new content-addressed, separately
authenticated boot-policy version with owner receipt, verifier/build provenance
and the complete TCB adversarial suite.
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
are CTO decisions under the owner's delegation, not owner receipts; TRUST-R2
acceptance (RC-8), AC-012 and every custody act remain owner acts. Where two
readings existed, the more restrictive one was chosen.

- D-CP-1 Granularity: exclusion, fence and audit are internal transactional
  steps of `release-authority.transition` (and of admission), never separately
  invocable or separately catalogued. A §3 requires a stable
  `catalogue_operation_id` for every independently authorizable effect; these
  three are not independently authorizable, so the `transition` node's own gate
  and identifier cover them, and any of them found independently executable
  needs its own identifier and gate. The externally invocable control-plane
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
  stepped-up owner operator session and no fresh signature (O §3), and the
  owner's T4 emergency-disable signature is the other accepted form of the same
  two stop edges — one owner act, one reading (D10-6). An automated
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
- D-CP-8 Cohort change receipt: a cohort change that widens any principal's
  effective authority needs a root-class signature (D-CP-4) on a
  `brightpath.release-cohort-change.v1` document naming the target key, the
  cohort id, the expected and new revision and the digest of the new
  membership. Narrowing and disable of a profile transition remove authority and
  need no fresh signature (O §3): the owner's MFA stepped-up operator session,
  or the abort signal bound in the exact manifest, is enough, exactly as D-CP-3
  records. A cohort removal is not narrowing of a profile transition: D10-3
  gives removals the emergency-disable signature, so an operator session or an
  abort signal never removes a cohort member. The server, never the
  document, classifies the change by D-CP-5 effective authority. The revision,
  the fence and exclusion update atomically, and a stale expected revision is
  refused.
- D-CP-9 Recovery-operator lookup: no admitted manifest field names a recovery
  operator yet, so `lookup` stays limited to the original principal until a
  manifest schema version adds that field under owner authority.
- Still owner acts (not decided here): the custody ceremony,
  suspected-compromise cutoff evidence, real deployment and cohort identities,
  TRUST-R2 acceptance (RC-8) and the AC-012 boot-installation receipt.

### Open for owner/CTO decision

D-CP-1 to D-CP-6 settled the first six items below; they are recorded here as
the closed record, not as choices an implementer may still take.

- Identifier granularity — settled by D-CP-1: one exact list of nine externally
  invocable ids, with exclusion, fence and audit as internal transactional steps
  that are never separately invocable or catalogued.
- Submission authentication — settled by D-CP-2: the owner signature carries
  authority and an authenticated, MFA-stepped-up operator session carries
  ingress accountability; a relayed machine submission without an operator
  session is refused.
- Owner disable — settled by D-CP-3 and O §3: an MFA stepped-up owner operator
  session and no fresh signature, or the owner's T4 emergency-disable signature
  for the same two stop edges, while expiry and supersession happen only by
  server clock and admitted successor.
- Root versus online roles — settled by D-CP-4: widening, re-enable, recovery,
  cohort widening and key revocation require the root key; an online key signs
  only narrowing transitions and disable receipts.
- Cohort narrowing versus widening — settled by D-CP-5: classification uses the
  resulting effective authority, not list size; a profile narrowing needs no
  fresh signature (D-CP-8, O §3), while a cohort removal uses the
  emergency-disable signature (D10-3, D10-6).
- Read/status scope and probe disclosure — settled by D-CP-6: liveness is public
  and tenant-free; detailed readiness and `lookup` are operator-only, and no
  source grants arbitrary audit browsing.
- Compromise rotation uses protected root registration plus re-admission, not a
  runtime grant. Exact custody ceremony, suspected-compromise cutoff evidence,
  real deployment/cohort identities, TRUST-R2 acceptance (RC-8) and each live
  activation receipt remain owner acts.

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
- trusted key IDs, algorithms and **public verification material**, where every
  trusted key ID is registered for exactly one environment (RC-5, D10-1);
- action-specific signer roles and quorum rules;
- the key-registry/revocation root and recovery-root identity;
- the exact Vercel project/environment identities to which it applies; and
- the closed list of trusted control-plane `catalogue_operation_id` values.

Every bullet above is read under OWNER-RELEASE-001's Basis rule: “wherever
ADR-007 says "Vercel project/environment identity", read "the exact
deployment-target identity (Vercel project/environment, or the self-hosted
instance identity under ADR-009)"”. The Vercel project/environment bullet is
therefore one form of a single host-neutral deployment-target identity; under
ADR-009 the self-hosted instance identity binds with the same force
(OWNER-RELEASE-001 Basis).

**Signer roles and quorum (D10-1).** The boot policy fixes one signer class per
action, and no role is a rank that implies another. D10-1 assigns the boot-root
role as "signs boot-policy versions, registry revocations and recovery only,
never a profile or transition", assigns admission and the promotion edges to the
release-approver, and holds the emergency-disable role for the owner.

| role | key | may sign | may never sign |
| --- | --- | --- | --- |
| boot-root | T1 primary and T2 sealed at a separate location, both registered 1-of-2 | boot-policy versions, registry revocations and recovery | a profile manifest or a state transition |
| release-approver | T3, the owner under Q-A | admission, `DISABLED → STAGED`, `STAGED → ENABLED`, `SUSPENDED → ENABLED`, cohort additions (a widening addition needs the root-class key, D-CP-4) | `→ REVOKED`, a cohort removal, boot-policy installation, a boot-root act |
| emergency-suspend | the backup contact's single stop-only token, only when the owner names one | `STAGED → DISABLED` and `ENABLED → SUSPENDED` | REVOKE, promotion, cohort change, widening |
| emergency-disable | T4, held by the owner | the two stop edges, `→ REVOKED` (terminal) and cohort removal | admission, promotion, widening, boot-policy installation |
| build-attester | superseded by RC-1 | nothing | any signature |

Admission therefore requires the release-approver signature: a boot-root key that
signs an admission or a transition is refused as `SIGNER_UNAUTHORIZED`, and a
boot-root signature accepted at runtime can only revoke (D10-1). Two keys held
by one person are never two approvals, so under Q-A the release-approver
threshold is exactly 1 until a new boot-policy version raises it (O §1, RC-2,
D10-1).

Every trusted key ID is environment-separated: it is registered for exactly one
environment and appears in only that environment's boot policy, so a staging
key is never trusted by the production boot policy (RC-5, D10-1; D10-2 binds
each key ID to its environment). A policy that lists a key ID registered for
another environment, and a verifier that observes a signature from a key ID
bound to another environment, refuse closed rather than trust the key.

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
Every owner signature also requires PIN and touch on the hardware token and the
owner's comparison of the exact statement text before signing (RC-5); no agent
holds, drives or signs with a real key.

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
  host only; the repository holds neither the private key nor a default policy.
  The signing key is a disposable test key: generated for staging only, trusted
  by no production or pilot boot policy, never registered as release-authority
  signing material, and destroyed when the staging stack is torn down;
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
- amendment 2026-11-23 (narrowed): no ratified clause grants a staging manifest
  authority to publish school-scoped capability data. A staging manifest that
  names school capabilities, and any staging projection that would publish them
  on the portal surface (`staging-projection-admission.helper.ts`,
  `staging-release-catalogue.adapter.ts`), is therefore refused by default and
  recorded as an owner decision still required at the top of this ADR; it is not
  a local implementation permission. Without that decision a grant-only
  (invited) administrator on local staging has no feature-41 navigation, because
  the verified projection is reachable only through the production AC-012 path;
  that gap is an accepted staging limitation, not a reason to widen the staging
  manifest.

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
catalogue. In the deployed production artifact the registered route set and the
OpenAPI path set equal the release allowlist exactly (LB-06-F15): the build
removes every operation no enabled profile declares, so a route, job, callback
or provider adapter that exists only for another supported profile is not
compiled, not registered, not published and not in the executable catalogue.
Runtime denial of a compiled-but-not-enabled operation is permitted only as
defence in depth after that build-time absence, never as its substitute; an
artifact that satisfies the allowlist by denying compiled routes at runtime
fails the release gate (LB-06-F15). Staging uses the identical build-time
absence mechanism, because a rehearsal must run what production runs, so the
F15 rule is never downgraded to runtime denial in either environment
(LB-06-F15).

The signed artifact manifest binds the complete immutable deployable set:
backend functions/build/runtime configuration, portal/PWA and marketing assets,
Android/iOS artifacts and channels, ordered migrations, Edge Functions/jobs,
OpenAPI and generated clients, lockfiles/SBOM, provenance, compatibility bounds,
the complete catalogue digest and every applicable configuration/profile-schema
digest. A mutable tag, branch, URL or repository commit alone is insufficient.

`UNCLASSIFIED` is an explicit value that exists only in the repository source
inventory, where the gate stays total over every executable binding. It can
never be compiled into a release artifact and can never be enabled by a profile
(A2(4)); a build or admission that encounters it fails closed rather than
treating it as an unknown field.

Edge absence (A4). When a profile enables no Edge operation, its artifact
manifest records Edge as `N/A:<receipt>` and admission refuses every Edge
operation until an Edge-side verifier exists. The receipt cites the deployed
environment's empty Edge function list plus the negative probe of the source
names (J-C16); a stale or uncontained function found live voids the N/A, and no
manifest is admitted for that environment without the receipt. Deleting rather
than containing is the preferred posture, and a deleted function is absent
under LB-06-F15.

Profile-scoped acceptance (A1). An acceptance criterion whose operation class a
profile and environment do not enable - AC-008 byte capabilities, AC-009
provider callbacks, the native half of AC-011 - is satisfied only by a reviewed
`N/A:<receipt>` naming the criterion, the profile and the environment, plus a
denial proof run against the deployed artifact in that environment (contained
and activated smoke), never unit tests alone. Admission refuses a manifest that
enables any operation of an N/A class unless the full acceptance evidence for
that class is attached, so an N/A cannot outlive its premise, and no N/A lowers
the requirement for any later profile or GA (A1). J-C09 adds one trigger: if
export bytes travel through a storage capability or signed URL, the AC-008 N/A
is dropped for that environment and the AC-008 suite becomes mandatory first
(A1, J-C09). D10-8 requires the relied-on A1 and A4 receipts to be listed in the
activation receipt.

### 4. Signed profile manifest

A profile manifest references exactly one admitted compatible artifact manifest
and contains:

- schema version, profile-manifest ID/digest, predecessor, monotonic sequence and
  an effective/expiry interval whose validity is capped at 90 days, and for a
  cohort manifest at the lesser of 90 days and the entitlement expiry (A5 as
  amended by J-C03; RC-2 keeps the caps);
- the exact environment and tagged profile scope selector; no publication-host
  or publication-channel selector field exists, because A6 is not adopted, and
  no caller-supplied value may select it; the `credential_channel` set below is
  a different dimension, is required by A7(i) and is not such a field;
- per enabled operation, the `credential_channel` set it serves (`BFF_SESSION`
  and/or `BEARER`), derived only after authentication, never from a header,
  query, claim or payload (A7(i));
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
scope, stale evidence, a non-monotonic sequence, an invalid or over-cap time
window, an operation naming no credential channel, a revoked/unauthorized
signer or insufficient quorum fails admission closed.

### 5. Admission is not activation

Authoring and admission are evidence production, not runtime activation states.
A candidate manifest is either rejected with typed findings or receives an
immutable admission receipt proving schema, signature, provenance, catalogue,
dependency, compatibility and policy validation. An admitted manifest begins
runtime life as `DISABLED`.

A written owner receipt is required before every transition to `ENABLED` in any
environment, and in production also before the transition that first exposes a
`TENANT` or `SCHOOL` operation to a real cohort (`DISABLED → STAGED` of the
first-school cohort manifest), because that cohort never leaves `STAGED` and
that transition is the go-live on real data (D10-8(b)). The receipt names the
transition, the environment and deployment target, the manifest digest, the
artifact-set digest, the unsigned build-provenance reference that CI produces
and the owner reviews (RC-1; never a signed CI attestation), the cohort id and
revision and, for any cohort-free promotion, the tenant census (D10-8), the
observation evidence stated honestly (including an empty staged window), the
revocation SLO re-measured on that exact real deployment target before the
activation (O §5), the LB-06 approval receipt for every enabled row, every
relied-on `N/A:<receipt>` and the `staging rehearsal` or `production` label, and
its digest is stored in the append-only transition log. In production the
receipt is also refused unless `git rev-parse <staged>^{tree}` equals
`<main merge>^{tree}`, checked before the activation receipt is accepted, and
unless the D10-7 compromise game-day receipt exists; if that game day cannot
pass, production activation does not proceed. Its form is an
owner-authored Verified signed commit (OWNER-DOC-001 Q2, D10-8): agents may
draft the receipt, never sign it. Each `STAGED → ENABLED` still needs its own
receipt; there is no standing activation permission (RC-7).
A transition of the `PUBLICATION` baseline to `ENABLED` is refused until the
artifact set it binds serves the response rule for sign-in, refresh and logout
stated in §7 (the subject-reference rule included).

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

- the exact deployment-target identity — on Vercel the exact deployment project
  ID and its `VERCEL_ENV`, under ADR-009 the self-hosted instance identity —
  with the exact commit SHA, the deployed artifact-set digest and the catalogue
  digest; previews and any other deployment target never match (D10-3;
  OWNER-RELEASE-001 Basis);
- an explicit `PUBLICATION`, `TENANT(tenant_id)` or
  `SCHOOL(tenant_id, leaf_school_id)` scope; the `PUBLICATION` scope value is the
  deployment-target key of the first bullet, so "one baseline per environment"
  (D10-9 option (a)) means one baseline per deployment target, and a practice
  stack's target is such a target;
- the `credential_channel` in `{BFF_SESSION, BEARER}` that the authentication
  layer derives after authentication, never from a header, query, claim or
  payload (A7(i));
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
2. otherwise select the one compatible cohort-free `ENABLED` manifest, which
   may only be the `PUBLICATION` baseline: no cohort-free `ENABLED` manifest
   may serve a `TENANT` or `SCHOOL` operation (D10-3); and
3. deny when there is no match or more than one match at either tier.

The database uses serializable/CAS admission plus exclusion/uniqueness rules so
concurrent transitions cannot create overlapping selectable manifests. A staged
profile replaces the enabled baseline for its cohort; operation sets are never
merged, and admission checks that a cohort manifest's enabled set contains the
publication baseline's `PUBLICATION` set (D10-9). Public/pre-auth traffic is
served by that cohort-free `ENABLED` `PUBLICATION` baseline, never by a
publication-host or publication-channel selector: A6 is not adopted and the
manifest schema gains no such field (A6 non-adoption; D10-9 option (a)). Its
production enablement has one precondition (D10-9): every legacy account is
disabled or restricted, because the baseline is public to every tenant in the
deployment. Its membership constraints are binding too (D10-9): the baseline
reads no tenant data, answers no enumeration question because its responses are
opaque, is rate-limited, and carries its declared effect and idempotency
contract. An operation that fails any of those constraints is refused admission
to the baseline, and the refused set is exactly username lookup, passkey flows,
contact or lead capture and any `TENANT` or `SCHOOL` operation (D10-9).
For the three `PRE_PRINCIPAL` operations listed in §7: (i) a request to any of
them is served by the cohort-free `ENABLED` `PUBLICATION` baseline of the
deployment target that receives it, and by no other manifest; (ii) the baseline
and every cohort manifest each list all three, because manifests are complete,
never merged, and a cohort manifest's enabled set contains the baseline's
`PUBLICATION` set; (iii) a cohort manifest whose enabled set lacks any of the
three is refused admission, and a cohort manifest's `DISABLED → STAGED`
transition is refused unless the baseline of the same deployment target is
`ENABLED` at that moment.

A provider callback is first cryptographically authenticated under the
catalogue entry's provider class. Its configured merchant/account/key identity
and durable `effect_id` are then mapped server-side to exactly one provider,
tenant, school and profile scope. Callback fields cannot confer actor authority
or select a more permissive profile.

### 7. Enforcement and Vercel cross-instance fencing

The server/worker derives the `catalogue_operation_id` from the invoked handler
or job definition and evaluates the same conjunction in two stages (A3).

Stage one runs before authentication, for the publication context:

```text
exact operation is present in the deployed catalogue
AND the current boot-policy lock and boot policy admit this artifact
AND exactly one current manifest is selected from trusted context
AND that manifest and every required dependency enable the operation
```

Stage one admits only `PUBLICATION` scope until stage two exists. No `TENANT` or
`SCHOOL` operation is selected or enabled in stage one, and no such operation
runs before stage two is live in that environment (A3; D10-3).

Stage two runs after authentication and before the handler, and again before the
first response byte:

```text
AND the exact TENANT(tenant_id) or SCHOOL(tenant_id, leaf_school_id) scope
    matches the authenticated principal's durable relationship
AND the cohort assignment, revision and effective interval match
AND the operation's declared credential channel matches the derived channel
AND its actor/resource authorization and relationship scope succeeds
AND entitlement, quota, elevation and data-policy checks succeed
AND provider, legal and operational gates permit this execution
AND the current durable profile generation/fence still permits the boundary
```

A term of the conjunction that neither stage evaluates is a code defect to fix,
not a text gap (A3).

“Authentication class” is operation-specific: public, pre-authenticated, user,
machine, provider-callback, control-plane and reconciliation classes do not all
require or trust the same kind of principal. All still receive the declared
rate-limit, scope and abuse controls.

`PRE_PRINCIPAL` is a first-class authentication class inside `PUBLICATION` scope
for exactly recovery request and complete, setup complete, invitation preview
and accept, plus sign-in, refresh, revoke and version check (J-C11, D10-9). No
caller-supplied tenant, school, grant or account identifier selects anything in
it: the tenant or grant effect derives only from the server-held single-use
token, a keyed hash bound to email, tenant, school and grant. Its responses are
opaque, per-identifier plus coarse per-address budgets apply, and it offers no
list or search (J-C11). An operation outside that closed list is not
`PRE_PRINCIPAL`, and a `PRE_PRINCIPAL` operation that accepts a caller-supplied
scope identifier fails admission.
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
tenant owns. If that link is gone when refresh checks it, the refresh is refused
and the session is ended. The single-use-token rule above governs the token-bound members of
this class (recovery, setup and invitation); sign-in, refresh and revoke carry
no such token, the email a sign-in request carries identifies only the account
whose password is checked and selects no tenant, school, grant or scope, and
the session's binding to the subject's own tenant link is the only tenant
effect any of the three has.

A response of any of the three carries nothing beyond an opaque per-account
subject reference, the CSRF token and the outcome; it carries no tenant, school
or role content. The outcome is only whether the step succeeded or its typed
refusal; the session's assurance level, a must-change-password flag and an
MFA-required flag are not part of it, and a raw account identifier is never
returned. The subject reference is derived with a server-held key. If the key
is absent, sign-in and refresh are refused; a key is never generated at boot. That
key is held only in the deployment's server-only secret store and does not
rotate during release 1. A rotation is its own owner act, and its stated
consequence is that every subject reference changes and each portal wipes its
local data once.

Refresh includes no separate read of the CSRF token. The session status read
(`auth.bff.web_session_status`) is not one of the three: it runs at stage two,
and no operation id is added for it.

Revoke in this class is logout of the session in hand and nothing else. Revoke
of a session by reference and a self-service "end all my sessions" stay
disabled (LB-06-F11).

A request to any of the three that carries both the portal cookie and a Bearer
token is refused as ambiguous first, before any other channel check (ADR-005).

A request to any of the three that carries a Bearer token and no portal cookie
is denied at stage two, before the handler, with the registered 503 (AC-006).
Sign-in runs before any credential exists: for it, the stage-two term "the
operation's declared credential channel matches the derived channel" is met by
the channel of the session it issues, which is `BFF_SESSION` only, and a
sign-in request that carries a Bearer token is refused by the two sentences
above.

Verification of a second factor is not part of sign-in in this class: it runs
at stage two. Until it has a catalogue entry, a principal in the MFA population
of LB-06-F08 (operator and administrators) can sign in but is denied every
protected operation, because LB-06-F08 allows no protected operation until the
session is aal2.

Recovery request and complete, setup complete, invitation preview and accept,
and version check stay named in the class above, but this ADR admits no id for
any of them; each is served only after an amendment of this ADR names its id
with its LB-06 classification. That second amendment, which also gives
second-factor verification its catalogue entry, is required before launch:
until it is accepted, invited staff cannot set a password or accept an
invitation, nobody can recover a password, a person who fails stage two has no
self-service way to end their other sessions, and the first school cannot be
onboarded in production mode.

The authoritative durable activation row lives in shared storage, never only in
Vercel process memory. A transition increments a monotonic profile generation
and commits its revocation fence. For V1 no positive authorization decision is
cached across protected boundaries (O §5): every protected existence read,
reservation, enqueue and effect-admission boundary checks current durable state.
The revocation SLO is a measured value — fence commit to the last admitted start
of a protected response, reservation, enqueue or effect, plus the declared
in-flight byte bounds — never an invented number and never a cache-coherency
design; permitting any bounded positive cache is a widening that needs its own
owner decision outside this ADR (O §5, D10-4; RC-6). The measured value is
re-measured on the real deployment target before any activation, and that
re-measurement is a named field of the activation receipt (§5; O §5). Negative
cache entries may reduce load but cannot widen authority.

A profile suspension does not end sessions (D10-4, D10-6): the emergency stop
pairs `STAGED → DISABLED` and `ENABLED → SUSPENDED` with revoking all sessions,
and every incident runbook pairs a profile suspension with session revocation.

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
cleanup operation may inspect and quarantine the object without making it a
usable attachment. It may not delete the object, and it may not retain it beyond
the declared exposure bound: no ratified clause grants a reconciliation
operation delete or retention authority (AC-008), so both effects are refused by
default until an owner decision grants them ("Owner decisions still required").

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
one factual outcome, release a reservation or notify the incident path. It
cannot initiate an unrelated charge, message, export or grant user access, and
no ratified clause grants it a compensation effect: a compensation for an
`effect_id` whose durable admission predates the fence is a new provider effect,
so it is refused by default until an owner decision names the approving
authority (AC-009; "Owner decisions still required").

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
rollback or forward-recovery plan; it never guesses a nearest profile.

Key compromise follows the separately protected recovery root and owner-approved
policy (O §4, D10-7). On suspected compromise the sequence is fixed: (a) disable
every profile whose admission depends on the key; (b) revoke the key through the
recovery root; (c) rotate; (d) re-admit needed manifests under the new key. Every
profile manifest signed after the suspected compromise time is untrusted until
it is re-admitted under the new key, preserving evidence while preventing
affected new admissions (O §4; BR-20 applies the same cutoff to the
boot-installation receipt).

D10-7 adds the three cases this contract originally left out. A lost token is
treated as compromised unless a PIN lock-out is evidenced. Takeover of the
Vercel, GitHub, AWS, Supabase or owner email account is boot-root-class, because
the boot policy is installed through the owner's Vercel configuration: pause the
project, rotate credentials and revoke sessions. Any suspected personal-data
exposure starts the LB-08 incident procedure. A suspected boot-root compromise
is handled separately from the online keys: stop everything with the separate
emergency key, roll back only at or above the floor, revoke the suspect key with
the other boot-root key and re-key through a separately authenticated boot-policy
deployment with an owner receipt. The compromise game day on staging with
staging keys, covering the three scenarios and measuring time to stop and time
to a re-signed successor, is a precondition of production activation: if it
cannot pass, production activation does not proceed (D10-7, R073-R076).

Break-glass recovery is bounded by the rollback floor and the fallback manifest
(D10-6). A break-glass deployment rollback is permitted only to a deployment at
or above the rollback floor — the first guarded production deployment, recorded
in the release receipt, with every earlier production backend deployment deleted
or blocked (OPS-ROLLBACK-001 Option A) — and only to a commit that has a
selectable manifest; otherwise it contains rather than restores, it does nothing
for Edge, and it never goes below the floor. Until the floor exists only the
emergency stop applies. A stop that needs no signature is also available:
“pause the backend Vercel project (dashboard or vercel project pause),
rehearsed on staging before it is relied on” (D10-6(3)); it is the answer to a
lost or locked token and needs no key at all. Because a suspension is
whole-manifest, one read-only fallback manifest per environment is admitted and
kept `DISABLED` at the staging rehearsal, with an operation set that is a strict
subset of the cohort manifest's list-A set drawn from operations LB-06 already
classifies as read-only with no effect, so a partial recovery is one signature
(D10-6).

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
  The failing observation is concrete: a forbidden edge (for example
  `REVOKED → ENABLED`) is refused with a typed finding while no state, fence or
  audit/outbox row changes, and a lost response retried with the same intent and
  effect identity returns the original receipt and creates no second effect.
- **RELEASE-AUTH-AC-004 — Deterministic selection:** tests cover overlapping
  selectors, concurrent activation, staged replacement versus enabled baseline,
  tenant/school switching, resource movement, cohort revision, credential-channel
  mismatch and caller-supplied selector attempts. Ambiguity always denies. The
  failing observation is concrete and names the component: the
  `release-authority` selection engine (§6) refuses with a typed
  `SELECTION_AMBIGUOUS:<tier>` finding when two manifests match one selection
  context at either tier, with `SELECTION_NO_MATCH` when none matches, and with
  `SELECTION_CALLER_SUPPLIED` for a caller-supplied selector, while the profile
  state, monotonic fence and audit/outbox rows stay unchanged. An ambiguity that
  resolves to one manifest, or a refusal that changes state before denying, does
  not pass.
- **RELEASE-AUTH-AC-005 — Fixed TCB:** removing/corrupting each of the eight TCB
  components—including clock denial, rollback and boundary skew—fails safely;
  attempts to add an exempt operation, perform a tenant effect, widen scope or
  let the TCB authorize itself fail mutation/adversarial tests and boot-policy
  verification. The failing observation is concrete and names the component:
  with one component removed or corrupted, readiness reports `down` with
  `TCB_COMPONENT_UNAVAILABLE:<component>` — the verifier
  (`...:verifier`), the boot-policy/clock reader (`...:boot-policy-reader`), the
  artifact/catalogue identity probe (`...:catalogue-probe`), the admission
  compare-and-swap engine (`...:admission-cas`), the profile-generation/fence
  reader (`...:fence-reader`), the audit/outbox writer (`...:audit-writer`), the
  disable-only recovery path (`...:disable-only-recovery`) or the
  liveness/readiness probes (`...:liveness-probes`) — and no profile, fence or
  audit/outbox row changes. An attempt to add a ninth exempt or control-plane
  operation is refused by `CONTROL_PLANE_LIST_NOT_EXACT`, an attempt by the TCB
  to authorize itself or to sign an admission is refused by
  `SIGNER_UNAUTHORIZED`, and a tenant effect or widened scope from a TCB path is
  refused with `TCB_SCOPE_VIOLATION` before any handler runs. A component whose
  failure is only logged while traffic continues does not pass.
- **RELEASE-AUTH-AC-006 — Full execution envelope:** direct HTTP, same-origin
  BFF, native Bearer, sync, event, push, cron, queue, public/pre-auth,
  control-plane, reconciliation, provider callback and outbound-provider paths
  enforce their declared class and the per-operation `credential_channel`
  (A7(i)): a Bearer-authenticated request to an operation that names only
  `BFF_SESSION` is denied at stage two with the registered 503, and a request
  carrying both cookie and Bearer stays rejected as ambiguous (ADR-005). The
  criterion also carries the LB-06-F15 build-time equality: in the deployed
  artifact the registered route set and the OpenAPI path set equal the release
  allowlist exactly. The failing observation is concrete: the deployed
  artifact's registered route set or OpenAPI path set differs from the release
  allowlist, and a runtime 503 for a compiled-but-not-enabled operation, without
  that build-time equality, does not pass it.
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
  declared bounded exposure without claiming live recall. The failing
  observations are concrete for each scenario: a confirm after its reservation
  is revoked is refused with a named finding and creates no attachment; a
  replayed upload token after external expiry is refused; a staging-key
  overwrite after confirmation leaves the confirmed attachment unchanged; and a
  mid-stream fence mismatch cancels the proxy stream before the next byte, with
  the already-buffered prefix recorded as the declared bounded exposure.
- **RELEASE-AUTH-AC-009 — Provider mapping and reconciliation:** forged,
  replayed, wrong-account, cross-tenant and ambiguous callbacks fail before
  profile selection; a valid late outcome updates only its prior `effect_id`, and
  no new provider effect begins after the fence.
- **RELEASE-AUTH-AC-010 — Uncertainty semantics:** failure before possible commit
  is unavailable and creates no fake reconciliation identity; failure after a
  possible commit is indeterminate and converges through the original identity
  without a duplicate effect.
- **RELEASE-AUTH-AC-011 — Coexistence and provenance:** for every promoted
  artifact and environment an immutable receipt binds the reviewed PR, the
  canonical `dev` head, the two-parent `dev → main` merge, the git tree hash,
  the catalogue digest, the ordered migrations and the generated-contract
  digests; a missing, stale, mismatched or replayed receipt fails the promotion
  gate and readiness, and a real old client outside the declared compatibility
  window receives the typed recoverable response. The failing observation is
  the gate or readiness refusal with any one receipt field changed, not a
  suite that merely reports it exercised the states.
- **RELEASE-AUTH-AC-012 — Owner gate:** no manifest reaches `ENABLED`, no key is
  treated as trusted and no production claim is made until all owner decisions
  at the top of this ADR have immutable decision receipts.
  The gate is per manifest and never standing (RC-7): after those receipts
  exist, each transition to `ENABLED` still needs that manifest's own
  live-activation receipt, and the production `DISABLED → STAGED` of the
  first-school cohort needs its own receipt too (D10-8(b)). The failing
  observation is concrete: a real target booted with a boot policy whose
  verifier, key, target or manifest digest differs from its receipt fails
  readiness with a typed finding, and an enablement attempted without its own
  receipt is refused by the transition compare-and-swap. A manifest in
  `ENABLED` state alone, or any staging run, is not evidence that this criterion
  holds.
- **RELEASE-AUTH-AC-013 — Staging boot policy is environment-bound:** a
  release-restricted runtime offered a staging boot policy refuses readiness; a
  development/test runtime admits only the requirements of a manifest verified
  against that staging policy; a manifest signed by an untrusted key or bound to
  another environment admits nothing. Each clause is mutation-proven
  (INV-AUTHZ-045). AC-012 trust ("no key is treated as trusted") refers to
  production boot policies only.
  AC-012's `ENABLED` clause has no such limit. In that clause, "all owner
  decisions at the top of this ADR" are TRUST-R2 acceptance and the LB-10
  decisions D10-1 to D10-9; the owner acts that the top of this ADR introduces
  with "Separately" are not among them. Even after those decisions have their
  receipts, no manifest reaches `ENABLED` in any environment (production, pilot, staging or
  practice) without that manifest's own written live-activation receipt from
  the owner, and staging transitions are receipted as rehearsals. For this file
  as amended to admit sign-in, refresh and logout, TRUST-R2 acceptance is the
  receipt `docs/product/owner-decisions/ADR007_TRUST_R2_RECEIPT.md` together
  with the owner's signed commit that made that amendment, which supersedes
  that receipt's digest binding for this file only.

## Boot-installation receipt contract (proposed 2026-11-22)

Status: Proposed; nothing here is a receipt or installation. RELEASE-AUTH-AC-012
remains open and TRUST-R1 is recorded as signed, no key is trusted by this
text, and the production boot loader keeps refusing with
`OWNER_BOOT_RECEIPT_CONTRACT_UNSPECIFIED` until TRUST-R2 accepts this contract
as part of this ADR's text (RC-8) and a later backend change implements it under
its own gates.

Scope. The production loader (`production-boot-policy.loader.ts`, introduced
by commit `916cd35be5`, which is an ancestor of this branch's HEAD) verifies the
pinned boot policy and then refuses because no source defines the owner's
boot-installation receipt. This section proposes that receipt's schema, the
signer, the verification the loader would need before it may return an
installed boot source, the finding code for each failure, and how a receipt
is superseded or revoked. It derives only from this ADR (the reconciled
contract RC-1..4, the control-plane contract, D-CP-1..9 and AC-012) and
OWNER-RELEASE-001. D-CP-7..9 (commit `2567542f5d`, also an ancestor of this
branch's HEAD) are CTO decisions under the owner's delegation, recorded in this
ADR and binding on local implementation only; they are not owner receipts and
confer no owner authority here. D-CP-7 governs key revocation, D-CP-8 cohort
change receipts and D-CP-9 recovery-operator lookup.

Citation format: each bracketed citation starts with A (this ADR, outside this
section) or O (OWNER-RELEASE-001), then a locator, then one whole source line
in curly quotes with indentation removed. A citation whose locator is a row id
RC-1 to RC-4 instead quotes one exact sentence from that row's replacement
cell. `scripts/adr007-contract.test.mjs` checks every citation.

### Receipt document

Schema id: `brightpath.release-boot-installation-receipt.v1`.

The receipt uses the same signed envelope as the existing manifests and owner
receipts: `{ "body": {…}, "signatures": [ … ] }`. The body is a closed object,
so any unknown, missing or duplicate key is refused. Its required fields, in
this order, are:

| field | meaning | binding rule | verbatim source line |
| --- | --- | --- | --- |
| `schema` | Schema id | Exactly `brightpath.release-boot-installation-receipt.v1` | [A §2: “and owner receipt; it is never an ordinary profile transition.”] |
| `boot_policy_digest` | SHA-256 content digest of the exact boot-policy bytes being installed | Equals the protected anchor digest and the digest of the verified bytes | [A §2: “The boot-policy digest and root verification material are installed through an”] |
| `verifier_digest` | Digest of the verifier executable or bundle | Equals the policy's `verifier_digest` and the probe's independently observed verifier digest | [A §2: “- the verifier executable/bundle digest and accepted manifest-schema digests;”] |
| `build_provenance_digest` | Digest of the reviewed source/build receipt for the running artifact | Equals an independently observed build-provenance digest; a policy- or manifest-supplied value is never accepted | [A §2: “against the reviewed source/build receipt before readiness. Neither an artifact”] |
| `target_key` | Canonical deployment-target key (Vercel project/environment, or the self-hosted instance identity) | Equals the key of the observed deployment target, which must also be bound in the policy's `deployment_targets` | [O Basis: “says "Vercel project/environment identity", read "the exact deployment-target”] |
| `root_key_id` | Key id of the root-class key that signs this receipt | Names a non-revoked key in the verified policy whose roles include `RECOVERY_ROOT`, and equals the one signature's `key_id` | [A D-CP-4: “against the root key. An online owner key may sign only narrowing transitions”] |
| `owner_ref` | Opaque reference to the single human owner who signs | Must be a valid identifier and must not be a key id. It identifies the person; it does not authorize anything. | [O §1: “1. **Signing identities and quorum.** The owner is the only signer. This is”] |
| `issued_at` | The owner's signing time (RFC 3339 UTC) | Must parse and must not be later than the authoritative clock plus the policy's `max_clock_skew_ms`. It is not an effective time, freshness token or expiry. | [A §10: “Clock rollback, replay and sequence downgrade are rejected using shared durable”] |
| `anti_rollback_version` | Monotonic installation version | Equals the policy's `policy_version` and is strictly greater than the highest version recorded in shared durable state for this `target_key`; replaying the exact same receipt digest is a no-op, not an installation (D-AC12-5, D-AC12-8) | [A §2: “boot policy requires a separately authenticated, content-addressed deployment”] |

The receipt carries no trusted keys, roles, quorum, schema, environment or
control-plane operations. Those come only from the verified policy bytes.

### Signer

- BR-1 No automated signer: no agent session, CI job, worker or automated process holds signing material for this receipt or signs it. CI may only produce unsigned digest and provenance evidence for the owner to review. [O §1: “automated process ever holds signing material or signs. The quorum rule”] [A RC-1: “No automated process holds signing material or signs.”]
- BR-2 Single human signer: exactly one signature, by the owner, with a key of the root class (`RECOVERY_ROOT`), threshold exactly 1. This scopes the current single-human policy, which is the only installable one. Two keys held by one person are not two approvals, so under it a second signature never adds authority and is refused. A second trusted human triggers 2-of-N only through a new boot-policy version (BR-5), which may raise the root threshold; the receipt then accepts exactly the policy threshold, never one signature under a 2-of-N policy and never two under a threshold of 1. Because `root_key_id` names one key, a threshold above 1 needs a receipt schema that names the permitted key set, and the same new boot-policy version that raises the threshold admits that schema version, so no separate owner act stands between the second human and 2-of-N (RC-2, D10-1). [O §1: “stated as a single-signer policy, not presented as a quorum (two keys held by”] [A RC-2: “Single human signer, not a compensated/time-limited quorum.”]
- BR-3 The signing key is the root key, not an online owner key. Installing or replacing a boot policy widens what can be trusted, and widening requires the root key. [A reconciled: “with the root key under OWNER-RELEASE-001 §3, never autonomous signing. Automation”] [O §3: “require the owner with the root key (§10).”]
- BR-4 An operator session or a relayed submission alone never installs a boot policy. The signature carries the authority. [A control-plane: “An operator session alone never authorizes widening, re-enabling, recovery, key”]
- BR-5 A second trusted human changes the threshold only through a new boot-policy version and a new receipt. Dates, tenant counts and profile counts never do. [O §1: “becomes 2-of-N automatically when a second trusted human is added, through a”]
- BR-6 No admission dwell applies between signing and installation, and delivery of a notice is not a prerequisite. A notice can never stand in for the signature. [A RC-3: “No mandatory admission dwell or cooling-off gate, including inherited A5/J-U03 text.”] [A RC-4: “Out-of-band notices are not a compensating authority or admission prerequisite.”]

### Loader verification before an installed boot source

The loader keeps its existing order: the staging refusal, the installation
inputs, the pin, the observation, then `verifyBootPolicy`. Only after all of
those pass does it check the receipt. It returns an installed source only if
every step below passes, and it reports every defect. Any failure leaves the
source `UNINSTALLED` and never falls back to a cached or older allow
decision.

- BR-7 The receipt bytes and their pin digest are separate protected installation inputs, like the boot-policy file and its digest, and never fields of any manifest. If both are absent → `BOOT_RECEIPT_MISSING`. A partial pair never installs and is defined per input: receipt bytes absent → `BOOT_RECEIPT_INSTALLATION_INVALID`; receipt pin digest absent → `BOOT_RECEIPT_INSTALLATION_INVALID`; boot-policy file or its pin digest absent → `BOOT_POLICY_NOT_INSTALLED` (shared policy code, per `backend/src/release-authority/production-boot-policy.loader.ts:160`). If the receipt input is malformed (not an absolute path or not a digest) → `BOOT_RECEIPT_INSTALLATION_INVALID`; if the boot-policy input is malformed → `PRODUCTION_BOOT_INSTALLATION_INVALID` (shared policy code, per `backend/src/release-authority/production-boot-policy.loader.ts:162`). If the receipt file is unreadable → `BOOT_RECEIPT_UNREADABLE`; if the boot-policy file is unreadable → `PRODUCTION_BOOT_POLICY_UNREADABLE` (shared policy code, per `backend/src/release-authority/production-boot-policy.loader.ts:168`). If the receipt bytes do not hash to their pin → `BOOT_RECEIPT_ANCHOR_MISMATCH`, checked before parsing; if the boot-policy bytes do not hash to their pin → `BOOT_POLICY_ANCHOR_MISMATCH` (shared policy code, per `backend/src/release-authority/production-boot-policy.loader.ts:172`), also checked before parsing. [A §2: “owner-controlled protected Vercel configuration/release path and are checked”]
- BR-8 Envelope: duplicate JSON keys → `BOOT_RECEIPT_DUPLICATE_KEY`; bytes that do not parse → `BOOT_RECEIPT_UNPARSEABLE`; an unknown or missing body key → `BOOT_RECEIPT_SHAPE_INVALID:<finding>`; a wrong `schema` → `BOOT_RECEIPT_SCHEMA_UNKNOWN`; a non-array `signatures` → `BOOT_RECEIPT_SIGNATURES_INVALID`. [A Failure behavior: “- Missing, corrupt, stale or ambiguous authority denies the dependent operation”]
- BR-9 `boot_policy_digest` must equal both the anchor and the `policy_digest` returned by `verifyBootPolicy`. Otherwise → `BOOT_RECEIPT_POLICY_DIGEST_MISMATCH`. A receipt for other policy bytes installs nothing. [A §2: “The boot-policy digest and root verification material are installed through an”]
- BR-10 `verifier_digest` must equal the policy and observed verifier digests. Otherwise → `BOOT_RECEIPT_VERIFIER_DIGEST_MISMATCH`. If `build_provenance_digest` is not a digest → `BOOT_RECEIPT_PROVENANCE_DIGEST_INVALID`; if it does not equal the independently observed build provenance → `BOOT_RECEIPT_PROVENANCE_MISMATCH`. If no build-provenance observation exists → `BOOT_RECEIPT_PROVENANCE_UNOBSERVED`. [A §2: “against the reviewed source/build receipt before readiness. Neither an artifact”]
- BR-11 `target_key` must equal the observed deployment target's key. Otherwise → `BOOT_RECEIPT_WRONG_TARGET`. If the target is unknown → `DEPLOYMENT_TARGET_UNKNOWN` (shared policy code, per `backend/src/release-authority/boot-policy-verifier.helper.ts:153`), refused before the receipt is read. [A §2: “- the exact Vercel project/environment identities to which it applies; and”]
- BR-12 Signature: under the current single-human policy the envelope must hold exactly one well-formed signature, over the canonical signing payload for this schema, made by the key named in `root_key_id`. A malformed signature → `BOOT_RECEIPT_SIGNATURE_MALFORMED`. An unknown key, meaning a root key the policy does not list → `BOOT_RECEIPT_ROOT_KEY_NOT_IN_POLICY`. A revoked key → `BOOT_RECEIPT_ROOT_KEY_REVOKED`. A key without `RECOVERY_ROOT` → `BOOT_RECEIPT_ROOT_KEY_NOT_RECOVERY_ROOT`; a key id different from `root_key_id` → `BOOT_RECEIPT_SIGNER_UNAUTHORIZED`. An algorithm that is not Ed25519 → `BOOT_RECEIPT_SIGNATURE_ALGORITHM_MISMATCH`. A bad signature → `BOOT_RECEIPT_SIGNATURE_INVALID`. Zero signatures → `BOOT_RECEIPT_SIGNATURE_COUNT_INVALID`. More than one signature → `SIGNATURES_INVALID` (shared policy code, per `backend/src/release-authority/manifest-admission.helper.ts:334`); the boot-receipt verifier refuses every count other than one with `BOOT_RECEIPT_SIGNATURE_COUNT_INVALID` (`backend/src/release-authority/boot-installation-signer.helper.ts:46`). A policy whose root threshold is not exactly 1 → `QUORUM_UNSATISFIABLE:<action>` (shared policy code, per `backend/src/release-authority/boot-policy-verifier.helper.ts:217`), which is also what refuses a 2-of-N policy until the receipt-schema version admitted by the same new boot-policy version exists; that version must accept exactly the policy threshold (BR-2). [A D-CP-4: “recovery, cohort widening and key revocation require a receipt verifiable”]
- BR-13 `owner_ref` must be a valid identifier that is not any key id in the policy. Otherwise → `BOOT_RECEIPT_OWNER_REF_INVALID`. [O §1: “stated as a single-signer policy, not presented as a quorum (two keys held by”]
- BR-14 `issued_at` that is unparseable → `BOOT_RECEIPT_ISSUED_AT_INVALID`. If it is later than the authoritative clock plus the policy's skew → `BOOT_RECEIPT_ISSUED_IN_FUTURE`. If the clock is unreadable → `BOOT_RECEIPT_CLOCK_UNAVAILABLE`. [A Failure behavior: “- Boot-policy, verifier, key-registry, clock, fence-store or audit inconsistency”]
- BR-15 `anti_rollback_version` not equal to `policy_version` → `BOOT_RECEIPT_VERSION_MISMATCH`. A version that is not strictly greater than the highest durably recorded installation for the target → `BOOT_RECEIPT_SEQUENCE_NOT_MONOTONIC`, so an equal version is refused and is never a fresh installation. The one exception is a replay of the exact same receipt document digest, which is a no-op that installs nothing, records nothing and changes no durable row; a different document under the same idempotency key → `BOOT_RECEIPT_IDEMPOTENCY_CONFLICT` (D-AC12-8). If the durable record is unreadable → `BOOT_RECEIPT_RECORD_UNAVAILABLE`. A replay of an older receipt and policy pair therefore installs nothing. [A §10: “Clock rollback, replay and sequence downgrade are rejected using shared durable”]
- BR-16 Staging bytes, test keys, local evidence and this document never satisfy any step. [A reconciled: “local evidence satisfies RELEASE-AUTH-AC-012.”] [O Supersessions: “Staging cannot satisfy RELEASE-AUTH-AC-012.”]
- BR-17 A passing receipt installs only the boot source. It does not admit, stage or enable any manifest, and it is not a production claim. Each `STAGED → ENABLED` still needs its own owner receipt. [A AC-012: “- **RELEASE-AUTH-AC-012 — Owner gate:** no manifest reaches `ENABLED`, no key is”] [O §8: “8. **Live activation approval.** Not a standing approval: each manifest's move”]

### Supersession and revocation

- BR-18 Supersession: a new boot policy can be installed only by its own content-addressed deployment and a new receipt with a higher `anti_rollback_version`. The older receipt then fails BR-9 and BR-15 and is never resurrected. [A §2: “boot policy requires a separately authenticated, content-addressed deployment”]
- BR-19 Revocation without replacement: removing the protected receipt or policy inputs leaves the target refusing (`BOOT_POLICY_NOT_INSTALLED` or `BOOT_RECEIPT_MISSING`, `boot-installation-inputs.helper.ts`). Removing authority never needs a fresh signature. [O §3: “3. **Emergency disable and recovery authority.** Disabling removes authority, so”]
- BR-20 Root-key compromise: the receipt's key is treated under the compromise policy. Every receipt signed after the suspected compromise time is untrusted until it is re-signed under a newly registered root, and root registration stays a protected owner act, not a runtime grant. A suspected boot-root compromise stops everything with the separate emergency key, revokes the suspect key with the other boot-root key and re-keys through a separately authenticated boot-policy deployment with an owner receipt (D10-7). [O §4: “4. **Compromise policy.** On suspected key compromise: (a) disable every profile”] [A reconciled: “profile/entitlement limits. Root registration remains owner-protected; runtime”]
- BR-21 Runtime may reduce authority only. No runtime or control-plane operation may write, replace or extend an installation receipt. [A reconciled: “registry changes may only reduce authority. Recovery/widening requires the owner”]

### Owner acts (never performed in any session)

- BR-22 The root/online key custody ceremony and backup. Private material never passes through an engineering session, the repository, CI, logs or runtime configuration. [O §6: “ceremony; private material never passes through an engineering session, the”]
- BR-23 The real deployment-target identities and the protected installation of the public root material, the policy digest and the receipt. [A §2: “generation, custody evidence and protected installation remain owner acts.”]
- BR-24 TRUST-R1 is already recorded as signed. TRUST-R2 acceptance is the owner act that accepts this contract's schema, signer and loader-verification rules as part of this ADR's full text, with OD-1..OD-8 as the settled D-AC12-1..8 answers; it is not performed here, and signing the actual AC-012 boot-installation receipt remains a separate owner act. [A D-CP still-owner: “TRUST-R2 acceptance (RC-8) and the AC-012 boot-installation receipt.”] [O §8: “key/cohort ceremonies and each live activation remain separate owner acts.”]

### CTO decisions on the boot-installation receipt (2026-11-22)

These settle OD-1 to OD-8 below for local implementation only. They are CTO
decisions under the owner's delegation, not owner receipts. Where two readings
existed, the more restrictive one was chosen. TRUST-R2 acceptance (RC-8), the
custody ceremony, real target identities and the actual signed receipt remain
owner acts.

- D-AC12-1 (OD-1): the receipt is verified against a root public key installed
  separately as a protected deployment input. It is never verified only
  against a key listed inside the policy it installs, because a policy cannot
  authenticate itself.
- D-AC12-2 (OD-2): `root_key_id` must equal both that separately installed
  root key and the policy's `recovery_root` identifier. Any other
  RECOVERY_ROOT-role key is refused.
- D-AC12-3 (OD-3): there is no `expires_at`, so a lapsed date can never take
  production down. A receipt ends only when superseded by a strictly higher
  `anti_rollback_version`, or when its root key is revoked (D-CP-7).
- D-AC12-4 (OD-4): build provenance is bound twice: by `verifier_digest`, and by
  a build-provenance digest added to BootObservation and compared exactly.
- D-AC12-5 (OD-5): the highest installed version is a durable row in the
  release-authority store. It is updated in the same serializable transaction
  as installation, starts at genesis value 0, and refuses any receipt whose
  version is not strictly greater than the durable row. Replaying the exact same
  receipt document digest is the only no-op and changes no durable row
  (D-AC12-8).
- D-AC12-6 (OD-6): de-installation needs no signed receipt. Removing the
  protected inputs returns the uninstalled boot source, which is the
  fail-closed (narrowing) direction. Reinstalling needs a new receipt with a
  higher version.
- D-AC12-7 (OD-7): failures use a dedicated `BOOT_RECEIPT_*` finding family, so
  receipt faults are distinguishable in audit from policy faults.
- D-AC12-8 (OD-8): the receipt carries an idempotency key bound to its document
  digest, consistent with D-CP-7. Replaying the same digest is a no-op; a
  different document with the same key is a conflict.

### Recorded boot-receipt decision inputs (settled by D-AC12-1..8)

OD-1 to OD-8 were open alternatives when this contract was drafted. The CTO
decisions D-AC12-1 to D-AC12-8 above settle every one of them for local
implementation, choosing the more restrictive reading where two existed, so they
are recorded here as the closed record, not as choices an implementer may still
take.

- OD-1 Root material input — settled by D-AC12-1: the receipt is verified
  against a root public key installed as its own separate protected input, never
  only against a `RECOVERY_ROOT` key listed inside the policy it installs, so a
  policy never authenticates itself. Source: “The design must have an external
  boot trust root rather than letting a manifest” (A Context).
- OD-2 Root identity — settled by D-AC12-2: `root_key_id` must equal both the
  separately installed root key and the policy's `recovery_root` identifier; any
  other `RECOVERY_ROOT`-role key is refused. Source: “- the key-registry/revocation root and recovery-root identity;” (A §2).
- OD-3 Expiry — settled by D-AC12-3: there is no `expires_at`, so a lapsed date
  can never take production down; a receipt ends only when superseded by a
  strictly higher `anti_rollback_version` or when its root key is revoked
  (D-CP-7). The validity caps are manifest caps, not boot-receipt caps (A §4).
- OD-4 Build-provenance observation — settled by D-AC12-4: the identity probe
  gains a build-provenance digest that is compared exactly, in addition to
  `verifier_digest`; that is a refinement of TCB component 3, not a ninth
  component.
- OD-5 Durable anti-rollback record — settled by D-AC12-5: the highest installed
  version per target is a durable row in the release-authority store, read before
  readiness and updated in the same serializable transaction as installation,
  starting at genesis value 0, so a first installation needs no separate genesis
  act.
- OD-6 De-installation record — settled by D-AC12-6: owner removal of the
  protected inputs is enough, because disabling needs no fresh signature under
  O §3, and reinstalling needs a new receipt with a higher version. No signed
  de-installation receipt is required, and no reading lets automation install or
  re-install.
- OD-7 Finding codes — settled by D-AC12-7: failures use the dedicated
  `BOOT_RECEIPT_*` finding family, so receipt faults are distinguishable in
  audit from policy faults. `OWNER_BOOT_RECEIPT_CONTRACT_UNSPECIFIED` stays the
  loader's residual result until this contract is accepted and implemented.
- OD-8 D-CP-7..9 alignment — settled by D-AC12-8: the receipt carries an
  idempotency key bound to its document digest, like the D-CP-7 revocation
  envelope. Replaying the exact same digest is a no-op and a different document
  under the same key is a conflict.

### Open for owner decision

No boot-receipt design item in OD-1..OD-8 remains open; D-AC12-1..8 settle them
for local implementation. What remains is not an engineering choice: TRUST-R2
acceptance of this ADR edit (RC-8), which accepts this contract with OD-1..OD-8
as the settled answers, and the owner's signature on the actual AC-012
boot-installation receipt (BR-23, BR-24). Neither is performed here.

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
