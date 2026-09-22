# BrightPath: Multi-Surface Architecture Blueprint

> Document ID: `ARCH-MS-001`
> Version: 2.0
> Content date: 2026-09-04
> Status: Controlled architecture target; not implementation, release, or production evidence
> Related: [`PRODUCT_SPEC.md`](../product/PRODUCT_SPEC.md),
> [`PLATFORM_INVARIANTS_SPEC.md`](specs/PLATFORM_INVARIANTS_SPEC.md),
> [`MASTERPIECE_WORKFLOW.md`](MASTERPIECE_WORKFLOW.md), and the accepted ADRs

## 1. Authority and conflict handling

This document arranges the accepted multi-surface decisions. It does not
activate a country, institution type, provider, feature, data class, offline
workflow, deployment, or distribution channel.

The product specification and an approved signed release profile determine
what outcome and cohort may be served. Platform invariants and accepted ADRs
determine the safety boundary. NestJS OpenAPI describes the resulting wire
contract. Repository state and retained target-environment evidence determine
what is actually implemented. A contradiction among those sources is a
release-blocking finding; an agent must classify and resolve it rather than
choose the most convenient text.

The long-term product objective is an education-management platform capable of
serving diverse African contexts. It is not evidence that all 54 countries,
institution types, languages, payment rails, legal regimes, or device/network
profiles are currently supported.

## 2. Purpose-built surfaces

| Surface | Responsibility | Technology | Delivery | Offline boundary |
|---|---|---|---|---|
| Marketing | Approved public claims, pricing, contact and lead entry | Next.js SSR/SSG + MUI | Vercel | None unless a later requirement says otherwise |
| Portal | Desktop-oriented setup, administration, billing, configuration, reporting and platform operations | React 18 + Vite + MUI SPA | Vercel | Only explicitly approved read projections; no generic write replay |
| Native app | Profile-enabled phone-first operational journeys | Flutter Material/Cupertino | Approved iOS/Android phone channels | Required only for each enabled journey whose contract defines custody, conflicts and recovery |
| PWA mode | Supplemental browser fallback for an approved subset | Portal SPA + service worker/manifest | Same Vercel portal artifact | Explicitly classified public/static or scoped data only; never blanket caching or arbitrary HTTP replay |

Flutter is the primary installable phone product and is not a WebView wrapper.
Desktop users use the portal. A role label does not determine a surface or
grant an operation: the signed profile, current backend capabilities, resource
relationships and surface policy do.

Candidate hostnames, store channels, sideloading, locales, providers, device
classes and performance budgets become release facts only when the approved
profile and immutable release receipt bind them.

## 3. Canonical control and data boundaries

```text
marketing browser ───────────────┐
portal/PWA browser ──────────────┼──> NestJS API on Vercel ──> PostgreSQL/Supabase services
Flutter iOS/Android ─────────────┘              │
                                                ├──> durable event/provider adapters
                                                └──> authorized one-purpose byte capabilities
```

The following boundaries are mandatory:

1. **Business authority lives in NestJS.** Every business read, decision and
   effect is authorized and orchestrated by a stable NestJS operation. Clients
   never query or mutate Supabase business tables, invoke business RPCs, use
   Realtime as business truth, or treat a provider SDK as an authorization
   engine.
2. **Authentication is the sole client-side Supabase exception.** Flutter may
   use the approved native Supabase Auth adapter. The portal target is the
   same-origin session BFF in ADR-005; provider tokens must not enter browser
   JavaScript. Authentication establishes a candidate identity, not business
   permission.
3. **File bytes use a narrow data-plane capability.** NestJS may reserve an
   upload and issue the exact short-lived, one-purpose URL and required headers
   for one streamed request to Supabase Storage. NestJS chooses the internal
   object key, size/type policy and expiry and later verifies, scans,
   quarantines or confirms the reservation. The client receives no general
   storage or database authority. Private reads use either an equally bounded
   capability or a NestJS proxy according to the approved revocation/custody
   contract.
4. **Events are hints, not truth.** Push or durable event-feed entries prompt
   an authenticated reconciliation through NestJS. A client never renders a
   protected payload, advances authoritative state, or performs an effect from
   an event alone.
5. **Tenancy is enforced server-side.** Because the backend service credential
   bypasses RLS, every backend query/effect carries explicit tenant, school and
   resource predicates as applicable. Database RLS is an independent defense
   for paths that execute under an end-user database identity. Client guards
   are usability controls only.
6. **Vercel is the application host.** Current application architecture has no
   Render deployment path. Runtime design must tolerate disposable,
   horizontally concurrent Vercel instances and therefore cannot rely on
   process-local durability, locks, rate counters, event history or session
   truth.

## 4. Identity, session and authorization topology

```text
Portal/PWA
  browser -> same-origin /api BFF
          -> opaque host-only session cookie + CSRF/origin/fetch-metadata checks
          -> server-side provider exchange/refresh

Flutter
  native Supabase Auth ceremony
          -> one platform-backed session authority
          -> short-lived Bearer credential sent only to NestJS

NestJS, for either surface
  verify credential and current session generation
  -> bind canonical principal
  -> load signed release profile and current operation capability
  -> enforce tenant + school + resource relationship + domain invariant
  -> execute or return a typed denial/indeterminate result
```

Mixed credentials, caller-selected tenancy, cached role authority and the
diagnostic `X-BrightPath-Surface` header never grant permission. Revocation
blocks new effects while retaining only the narrow reconciliation operations
needed to learn the factual outcome of an already-started effect or satisfy an
approved safeguarding, rights, incident or recovery obligation.

The portal's existing browser-persisted provider session is migration debt,
not an alternate accepted architecture. It blocks any release profile that
would expose that path until ADR-005 evidence passes.

## 5. Contract supply chain

The backend operation catalogue is the source of truth for addressable
business operations. Every HTTP route, background/cron/queue effect, provider
callback, webhook, file transition, event operation and public/pre-auth action
has one stable `catalogue_operation_id` type and a total mapping to requirement,
acceptance criteria, surface, release-profile capability, authorization rule,
failure/reconciliation policy, evidence, production signal and recovery
control.

```text
approved requirement + accepted decision + signed profile
  -> NestJS operation catalogue, DTOs and authorization policy
  -> OpenAPI and other generated machine contracts
     -> TypeScript SDK for web surfaces
     -> Dart SDK for Flutter
  -> deterministic freshness/conformance gates
  -> immutable release manifest and retained evidence
```

Generated SDKs contain operations, domain shapes, capability identifiers,
typed outcomes and validation hints. They do not contain a client-side role
hierarchy, wildcard/rank authorization, provider activation defaults, release
authority, or hand-written business rules. Backend validation and
authorization remain authoritative.

Missing, duplicate or unmapped operations fail closed. OpenAPI freshness is
necessary but not sufficient: non-HTTP effects and the narrow trusted
computing/bootstrap surface are also explicitly catalogued under ADR-007.

## 6. Offline, cache and synchronization model

Offline behavior is specified per user journey, data class and surface. Each
approved journey states what can be read, drafted or durably authored offline;
whose device holds it; how it is partitioned and encrypted; the authoritative
base version; dependencies; expiry/retention; revocation/logout/identity-switch
behavior; conflict semantics; reconciliation; queue saturation; and recovery.

Flutter uses Drift for scoped projections and typed operation records. There
is no generic serialized HTTP queue, unconditional retry interceptor,
last-write-wins default, fixed polling promise, or blanket “offline-capable”
claim. Each durable effect has distinct `catalogue_operation_id`, `intent_id`,
bound idempotency key and any server `effect_id`, with a state machine that
distinguishes at least unsent, sent-unacknowledged,
committed, rejected, conflict, unauthorized/revoked and indeterminate.
Non-repeatable outcomes are reconciled before resend.

The PWA service worker may cache immutable public assets and explicitly
approved scoped projections. It must not store credentials, private signed
URLs, indiscriminately cache authenticated responses, or replay arbitrary
mutations. A service worker/background opportunity is not a delivery
guarantee.

Local data is always labelled with freshness and authority. Pending, stale,
rejected, conflict and indeterminate state must never masquerade as a current
server-confirmed result.

## 7. Surface ownership

| Journey class | Primary surface | Conditions |
|---|---|---|
| Public SEO and approved lead capture | Marketing | Claims and collected fields match the active profile and privacy basis |
| Tenant/school setup, billing, user/capability administration, dense reports, platform operations | Portal | Desktop workflow and current capability; no assumption that every candidate module is enabled |
| Attendance, timetable, messaging, grade access and other high-frequency field work | Native | Only the profile-approved cohort and offline contract; attendance begins unmarked and uses exact session identity |
| Health, security, approvals or learner payment | Native candidate | Requires separate product, safeguarding/privacy, provider and operational evidence before activation |
| Supplemental browser journey | PWA | Explicitly approved subset; native remains the primary phone installation |

Shared `/auth` or `/onboarding` names are entry concepts, not shared
implementations. The BFF and native provider ceremonies remain distinct.

## 8. Deployment and production boundary

Marketing, portal and NestJS deploy as independently identified Vercel
artifacts. Flutter deploys only through the profile-approved signed mobile
channels. Supabase provides PostgreSQL, Auth and narrowly selected platform
services; it is not a client business API.

No document, green unit test, preview deployment or newly built artifact proves
production readiness. A promotion must use the exact tested artifact and bind
reviewed source, branch provenance, dependency/toolchain inputs, migrations,
configuration, provider/profile versions, security evidence, observability,
staged rollout/abort thresholds, rollback or forward recovery and named human
authority. Store publication, production migration and other irreversible
external actions remain owner-gated.

## 9. Architecture acceptance criteria

- `ARCH-MS-AC-001`: static and runtime evidence finds no client business-table,
  business-RPC or direct Realtime authority; the only provider data-plane path
  is an exact backend-issued byte capability whose reserve/transfer/confirm or
  read contract passes abuse, expiry, replay, scope and quarantine tests.
- `ARCH-MS-AC-002`: portal tests prove the ADR-005 session/CSRF boundary and no
  provider credential in browser JavaScript; native tests prove exactly one
  protected session authority and Bearer use only toward NestJS.
- `ARCH-MS-AC-003`: every catalogued operation has a total signed-profile and
  enforcement mapping, including public, callback and background effects; an
  absent, duplicate, expired or contradictory mapping fails closed.
- `ARCH-MS-AC-004`: adversarial tenant/school/resource tests fail when any
  explicit backend predicate is removed, independently of client guards and
  RLS.
- `ARCH-MS-AC-005`: each enabled offline journey passes process-death,
  duplicate, out-of-order, concurrency, revocation, identity/scope switch,
  saturation, conflict, indeterminate and recovery tests; non-enabled
  operations cannot enter a durable queue.
- `ARCH-MS-AC-006`: an immutable release receipt ties the exact artifacts to
  approved requirements, profile, source, generated contracts, migrations,
  verification, production signals, recovery controls and human authority.
- `ARCH-MS-AC-007`: a repository contradiction test rejects stale Render
  guidance, client role authority, universal country/provider/language claims,
  generic offline/retry recipes and unsupported implementation/readiness
  assertions in active architecture documents.

These criteria define architecture conformance. Release completion still
requires the phase gates, target-environment evidence, operational ownership
and the two qualified clean repeat sweeps required by the canonical
masterpiece workflow.
