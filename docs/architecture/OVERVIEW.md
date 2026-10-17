# BrightPath Architecture Overview

> **Purpose:** Compact orientation to the current accepted architecture.
> Canonical product requirements, ADRs, specifications and exact verification
> receipts take precedence. This document is not implementation, conformance,
> deployment or release evidence.
>
> **Open runtime decision:**
> [ADR-007](ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md) is **proposed**, not
> accepted or implemented. No operation catalogue, signed profile, trust root,
> runtime enforcer or production activation is asserted by this overview.

## System shape

BrightPath is one education SaaS platform with purpose-built delivery surfaces
and one NestJS business API:

```text
Marketing (Next.js) ─┐
Portal/PWA (React) ──┼── NestJS API on Vercel serverless ── Supabase PostgreSQL
Flutter iOS/Android ─┘                 │                    Auth / Storage
                                      └── approved providers and durable workers
```

| Surface | Responsibility | Boundary |
| --- | --- | --- |
| Marketing | Public, SEO-oriented product information and approved lead journeys | Next.js; only explicitly public API operations |
| Portal | Desktop-oriented administration, configuration, finance and reporting | React/Vite/MUI; same-origin `/api` BFF session under ADR-005 |
| PWA | Supplemental web fallback for explicitly approved journeys | Portal codebase plus service worker/IndexedDB; not the native product and not a blanket offline promise |
| Flutter | Phone-first daily work on iOS and Android | Native widgets; short-lived Bearer requests to NestJS and profile-scoped Drift/offline behavior |

The four-surface decision and language boundary are governed by
[ADR-001](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md). Flutter does not embed the web
portal, and desktop Flutter targets are outside this architecture.

## Runtime and data boundaries

- `backend/` is the canonical business-control and business-data boundary. It
  runs as disposable Vercel serverless instances under
  [ADR-002](ADR/ADR-002-BACKEND-HOSTING-VERCEL.md); durable authorization,
  idempotency, queues, events, throttling and recovery cannot depend on one
  process's memory.
- Supabase PostgreSQL is the authoritative application record store. Prisma's
  backend connection uses a service role that bypasses RLS, so every backend
  operation must carry explicit tenant and applicable leaf-school/resource
  predicates. RLS independently protects database roles to which its policies
  apply; it is never a backup for an unscoped service-role query.
- Supabase Auth provides identity-provider ceremonies. Portal/PWA production
  auth is mediated by the same-origin opaque-cookie BFF in
  [ADR-005](ADR/ADR-005-WEB-SESSION-BFF.md); the existing script-readable
  browser provider session is a transitional release blocker, not accepted
  architecture. Flutter may use direct provider Auth, then presents a
  short-lived Bearer token only to NestJS for business operations.
- Clients do not call Supabase tables, RPC, Edge Functions, Realtime or general
  Storage APIs for business records/effects. A backend-authorized,
  object-specific, short-lived byte capability is the narrow transfer
  exception; its control path and confirmation remain in NestJS.
- Supabase Edge Functions and external providers are server/provider
  integration boundaries, not alternate client business APIs. Their
  authentication, tenant correlation, idempotency, reconciliation and failure
  behavior remain operation-specific.

## Authorization and organizational scope

Authorization combines the canonical principal, exact operation/capability,
current account/session and MFA state, tenant, scope kind, paired leaf school,
resource relationships, entitlement/quota, purpose and release-profile state.
A role label is only one input; it is not blanket permission. See
[RBAC.md](RBAC.md) for the compact authorization model.

Under [ADR-006](ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md), a tenant is the
subscription/isolation boundary, a group root is an administrative container,
and each operational school is one same-tenant leaf organization paired
one-to-one with one school profile. A null organization, group-root role or
client-selected tenant never widens scope.

## Contracts, events and offline behavior

- NestJS DTOs and generated OpenAPI define the wire contract. TypeScript and
  Dart clients are generated projections, not independent business rules or
  authorization registries.
- Product outcomes and explicit global-acceptance applicability live in the
  [Product Specification](../product/PRODUCT_SPEC.md) and
  [product requirement register](../product/PRODUCT_REQUIREMENT_REGISTER.csv).
- Durable change notification uses the PostgreSQL event feed and authenticated
  cursor catch-up in [ADR-003](ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md).
  Push is a wake hint. Process-local SSE or direct client Realtime is not a
  correctness channel.
- Offline behavior is declared per surface, journey, dataset and operation.
  Flutter retains typed local intent in Drift and reconciles through NestJS;
  the PWA is supplemental. Neither surface may queue arbitrary HTTP work,
  preserve stale authority or represent local intent/provider acceptance as an
  authoritative commit.

## Release and truth boundary

Architecture decisions do not prove code exists or works. Current state and
claims must be derived from the exact requirement/evidence chain in the
[Masterpiece workflow](MASTERPIECE_WORKFLOW.md), the clauses in the
[Platform invariants specification](specs/PLATFORM_INVARIANTS_SPEC.md), the
[verification battery](../audit/VERIFICATION.md), and the
[machine-readable state](../../scripts/masterpiece/state.json).

ADR-007's signed operation-level runtime envelope remains proposed/open.
Feature flags, routes, role maps, OpenAPI entries and UI navigation are not
substitutes for an accepted release authority or evidence that a capability is
enabled.

## Canonical references

- [ADR-001 — multi-surface delivery](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md)
- [ADR-002 — Vercel backend hosting](ADR/ADR-002-BACKEND-HOSTING-VERCEL.md)
- [ADR-003 — durable event feed](ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md)
- [ADR-005 — portal/PWA session BFF](ADR/ADR-005-WEB-SESSION-BFF.md)
- [ADR-006 — school authorization scope](ADR/ADR-006-SCHOOL-AUTHORIZATION-SCOPE.md)
- [ADR-007 — proposed signed release authority](ADR/ADR-007-SIGNED-RELEASE-AUTHORITY.md)
- [Native app architecture](NATIVE_APP_ARCHITECTURE.md)
- [API design specification](specs/API_DESIGN_SPEC.md)
- [Security specification](specs/SECURITY_SPEC.md)
