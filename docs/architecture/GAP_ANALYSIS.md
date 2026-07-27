# BrightPath: Current-State vs Target-State Gap Analysis

> Multi-Surface Platform Vision Alignment (Flutter Native)
> Date: 2026-03-20
> Author: Architecture Lead
> Status: Active
> Related: [MULTI_SURFACE_BLUEPRINT.md](MULTI_SURFACE_BLUEPRINT.md) | [ADR-001](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md) | [MIGRATION_ROADMAP.md](MIGRATION_ROADMAP.md)

---

## 1. Executive Summary

BrightPath is transitioning from a single-surface PWA to a four-surface platform with truly native Flutter apps.

```
CURRENT STATE                              TARGET STATE
┌─────────────────────┐                    ┌─────────────────────┐
│  Single React SPA   │                    │  Marketing (Next.js)│
│  300+ routes        │                    ├─────────────────────┤
│  PWA = only product │     ──────►        │  Portal (React/MUI) │
│  No native apps     │                    ├─────────────────────┤
│  No API docs        │                    │  Flutter Native Apps│
│  No OpenAPI spec    │                    ├─────────────────────┤
└─────────────────────┘                    │  PWA (fallback)     │
                                           └─────────────────────┘
```

**What is reusable:** ~100% of the backend, database, auth model, entitlements engine, and multi-tenant infrastructure. These are surface-agnostic.

**What requires new work:** Flutter app (UI, state management, offline storage), Dart SDK, OpenAPI spec generation, marketing site.

**What cannot be reused in Flutter:** React components, React hooks, MUI styling, IndexedDB, Service Worker, React Router. These are web-only and must be reimplemented in Dart/Flutter.

---

## 2. Gap Inventory

### 2.1 API Contract & Documentation — Critical Path

| Area | Current | Target | Gap | Severity | Addressed In |
|------|---------|--------|-----|----------|-------------|
| OpenAPI/Swagger | Not configured. Zero `@ApiProperty` decorators. No spec. | Full OpenAPI 3.0 spec auto-generated from DTOs. TypeScript + Dart clients generated. | **Blocker** — nothing else works without this | **Critical** | Phase 1A |
| API versioning | None — endpoints are unversioned | `/api/v1/` URI prefix. 6-month deprecation policy. | Required before app store release | **High** | Phase 2D |
| Response format | `{ success, data, meta }` via interceptor | Same — already correct | Aligned | — | — |
| DTO coverage | 35 of 68+ controllers have DTOs | 100% coverage. Every endpoint validated and documented. | Incomplete — blocks OpenAPI quality | **High** | Phase 1A (incremental) |

**Why this matters:** Without an OpenAPI spec, the Flutter team cannot generate a Dart API client. They would hand-write HTTP calls for every endpoint — error-prone, impossible to keep in sync, and a maintenance nightmare. OpenAPI is the bridge between web and native.

### 2.2 Native App — New Capability (Does Not Exist Yet)

| Area | Current | Target | Gap | Addressed In |
|------|---------|--------|-----|-------------|
| Flutter project | Does not exist | Full Flutter app: Riverpod, Drift, go_router, 15+ screens | New build | Phase 2A-2C |
| Dart SDK | Does not exist | `packages/dart-sdk/` with generated API client, domain types, role constants | New build | Phase 1D |
| Native offline | N/A | SQLite (Drift) + sync queue + conflict resolution + background sync | New build | Phase 2B |
| Push notifications | Web push only (Service Worker) | FCM (Android) + APNs (iOS) + flutter_local_notifications | New build | Phase 2C |
| Secure token storage | Encrypted localStorage (web) | flutter_secure_storage (iOS Keychain / Android Keystore) | New build | Phase 2A |
| App distribution | N/A | APK sideloading → Play Store, TestFlight → App Store | New build | Phase 2E-2F |

### 2.3 Web Portal — Preserved & Refined

| Area | Current | Target | Gap | Severity | Addressed In |
|------|---------|--------|-----|----------|-------------|
| React/MUI SPA | 300+ routes, 628 components, production-ready | Move to `apps/portal/`. Split 5,392-line route file. Add surface-specific layouts. | Structural refactor | Medium | Phase 1B, 1E |
| MUI design system | Theme in `src/theme/muiTheme.ts` | Extract brand tokens to shared JSON for cross-surface consistency | Minor extraction | Low | Phase 1B |
| PWA/offline | 3 separate IndexedDB implementations | Consolidate to 1. PWA becomes the installable fallback and serves desktop users with the portal. | Technical debt | Medium | Phase 3D |
| Direct Supabase calls | Migration in progress (partially done) | Zero direct calls for business data. All through NestJS. | In progress | Medium | Ongoing |

### 2.4 Backend & Data — Aligned (Minimal Gaps)

| Area | Current | Target | Gap | Severity |
|------|---------|--------|-----|----------|
| NestJS backend | 56 modules, 72 controllers, production-ready | Same + Swagger decorators + API versioning | Enhancement | Medium |
| Auth guards | SupabaseGuard + RolesGuard on 55 controllers | Same chain serves all surfaces — no change | **Aligned** | — |
| Database/RLS | 395 tables, RLS policies, tenant isolation | Same — surface-agnostic | **Aligned** | — |
| Entitlements | Plan gating + usage quotas | Same — API-based, works for any client | **Aligned** | — |
| Payments | M-Pesa, Airtel, MTN, Stripe via edge functions | Same — backend/edge function concern | **Aligned** | — |
| BullMQ queues | 4 queues (email, SMS, report, import) | Same — background jobs are surface-agnostic | **Aligned** | — |

### 2.5 Shared Contracts — Duplication Must Be Eliminated

| Area | Current | Target | Gap | Severity | Addressed In |
|------|---------|--------|-----|----------|-------------|
| Role hierarchy | **Duplicated:** `src/lib/rbac-constants.ts` (frontend) AND `backend/src/auth/app-roles.ts` (backend) — manually kept in sync | Single source in backend. Generated to TypeScript (`packages/shared/`) and Dart (`packages/dart-sdk/`). | Duplication risk | Medium | Phase 1B, 1D |
| Domain types | `src/types/` (frontend) + backend entities — separate, manually maintained | Generated from OpenAPI spec into both TypeScript and Dart | Structural | Medium | Phase 1A, 1D |
| Validation | Zod (frontend) + class-validator (backend) — two separate validation systems | Backend DTOs authoritative. Frontend/Flutter validate for UX only. | Acceptable divergence | Low | — |
| Monorepo tooling | None — 3 independent package.json files, no workspace | pnpm workspaces for TypeScript. Flutter managed separately via pub. | Structural | Medium | Phase 1B |
| Design tokens | Hardcoded in MUI theme file | Shared JSON consumed by both MUI `createTheme()` and Flutter `ThemeData()` | Minor extraction | Low | Phase 1B |

---

## 3. What Is Already Reusable (No Changes Needed)

These assets serve all four surfaces without modification:

| Asset | Details | Why It Works |
|-------|---------|-------------|
| **NestJS backend** | 56 modules, 72 controllers | HTTP API is language/platform agnostic |
| **PostgreSQL schema** | 395 tables with RLS | Database doesn't know what client is calling |
| **Edge functions** | 69 Supabase functions | Webhooks, PDF gen, SMS — all server-side |
| **Auth model** | Supabase JWT + guards + RLS | JWT validation works for any HTTP client |
| **Entitlements engine** | `EntitlementsService` + plan catalog | API-based checks, surface-agnostic |
| **Multi-tenant model** | `tenant_id` on all tables + RLS + guards | Three-layer enforcement, client-independent |
| **CI test suite** | 145+ backend/integration tests | Backend tests don't depend on frontend framework |
| **Payment integrations** | M-Pesa, Airtel, MTN, Stripe edge functions | Payment processing is entirely server-side |

---

## 4. What Cannot Be Reused in Flutter

These are web-specific and must be reimplemented natively:

| Web Asset | Lines of Code | Flutter Replacement | Effort |
|-----------|-------------|-------------------|--------|
| React components (MUI) | 628 components | Flutter Material 3 widgets | High — all UI rebuilt |
| React hooks | ~50 custom hooks | Riverpod providers | Medium |
| MUI styling (`sx`, `styled`) | Throughout | Flutter `ThemeData` + widget properties | Medium |
| IndexedDB (3 implementations) | ~1,500 lines | Drift (SQLite) — single implementation | Medium |
| Service Worker | ~500 lines | `workmanager` background tasks | Low |
| React Router | 5,392-line route file | `go_router` with ~30 native routes | Low |
| React Query (TanStack) | Used in all data hooks | Riverpod `FutureProvider`/`StreamProvider` | Medium |
| `AuthContext` | 813 lines | `supabase_flutter` + Riverpod auth provider | Medium |

**Total new Flutter code estimate:** ~15,000-25,000 lines of Dart for MVP (Phase 2).

---

## 5. Technical Debt (Fix Regardless of Multi-Surface)

These issues should be addressed independently because they hurt the current product:

| # | Debt | Impact | Current State | Fix |
|---|------|--------|--------------|-----|
| 1 | **No OpenAPI/Swagger** | Blocks all client generation; no API docs | Zero decorators | Add `@nestjs/swagger` + decorators |
| 2 | **Incomplete DTO coverage** | 33 controllers lack input validation | 35/72 covered | Add DTOs to remaining controllers |
| 3 | **Duplicated role constants** | Frontend and backend copies can drift | 2 separate files | Extract to shared source of truth |
| 4 | **3 IndexedDB implementations** | Maintenance confusion, inconsistent behavior | `brightpath-offline`, `BrightPathOfflineDB`, `BrightPathDB` | Consolidate to 1 |
| 5 | **5,392-line route file** | Unmaintainable, merge conflicts likely | Single `routes/index.tsx` | Split by surface concern |
| 6 | **Direct Supabase calls** | Bypasses auth guards and tenant scoping | Migration in progress | Complete the migration |
| 7 | **No API versioning** | Cannot deploy breaking changes safely | Unversioned URLs | Add `/api/v1/` prefix |
| 8 | **Tailwind usage alongside MUI** | Violates MUI-only web rule | ✅ RESOLVED (SG-17, April 2026) | All Tailwind removed; MUI `sx` used exclusively |

---

## 6. Risk Assessment

| Risk | Likelihood | Impact | Phase | Owner | Mitigation |
|------|-----------|--------|-------|-------|------------|
| Flutter team ramp-up slower than expected | Medium | Medium | 2A | Engineering Lead | Hire 1-2 experienced Flutter devs; pair with existing team; start with 2-3 screens |
| OpenAPI spec incomplete for Flutter needs | Medium | High | 1A/1D | Backend Lead | Prioritize Flutter-MVP endpoints (attendance, grades, messaging, timetable) |
| Two UI codebases diverge in behavior | Medium | High | 2B+ | Architecture Lead | Shared test scenario document; API contract tests; design token sharing |
| Low-end Android performance issues | Low | High | 2E | Flutter Lead | Profile on Samsung Galaxy A03 during Phase 2B, not after; Flutter's Skia renderer is efficient |
| Backend changes break Flutter client | Medium | Medium | 2D+ | Backend Lead | OpenAPI-generated clients catch contract drift at build time; CI blocks on spec mismatches |
| Web and native offline sync conflicts | Low | Medium | 2B | Architecture Lead | Same sync protocol; backend is arbitrator; timestamp-based conflict detection |
| Apple rejects Flutter app | Low | Medium | 2F | Flutter Lead | PWA fallback exists; Flutter apps routinely approved; iterate on review feedback |

---

## 7. Prioritized Action Summary

```
IMMEDIATE (unblocks everything)
  └─► Add OpenAPI/Swagger to NestJS backend (Phase 1A)
       └─► Generate Dart SDK from spec (Phase 1D)
            └─► Build Flutter MVP (Phase 2A-2C)

PARALLEL (improves current product)
  ├─► Set up pnpm workspaces + extract shared packages (Phase 1B)
  ├─► Scaffold marketing site (Phase 1C)
  ├─► Split route file (Phase 1E)
  └─► Continue DTO expansion and auth guard hardening (ongoing)

LATER (polish)
  ├─► Consolidate 3 IndexedDB implementations (Phase 3D)
  └─► Add API versioning (Phase 2D, before app store release)
```

See [MIGRATION_ROADMAP.md](MIGRATION_ROADMAP.md) for detailed phasing.
