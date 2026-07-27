# Architecture Overview

> Last Updated: 2026-03-20
> Status: Active
> See also: [MULTI_SURFACE_BLUEPRINT.md](MULTI_SURFACE_BLUEPRINT.md) for full details

---

## Multi-Surface Architecture

BrightPath delivers through four coordinated surfaces, all backed by one NestJS API and one PostgreSQL database:

```
┌──────────────────┐  ┌──────────────────┐  ┌──────────────────┐  ┌──────────────┐
│ Marketing Website│  │ Web Admin Portal │  │ Native Apps      │  │ PWA Fallback │
│ Next.js SSR/SSG  │  │ React 18 + MUI   │  │ Flutter (Dart)   │  │ React + SW   │
│ apps/marketing/  │  │ apps/portal/     │  │ apps/flutter/    │  │ apps/portal/ │
│                  │  │                  │  │ iOS + Android    │  │              │
│ Public pages,    │  │ Admin workflows, │  │ phones only      │  │ Supplemental │
│ SEO, pricing     │  │ billing, config  │  │                  │  │ fallback     │
│                  │  │                  │  │ Daily operations: │  │              │
│                  │  │                  │  │ attendance,       │  │              │
│                  │  │                  │  │ grades, messaging │  │              │
└────────┬─────────┘  └────────┬─────────┘  └────────┬─────────┘  └──────┬───────┘
         │                     │                      │                    │
         └─────────────────────┴──────────────────────┴────────────────────┘
                                        │
                             ┌──────────▼──────────┐
                             │   NestJS Backend     │
                             │   brightpath-backend-delta.vercel.app
                             │                      │
                             │   56 modules          │
                             │   72 controllers      │
                             │   OpenAPI spec        │
                             │   JWT auth (Supabase) │
                             │   Tenant isolation    │
                             └──────────┬───────────┘
                                        │
                    ┌───────────────────┼───────────────────┐
                    │                   │                   │
           ┌────────▼────────┐ ┌───────▼────────┐ ┌───────▼────────┐
           │  PostgreSQL     │ │ Supabase Auth  │ │ Edge Functions │
           │  395 tables     │ │ JWT, OAuth     │ │ 69 functions   │
           │  RLS policies   │ │ 2FA            │ │ Payments, PDF  │
           │  tenant_id      │ │                │ │ SMS, Email     │
           └─────────────────┘ └────────────────┘ └────────────────┘
```

---

## Key Architectural Decisions

| Decision | Rationale | See Also |
|----------|-----------|----------|
| NestJS as canonical API boundary | All clients (web + native) go through one backend; enforces auth, validation, tenant isolation | [ADR-001](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md) |
| Flutter for native apps | True native rendering on iOS and Android phones; 60fps target on low-end Android | [ADR-001](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md) |
| React + MUI for web portal | Preserve existing 300+ route investment; MUI sole web UI framework | [ADR-001](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md) |
| Next.js for marketing | SSR/SSG for SEO; separate from authenticated SPA | [ADR-001](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md) |
| Supabase (PostgreSQL + Auth) | Managed infrastructure; built-in RLS; edge functions; auth | |
| Row-Level Security | Database-enforced tenant isolation as safety net | [MULTI_TENANCY.md](MULTI_TENANCY.md) |
| OpenAPI as contract bridge | Auto-generate TypeScript and Dart clients from backend spec | [NATIVE_APP_ARCHITECTURE.md](NATIVE_APP_ARCHITECTURE.md) |
| Offline-first (native) | African connectivity demands; SQLite (Drift) + sync queue | [NATIVE_APP_ARCHITECTURE.md](NATIVE_APP_ARCHITECTURE.md) |

---

## Layer Responsibilities

### Marketing Website (Next.js)
- SSR/SSG public pages (pricing, features, legal)
- SEO optimization (meta tags, sitemap, structured data)
- Lead capture forms
- Links to portal for auth (no embedded auth)

### Web Admin Portal (React + MUI)
- Admin workflows: tenant setup, billing, school configuration
- Desktop-optimized data-dense layouts (DataGrid, complex forms)
- Report generation and export
- Platform administration
- PWA fallback mode (service worker + manifest)

### Native Product Apps (Flutter)
- Daily operational workflows: attendance, grades, messaging, timetable
- iOS and Android phones only; desktop users use the web portal/PWA
- Truly native rendering (Material 3 on Android, Cupertino on iOS)
- Offline-first: Drift (SQLite) + sync queue + conflict resolution
- Push notifications (FCM/APNs)
- Secure token storage (Keychain/Keystore)
- Background sync (workmanager)

### NestJS Backend (Canonical API)
- Single API boundary for ALL client surfaces
- Auth verification (Supabase JWT + RolesGuard)
- Input validation (class-validator DTOs)
- Tenant scoping (tenant_id enforcement)
- Business logic and data access (Prisma ORM)
- OpenAPI spec generation (Swagger)
- Async job processing (BullMQ)

### PostgreSQL + RLS
- Data storage (395 tables)
- Tenant isolation enforcement (RLS policies)
- Business rule constraints
- Referential integrity

### Edge Functions (Supabase)
- Payment processing (M-Pesa, Stripe webhooks)
- PDF generation (report cards, invoices)
- SMS/Email dispatch
- Webhook handling
- AI features

---

## Data Flow

```
User Action (any surface)
  → Client (React/Flutter) sends HTTP request with JWT
    → NestJS Backend validates JWT + roles + tenant
      → Prisma queries PostgreSQL (RLS as backup check)
        → Response returned in { success, data, meta } format
          → Client displays data

Offline Action (native app):
  → Flutter queues operation in SQLite (Drift)
    → Shows optimistic UI update
      → When online: SyncService processes queue
        → Conflict detection + resolution
          → Backend confirms; queue item removed
```

---

## Related Documentation

- [Multi-Surface Blueprint](MULTI_SURFACE_BLUEPRINT.md) — full architecture details
- [Native App Architecture](NATIVE_APP_ARCHITECTURE.md) — Flutter technical design
- [ADR-001](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md) — platform delivery decisions
- [Route Classification](ROUTE_CLASSIFICATION.md) — route-to-surface mapping
- [Multi-Tenancy](MULTI_TENANCY.md) — tenant isolation model
- [RBAC](RBAC.md) — role hierarchy and permissions
- [Integrations](INTEGRATIONS.md) — payment and external service integrations
- [Offline Sync](OFFLINE_SYNC.md) — offline-first strategy
