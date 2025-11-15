# System Map: BrightPath / SchoolHub Africa

**SRO:** CTO + Chief Architect + Head of Engineering
**Last Updated:** 2025-01-XX
**Status:** In Progress - Comprehensive Audit

---

## Executive Summary

This document provides a comprehensive map of the BrightPath/SchoolHub Africa system architecture, components, and data flows. It serves as the foundation for all security, reliability, and production-readiness assessments.

---

## 1. System Architecture Overview

### Technology Stack

**Frontend:**
- React 18.3.1 + TypeScript 5.9.3
- Vite 7.2.2 (build tool, dev server)
- Tailwind CSS 3.4.17 + shadcn/ui (design system)
- React Router v6.30.1 (routing)
- React Query 5.90.7 (server state)
- React Hook Form 7.61.1 + Zod 3.25.76 (forms/validation)

**Backend:**
- Supabase (PostgreSQL database, Auth, Realtime, Storage)
- Deno Edge Functions (58 functions)
- Row-Level Security (RLS) for multi-tenant isolation

**Infrastructure:**
- Docker + nginx (self-hosted option)
- Vercel (primary deployment)
- GitHub Actions (CI/CD)

**Monitoring & Observability:**
- Sentry (error tracking)
- Web Vitals (performance monitoring)
- Production logger (structured logging)

---

## 2. Entry Points & Application Shell

### Entry Point: `src/main.tsx`
- React 18 `createRoot` initialization
- Global error handler setup (suppresses browser extension errors)
- Crypto polyfill for `randomUUID()` (security)
- Sentry initialization (production only)
- Web Vitals monitoring
- Service Worker registration/unregistration with kill switch

### Application Shell: `src/App.tsx`
**Provider Hierarchy:**
```
QueryClientProvider
  └─ ThemeProvider
      └─ TooltipProvider
          └─ BrowserRouter
              └─ ErrorBoundary
                  └─ AuthProvider
                      └─ AppRoutes
```

**Global Components:**
- `SkipToContent` (A11y)
- `Toaster` (shadcn/ui notifications)
- `Sonner` (toast notifications)
- `PWAInstallPrompt`
- `UpdateNotification`
- `OfflineIndicator`

---

## 3. Frontend Structure

### Directory Structure

```
src/
├── components/        # 500+ React components
│   ├── ui/           # shadcn/ui base components
│   ├── shared/       # Reusable components
│   ├── accessibility/# A11y components
│   ├── pwa/          # PWA-specific components
│   └── ...
├── contexts/         # React Context providers
│   └── AuthContext.tsx
├── hooks/            # 134 custom hooks
│   ├── useAuth.ts
│   ├── useCapabilities.ts
│   ├── useEntitlements.ts
│   └── ...
├── lib/              # 127 utility files
│   ├── rbac-constants.ts
│   ├── env.ts
│   ├── error-handler.ts
│   └── ...
├── pages/            # 175 route pages
├── routes/           # 18 route configuration files
├── types/            # TypeScript type definitions
└── tests/            # 87 test files
```

### Routing Architecture

**Route Configuration:** `src/routes/index.tsx`
- Lazy-loaded routes with `React.lazy()`
- Protected routes via `ProtectedRoute` component
- Onboarding guard for new tenants
- Role-based route guards

**Key Route Categories:**
- Public: `/login`, `/signup`, `/forgot-password`
- Protected: All `/dashboard/*` routes
- Role-specific: Routes gated by `useCapabilities` hook

---

## 4. Backend Architecture (Supabase)

### Database Schema

**Core Multi-Tenant Tables:**
- `organizations` - Top-level organization entity
- `tenants` - Tenant isolation (tenant_id on all tenant-scoped tables)
- `profiles` - User profiles linked to auth.users
- `user_roles` - Role assignments (role + tenant_id)

**Academic Domain:**
- `schools` - School entities (tenant-scoped)
- `academic_years` - Academic year definitions
- `programs` - Educational programs
- `class_sections` - Class/grade sections
- `courses` - Course definitions
- `enrollments` - Student-course enrollments
- `grades` - Grade records
- `attendance` - Attendance tracking

**Financial Domain:**
- `fee_structures` - Fee definitions
- `invoices` - Invoice records
- `payments` - Payment transactions
- `receipts` - Payment receipts

**Communication Domain:**
- `communications` - Communication records
- `notifications` - User notifications
- `broadcasts` - Broadcast messages

### Row-Level Security (RLS)

**Status:** ✅ RLS enabled on all tenant-scoped tables

**Policy Pattern:**
- Tenant isolation: `tenant_id = current_setting('app.current_tenant_id')::uuid`
- Role-based access: Role checks in policy conditions
- Service role bypass: Policies allow service role for admin operations

### Edge Functions

**Location:** `supabase/functions/`

**Key Functions:**
- Payment processing (Stripe, M-Pesa, Airtel, MTN)
- Webhook handlers (payment callbacks)
- OTP/SMS/Email sending
- Subscription management
- Data synchronization

**Security:**
- JWT verification (where applicable)
- HMAC signature validation (webhooks)
- CORS configuration
- Rate limiting

---

## 5. Authentication & Authorization

### Authentication Flow

**Provider:** Supabase Auth
- Email/password authentication
- OTP support
- Session management via Supabase client

**Context:** `src/contexts/AuthContext.tsx`
- Manages auth state
- Fetches user profile and roles
- Provides `useAuth` hook

### Authorization (RBAC)

**Roles:** Defined in `src/lib/rbac-constants.ts`
- `platform_admin` - Platform-level admin
- `organization_admin` - Organization admin
- `tenant_admin` - Tenant admin
- `school_admin` - School admin
- `principal` - School principal
- `teacher` - Teacher
- `student` - Student
- `parent` - Parent
- ... (12 total roles)

**Capabilities:** `src/hooks/useCapabilities.ts`
- Maps roles to accessible routes/features
- UI-level access control
- Used by route guards and feature gates

**Entitlements:** `src/hooks/useEntitlements.ts`
- Plan-based feature gating
- Quota management
- Subscription tier checks

**Route Protection:**
- `ProtectedRoute` - Requires authentication
- `RBACRoute` - Requires specific role/capability
- `PlanGate` - Requires subscription plan
- `FeatureGuard` - Requires feature entitlement

**Database-Level Security:**
- RLS policies enforce tenant isolation
- Role checks in policy conditions
- Defense in depth (UI + API + DB)

---

## 6. Multi-Tenancy Model

### Hierarchy

```
Organization
  └─ Tenants (multiple)
      └─ Schools (multiple per tenant)
          └─ Users (profiles + roles)
```

### Isolation Strategy

**Tenant ID:** All tenant-scoped tables include `tenant_id` column

**RLS Enforcement:**
- Policies check `tenant_id` against `app.current_tenant_id`
- Set via `set_config('app.current_tenant_id', tenant_id::text)`
- Service role can bypass for admin operations

**Data Isolation Layers:**
1. **UI Layer:** `useAuth` provides current tenant context
2. **API Layer:** All queries filter by `tenant_id`
3. **Database Layer:** RLS policies enforce isolation

---

## 7. Payment Integrations

### Supported Providers

1. **Stripe** - Card payments (global)
2. **M-Pesa** - Mobile money (Kenya)
3. **Airtel Money** - Mobile money (East Africa)
4. **MTN Mobile Money** - Mobile money (Africa)

### Payment Flow

**Initiation:**
- Frontend calls Edge Function
- Function initiates payment with provider
- Returns payment reference/URL

**Callback/Webhook:**
- Provider sends webhook to Edge Function
- Function validates signature/HMAC
- Updates payment status atomically
- Triggers notifications

**Security:**
- Webhook signature validation
- Idempotency keys
- Atomic transaction processing
- Comprehensive logging

---

## 8. PWA & Offline Support

### Service Worker

**File:** `public/sw.js`
- Caches static assets
- Network-first for API calls
- Offline fallback page
- Background sync (foundation)

### Offline Detection

**Hook:** `src/hooks/useOfflineSync.ts`
- Detects online/offline state
- Queues operations when offline
- Syncs when connection restored

### PWA Features

- Install prompt (`PWAInstallPrompt`)
- Update notifications (`UpdateNotification`)
- Offline indicator (`OfflineIndicator`)
- Manifest configuration (`public/manifest.json`)

---

## 9. Security Architecture

### Frontend Security

- **CSP:** Content Security Policy in nginx config
- **XSS Protection:** React's built-in escaping + CSP
- **CSRF:** SameSite cookies + token validation
- **Storage Encryption:** AES-GCM for sensitive data
- **Crypto:** `crypto.randomUUID()` polyfill with secure randomness

### Backend Security

- **RLS:** Row-Level Security on all tables
- **JWT:** Supabase JWT verification
- **Webhooks:** HMAC signature validation
- **Rate Limiting:** Applied to auth and payment endpoints
- **Audit Logs:** Comprehensive logging of sensitive operations

### Secrets Management

- **Frontend:** Environment variables (VITE_*)
- **Backend:** Supabase Edge Function secrets
- **Validation:** Zod schemas validate env vars at startup
- **Git:** `.env` files properly gitignored

---

## 10. Testing Strategy

### Unit Tests

**Framework:** Vitest
**Location:** `src/tests/`
**Coverage:** 195+ tests, 100% coverage target

**Test Categories:**
- Security (27 tests)
- Performance (22 tests)
- Integration (25 tests)
- Runtime (17 tests)
- Components (12 tests)

### E2E Tests

**Framework:** Playwright
**Location:** `e2e/`
**Coverage:** Core user flows

**Test Suites:**
- Authentication
- Navigation
- Student management
- Payments
- Offline/PWA
- Mobile
- Visual regression

### Accessibility Tests

**Framework:** jest-axe + @axe-core/react
**Command:** `npm run test:a11y`
**CI:** Integrated into GitHub Actions

---

## 11. CI/CD Pipeline

### GitHub Actions Workflows

**Location:** `.github/workflows/`

**Workflows:**
- Lint & typecheck
- Unit tests
- E2E tests
- Accessibility tests
- Security scanning (CodeQL, Dependabot)
- Deployment (Vercel)

---

## 12. Known Issues & Gaps

### P0 - Critical (Security/Production Blockers)
- [ ] TBD - Audit in progress

### P1 - Major (Functional Correctness)
- [ ] TBD - Audit in progress

### P2 - UX/A11y/Polish
- [ ] TBD - Audit in progress

### P3 - Nice-to-Have
- [ ] TBD - Audit in progress

---

## 13. Next Steps

1. ✅ Complete Phase 1: Core Configuration & Setup
2. ⏳ Phase 2: Frontend Structure (in progress)
3. ⏳ Phase 3: Supabase Backend
4. ⏳ Phase 4: RBAC/Security/Auth
5. ⏳ Phase 5: Payments & Integrations
6. ⏳ Phase 6: Accessibility & UI/UX
7. ⏳ Phase 7: Documentation, CI & Playbooks
8. ⏳ Final: Industry Readiness Report

---

**Last Audit Date:** 2025-01-XX
**Next Review:** After Phase 7 completion

