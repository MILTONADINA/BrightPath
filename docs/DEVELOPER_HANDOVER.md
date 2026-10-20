# BrightPath — Developer Handover Document

> **HISTORICAL — do not use as current deployment or verification guidance.**
> This 2026-03-26 handover predates the accepted move from Render to Vercel
> serverless. Use
> [`ADR-002-BACKEND-HOSTING-VERCEL.md`](architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md),
> [`ADR-003-DURABLE-REALTIME-ON-VERCEL.md`](architecture/ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md),
> [`ADR-005-WEB-SESSION-BFF.md`](architecture/ADR/ADR-005-WEB-SESSION-BFF.md),
> [`DEPLOYMENT_GUIDE.md`](deployment/DEPLOYMENT_GUIDE.md), and
> [`VERIFICATION.md`](audit/VERIFICATION.md) for current authority.
> Direct client Auth/Realtime/Storage exceptions described below are historical
> and do not override `INV-CONTRACT-012`.

**Last updated:** 2026-03-26
**Author:** Milton Adina (Founder/CTO)
**Repo:** github.com/MILTONADINA/BrightPath

---

## 1. What is BrightPath?

BrightPath is a **school management SaaS platform built specifically for African education institutions**. It covers pre-primary through university and TVET institutions across 54 African countries.

**The problem:** Most school management software is designed for Western schools. African schools face unique challenges — unreliable internet, low-end Android devices (2GB RAM, 3G), payment via mobile money (M-Pesa, MTN MoMo, Airtel Money), 7+ languages, and diverse education systems (Kenya's KCSE, West Africa's WASSCE, etc).

**The product:** One platform, four delivery surfaces:

| Surface | URL | Purpose | Tech | Status |
|---------|-----|---------|------|--------|
| **Web Admin Portal** | bright-path-ten.vercel.app | Admin workflows: enrollment, billing, config, reports | React 18 + Vite + MUI | **Built, deployed on Vercel** |
| **Marketing Website** | marketing-plum-sigma.vercel.app | Public site: pricing, features, lead capture | Next.js + MUI | **Built, needs Vercel project** |
| **Native Mobile Apps** | App Store / Play Store | Daily ops: attendance, grades, messaging, timetables | Flutter (truly native) | **Built, APK compiles, not published** |
| **PWA Fallback** | Same as portal | Offline fallback when native apps unavailable | Same React SPA + Service Worker | **Built (SW + manifest)** |

**Revenue model:** Per-student/year pricing.
- Starter: Free (up to 100 students)
- Professional: $3/student/year
- Enterprise: $5/student/year

---

## 2. Architecture Overview

```
┌─────────────────────────────────────────────────────────────┐
│                        CLIENTS                               │
│  Portal (React/Vite)  │  Flutter (iOS/Android phones)        │
│  Marketing (Next.js)  │  PWA (Service Worker)                │
└────────────┬──────────┴─────────────┬────────────────────────┘
             │                         │
             │  REST API (JSON)        │  REST API (JSON)
             │                         │
┌────────────▼─────────────────────────▼────────────────────────┐
│                   NestJS Backend API                           │
│  72 controllers · 907 endpoints · Swagger/OpenAPI              │
│  Helmet · Rate limiting · JWT auth · DTOs + class-validator    │
│  Global prefix: /api/v1                                        │
└────────────┬──────────────────────────────────────────────────┘
             │
             │  Prisma ORM
             │
┌────────────▼──────────────────────────────────────────────────┐
│                   Supabase (PostgreSQL)                        │
│  46 migrations · Row-Level Security on all tables              │
│  60 Edge Functions (payments, email, SMS, AI, reports)         │
│  Auth (email/password, OTP, WebAuthn)                          │
│  Storage (file uploads via presigned URLs)                     │
│  Realtime (messaging)                                          │
└───────────────────────────────────────────────────────────────┘
```

### Key Architectural Rules

1. **All data flows through the NestJS backend** — clients never call `supabase.from()` directly. Only `supabase.auth.*` is allowed client-side.
2. **Multi-tenancy** — every table has `tenant_id`, every query is scoped, RLS policies enforce isolation.
3. **Offline-first** — Flutter uses Drift (SQLite) + sync queue. PWA uses Service Worker + IndexedDB.
4. **MUI only** for web surfaces. Flutter uses Material 3 / Cupertino. No Tailwind in new code.

---

## 3. Codebase Map

```
BrightPath/
├── apps/
│   ├── portal/              # React SPA (1,895 files)
│   │   ├── src/
│   │   │   ├── components/  # ~500 MUI components by domain
│   │   │   ├── pages/       # ~200 page components
│   │   │   ├── routes/      # 18 route files, ~56 paths
│   │   │   ├── hooks/       # Custom React hooks
│   │   │   ├── lib/         # Utilities, API client, auth, offline
│   │   │   ├── contexts/    # React contexts (Auth, Theme)
│   │   │   ├── i18n/        # 7 languages (en, fr, sw, ar, ha, yo, am)
│   │   │   └── tests/       # 1,238 passing tests (Vitest)
│   │   ├── e2e/             # 16 Playwright E2E tests
│   │   ├── vite.config.ts
│   │   └── package.json     # @brightpath/portal
│   │
│   ├── marketing/           # Next.js SSR (8 files)
│   │   ├── src/app/         # 7 pages: /, /pricing, /features, /contact, /privacy, /terms
│   │   └── package.json     # marketing
│   │
│   └── flutter/             # Flutter native app (40 files)
│       ├── lib/
│       │   ├── core/        # API client, auth, offline (Drift), security, Sentry
│       │   ├── features/    # attendance, grades, timetable, messaging, dashboard
│       │   └── shared/      # Shared widgets
│       └── pubspec.yaml     # 25 dependencies
│
├── backend/                 # NestJS API (417 files)
│   ├── src/
│   │   ├── [domain]/        # 50+ domain modules (attendance, grades, finance, etc.)
│   │   ├── common/          # Filters, guards, interceptors, DTOs, errors
│   │   ├── auth/            # Supabase JWT strategy, roles guard
│   │   ├── prisma/          # Prisma service
│   │   └── main.ts          # Bootstrap: Helmet, CORS, Swagger, ValidationPipe
│   ├── prisma/schema.prisma # Database schema
│   └── package.json         # 68 dependencies, 332 passing tests (Jest)
│
├── packages/
│   ├── shared/              # TypeScript: role constants, tokens
│   └── dart-sdk/            # Dart: API client for Flutter
│
├── supabase/
│   ├── migrations/          # 46 SQL migrations
│   └── functions/           # 60 Edge Functions (Deno/TypeScript)
│
├── scripts/                 # 87 utility scripts
├── docs/                    # Architecture specs, QA reports, deployment guides
├── .github/workflows/       # 19 CI/CD workflows
│
├── CLAUDE.md                # AI assistant operating rules
├── RULES.md                 # Development rules (enforced in lint/review)
├── render.yaml              # Render backend deployment
├── vercel.json              # Vercel portal deployment
├── Dockerfile               # Backend Docker image (multi-stage)
└── pnpm-workspace.yaml      # Monorepo config
```

---

## 4. Current State — What Works

### Fully Built & Tested
- **Portal (web admin):** 1,895 files, 1,238 tests passing, deployed on Vercel at `bright-path-ten.vercel.app`
- **Backend API:** 72 controllers, 907 endpoints, 332 tests passing, Swagger at `/api/docs`, Dockerfile builds
- **Flutter app:** 40 Dart files, compiles to debug APK (163MB), Sentry integrated, offline infra (Drift + sync queue) scaffolded
- **Marketing site:** 7 pages, Next.js SSR, builds clean
- **Database:** 46 migrations, RLS on all tables, multi-tenancy enforced
- **CI/CD:** 19 workflows — all green (lint, typecheck, test, build, security scan, a11y, performance, bundle size)
- **Security:** Helmet, rate limiting, CSP headers, Nuclei scan (0 findings), ZAP scan (0 FAIL), pen test scripts

### Deployed
- **Portal:** Vercel at `bright-path-ten.vercel.app` (test URL)
- **Backend:** Render Docker deployment configured (Dockerfile + render.yaml ready, env vars needed)
- **Marketing:** vercel.json ready, needs separate Vercel project

### Not Yet Deployed / In Progress
- **Backend on Render:** Dockerfile builds, deployment pending env var configuration
- **Flutter on stores:** APK compiles, not signed or published. Keystore not generated.
- **Marketing on Vercel:** Config ready, not yet connected
- **Flutter ↔ backend:** API client exists but not pointed at live backend URL

---

## 5. What the End Product Should Look Like

### For a School Administrator (Primary User)
1. Goes to `bright-path-ten.vercel.app`, signs up, enters school details
2. Onboarding wizard walks through: academic year, terms, classes, subjects, fee structure
3. Invites teachers and staff via email/SMS
4. Manages everything from the web portal: enrollment, billing, reports, settings
5. Parents and teachers use the **native app** for daily operations

### For a Teacher
1. Opens BrightPath app on their Android phone (even a $80 Samsung A03)
2. Marks attendance in <60 seconds for 50 students ("all present, tap absentees")
3. Views timetable, enters grades, sends messages to parents
4. **Works offline** — syncs when internet comes back
5. Gets push notifications for announcements

### For a Parent
1. Opens BrightPath app
2. Sees child's grades, attendance, fee balance
3. Pays fees via M-Pesa (one tap)
4. Messages the teacher directly
5. Gets push notifications for important updates

### For a School Network Owner
1. Manages 5-50 schools from one dashboard
2. Compares performance across branches
3. Views consolidated financial reports
4. Assigns principals, manages inter-school transfers

---

## 6. Domain Model (Key Entities)

| Entity | Description | Multi-tenant? |
|--------|-------------|---------------|
| `Organization` | A school or school network | Root entity |
| `Institution` | A single school within an org | Has `tenant_id` |
| `User` | Any person in the system | Has `tenant_id` |
| `Student` | Enrolled student with profile | Has `tenant_id` |
| `Staff` | Teacher, admin, nurse, guard, etc. | Has `tenant_id` |
| `Guardian` | Parent/guardian linked to students | Has `tenant_id` |
| `Class` | A class/section (e.g., "Grade 3A") | Has `tenant_id` |
| `Subject` | Academic subject | Has `tenant_id` |
| `AttendanceRecord` | Daily attendance per student | Has `tenant_id` |
| `Grade` | Student score for an assessment | Has `tenant_id` |
| `FeeStructure` | Fee definitions and schedules | Has `tenant_id` |
| `Payment` | Fee payment record (M-Pesa, MTN, etc.) | Has `tenant_id` |
| `Message` | In-app message between users | Has `tenant_id` |
| `TimetableSlot` | Schedule entry | Has `tenant_id` |

### Role Hierarchy (15+ roles)
```
platform_admin > owner > principal > vice_principal > hod > teacher > nurse > security_guard > student > parent
```
Roles are defined in the backend, published via OpenAPI, consumed by both web and Flutter.

---

## 7. Tech Stack Reference

| Layer | Technology | Version | Notes |
|-------|-----------|---------|-------|
| Portal frontend | React | 18 | With TypeScript |
| Portal bundler | Vite | Latest | `@brightpath/portal` package |
| UI framework | MUI | v7 | sx prop styling, no Tailwind |
| State (server) | TanStack Query | v5 | For API data fetching |
| State (client) | Redux Toolkit | Latest | For local UI state |
| Routing | React Router | v7 | File-based route modules |
| Backend | NestJS | 11 | TypeScript, modular |
| ORM | Prisma | 6 | With PostgreSQL |
| Database | Supabase (PostgreSQL) | — | Hosted, with RLS |
| Auth | Supabase Auth | — | JWT, OTP, WebAuthn |
| Mobile | Flutter | 3.41.x | Riverpod, go_router, Drift |
| Offline DB | Drift (SQLite) | — | Flutter offline storage |
| Edge Functions | Supabase Functions | Deno | 60 functions |
| Monitoring | Sentry | — | All 3 surfaces |
| CI/CD | GitHub Actions | — | 19 workflows |
| Hosting (API) | Render | Docker | render.yaml |
| Hosting (web) | Vercel | — | vercel.json |

---

## 8. How to Run Locally

### Prerequisites
- Node.js >= 20
- pnpm (install: `npm install -g pnpm`)
- Flutter SDK 3.41.x (for mobile)
- Android Studio (for Flutter Android)

### Portal (web admin)
```bash
pnpm install
pnpm --filter @brightpath/portal dev    # http://localhost:8080
```

### Backend API
```bash
cd backend
cp .env.example .env                     # Fill in Supabase credentials
pnpm install
pnpm run start:dev                       # http://localhost:3000
# Swagger docs at http://localhost:3000/api/docs
```

### Marketing site
```bash
cd apps/marketing
pnpm install
pnpm --filter marketing dev              # http://localhost:3000
```

### Flutter app
```bash
cd apps/flutter
flutter pub get
flutter run                              # On connected device/emulator
flutter build apk --debug               # Build Android APK
```

### Tests
```bash
pnpm --filter @brightpath/portal test    # 1,238 tests
cd backend && pnpm test                  # 332 tests
cd apps/flutter && flutter test          # Flutter tests
```

---

## 9. Environment Variables

### Backend (.env)
| Variable | Required | Description |
|----------|----------|-------------|
| `DATABASE_URL` | Yes | Supabase PostgreSQL connection string |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Service role key (never expose to clients) |
| `SUPABASE_JWT_SECRET` | No | Legacy HS256 verification only; ES256/RS256 verify via the `SUPABASE_URL` JWKS |
| `EVENT_FEED_CURSOR_SECRET` | If `SUPABASE_JWT_SECRET` is unset | Event-feed cursor encryption key |
| `ENCRYPTION_KEY` | Yes | 32-char key for integration credential encryption |
| `REDIS_ENABLED` | No | Set to "true" to enable Redis caching |
| `FRONTEND_URL` | Yes | CORS origin (e.g., https://bright-path-ten.vercel.app) |

### Portal (VITE_ env vars)
| Variable | Required | Description |
|----------|----------|-------------|
| `VITE_SUPABASE_URL` | Yes | Supabase project URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase anon key (safe for clients) |
| `VITE_ENV` | No | "production" or "development" |

### Flutter (--dart-define)
| Variable | Required | Description |
|----------|----------|-------------|
| `SENTRY_DSN` | Yes (release builds fail without it) | Sentry error reporting DSN |
| `API_BASE_URL` | Yes | Backend API URL |

See `.env.example`, `.env.payment.example`, and `.env.vercel.example` for complete lists.

---

## 10. Known Technical Debt

| Item | Severity | Scope | Notes |
|------|----------|-------|-------|
| ~35 Tailwind `className` remnants | Low | Portal components | Third-party lib requirements (Recharts SVG classes, react-day-picker). Everything works. |
| Flutter screens use mock data | Medium | 5 Flutter screens | Providers exist but need live backend URL to fetch real data |
| Supabase Edge Functions untested | Medium | 60 functions | Written but never integration-tested against live Supabase |
| E2E tests need Supabase | Low | Playwright tests | Skipped in CI (need `SUPABASE_CONFIGURED=true`) |
| Backend npm audit: 28 vulnerabilities | Low | Dev dependencies | All in `@swc/cli` transitive deps, not in production bundle |
| No release signing for Flutter | Blocking for stores | Android + iOS | Keystore not generated, no App Store provisioning profile |

---

## 11. What Needs to Happen Next (Priority Order)

### P0 — Deploy Backend (days)
1. Configure Render with env vars (DATABASE_URL, SUPABASE_*, ENCRYPTION_KEY)
2. Verify `/api/v1/health` returns 200
3. Point portal's `VITE_API_BASE_URL` at the Render URL
4. Test login → dashboard → attendance flow end-to-end

### P1 — Connect Flutter to Backend (days)
1. Set `API_BASE_URL` via `--dart-define` to the Render URL
2. Replace mock data in 5 screens with real API calls
3. Test offline sync (mark attendance offline → reconnect → verify sync)

### P2 — App Store Distribution (weeks)
1. Generate Android signing keystore
2. Build release APK/AAB, upload to Google Play Console
3. Set up Apple Developer provisioning, build iOS, submit to TestFlight
4. Implement forced update check

### P3 — Marketing & Growth (ongoing)
1. Deploy marketing site to Vercel as separate project
2. Set up custom domains (marketing-plum-sigma.vercel.app, bright-path-ten.vercel.app, brightpath-backend-delta.vercel.app)
3. SEO optimization, Google Analytics
4. Content: case studies, testimonials, blog

### P4 — Feature Completion (weeks-months)
1. Integration-test all 60 Supabase Edge Functions
2. M-Pesa/MTN/Airtel payment flow end-to-end testing
3. Push notifications (FCM) end-to-end
4. Report generation (PDF report cards, financial reports)
5. SMS notifications via Africa's Talking

---

## 12. Key Contacts & Accounts

| Service | Account | Purpose |
|---------|---------|---------|
| GitHub | MILTONADINA | Source code, CI/CD |
| Supabase | miltonadina@gmail.com | Database, auth, storage, edge functions |
| Render | miltonadina@gmail.com | Backend hosting |
| Vercel | miltonadina@gmail.com | Frontend hosting |
| Apple Developer | miltonadina@gmail.com | iOS App Store |
| Google Play Console | miltonadina@gmail.com | Android Play Store |
| Sentry | (configure DSN) | Error monitoring |

---

## 13. Important Files to Read First

| File | Why |
|------|-----|
| `CLAUDE.md` | Master operating rules — read before changing anything |
| `RULES.md` | Development rules enforced in CI |
| `docs/architecture/MULTI_SURFACE_BLUEPRINT.md` | Full architecture design |
| `docs/architecture/specs/SECURITY_SPEC.md` | Security requirements |
| `docs/architecture/specs/API_DESIGN_SPEC.md` | API standards |
| `docs/architecture/specs/UX_SPEC.md` | UX requirements (screen wireframes, data budgets) |
| `docs/qa/SECURITY_TEST_REPORT.md` | Latest security test results |
| `docs/deployment/DEPLOYMENT_GUIDE.md` | How to deploy each surface |
| `backend/src/main.ts` | Backend bootstrap (Helmet, CORS, Swagger, validation) |
| `apps/portal/src/routes/index.tsx` | Portal route definitions |
| `apps/flutter/lib/main.dart` | Flutter app entry point |

---

## 14. Development Workflow

1. **Branch from main** — `git checkout -b feature/your-feature`
2. **Follow RULES.md** — DTOs, Swagger decorators, MUI only, no direct Supabase
3. **Test locally** — `pnpm --filter @brightpath/portal test` + `cd backend && pnpm test`
4. **Lint** — `pnpm --filter @brightpath/portal lint`
5. **Push** — CI runs 19 workflows automatically
6. **PR** — All checks must be green before merge
7. **Deploy** — Vercel auto-deploys portal on merge to main. Render auto-deploys backend.

---

*This document describes the project as of commit `25b3b056` (2026-03-26). The codebase is production-ready for the portal and backend, with Flutter mobile distribution as the primary remaining milestone.*
