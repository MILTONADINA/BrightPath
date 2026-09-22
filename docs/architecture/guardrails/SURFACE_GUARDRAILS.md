# BrightPath Surface Guardrails

> **Document ID:** BP-GUARD-SURFACES
> **Version:** 2.0-draft.1
> **Content date:** 2026-09-04
> **Status:** Active engineering guardrails. Capability availability, numeric
> budgets and provider/country behavior remain release-profile decisions.
> **Related:** [AGENTS.md](../../../AGENTS.md) ·
> [PRODUCT_SPEC.md](../../product/PRODUCT_SPEC.md) ·
> [API_DESIGN_SPEC.md](../specs/API_DESIGN_SPEC.md) ·
> [ADR-005](../ADR/ADR-005-WEB-SESSION-BFF.md) ·
> [ADR-007](../ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md)

These rules protect architecture boundaries. They do not assert that a route,
screen, provider or offline journey is implemented or released.

## 1. Shared invariants

All surfaces obey these rules:

- NestJS is the canonical application/control boundary and OpenAPI authority.
- No client calls Supabase tables, business RPCs, Edge Functions, Realtime or a
  general Storage SDK for business data.
- A client may transfer exact bytes only through a short-lived one-purpose URL
  issued after NestJS authorization; all reservation, confirmation, listing,
  metadata and business-reference decisions remain in NestJS.
- Client visibility/guards are UX only. NestJS revalidates current operation,
  principal, tenant, school/resource, relationship/purpose, entitlement and
  profile authority.
- A globally unreleased candidate has no production controller/job/provider
  publication, OpenAPI/SDK operation or discoverability. An operation that is
  legitimately published for another approved profile but disabled for the
  current profile is absent from that profile's discovery and denied on direct
  invocation, background work and stale deep links. Returning `403` from a
  globally published candidate does not make its publication conforming.
- Local/push/event state is never installed as authoritative business truth.
- Exact `catalogue_operation_id` types, distinct intent/effect identifiers,
  generated contracts and typed errors replace route-name, role-rank and
  wildcard conventions.

## 2. Marketing website — `apps/marketing/`

### Required

- Next.js App Router and MUI v7; new UI styling uses MUI `sx`/`styled`.
- SEO-relevant content is present in server-rendered/static HTML. Interactive
  client components may be nested where needed; a blanket ban on
  `'use client'` is not an SEO proof.
- Public claims, structured data, metadata, pricing, availability, geography
  and provider names match the approved release profile and current evidence.
- Public/contact/lead operations have stable `catalogue_operation_id` values, DTO validation,
  durable abuse controls, consent/notice, duplicate handling, delivery truth,
  retention/deletion and privacy-safe telemetry.
- Performance/SEO/accessibility budgets are measured and versioned for the
  target profile rather than copied from a generic number.
- It remains a separate Vercel artifact with explicit CSP/header/cache policy.

### Forbidden

- Importing portal/Flutter implementation or embedding an authenticated
  business client.
- Direct Supabase use, provider secrets, tenant content or an ambient
  authenticated session.
- Tailwind/shadcn/Radix as a replacement web design system.
- Presenting a roadmap candidate as available, priced, supported or live.

## 3. Portal and supplemental PWA — `apps/portal/`

### Required

- React/Vite/MUI v7; new styling uses MUI `sx`/`styled`.
- Business calls use `@brightpath/shared/api` through the same-origin
  `/api` BFF contract.
- Browser JavaScript receives no Supabase/provider access or refresh token.
  The host-only opaque HttpOnly BFF cookie plus origin, Fetch Metadata and
  session-bound CSRF controls protect unsafe requests under ADR-005.
- Routes, navigation, queries, exports and background work are derived from the
  current capability/profile projection and still rely on NestJS enforcement.
- Lazy loading/code splitting is selected from measured bundle behavior, not a
  requirement to wrap every component mechanically.
- PWA storage/cache/background behavior is explicitly allowlisted per profile,
  data class and operation.

### Forbidden

- Direct Supabase Auth or business-data calls as the production boundary.
- Persisting provider tokens or credentials in Web Storage, IndexedDB, service
  worker state or JavaScript-readable cookies.
- Caching authenticated HTML, private signed/proxied URLs or arbitrary API
  writes; replaying a provider/financial effect from a generic queue.
- Putting secrets in `VITE_*` or treating `X-BrightPath-Surface` as trusted
  identity/rate-limit authority.
- Hard-coded role hierarchy, feature availability, provider or commercial tier.

The existing browser-persisted Supabase session is transition debt and a
release blocker, not a permitted alternate architecture.

## 4. Native product app — `apps/flutter/`

### Required

- True Flutter native rendering for iOS and Android phones only. Desktop is
  owned by portal/PWA.
- Material 3/Cupertino behavior and generated Dart SDK DTO/operation contracts.
- Supabase SDK use is limited to approved native identity ceremonies. The
  short-lived Bearer token is held by one platform-backed secure-session
  authority and sent only to NestJS.
- Drift/SQLite partitions projections and typed operation intent by principal,
  tenant, school/resource, schema and profile version.
- Only generated, explicitly offline-enabled operations can queue. Every intent
  has distinct `catalogue_operation_id` and `intent_id`, a bound idempotency
  key, semantic payload hash, base/dependency versions, scope and classified
  lifecycle.
- Navigation/deep links require current profile/capability/resource/relationship
  checks and NestJS still authorizes the operation.
- Standard TLS validation always fails closed. Pinning, app attestation,
  device-risk handling, local biometrics and telemetry require accepted threat,
  privacy, rotation and recovery contracts.
- Representative low-end devices/adverse networks prove approved time, error,
  memory, battery, size, data and accessibility budgets.

### Forbidden

- WebView/Capacitor/Cordova as the native product or Windows/macOS targets.
- React/MUI/npm dependencies in Flutter.
- Direct Supabase business/storage data access or client-selected object paths.
- `SharedPreferences` for credentials or structured authoritative/offline data.
- Generic retry/offline interceptors, blanket 401 replay, last-write-wins for
  attendance/grades, or local/provider state labelled committed.
- Static role menus, hard-coded payment methods, unconditional destructive
  logout queue deletion or a mandatory-update path without stranded-intent
  recovery.

## 5. Backend/API — `backend/`

### Required

- Every executable route/effect has one stable `catalogue_operation_id` entry and
  atomic requirement/AC mapping. Production build/startup rejects missing,
  duplicate or orphan entries.
- Every endpoint has bounded validated DTOs and accurate Swagger documentation;
  `backend/openapi.json` and generated clients remain fresh.
- Portal BFF cookies and native Bearer credentials converge on one current
  principal; ambiguous mixed credentials fail before protected existence/effect.
- Authorization includes exact operation, tenant, leaf school/resource,
  assignment/relationship/purpose, entitlement/profile and elevation state.
- Every scoped service-role Prisma query carries explicit tenant plus every
  applicable school/resource predicate. An intentionally non-tenant public,
  global, provisioning or control-plane query belongs to a closed catalogue
  class with server-derived partition and independent authorization/review;
  omission never creates that class. RLS independently protects other roles.
- Applicable mutations reserve/complete idempotency durably in PostgreSQL and
  preserve an indeterminate reconciliation path across Vercel instances.
- Success/error envelopes and codes are generated, typed and preserve distinct
  catalogue-type, intent/effect and reconciliation identities plus retry
  classification.
- Mandatory correctness/security/audit facts commit atomically with the domain
  transition or use a specified durable outbox/fail/indeterminate contract.
- List APIs declare live-keyset, snapshot or static-bounded semantics.
- `X-BrightPath-Surface` may be a normalized untrusted telemetry hint only.

### Forbidden

- Process-local state as authorization, throttling, queue, event, idempotency,
  lock or recovery authority.
- Raw database/provider errors, sensitive payloads or identifiers in responses
  and telemetry.
- Unscoped reads/writes/counts/aggregates, public storage objects, unbounded list
  endpoints, role-rank/wildcard authorization or default-enabled operations.
- Breaking a deployed contract without versioned coexistence and recovery.

## 6. Database, migrations and provider-side code — `supabase/`

### Required

- All schema changes use new ordered `supabase/migrations/` files; applied
  migration bytes are immutable.
- New tenant data has `tenant_id`, applicable school/resource relationships,
  database constraints, indexes and RLS. Cross-table tenant coherence is
  enforced where the database can express it and rechecked by NestJS.
- Migrations define compatibility, ambiguous-backfill stop conditions,
  transaction/lock behavior, rollback or forward recovery and real PostgreSQL
  tests.
- Edge-function Supabase writes inspect returned `{ error }`; promise
  resolution is not success.
- Provider callbacks verify cryptographic authenticity, merchant/account and
  tenant/operation correlation, replay and factual reconciliation.

### Forbidden

- Manual production DDL, editing old applied migrations or the generated
  Supabase files listed in AGENTS.
- Assuming RLS protects the Prisma service role.
- Floating money, cross-currency sums, wall-clock-as-authority or unchecked
  provider/Supabase writes.
- Dropping/rewriting retained academic, financial, identity, safeguarding or
  audit history without an approved destructive recovery plan.

## 7. Files and exports

- Private ingest follows reservation → exact byte transfer → confirm into
  quarantine → scan/content controls → `USABLE` → separate authorized attach.
  A failed or unavailable scanner never releases bytes.
- Public static assets, private ingest, generated reports and authorized reads
  are separate classes.
- A signed byte URL is selected only where bounded post-issuance exposure is
  acceptable. A NestJS proxy is used for tighter revocation or mandatory
  transformation/audit and rechecks at profile-bounded request/range/chunk
  boundaries. Neither can retract buffered, in-flight, downloaded, printed or
  shared bytes; the maximum chunk/time exposure is explicit.
- Category, MIME/signature, expanded size, quota, scanner, retention and
  resumable-transfer policy come from the approved profile. LMS assignments and
  other candidates are not silently enabled by a generic file table.
- Exports bind a complete authoritative snapshot, filters/scope/currency,
  content digest and destination/recipient confirmation.

## 8. Offline and event semantics

| Surface | Permitted offline role |
| --- | --- |
| Native | Only profile-named cached projections and typed authored operations |
| PWA | Supplemental allowlisted projections/operations; never blanket parity |
| Portal | Separately approved cache/export behavior only |
| Marketing | Static/public cache only; no authenticated business data |

There is no global last-write-wins/server-wins table. Attendance and grades use
version/CAS plus explicit resolution; append-only facts use correction/reversal;
mergeable preferences need field-specific proof. Durable events/push are hints;
clients refetch authoritative resources and retain cursors only after successful
reconciliation.

## 9. Authentication and tenant isolation

Security boundaries are:

1. surface-specific credential intake under ADR-005;
2. NestJS current-principal and operation/resource authorization; and
3. independent RLS/provider/database constraints where applicable.

Client guards are intentionally excluded from this list. Platform operators do
not gain tenant-content access from a title; exceptional support/break-glass is
explicit, least-privilege, time-bounded, audited and owner-controlled. Logout,
tenant/school switch, role/relationship/profile revocation and device compromise
follow the approved custody policy for cached data and unsynced intent.

## 10. Verification

A surface change is incomplete until:

- relevant Product/Blueprint/ADR requirements and applicability are current;
- transport scans and runtime tests cover direct invocation and disabled paths;
- generated contracts, builds, migrations and representative-device/browser
  checks pass on the exact tree;
- negative, cross-tenant/school/relationship, concurrency, retry, offline,
  partial, indeterminate, migration, accessibility and recovery cases are
  independently exercised as applicable;
- each controlling gate has mutation proof; and
- production claims cite the exact artifact/configuration/profile and observed
  signal window.

A passing client test never substitutes for the NestJS/database/provider
boundary, and an accepted ADR never substitutes for implementation evidence.
