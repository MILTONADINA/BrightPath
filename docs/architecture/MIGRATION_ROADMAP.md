# BrightPath: Phased Migration Roadmap

> From Single-Surface PWA to Multi-Surface Platform with Flutter Native Apps
> Date: 2026-03-20
> Author: Architecture Lead
> Status: Active
> Related: [GAP_ANALYSIS.md](GAP_ANALYSIS.md) | [ADR-001](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md) | [NATIVE_APP_ARCHITECTURE.md](NATIVE_APP_ARCHITECTURE.md)

---

## Visual Overview

```
PHASE 0          PHASE 1                    PHASE 2                    PHASE 3
Alignment        Foundation                 Native App MVP             Expansion
(Complete)       (3-5 weeks)                (6-10 weeks)               (8-16 weeks)

  Docs ──►  1A Swagger/OpenAPI ──────► 1D Dart SDK ──► 2A Flutter Setup
            ║                                              │
            ║  1B pnpm Workspace ──► 1C Marketing     2B Teacher MVP ──► 2E Android
            ║                    └──► 1E Routes        │                  2F iOS
            ║                                     2C Parent/Student        │
            ║                                          │              3A More Screens
            ╚══════════════════════════════════════ 2D API Versioning  3B Desktop
                                                                      3C Analytics
  ─────────────────────────────────────────────────────────────────── 3D Adv. Offline
  Ongoing: DTO expansion, auth guards, tenant scoping, Supabase      3E Web Cleanup
           migration (independent of phases)
```

---

## Phase 0: Alignment — Complete

Zero code risk. Documentation and classification only.

| Deliverable | Status | File |
|-------------|--------|------|
| Gap analysis | Done | [GAP_ANALYSIS.md](GAP_ANALYSIS.md) |
| Architecture blueprint | Done | [MULTI_SURFACE_BLUEPRINT.md](MULTI_SURFACE_BLUEPRINT.md) |
| Platform delivery ADR | Done | [ADR-001](ADR/ADR-001-MULTI-SURFACE-DELIVERY.md) |
| Route classification | Done | [ROUTE_CLASSIFICATION.md](ROUTE_CLASSIFICATION.md) |
| Operating rules (CLAUDE.md) | Done | [CLAUDE.md](../../CLAUDE.md) |
| Native app architecture | Done | [NATIVE_APP_ARCHITECTURE.md](NATIVE_APP_ARCHITECTURE.md) |
| Surface guardrails | Done | [guardrails/SURFACE_GUARDRAILS.md](guardrails/SURFACE_GUARDRAILS.md) |
| Migration roadmap | Done | This document |

---

## Phase 1: Foundation — 3-5 Weeks

**Goal:** Backend API documentation + monorepo structure + shared packages. No user-facing changes. No regressions.

### 1A: Add OpenAPI/Swagger to NestJS Backend

> **This is the critical path.** Without an OpenAPI spec, the Dart SDK cannot be generated, and Flutter development cannot begin with contract safety.

| Task | Details | Owner |
|------|---------|-------|
| Install Swagger | `npm install @nestjs/swagger swagger-ui-express` in `backend/` | Backend |
| Configure module | Add `SwaggerModule.setup()` to `main.ts` with title, version, description | Backend |
| Decorate existing DTOs | Add `@ApiProperty()` to all 35 existing DTO files | Backend |
| Add missing DTOs | Priority: attendance, grades, messaging, timetable, calendar (Flutter-first endpoints) | Backend |
| Tag controllers | Add `@ApiTags()` to group endpoints logically | Backend |
| Export spec | Add `npm run swagger:export` script to generate `openapi.json` | Backend |
| CI gate | Fail CI if spec is stale (compare generated vs committed) | Backend |

**Done when:** Swagger UI accessible at `localhost:3000/api/docs`. `openapi.json` committed to repo. CI validates spec freshness.

**Dependencies:** None — can start immediately.
**Risk:** Low — purely additive, no behavior change.
**Do NOT:** Skip decorators on "unimportant" endpoints. Every endpoint must be documented.

### 1B: pnpm Workspace Setup

| Task | Details | Owner |
|------|---------|-------|
| Install pnpm | `npm install -g pnpm` globally; `pnpm import` to convert lockfile | Frontend |
| Create workspace | `pnpm-workspace.yaml` listing `apps/*`, `packages/*`, `backend` | Frontend |
| Move frontend | `src/` → `apps/portal/src/`; update `vite.config.ts` and `tsconfig.json` paths | Frontend |
| Create `packages/shared/` | Extract: role constants, design tokens (JSON), TypeScript API client | Architecture |
| Update imports | All `@/` imports resolve from new location; `@brightpath/shared` for extracted code | Frontend |
| Verify | `pnpm build` succeeds. All 145+ tests pass. CI green. | Frontend |

**Done when:** `pnpm build` from root builds portal, shared, and backend. Zero test regressions.

**Dependencies:** None — parallel with 1A.
**Risk:** Medium — import path changes across many files.
**Rollback:** Git revert (single atomic commit for the move).
**Do NOT:** Change any component behavior. This is a structural move only.

### 1C: Marketing Site Scaffold

| Task | Details | Owner |
|------|---------|-------|
| Create Next.js app | `npx create-next-app apps/marketing --typescript` with App Router | Frontend |
| Add MUI | Install `@mui/material`, `@mui/material-nextjs`; import shared design tokens | Frontend |
| Port pages | Landing page (`/`), pricing, privacy, terms, contact, security info | Frontend |
| SEO setup | Meta tags, Open Graph, sitemap.xml, robots.txt | Frontend |
| Auth links | Login/signup buttons redirect to `bright-path-ten.vercel.app/auth` | Frontend |
| Deploy | Separate Vercel project for `marketing-plum-sigma.vercel.app` | DevOps |

**Done when:** Marketing site live with Lighthouse SEO > 90 and Performance > 80.

**Dependencies:** 1B (workspace must exist for shared token import).
**Risk:** Low — additive, no impact on existing app.

### 1D: Dart SDK Scaffold

| Task | Details | Owner |
|------|---------|-------|
| Create package | `packages/dart-sdk/` with `pubspec.yaml`, `analysis_options.yaml` | Architecture |
| Generate API client | Run `openapi-generator-cli generate -i openapi.json -g dart-dio -o packages/dart-sdk/lib/api/` | Architecture |
| Generate models | Domain types generated as Dart classes from OpenAPI spec | Architecture |
| Port role hierarchy | Translate `backend/src/auth/app-roles.ts` → `packages/dart-sdk/lib/roles/` | Architecture |
| Add validation | Port critical validation rules to Dart | Architecture |
| Unit tests | Test generated client against mock server | Architecture |
| CI gate | Regenerate on OpenAPI spec change; fail CI if generated code is stale | Architecture |

**Done when:** `dart test` passes in `packages/dart-sdk/`. Generated client can call every Flutter-MVP endpoint.

**Dependencies:** 1A (OpenAPI spec must exist first).
**Risk:** Low — additive.

### 1E: Route File Splitting

| Task | Details | Owner |
|------|---------|-------|
| Split routes | Break `routes/index.tsx` (5,392 lines) into: `shared.routes.tsx`, `portal.routes.tsx`, `app.routes.tsx`, `platform.routes.tsx` | Frontend |
| Compose | New `index.tsx` imports and composes all route modules | Frontend |
| Verify | All 300+ routes work. Lazy loading preserved. Tests pass. | Frontend |

**Done when:** No single route file exceeds 1,500 lines. All routes functional.

**Dependencies:** 1B (must be in `apps/portal/` first).
**Risk:** Low — internal refactor only.

---

## Phase 2: Native App MVP — 6-10 Weeks

**Goal:** Flutter app on iOS and Android with teacher, parent, and student workflows. Offline-first.

### 2A: Flutter Project Setup

| Task | Details | Owner |
|------|---------|-------|
| Create project | `flutter create apps/flutter --org school.brightpath --platforms android,ios,windows,macos` | Flutter |
| Structure | Organize per [NATIVE_APP_ARCHITECTURE.md](NATIVE_APP_ARCHITECTURE.md): `core/`, `features/`, `shared/` | Flutter |
| Dependencies | Add: riverpod, drift, dio, go_router, supabase_flutter, flutter_secure_storage, connectivity_plus, workmanager | Flutter |
| Auth flow | Login with Supabase → secure token storage → role-based home routing | Flutter |
| Theme | Create `ThemeData` from shared design tokens (colors, typography, spacing) | Flutter |
| CI pipeline | GitHub Actions: `flutter test`, `flutter build apk`, `flutter analyze` | DevOps |

**Done when:** App launches on Android emulator, authenticates, shows role-based home screen.

**Dependencies:** 1D (Dart SDK must provide API client and types).

### 2B: Core Screens — Teacher MVP

| Screen | Offline? | Priority | Key Interaction |
|--------|----------|----------|----------------|
| Login | No (requires auth) | P0 | Email/password + OAuth |
| Teacher home dashboard | Cached | P0 | Today's classes, quick actions |
| **Mark attendance** | **Full offline** | **P0** | Tap students present/absent; queue sync |
| Grade viewing | Cached | P1 | View class grades by assessment |
| Timetable | Cached | P1 | Today's schedule |
| Message inbox | Cached (read) | P1 | View messages; compose queued offline |
| Sync status | N/A | P0 | Pending/failed/conflicted indicator |
| Conflict resolution | N/A | P1 | Side-by-side comparison dialog |

**Done when:** A teacher can mark attendance on an offline Android phone, reconnect, and see the data synced to the portal.

**Success metric:** Full offline attendance workflow on Samsung Galaxy A03.

### 2C: Core Screens — Parent + Student MVP

| Screen | Offline? | Priority |
|--------|----------|----------|
| Parent home | Cached | P0 |
| Child grades | Cached | P0 |
| Child attendance | Cached | P0 |
| Fee status + payment | Online only (M-Pesa STK Push) | P1 |
| Student home | Cached | P0 |
| Student grades | Cached | P0 |
| Student timetable | Cached | P0 |
| Announcements | Cached | P1 |
| Push notifications | FCM | P0 |

**Done when:** Parent receives push notification about grade release, opens app, sees grades.

### 2D: API Versioning

| Task | Details |
|------|---------|
| Enable versioning | `app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' })` in `main.ts` |
| Prefix all endpoints | All routes become `/api/v1/...` — no behavior change |
| Update clients | Update base URL in Axios (web) and Dio (Flutter) clients |
| Document policy | Breaking changes go to `/api/v2/`; v1 supported minimum 6 months |

**Done when:** All API calls use `/api/v1/` prefix. CI validates.

**Dependencies:** 1A (Swagger must exist for documentation).
**Do NOT:** Deploy to app stores before versioning is in place.

### 2E: Android Distribution

| Task | Details |
|------|---------|
| Build signed APK | `flutter build apk --release` with keystore signing |
| Direct download | Host APK on website (common African distribution model) |
| Play Store | Create developer account; submit to internal testing → production |
| Device testing | Test on: Samsung Galaxy A03, Tecno Spark 10, Infinix Smart 7 |
| Performance | Verify: <3s cold start, 60fps scroll, <100MB app size |

### 2F: iOS Distribution

| Task | Details |
|------|---------|
| Signing | Configure Apple Developer account, provisioning profiles, certificates |
| TestFlight | Distribute to internal testers first |
| App Store | Submit for review (1-7 day review cycle) |
| Fallback | If rejected, PWA remains available while addressing feedback |

---

## Phase 3: Expansion — 8-16 Weeks

### 3A: Additional Flutter Screens

| Role | Screens |
|------|---------|
| Principal | Approvals, broadcast communications, school overview |
| Nurse | Clinic visit logging, medical record viewing |
| Security | Guard round check-ins, visitor logging |
| Transport | Route tracking, bus assignment |
| TVET | Logbook entries, competency tracking |
| HOD | Department overview, grade oversight |
| Counselor | Session notes, student welfare |

### 3B: Flutter Desktop (Windows + macOS)

- Build desktop targets from same Flutter codebase
- Finance-focused screens (for bursar desktop use)
- Document printing integration
- Distribution: `.msix` (Windows), `.dmg` (macOS) direct download

### 3C: Cross-Surface Analytics

- All API requests include `X-BrightPath-Surface` header
- Platform admin dashboard shows per-surface metrics
- Error tracking: Sentry (web) + Firebase Crashlytics (Flutter)

### 3D: Advanced Offline

- Selective data preloading (download entire term's student roster)
- Offline pack management UI
- Large file sync (photos, documents)
- Bandwidth-aware sync (throttle on metered connections)

### 3E: Web Portal Refinement

- Consolidate 3 IndexedDB implementations to 1
- Complete route splitting
- Mobile-optimized layout for PWA fallback screens

---

## What NOT to Do During Migration

| Phase | Do NOT |
|-------|--------|
| Phase 1 | Change any user-facing behavior. This phase is structural only. |
| Phase 1B | Rename or refactor components while moving files. Move first, refactor later. |
| Phase 2 | Try to share React components with Flutter. They are separate codebases. |
| Phase 2 | Release to app stores before API versioning (2D) is complete. |
| Phase 2 | Skip low-end device testing. Test on Galaxy A03 during development, not after. |
| Phase 3 | Rebuild the web portal in Flutter. Web stays React/MUI. Native stays Flutter. |
| Any | Introduce direct Supabase calls in Flutter. All business data goes through NestJS. |

---

## Risk Register

| Risk | Phase | Likelihood | Impact | Owner | Mitigation |
|------|-------|-----------|--------|-------|------------|
| Team lacks Flutter/Dart skills | 2A | Medium | High | Eng Lead | Hire 1-2 Flutter devs; pair programming; start with simple screens |
| OpenAPI spec incomplete | 1A/1D | Medium | High | Backend Lead | Prioritize Flutter-MVP endpoints; iterate spec weekly |
| Two UIs diverge in behavior | 2B+ | Medium | High | Arch Lead | Shared test scenarios doc; API contract tests; weekly sync |
| Low-end Android perf issues | 2E | Low | High | Flutter Lead | Profile on Galaxy A03 from day 1 of Phase 2B |
| Apple rejects app | 2F | Low | Medium | Flutter Lead | PWA fallback; Flutter apps routinely approved |
| Backend breaking change | 2D+ | Medium | Medium | Backend Lead | OpenAPI-generated clients detect drift in CI |
| pnpm migration breaks CI | 1B | Medium | Medium | Frontend Lead | Test in branch; atomic commit; npm lockfile as rollback |

---

## Success Criteria

| Phase | Criterion | How to Verify |
|-------|-----------|--------------|
| 1A | Swagger UI at `/api/docs`; `openapi.json` committed | `curl localhost:3000/api/docs` returns HTML |
| 1B | `pnpm build` succeeds from root | CI pipeline green; all 145+ tests pass |
| 1C | Marketing site live | Lighthouse SEO > 90; `marketing-plum-sigma.vercel.app` resolves |
| 1D | Dart client generated; tests pass | `cd packages/dart-sdk && dart test` passes |
| 1E | Route file split into 4 modules | No file exceeds 1,500 lines; all routes work |
| 2B | Teacher marks attendance offline | Demo on Galaxy A03: airplane mode → mark → reconnect → synced |
| 2C | Parent sees grades on iOS | Push notification → open app → grades visible |
| 2E | APK on Galaxy A03 | <3s cold start; 60fps scrolling; offline attendance works |
| 2F | iOS approved | App Store listing live |
| 3B | Desktop builds run | Flutter app opens on Windows 10 and macOS 12 |

---

## Timeline

| Phase | Duration | Team | Parallelizable With |
|-------|----------|------|---------------------|
| 1A Swagger | 1-2 weeks | Backend (1-2 devs) | 1B, 1C, 1E |
| 1B Workspace | 1 week | Frontend (1 dev) | 1A, 1C |
| 1C Marketing | 1-2 weeks | Frontend (1 dev) | 1A, 1B, 1D |
| 1D Dart SDK | 1 week | Architecture (1 dev) | 1B, 1C, 1E |
| 1E Routes | 1 week | Frontend (1 dev) | 1A, 1C, 1D |
| 2A Flutter setup | 1-2 weeks | Flutter (1-2 devs) | — |
| 2B Teacher MVP | 3-4 weeks | Flutter (2 devs) | 2D |
| 2C Parent/Student | 2-3 weeks | Flutter (2 devs) | 2D, 2E |
| 2D API versioning | 1 week | Backend (1 dev) | 2B, 2C |
| 2E Android dist | 1 week | Flutter + DevOps | 2F |
| 2F iOS dist | 1-2 weeks | Flutter + DevOps | 2E |
| Phase 3 | 8-16 weeks | Full team | Feature development |

**First native app in user hands:** ~14-20 weeks from start of Phase 1.
