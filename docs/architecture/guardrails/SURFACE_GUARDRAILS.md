# BrightPath: Surface-Specific Guardrails

> Rules governing each delivery surface — enforced in code review and CI
> Date: 2026-03-20
> Author: Architecture Lead
> Status: Active — all contributors must follow
> Related: [CLAUDE.md](../../CLAUDE.md) | [MULTI_SURFACE_BLUEPRINT.md](../MULTI_SURFACE_BLUEPRINT.md) | [CONTRIBUTING.md](../../CONTRIBUTING.md)

---

## 1. Marketing Website (`apps/marketing/`)

### Must

| Rule | Rationale | How to Verify |
|------|-----------|--------------|
| Use Next.js App Router with SSR or SSG for all pages | SEO requires server-rendered HTML | Check `page.tsx` files use server components |
| Use MUI v7 via `@mui/material-nextjs` | Design consistency across web surfaces | Review imports in PR |
| Import design tokens from `packages/shared/src/tokens/` | Brand consistency with portal and native app | No hardcoded hex colors in source |
| Achieve Lighthouse SEO > 90, Performance > 80 | Public site must rank in search | CI Lighthouse check on PR |
| Keep JS bundle < 200KB per page | Fast load on 3G (African context) | Bundle analysis in CI |
| Maintain separate Vercel deployment | Isolate marketing deploys from app deploys | Verify `vercel.json` in `apps/marketing/` |
| Include proper meta tags, OG tags, and structured data | Social sharing and SEO | Manual review checklist |

### Must Not

| Rule | Why | Example Violation |
|------|-----|-------------------|
| Contain authentication logic | Marketing site is public; auth belongs in portal | Importing `supabase` client or `AuthContext` |
| Import from `apps/portal/` or `apps/flutter/` | Cross-app imports create coupling | `import { Component } from '../../portal/src/...'` |
| Access backend API for business data | Marketing only needs lead capture / contact forms | Calling `/api/students` from marketing |
| Use Tailwind, shadcn, or non-MUI libraries | MUI is the sole web UI framework | `className="bg-blue-500"` in JSX |
| Render client-side only pages | Every page must have SSR/SSG for crawlability | `'use client'` as top-level page directive |

---

## 2. Web Admin/Customer Portal (`apps/portal/`)

### Must

| Rule | Rationale | How to Verify |
|------|-----------|--------------|
| Use React 18 + Vite + MUI v7 exclusively | Preserve existing investment; design consistency | Review imports — reject non-MUI UI libraries |
| Use `sx` prop or `styled()` for styling | MUI styling system; no CSS utility frameworks | No Tailwind `className` in new code |
| Route all data through `@brightpath/shared/api` client | NestJS is canonical API boundary | No direct `supabase.from('table')` calls for business data |
| Enforce RBAC on all authenticated routes | Security requirement | `ProtectedRoute` + `RBACRoute` wrappers present |
| Lazy-load all page components via `lazyWithRetry()` | Bundle size / code splitting | Check route definitions use lazy imports |
| Import role constants from `@brightpath/shared/roles` | Single source of truth; no duplication | No local role string definitions |
| Use `notistack` for toasts, MUI `Dialog` for modals | Consistency; MUI ecosystem | No `sonner`, `react-hot-toast`, or Radix Dialog |

### Must Not

| Rule | Why | Example Violation |
|------|-----|-------------------|
| Call Supabase directly for business data | Bypasses auth guards, tenant scoping, and validation | `supabase.from('students').select('*')` |
| Introduce Tailwind, shadcn, or Radix | MUI is sole web UI framework | `npm install @radix-ui/react-dialog` |
| Hardcode colors or spacing | Must use MUI theme tokens for consistency | `style={{ color: '#333' }}` or `sx={{ p: '12px' }}` |
| Put secrets in `VITE_*` variables | `VITE_` vars are embedded in client bundle | `VITE_STRIPE_SECRET_KEY` in `.env` |
| Create new monolithic route files | Routes must be split by surface concern | Adding routes to a single `index.tsx` |

---

## 3. Native Product Apps — Flutter (`apps/flutter/`)

### Must

| Rule | Rationale | How to Verify |
|------|-----------|--------------|
| Use Flutter with Dart — truly native rendering | Product requirement; no WebView | Build output is native ARM binary, not WebView |
| Target iOS and Android phones only | Desktop users are served by the portal/PWA | Only `android/` and `ios/` platform projects exist |
| Use Material 3 widgets (Android) / Cupertino (iOS) | Platform-appropriate native feel | Review widget imports |
| Use **Riverpod** for state management | Compile-safe, testable, no BuildContext dependency | Check for `Provider`, `ConsumerWidget` usage |
| Use **Drift** (SQLite) for offline storage | Type-safe ORM with migration support | Check `@DriftDatabase` annotations |
| Use `flutter_secure_storage` for JWT tokens | Platform Keychain/Keystore — encrypted | No `SharedPreferences` for tokens |
| Use `connectivity_plus` for network detection | Stream-based, cross-platform | Check connectivity subscription in sync service |
| Use `workmanager` for background sync | Platform-native background task scheduling | Check `Workmanager().registerPeriodicTask()` |
| Use `go_router` for navigation | Deep linking support, declarative routing | Check `GoRouter` configuration |
| Use `dio` for HTTP with JWT interceptor | Interceptors, retry, cancellation — mirrors Axios | Check `Dio` setup with auth interceptor |
| Import types from `packages/dart-sdk/` | Single source of truth from OpenAPI | No hand-written API models in `apps/flutter/` |
| Implement offline-first for ALL daily screens | African connectivity requirement | Verify Drift cache + sync queue for each screen |
| Test on low-end Android (Galaxy A03, 2GB RAM) | Target market devices | CI includes device-farm or local device testing |
| Achieve <3s cold start on mid-range Android | UX requirement | Profile with `flutter run --profile` |
| Use 48dp minimum touch targets | Accessibility and usability | Material 3 defaults; verify custom widgets |

### Must Not

| Rule | Why | Example Violation |
|------|-----|-------------------|
| Use WebView to render web content | Defeats the purpose of native | `WebView(initialUrl: 'https://app.brightpath...')` |
| Use Capacitor, Cordova, or any wrapper | Not truly native | `@capacitor/*` in `pubspec.yaml` |
| Add Windows or macOS Flutter targets | Duplicates the existing desktop portal/PWA | `windows/` or `macos/` under `apps/flutter/` |
| Import React, MUI, or web frameworks | Flutter is Dart, not JavaScript | Any npm package reference |
| Call Supabase directly for business data | Must go through NestJS backend | `Supabase.instance.client.from('students')` |
| Store tokens in `SharedPreferences` | Not encrypted; insecure | `SharedPreferences.getInstance().setString('jwt', ...)` |
| Skip offline support for any daily screen | Core product requirement | Screen that shows "No internet" error without cached fallback |
| Use platform-specific code without abstraction | Maintain cross-platform compatibility | Direct `MethodChannel` without fallback |

### Platform Conventions

| Android | iOS |
|---------|-----|
| Material 3 widgets | Cupertino widgets where appropriate (e.g., `CupertinoNavigationBar`) |
| Bottom navigation bar | Tab bar (top or bottom) |
| Floating action button | No FAB (not iOS convention) |
| Back button in app bar | Leading back chevron |
| Edge-to-edge design | Safe area insets |

---

## 4. Backend / API Boundary (`backend/`)

### Must

| Rule | Rationale | How to Verify |
|------|-----------|--------------|
| Remain the **sole** API boundary for all surfaces | Centralized auth, validation, tenant scoping | No alternative API paths documented |
| `@UseGuards(SupabaseGuard, RolesGuard)` on all non-public endpoints | Security enforcement | Grep for unguarded controllers |
| Every endpoint has a DTO with `class-validator` decorators | Input validation | CI check: every `@Post`/`@Patch` has `@Body() dto: SomeDto` |
| Every DTO has `@ApiProperty()` Swagger decorators | OpenAPI spec generation for client code gen | CI check: Swagger spec completeness |
| Generate OpenAPI 3.0 spec (`openapi.json`) | Bridge between web and native clients | `npm run swagger:export` in CI |
| Scope all queries by `tenant_id` | Multi-tenant isolation | Code review; grep for unscoped Prisma queries |
| Return `{ success, data, meta }` response format | Client contract consistency | ResponseInterceptor handles this globally |
| Support `X-BrightPath-Surface` header | Per-surface analytics, debugging, rate limiting | Log header value in audit entries |
| Version API with `/api/v1/` before native release | Cannot break deployed native apps | `app.enableVersioning()` in main.ts |
| Log all mutations to `audit_logs` | Compliance and debugging | Verify audit log entries in integration tests |

### Must Not

| Rule | Why | Example Violation |
|------|-----|-------------------|
| Expose Supabase service role key to clients | Security — full database access | Key in any `VITE_*` var or client response |
| Allow unscoped queries | Data leakage between tenants | `prisma.student.findMany()` without `where: { tenant_id }` |
| Return raw database errors | Information disclosure | `catch(e) { throw e }` without sanitization |
| Make breaking changes without version bump | Deployed native apps cannot be force-updated | Removing/renaming endpoint without `/api/v2/` |
| Remove endpoints without 6-month deprecation | Native apps in the wild may still use old endpoints | Deleting controller method |

---

## 5. Data / Migrations (`supabase/`)

### Must

| Rule | Rationale | How to Verify |
|------|-----------|--------------|
| Use Supabase migrations for ALL schema changes | Version-controlled, reviewable, rollbackable | No manual SQL in production |
| Name format: `YYYYMMDDHHMMSS_description.sql` | Ordered execution | Check file naming in PR |
| Wrap in transactions (`BEGIN; ... COMMIT;`) | Atomic changes | Grep for `BEGIN` in migration files |
| `ON CONFLICT` clauses for idempotency | Safe re-runs | Review migration SQL |
| Enable RLS on all new tables with tenant data | Security requirement | `ALTER TABLE ... ENABLE ROW LEVEL SECURITY` present |
| Add `tenant_id` to all transactional tables | Multi-tenant isolation | Column exists in new tables |
| Use `is_platform_admin()` and `get_user_tenant_id()` in policies | Consistent RLS pattern | Review policy definitions |
| Test locally before committing | Catch errors before they hit staging | `supabase db push` in local dev |

### Must Not

| Rule | Why |
|------|-----|
| Edit `supabase/types.ts` | Auto-generated by `supabase gen types typescript` |
| Edit `supabase/client.ts` | Auto-configured |
| Edit `supabase/config.toml` | Managed by Supabase CLI |
| Create tables without RLS policies | Security gap |
| Modify existing migration files | Breaks migration history |
| Drop tables/columns without team approval | Data loss risk |

---

## 6. Offline-First Behavior

### Requirements by Surface

| Surface | Offline Required | Storage | Sync | Background |
|---------|-----------------|---------|------|-----------|
| Native App (Flutter) | **Mandatory** | Drift (SQLite) | SyncService + queue | workmanager (30s) |
| PWA Fallback | Supported | IndexedDB | SW background sync | Service Worker |
| Admin Portal | Optional | Browser cache | None required | None |
| Marketing | Not needed | None | None | None |

### Offline Mandatory Screens (Flutter)

| Screen | Cache Strategy | Mutation Strategy | Conflict Strategy |
|--------|---------------|------------------|-------------------|
| Attendance marking | Pre-cache class roster | Queue locally → sync | last-write-wins |
| Grade viewing | Cache on first load | Read-only (no offline edits) | N/A |
| Timetable | Cache on first load | Read-only | N/A |
| Message inbox | Cache last 50 messages | Queue sent messages | server-wins |
| Student roster | Pre-cache on sync | Read-only | N/A |
| Sync status | Local queue state | N/A | N/A |

### Conflict Resolution Decision Table

| Data Type | Strategy | Rationale |
|-----------|----------|-----------|
| Attendance records | last-write-wins | Simple idempotent updates; latest mark is correct |
| Grade entries | server-wins | Grades require authority; admin/examiner override wins |
| Financial transactions | server-wins | Financial data must match server ledger |
| Messages | server-wins | Server handles delivery; client queues drafts |
| Student profile edits | manual | Multiple editors possible; show both versions |
| Class assignments | server-wins | Admin-managed; server is authoritative |

---

## 7. Auth / Tenant Isolation

### Auth by Surface

| Surface | Auth Method | Token Storage | Session Duration |
|---------|------------|---------------|-----------------|
| Marketing | None (public) | N/A | N/A |
| Portal | Supabase JWT | Encrypted localStorage | 1 hour + auto-refresh |
| Flutter App | Supabase JWT | `flutter_secure_storage` (Keychain/Keystore) | 1 hour + background refresh |
| PWA | Same as Portal | Encrypted localStorage | 1 hour + auto-refresh |

### Enforcement Layers

```
Layer 1: Client Guards
  ├─ Portal: ProtectedRoute + RBACRoute (React components)
  ├─ Flutter: go_router redirect guards + Riverpod auth state
  └─ Marketing: N/A (public)

Layer 2: Backend Guards
  ├─ SupabaseGuard (JWT signature + expiry validation)
  └─ RolesGuard (role check + tenant_id scoping + role normalization)

Layer 3: Database RLS
  ├─ is_platform_admin() — SECURITY DEFINER bypass
  ├─ get_user_tenant_id() — tenant resolution from JWT
  └─ Per-table policies: SELECT/INSERT/UPDATE/DELETE
```

### Tenant Isolation Rules

| Rule | Enforcement Point |
|------|------------------|
| All queries scoped by `tenant_id` | Backend service layer (primary) + RLS (backup) |
| Cross-tenant access requires `platform_admin` role | RolesGuard checks role hierarchy |
| Tenant ID comes from JWT, not client request | Backend extracts from `request.user`, ignores client-provided `tenant_id` |
| User roles are tenant-scoped | `user_roles` table filtered by `tenant_id` |
| Unauthorized access attempts logged | Security audit log with user ID, attempted tenant, timestamp |
| On logout, clear tenant-scoped local data | Flutter: clear Drift DB; Web: clear IndexedDB/localStorage |

---

## 8. Design System

### Token Architecture

Both web and native surfaces derive their themes from one shared token source:

```
packages/shared/src/tokens/
├── colors.json          # Brand palette + semantic colors
│   {
│     "primary": "#0066CC",
│     "primaryDark": "#004A99",
│     "secondary": "#00A86B",
│     "error": "#DC143C",
│     "warning": "#FF8C00",
│     "info": "#4169E1",
│     "textPrimary": "#1A1A1A",
│     "textSecondary": "#6B7280",
│     "background": "#FFFFFF",
│     "backgroundSecondary": "#F3F4F6",
│     "border": "#D1D5DB"
│   }
├── typography.json      # Font families + scale
│   {
│     "fontFamily": "Inter",
│     "fontFamilyMono": "Consolas, Monaco, monospace",
│     "h1": 32, "h2": 24, "h3": 20,
│     "body": 16, "small": 14, "tiny": 12,
│     "weightRegular": 400, "weightMedium": 500,
│     "weightSemibold": 600, "weightBold": 700
│   }
├── spacing.json         # Spacing scale (4px base)
│   { "xs": 4, "sm": 8, "md": 16, "lg": 24, "xl": 32, "xxl": 48 }
└── breakpoints.json     # Responsive breakpoints
    { "mobile": 375, "tablet": 768, "desktop": 1024, "wide": 1280 }
```

### Consumption by Surface

| Surface | Import Method | Theme Construction |
|---------|-------------|-------------------|
| Portal (React/MUI) | `import tokens from '@brightpath/shared/tokens'` | `createTheme({ palette: { primary: { main: tokens.colors.primary } } })` |
| Marketing (Next.js/MUI) | Same import; SSR-compatible theme | Same `createTheme()` with `@mui/material-nextjs` |
| Flutter | JSON file copied to `assets/` or constants generated | `ThemeData(colorScheme: ColorScheme.fromSeed(seedColor: Color(0xFF0066CC)))` |

### Enforcement

| Surface | UI Library | Styling Method | Forbidden |
|---------|-----------|---------------|-----------|
| Portal | MUI v7 | `sx` prop, `styled()` | Tailwind, shadcn, Radix, CSS Modules, inline `style` |
| Marketing | MUI v7 (SSR) | `sx` prop, `styled()` | Same as Portal |
| Flutter | Material 3 / Cupertino | Widget properties, `Theme.of(context)` | MUI, any web CSS framework |
| PWA | Same as Portal | Same as Portal | Same as Portal |

---

## 9. Package Ownership & Import Rules

### Dependency Graph (Strictly Enforced)

```
                    ┌───────────────┐
                    │   backend/    │ ── source of truth for API contracts
                    └───────┬───────┘
                            │ generates OpenAPI spec
                    ┌───────┴───────┐
          ┌─────────┤  OpenAPI Spec ├──────────┐
          │         └───────────────┘           │
          ▼                                    ▼
┌─────────────────┐                  ┌─────────────────┐
│ packages/shared/ │                  │ packages/dart-sdk│
│  (TypeScript)    │                  │  (Dart)          │
└────────┬────────┘                  └────────┬─────────┘
         │                                    │
    ┌────┴────┐                          ┌────┴────┐
    ▼         ▼                          ▼         │
┌───────┐ ┌───────┐                ┌─────────┐    │
│portal │ │market.│                │ flutter/ │    │
│       │ │       │                │          │◄───┘
└───────┘ └───────┘                └──────────┘
```

### Import Rules (CI-Enforced)

```
apps/marketing/  → may import → packages/shared/        ✅
apps/portal/     → may import → packages/shared/        ✅
apps/flutter/    → may import → packages/dart-sdk/      ✅
backend/         → may import → packages/shared/        ✅

apps/marketing/  → may import → apps/portal/            ❌ FORBIDDEN
apps/portal/     → may import → apps/flutter/           ❌ FORBIDDEN
apps/flutter/    → may import → apps/portal/            ❌ FORBIDDEN
apps/flutter/    → may import → packages/shared/        ❌ WRONG LANGUAGE
packages/shared/ → may import → packages/dart-sdk/      ❌ WRONG LANGUAGE
packages/*       → may import → apps/*                  ❌ INVERTED DEPENDENCY
```

### Code Ownership

| Directory | Owner | Review Required From | CI Checks |
|-----------|-------|---------------------|-----------|
| `apps/marketing/` | Frontend team | Architecture (for token/theme changes) | Lighthouse, build, lint |
| `apps/portal/` | Frontend team | — | Build, test, lint, typecheck |
| `apps/flutter/` | Flutter/mobile team | Architecture (for API contract changes) | Flutter test, analyze, build Android and iOS |
| `packages/shared/` | Architecture lead | Architecture lead (any change) | Build, test, typecheck |
| `packages/dart-sdk/` | Architecture lead | Auto-generated from OpenAPI; manual edits need arch review | Dart test, analyze |
| `backend/` | Backend team | Architecture (for DTO/Swagger changes) | Build, test, lint, Swagger export |
| `supabase/migrations/` | Backend / DBA | DBA review | Schema validation CI |
| `supabase/functions/` | Backend team | — | Edge function deploy |
| `docs/architecture/` | Architecture lead | — | — |
| `CLAUDE.md` | Architecture lead | — | — |
