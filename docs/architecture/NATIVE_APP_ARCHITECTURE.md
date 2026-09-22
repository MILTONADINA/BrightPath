# BrightPath: Native App Architecture Decision Package

> **Document ID:** BP-ARCH-NATIVE
> **Version:** 2.0-draft.1
> **Content date:** 2026-09-04
> **Author:** Architecture Lead
> **Status:** CONTROLLED DRAFT — target architecture, not implementation or
> release-readiness evidence.
> **Approval receipt:** PENDING — approval must bind these exact bytes.

This architecture targets **iOS and Android phones only**. Desktop users use the existing React/MUI portal or its PWA mode.

---

## 1. Selected Stack and Version Authority

Dependency versions are not pinned by this prose. `apps/flutter/pubspec.yaml`
is the authoritative declared constraint set and `apps/flutter/pubspec.lock` is
the exact resolved graph for a build; the CI/release receipt additionally binds
the Flutter/Dart toolchain and both file digests. At this revision the manifest
declares `sdk: ^3.5.0`, `flutter_riverpod: ^3.3.2`,
`riverpod_annotation: ^4.0.3`, and `riverpod_generator: ^4.0.4`. Any mismatch
between these statements and the manifests makes this section stale and blocks
release until reconciled; it never authorizes a downgrade or upgrade.

| Layer | Selected technology | Authoritative binding / purpose |
|-------|---------------------|---------------------------------|
| **Framework/toolchain** | Flutter + Dart | Exact CI/release toolchain receipt; native iOS and Android phones only |
| **State management** | `flutter_riverpod`, annotations/generator | Exact manifest and lockfile; presentation/application state, never authorization |
| **HTTP client** | Dio | Exact manifest and lockfile; authenticated transport and cancellation, not generic retry/offline queuing |
| **Local database** | Drift (SQLite) | Exact manifest and lockfile; typed, scoped projections and operation records |
| **Secret custody** | `flutter_secure_storage` behind one session-store adapter | Exact manifest and lockfile; platform-backed Keychain/Keystore policy must be separately proven |
| **Authentication** | `supabase_flutter` behind the native Auth adapter | Exact manifest and lockfile; provider-owned native credential ceremony only |
| **Push** | Firebase Messaging + local notifications when profile-enabled | Exact manifest and lockfile; minimal wake hints, never business truth |
| **Background opportunity** | `workmanager` | Exact manifest and lockfile; best-effort wake-up, not a delivery guarantee |
| **Connectivity hint** | `connectivity_plus` | Exact manifest and lockfile; interface hint, not authenticated reachability |
| **Navigation** | `go_router` | Exact manifest and lockfile; route parsing/presentation after capability checks |
| **i18n** | Flutter localizations + `intl` | Exact manifest and lockfile; enabled locale subset comes from the release profile |
| **Testing** | Flutter test/integration packages | Exact manifest and lockfile plus target-device evidence |

`NATIVE-STACK-AC-001`: CI fails when the toolchain, manifest or lockfile differs
from the release receipt, when generated Riverpod output is stale, or when this
document's explicitly stated current constraints no longer match the manifest.

---

## 2. App shell and module boundaries

The filesystem itself is the current layout receipt. This document does not
publish an aspirational file tree: agents must inspect `apps/flutter/lib`, its
tests and generated-package boundaries before moving or adding code. In
particular, a sample filename must never cause a second app shell, session
store, API wrapper, router or sync engine to be created beside the real one.

The logical target is:

```text
native entry/bootstrap/root
  -> core adapters and state machines
       auth/session | generated-API transport | Drift | offline/sync
       durable events/push | router | transport trust | update | theme/time
  -> profile-enabled feature presentation/application modules
  -> narrowly reusable non-domain widgets/utilities

backend OpenAPI -> generated Dart package -> reviewed native transport adapter
```

Entry/bootstrap code owns initialization order and exposes one root. `core`
owns cross-feature mechanisms but not feature policy. A feature owns its
presentation and application projection and reaches business data only through
generated operations or the approved scoped local projection. Reusable widgets
and utilities contain no hidden session, tenant, provider or network authority.
Localization sources remain under the Flutter manifest's configured `lib/l10n`
boundary; the profile selects which translated locales are releasable.

Generated files are replaced only by the canonical pinned generator. Refactors
preserve behavior and dependency direction and obey the source-file caps; a
large module is split by responsibility rather than copied behind a second
facade.

`NATIVE-SHELL-AC-001`: a current-tree/dependency test proves exactly one app
root, session authority, authenticated transport, router and durable sync
authority; generated output is fresh; forbidden feature-to-provider/direct-
database edges fail; and a stale example path cannot pass as architecture
evidence.

---

## 3. State Management (Riverpod)

### Why Riverpod
- Compile-time safety (no runtime `Provider.of` failures)
- Does not depend on `BuildContext` (testable without widget tree)
- Supports async providers natively (FutureProvider, StreamProvider)
- Auto-dispose for memory management
- Family providers for parameterized queries

### Provider Architecture

Riverpod wires presentation state to reviewed adapters; it does not define a
second API, cache or authorization contract. Every protected provider key binds
the current session generation, principal, tenant, leaf-school/resource scope,
profile/capability generation and complete query identity. A `classId` or role
label alone is never a sufficient cache/provider key.

Repositories invoke generated NestJS operations and consume their typed
success/error/reconciliation shapes. They may materialize a separately scoped
Drift projection or author one allowlisted typed intent, but may not construct
arbitrary URLs, duplicate backend validation, serialize a generic request or
turn a cached object into authority. Logout, scope/profile change and
revocation invalidate or quarantine the exact dependent provider state before
another principal can observe it.

`NATIVE-STATE-AC-001`: provider-isolation tests mutate each session, tenant,
school, resource, query and profile component and prove no prior result or
in-flight completion crosses the new key; a generated-operation contract
mutation is detected rather than accepted by a handwritten repository shape.

---

## 4. Networking / API Layer

Flutter business reads and effects use `brightpath_mobile_api`, the bounded
generated projection at `packages/dart-sdk/mobile`, against NestJS. The root
`packages/dart-sdk` remains the full generated contract package; the app does
not import it as a second client. Dio is a byte transport beneath that contract.
`X-BrightPath-Surface` may be diagnostic metadata but is never a
trusted identity, authorization or rate-limit key. Standard platform TLS always
fails closed; mobile pinning remains disabled unless and until a transport-
trust/rotation/recovery ADR satisfying `SEC-TLS-AC-001` through
`SEC-TLS-AC-003` is accepted and evidenced.

The authenticated transport obtains a short-lived access token from the one
native session authority immediately before a request and holds it only in
memory. It does not expose or persist refresh tokens. A single-flight refresh
may update session state, but a `401` response is not blanket permission to
replay the request. Replay after refresh is allowed only when the generated
operation contract explicitly permits `AFTER_REFRESH`; the original attempt is
authoritatively classified as not having begun or committed an effect (or is
protected by the same durable idempotency reservation); no partial or successful
application result was accepted; the principal/scope, body digest,
`catalogue_operation_id`, `intent_id` and bound idempotency key are unchanged;
and the refresh belongs to the same session generation. An ambiguous attempt
follows reconciliation rather than replay.

There is no generic retry interceptor and no offline interceptor that serializes
arbitrary HTTP requests. Generated operations declare one retry policy from the
canonical error contract: `NEVER`, `AFTER_REFRESH`, `AFTER_DELAY`, or
`RECONCILE_BEFORE_RETRY`. Offline effects enter the typed durable state machine
in sections 6 and 7 only if that exact operation is allowlisted by the release
profile. Reads may use an authorized scoped projection, but a cache result is
labelled with its freshness and never masquerades as a successful network
response.

Success and failure envelopes are generated from OpenAPI. The failure type is
the single contract in `SEC-ERR-AC-001` through `SEC-ERR-AC-004` and preserves
code, HTTP status, allowlisted safe details, request correlation, distinct
catalogue-type/intent/effect/reconciliation identities and server retry policy. Client logic never
branches on a display message or raw provider response.

Acceptance criteria:

- `NATIVE-NET-AC-001`: static tests find no generic request queue, generic
  retry/offline interceptor or unconditional `401` replay; every replay site
  names a generated operation policy and stable body/scope/operation binding.
- `NATIVE-NET-AC-002`: transport tests cover refresh concurrency, cancellation,
  partial response, session-generation change, timeout and malformed/error
  envelopes; unsafe or indeterminate effects are never automatically resent.
- `NATIVE-NET-AC-003`: offline tests prove only generated allowlisted operation
  records reach the durable queue and arbitrary method/URL/header/body material
  is rejected before persistence.

---

## 5. Secure Token / Session Storage

`NativeSessionAuthority` is the sole application authority for provider
session state. The Supabase Auth adapter performs the approved native
credential ceremony and token lifecycle through exactly one platform-backed
session-store adapter. Supabase defaults and a second application token store
may not both persist the same session. Drift, preferences, generated models,
repositories, logs and diagnostics never contain access or refresh tokens.

| Platform | Required custody property | Adapter candidate |
|----------|---------------------------|------------------|
| iOS | Release-profile Keychain accessibility, backup/migration and invalidation policy | `flutter_secure_storage` behind `PlatformSessionStore` |
| Android | Release-profile Keystore authentication, backup/restore and invalidation policy | `flutter_secure_storage` behind `PlatformSessionStore` |

Package selection is not custody evidence. Target-device tests bind the actual
OS/package versions and cover locked storage, key invalidation, restore to a
different device, screen-lock changes, process death and upgrade.

### Auth Flow

```
App Launch
  → NativeSessionAuthority opens the one platform session store
  → Provider adapter validates/refreshes one session generation
  → NestJS binds it to the canonical principal and current capability scope
  → Release profile + capability projection select an available destination
  → Missing, revoked, ambiguous or unrecoverable state enters typed sign-in/recovery

Login
  → Approved native Supabase Auth ceremony
  → NativeSessionAuthority commits one provider session generation
  → NestJS returns canonical principal, scopes and operation capabilities
  → Drift stores only the scoped offline projection, never credentials or role authority
  → Router offers only profile-enabled, capability-allowed destinations

Logout
  → Stop new dispatch and atomically fence the current session generation
  → Classify unsent, sent-unacknowledged and indeterminate durable intents
  → Reconcile/revoke the provider session when reachable, or retain an explicit pending-revocation state
  → Quarantine, retain or cryptographically erase scoped data/intents under the approved custody policy
  → Prove the next principal cannot read or send the prior principal's state
  → Enter signed-out UI without falsely claiming remote revocation completed
```

Logout never blindly clears an unacknowledged queue: doing so could lose an
authored effect or erase the only reconciliation identity. A profile may offer
an explicit local-only sign-out when remote revocation is unavailable, but it
must disclose the pending outcome, make prior data inaccessible, and complete
or expire revocation under a named recovery owner.

Acceptance criteria:

- `NATIVE-SESSION-AC-001`: storage inspection and process-death tests prove one
  persisted session authority and no token copies outside its platform adapter.
- `NATIVE-SESSION-AC-002`: login/refresh/logout tests cover concurrent refresh,
  provider revocation, offline logout, indeterminate effects, tenant/school
  switch, device restore and next-principal isolation without queue loss.
- `NATIVE-SESSION-AC-003`: a stale session generation cannot authorize a
  transport replay, background worker, push wake-up or deep-link destination.

---

## 6. Offline Local Storage (Drift/SQLite)

The schema is derived from the enabled release profile and
`API-SYNC-001` through `API-SYNC-006`; the old generic table-name/JSON queue is
not an approved implementation. Local data is partitioned by authenticated
principal, tenant, school/resource scope and schema version. A projection
retains the server identity/version and tombstone/cursor information required
to prove what snapshot it represents. Sensitive fields receive the at-rest,
backup and diagnostic protections selected by the mobile threat model.

Every authored mutation is durably and atomically recorded before the UI calls
it queued. Its typed record includes a distinct stable `intent_id`, immutable
`catalogue_operation_id`, bound `idempotency_key`, schema version,
effect-defining payload, server-issued base
version where required, dependency order, authorization scope reference,
creation order, attempt state and last classified outcome. Optimistic UI state
is visibly pending and never presented as server-confirmed truth.

Repositories may render an authorized local projection immediately and then
attempt a scoped refresh. `connectivity_plus` is only an interface hint; a
successful authenticated API exchange is reachability evidence. Failures are
classified and exposed as fresh, stale, pending, rejected, indeterminate or
unavailable instead of being swallowed as an apparently successful cache hit.
Payment offline support stops at a draft or unsubmitted intent and never
manufactures a settlement.

Logout, identity change, tenant/school switch, role revocation and removed
offline entitlement quarantine or erase data and queued intent according to
the approved retention/recovery policy before another principal can read or
send it. Drift migrations are restart-safe and tested with both realistic old
databases and interrupted migration/recovery paths.

---

## 7. Sync / Queue / Retry Model

Sync is one leased/single-flight state machine, awakened by app start/resume,
authenticated reachability, user request, native background opportunity and
durable push hints. No fixed polling interval, batch size, retry count or cache
age is a product constant without measured device/network/provider evidence.
The processor respects dependency and authored order, uses bounded batches,
jittered backoff and server retry guidance, survives process death at every
transition, and never holds a transaction open across a network request.

NestJS classifies each stable `intent_id` and any server `effect_id` as committed, already committed,
definitively rejected, retryable failure, conflict, unauthorized/revoked, or
indeterminate. Only committed/already-committed evidence permits the client to
atomically advance its projection/cursor and retire the intent. A definitive
rejection remains visible with an actionable correction/discard path. An
indeterminate money or other non-repeatable effect is reconciled by stable
provider/server identity before any resend.

Conflict policy is defined per entity and field; there is no generic
last-write-wins, client-wins `force=true`, or wall-clock comparison:

- attendance and grades use server-issued base versions/CAS and preserve both
  authored intent and authoritative state for review or correction;
- payments, messages, audit/custody movements and other append-only facts add a
  new idempotent fact, reversal or correction rather than overwrite history;
- explicitly mergeable preferences may use a documented field merge only when
  authorization and invariants still hold; and
- delete/restore and dependency conflicts use typed domain workflows.

The conformance suite covers crash-before-send, crash-after-send/before-reply,
duplicate and out-of-order delivery, concurrent writers, cursor tampering,
tombstones, revocation, tenant switch, queue saturation, rejected and
indeterminate outcomes, migration interruption and recovery on representative
low-end devices and adverse networks (`API-SYNC-AC-001` through
`API-SYNC-AC-006`).

---

## 8. Push Notifications Strategy

| Channel | Candidate technology | Permitted purpose |
|---------|----------------------|-------------------|
| Remote push | Firebase Cloud Messaging when profile-approved | Opaque wake hint for a NestJS-authoritative refetch |
| Local notification | `flutter_local_notifications` when profile-approved | Locally derived reminder/status that passes data-class and disclosure policy |
| In-app | Riverpod presentation state | Result of an authenticated NestJS reconciliation, not the push payload |

Remote push and in-app freshness follow `ADR-003` and `API-RT-001` through
`API-RT-003`; they are not separate sources of business truth. One
principal-scoped Riverpod service polls the NestJS durable event feed and
multiplexes minimal hints to active features. It pauses in the background or
when connectivity is known absent. App resume, connectivity recovery, and FCM
all wake that same service. A matching message hint causes the conversation
controller to refetch through the normal authenticated messages endpoint; the
FCM/event payload is never rendered or cached as a message. The cursor is
checkpointed only after authoritative reconciliation succeeds, so a crash or
failure replays harmless hints rather than skipping state.

The token lifecycle is explicit. Consent/permission and provider availability
precede registration. NestJS binds a token registration to installation,
platform, app build, authenticated principal/session generation and the
profile-approved scopes without treating a caller device ID as trustworthy.
Rotation callbacks replace the old token atomically; logout, principal change,
tenant/school removal, uninstall/stale-token provider feedback and notification
revocation deactivate it. Tokens are secrets: they are never logged, placed in
analytics, copied into Drift business tables or accepted for a different
principal. Registration, rotation and deletion are idempotent and converge
after partial failure.

A remote payload contains only a versioned hint kind, opaque event identity and
the minimum routing generation needed to decide whether an authenticated
refetch is warranted. It contains no message text, learner name, grade, health
fact, balance/payment fact, tenant name or authorization grant. A background
handler may durably record the bounded hint and wake reconciliation; it cannot
perform a business effect, advance a cursor, render protected content or choose
a tenant/resource from payload data.

Acceptance criteria:

- `NATIVE-PUSH-AC-001`: lifecycle tests cover first registration, permission
  denial, rotation, duplicate/late callbacks, logout, principal and scope
  change, stale-provider response and reinstall without a cross-principal token.
- `NATIVE-PUSH-AC-002`: schema tests reject protected/business content and any
  hint capable of granting scope; a valid hint produces no display or business
  effect before authenticated NestJS refetch and resource authorization.
- `NATIVE-PUSH-AC-003`: crash/partial-failure tests prove token updates and hint
  cursor reconciliation are idempotent, redacted and recoverable.

---

## 9. Deep Linking / Navigation (go_router)

`go_router` parses navigation intent; it does not authorize it. The shipped
route registry is generated or deterministically checked against the signed
release profile. A destination is offered only when its operation/capability is
enabled for that surface and profile. Role names, ranks, cached home-screen
selection and possession of a URL are presentation hints only.

External links additionally require an allowlisted scheme and verified
universal/app-link host from the release profile. Custom schemes, if retained,
are non-exclusive and therefore never carry credentials or authority. All
components have strict byte/shape bounds and decode exactly once. A protected
intent is held until the one session authority establishes a current generation;
NestJS then checks principal, tenant, school, capability, resource existence and
resource relationship. The app fetches through the generated backend operation
and navigates only on that authoritative result.

When signed out, the app may preserve a bounded opaque return intent, not its
protected display data. Wrong-profile, revoked, stale, cross-principal,
cross-tenant/school or inaccessible resource links go to a non-disclosing safe
destination and cannot reveal whether the target exists. Push taps use this
same path; they have no privileged router entry.

Acceptance criteria:

- `NATIVE-NAV-AC-001`: every protected route maps to one profile capability and
  generated NestJS lookup; removal from the signed profile removes the route
  from the artifact or deterministically disables it.
- `NATIVE-NAV-AC-002`: tests cover malformed/oversized/double encoding,
  unverified hosts and schemes, signed-out return, stale session generation,
  wrong tenant/school/principal, revoked capability and inaccessible resource
  without protected-data or existence leakage.
- `NATIVE-NAV-AC-003`: direct URL, custom scheme and push-tap tests produce the
  same authorization decision as in-app navigation and cannot invoke an effect
  before authoritative resource resolution.

---

## 10. App Release / Distribution

No distribution channel or phase is enabled by this document. The approved
release profile names each platform, country/cohort, bundle/application ID,
store or managed channel, minimum/supported version policy, rollout stages and
accountable product, security and store-account owners. Sideloading is not a
default; if separately approved, it requires an authenticated origin,
signature verification, update/revocation path and user-support threat model
equivalent to the selected risk.

CI builds in a pinned, isolated environment from reviewed source and locked
dependencies. It retains tests, SBOM/dependency inventory, provenance, source
and toolchain identities, generated-code freshness and upload-artifact digest.
Platform signing/upload occurs only in an owner-approved protected release job
using controlled keys and produces a receipt linking the uploaded AAB/IPA to
that build. An iOS `--no-codesign` build is compile evidence only and can never
be promoted as a release artifact. The reviewed upload artifact is not rebuilt
between stages.

The stores are explicit transformations, not transparent byte stores. Apple
may verify and re-sign an app; Google Play App Signing accepts an upload-key
artifact and generates/signs delivered APK variants. The provenance chain must
therefore bind the upload digest, store receipt and processing/signing identity,
listing/build/version, every delivered variant selected for evidence, and the
identity installed on target devices. Byte identity is required only where no
declared store transformation intervenes. See the official
[Apple code-signing guidance](https://developer.apple.com/documentation/xcode/using-the-latest-code-signature-format)
and [Google Play App Signing guidance](https://developer.android.com/studio/publish/app-signing).

Publication, staged rollout expansion, emergency halt, rollback/forward fix,
certificate/profile rotation and signing-key recovery require the named human
owner gate. An AI agent may prepare evidence but cannot approve or perform the
irreversible store/account action without explicit authority. Store/provider
receipts and target-device installation/launch checks are retained.

The signed/versioned app-support policy defines supported, update-required and
revoked versions plus expiry, rollback protection and recovery. Update-required
behavior does not silently brick authorized offline work: the profile specifies
which already-authorized local journeys remain available, how queued custody is
preserved, and what happens when the store/network/policy service is
unavailable. A security-revoked build exposes only the approved safe recovery
path. No cached or unsigned policy can extend authority beyond its bounded
validity.

Acceptance criteria:

- `NATIVE-REL-AC-001`: provenance verification links reviewed commit,
  toolchain, manifest/lockfile, generated code, tests, SBOM, unsigned digest,
  upload artifact, signing/upload receipt, declared store transformations and
  target-device delivered variant without falsely requiring cross-stage byte
  identity after store re-signing, processing or device-specific splitting.
- `NATIVE-REL-AC-002`: unauthorized jobs/users and AI-only approval cannot
  access signing or publish; key loss/rotation, store rejection and staged
  rollout abort exercises retain named owner evidence.
- `NATIVE-REL-AC-003`: target-device tests cover current, update-required,
  revoked, expired/rolled-back policy and unavailable network/store while
  preserving the profile's offline custody and recovery guarantees.

---

## 11. Package Boundaries

### What Lives in Flutter (`apps/flutter/`)

- All UI screens and widgets
- Profile/capability-filtered navigation and routing
- Approved platform integrations (camera, local user presence, file system)
- Local database (Drift) schema and DAOs
- Typed operation/sync state machine
- Push notification handling
- State management (Riverpod providers)

### What Lives in Dart SDK (`packages/dart-sdk/`)

- API client (generated from OpenAPI spec)
- Domain model classes (generated from OpenAPI spec)
- Generated operation descriptors, capability identifiers and retry/
  reconciliation policy
- Canonical success/error envelope and operation-specific safe-detail unions
- Generated validation shapes for client UX; NestJS still enforces them

The SDK does not publish a role hierarchy, wildcard/rank authority, enabled
payment-provider defaults, release-profile activation defaults or a second
authorization engine. Generated payment/provider values describe wire
contracts only; the signed release profile and a current NestJS capability
response determine what is offered. Localization presentation keys remain an
app concern unless they are explicitly part of a generated API enum.

### What Lives in Backend (source of truth)

- Business rules and calculations
- Data persistence and RLS
- Auth verification, canonical principal binding and capability/resource enforcement
- Enabled payment-operation orchestration and provider reconciliation
- Report generation
- Notification dispatch
- OpenAPI spec generation (Swagger)

Acceptance criteria:

- `NATIVE-SDK-AC-001`: regeneration from the same OpenAPI input is
  deterministic; the mobile SDK is a deterministic bounded projection of the
  same selected canonical operations, schemas and error policies represented
  by the full SDK; and freshness checks reject hand-edited generated output.
- `NATIVE-SDK-AC-002`: static tests find no client role hierarchy, wildcard or
  provider/payment activation default; a server capability/profile removal
  makes the corresponding action unavailable without a client release.

---

## 12. Testing Strategy

| Level | Tool | What to Test |
|-------|------|-------------|
| **Static** | `dart analyze` plus repository gates | Type/lint/generated-contract and prohibited-pattern checks |
| **Unit** | `flutter_test` and currently declared test dependencies | Repositories, sync engine, conflict resolution, providers |
| **Widget** | `flutter_test` | Individual screens and widgets in isolation |
| **Integration** | `integration_test` | Full user flows (login → mark attendance → sync) |
| **Visual** | Approved deterministic harness, if adopted and locked | Critical responsive/localized/accessibility states; a named package is only a candidate until declared |
| **Target device/E2E** | Approved physical/device-lab harness | Profile-bound iOS/Android devices and adverse networks; Firebase Test Lab or Patrol are candidates, not current dependencies |

### Key Test Scenarios

1. **Offline attendance marking** — typed durable intent → authenticated sync →
   authoritative reconciliation, including crash/duplicate/indeterminate paths.
2. **Conflict resolution** — concurrent teacher/admin writes use the entity's
   explicit server-version policy and preserve review/correction evidence.
3. **Session expiry** — single-flight refresh replays only an explicitly
   `AFTER_REFRESH` generated operation; unsafe and changed-generation requests
   remain rejected or indeterminate.
4. **Representative low-end device/network** — the release profile binds an
   obtainable device, OS, memory pressure and adverse network and retains
   measured journey thresholds.
5. **Push/deep link** — minimal hint → session/profile/capability/resource check
   → authoritative refetch, including wrong-principal and revoked cases.
6. **Principal/tenant/school isolation** — switch, logout, revocation and device
   restore prove prior projections, queued intent and push tokens cannot cross
   custody boundaries.
7. **Release recovery** — provenance/signature verification, staged rollout
   abort, update-policy expiry/revocation and unavailable-store recovery.

Passing these examples does not establish implementation or release readiness.
Each enabled journey must map its acceptance IDs to automated evidence,
target-environment evidence, production signals, recovery controls and named
owners in the approved release profile.
