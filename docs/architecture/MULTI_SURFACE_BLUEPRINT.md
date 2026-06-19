# BrightPath: Multi-Surface Architecture Blueprint

> Canonical Architecture Document for the BrightPath Platform
> Date: 2026-03-20
> Author: Architecture Lead
> Status: Active — governs all new work

---

## 1. Platform Vision

BrightPath is a **multi-surface SaaS platform** for African education management. One backend, one domain model — four purpose-built surfaces:

```
                    ┌─────────────────────────┐
                    │    Marketing Website     │  Next.js SSR/SSG
                    │  SEO, pricing, demos     │  apps/marketing/
                    └────────────┬────────────┘
                                 │ links to auth
┌────────────────────────────────┼────────────────────────────────┐
│                                │                                │
│  ┌─────────────────────┐  ┌───┴───────────────────┐  ┌────────┴────────┐
│  │  Web Admin Portal   │  │  Native Product Apps  │  │  PWA Fallback   │
│  │  React 18 + MUI v7  │  │  Flutter (Dart)       │  │  Same React SPA │
│  │  Desktop-optimized  │  │  iOS/Android/Win/Mac  │  │  SW + manifest  │
│  │  apps/portal/       │  │  apps/flutter/        │  │  Supplemental   │
│  └──────────┬──────────┘  └──────────┬────────────┘  └────────┬────────┘
│             │                        │                         │
│  ┌──────────┴─────────┐  ┌──────────┴─────────┐              │
│  │ packages/shared/   │  │ packages/dart-sdk/  │              │
│  │ TypeScript types,  │  │ Dart types, API     │              │
│  │ API client, roles  │  │ client, roles       │              │
│  └──────────┬─────────┘  └──────────┬──────────┘              │
│             │                        │                         │
│             └────────────┬───────────┘                         │
│                          │ both consume                        │
│              ┌───────────┴───────────┐                         │
│              │  NestJS Backend       │◄────────────────────────┘
│              │  OpenAPI Spec (SSoT)  │
│              │  backend/             │
│              └───────────┬───────────┘
│                          │
│              ┌───────────┴───────────┐
│              │  Supabase/PostgreSQL  │
│              │  395 tables + RLS     │
│              │  69 edge functions    │
│              └───────────────────────┘
└─────────────────────────────────────────────────────────────────┘
```

**Key distinction from previous architecture:** Native apps are built with **Flutter (Dart)**, not WebView wrappers. The web portal and native app are separate codebases unified by a shared backend API contract.

---

## 2. Surface Definitions

### 2.1 Marketing Website

| Attribute | Value |
|-----------|-------|
| **Purpose** | Public site: pricing, features, demos, FAQs, contact, lead capture |
| **Users** | Prospective customers, search engines |
| **Tech** | Next.js App Router (SSR/SSG) + MUI v7 |
| **Deployment** | Vercel (`marketing-plum-sigma.vercel.app`) |
| **Offline** | Not required |
| **Location** | `apps/marketing/` |

### 2.2 Web Admin/Customer Portal

| Attribute | Value |
|-----------|-------|
| **Purpose** | Admin workflows: tenant setup, billing, reports, school config, platform admin |
| **Users** | School admins, finance, owners, platform admins, vendors |
| **Tech** | React 18 + Vite + MUI v7 SPA |
| **UI** | MUI v7 exclusively |
| **Deployment** | Vercel (`bright-path-ten.vercel.app`) |
| **Offline** | Optional (report caching) |
| **PWA** | Enabled as fallback for operational features |
| **Location** | `apps/portal/` |

### 2.3 Native Product Apps (Flutter)

| Attribute | Value |
|-----------|-------|
| **Purpose** | Daily operations: attendance, grades, messaging, timetables, approvals |
| **Users** | Teachers, parents, students, nurses, security, support staff |
| **Tech** | Flutter 3.x (Dart) — truly native rendering, no WebView |
| **UI** | Flutter Material 3 + Cupertino (platform-appropriate) |
| **Platforms** | iOS, Android (Phase 2), Windows, macOS (Phase 3) |
| **Auth** | Supabase JWT via `supabase_flutter`; tokens in platform Keychain/Keystore |
| **Offline** | **Mandatory** — Drift (SQLite) + sync queue + conflict resolution |
| **Deployment** | App Store, Play Store, APK sideloading (Phase 2); Desktop download (Phase 3) |
| **Location** | `apps/flutter/` |

### 2.4 PWA Fallback

| Attribute | Value |
|-----------|-------|
| **Purpose** | Fallback when native apps unavailable; supplemental, not primary |
| **Tech** | Same React SPA with SW + manifest |
| **Offline** | Service Worker + IndexedDB |
| **Location** | `apps/portal/` (PWA mode) |

---

## 3. Shared vs Platform-Specific

### 3.1 What Is Shared (via Backend + Generated Contracts)

| Contract | Source of Truth | Web Consumer | Native Consumer |
|----------|----------------|-------------|-----------------|
| API endpoints | NestJS controllers + Swagger | `packages/shared/api/` (Axios) | `packages/dart-sdk/api/` (Dio) |
| Domain types | NestJS DTOs + entities | TypeScript interfaces (generated) | Dart classes (generated) |
| Role hierarchy | `backend/src/auth/app-roles.ts` | `packages/shared/roles/` | `packages/dart-sdk/roles/` |
| Validation rules | NestJS DTOs (class-validator) | Zod schemas (derived) | Dart validators (derived) |
| Auth flow | Supabase Auth | `supabase-js` | `supabase_flutter` |
| Localization keys | Backend + shared keys file | i18next (JSON) | flutter_localizations (ARB) |
| Design tokens | Shared JSON (colors, typography) | MUI `createTheme()` | Flutter `ThemeData()` |
| Entitlements | Backend `EntitlementsService` | API calls | API calls |

### 3.2 What Is Web-Only

- MUI components and `sx`/`styled()` styling
- React Router navigation
- TanStack React Query
- Service Worker + IndexedDB (PWA offline)
- Redux store
- Vite build tooling
- Vercel deployment

### 3.3 What Is Native-Only (Flutter)

- Flutter widgets (Material 3, Cupertino)
- Riverpod state management
- go_router navigation
- Drift (SQLite) local database
- workmanager background sync
- flutter_secure_storage (Keychain/Keystore)
- Firebase Cloud Messaging
- Platform-specific integrations (camera, biometrics, file picker)
- App Store / Play Store distribution

---

## 4. Deployment Topology

```
┌──────────────────┐     ┌──────────────────┐     ┌──────────────────┐
│ marketing-plum-sigma.vercel.app │     │app.brightpath.   │     │ App Store / APK  │
│ (Marketing)      │     │school (Portal+PWA)│     │ (Flutter Native) │
│ Vercel SSR       │     │ Vercel SPA       │     │ iOS / Android    │
└────────┬─────────┘     └────────┬─────────┘     └────────┬─────────┘
         │                        │                         │
         └────────────┬───────────┴─────────────────────────┘
                      │ all surfaces hit same API
           ┌──────────┴──────────┐
           │ brightpath-backend-delta.vercel.app│
           │ NestJS Backend      │
           │ Docker / Cloud Run  │
           │ OpenAPI Spec        │
           └──────────┬──────────┘
                      │
           ┌──────────┴──────────┐
           │ Supabase PostgreSQL │
           │ Auth + DB + RLS     │
           │ Edge Functions      │
           └─────────────────────┘
```

---

## 5. Auth & Session Topology

### Unified Auth — All Surfaces Use Supabase JWT

```
User → (any surface) → Supabase Auth → JWT issued
                                         │
                                         ├──► Portal: encrypted localStorage
                                         ├──► Flutter: flutter_secure_storage (Keychain/Keystore)
                                         ├──► PWA: encrypted localStorage
                                         └──► Marketing: no token (redirect to portal)
```

### Backend Guard Chain (serves ALL surfaces)

```
HTTP Request (any surface, identified by X-BrightPath-Surface header)
  → SupabaseGuard (JWT validation)
    → RolesGuard (role check + tenant isolation)
      → Controller → Service → Prisma → PostgreSQL (RLS)
```

---

## 6. Offline & Sync Architecture

### By Surface

| Surface | Offline | Technology | Storage |
|---------|---------|-----------|---------|
| Marketing | No | N/A | N/A |
| Portal | Optional | Service Worker | IndexedDB |
| Flutter App | **Mandatory** | Drift + SyncService | SQLite |
| PWA | Yes | Service Worker | IndexedDB |

### Flutter Offline Stack (see NATIVE_APP_ARCHITECTURE.md for details)

```
Flutter App
  ├─ ConnectivityMonitor (connectivity_plus)
  ├─ SyncService (queue + retry + conflict resolution)
  ├─ Drift Database (SQLite, type-safe)
  │   ├─ sync_operations table (queue)
  │   ├─ cached_students table
  │   ├─ cached_grades table
  │   ├─ cached_attendance table
  │   └─ cached_messages table
  └─ WorkManager (background sync every 30s)
```

### Sync Protocol (shared across web and native)

Both web (IndexedDB) and native (SQLite) follow the same sync protocol:
1. Queue operations locally when offline
2. Detect connectivity restoration
3. Process queue: check for conflicts → resolve → execute HTTP → remove from queue
4. Retry with exponential backoff (max 5 retries)
5. Conflict strategies: last-write-wins, server-wins, client-wins, manual

---

## 7. Role & Permission Enforcement

### Three-Layer Model (unchanged)

```
Client Layer (Portal or Flutter)
  → Route/screen guards + UI visibility
  → Role hierarchy from shared package

API Layer (NestJS)
  → SupabaseGuard + RolesGuard
  → DTO validation
  → tenant_id scoping

Data Layer (PostgreSQL)
  → RLS policies
  → is_platform_admin() / get_user_tenant_id()
```

### Role Constants — Single Source of Truth

```
Backend: backend/src/auth/app-roles.ts (defines roles + hierarchy)
    ↓ (via OpenAPI spec or shared JSON)
Web:     packages/shared/src/roles/   (TypeScript)
Native:  packages/dart-sdk/lib/roles/ (Dart)
```

---

## 8. Entitlements & Subscription Placement

- Subscription management UI: **Portal only** (web)
- Entitlements checking: **All surfaces** (via backend API)
- Usage tracking: **Backend** (surface-agnostic)
- Plan gating (UI): Portal uses `<PlanGate>` component; Flutter uses equivalent provider-based gate

---

## 9. Analytics & Telemetry

Every API request includes `X-BrightPath-Surface` header:
- `marketing`, `portal`, `pwa`, `app-ios`, `app-android`, `app-windows`, `app-macos`

This enables per-surface analytics, rate limiting, and debugging in the backend.

---

## 10. API Contract Strategy

### OpenAPI as Bridge

The NestJS backend must generate an OpenAPI (Swagger) spec. This spec is the contract between backend and all client surfaces.

```
NestJS Controllers + DTOs + @ApiProperty decorators
  → OpenAPI 3.0 JSON/YAML spec (auto-generated)
    ├─→ openapi-generator → TypeScript client → packages/shared/api/
    └─→ openapi-generator → Dart client       → packages/dart-sdk/api/
```

### Why This Matters
- Prevents manual duplication of API types across TypeScript and Dart
- Catches API contract drift at build time
- Documents the API for all consumers automatically
- Enables automated client generation in any future language

---

## 11. Migration Path Summary

See `MIGRATION_ROADMAP.md` for details. High-level:

1. **Phase 0 (Complete):** Documentation and alignment
2. **Phase 1:** Monorepo setup + shared packages + OpenAPI/Swagger on backend + marketing site
3. **Phase 2:** Flutter app (mobile: iOS + Android) + API versioning
4. **Phase 3:** Flutter desktop (Windows + macOS) + advanced analytics
