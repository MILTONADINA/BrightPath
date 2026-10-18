# BrightPath — Production Deployment Guide

> Last updated: 2026-09-04
> Covers: NestJS backend (Vercel), React/Vite portal (Vercel), Next.js marketing site (Vercel)

> **Release state:** no production profile is approved and ADR-007 remains
> Proposed. These steps can deploy an artifact; they do not activate product
> authority. The checked-in Edge no-profile boundary is `FIXED_NOT_LIVE` until
> every retained function is redeployed and the measured live/source inventory
> mismatch is reconciled under `docs/OWNER_ACTIONS.md`.

---

## Table of Contents

1. [Architecture at a Glance](#1-architecture-at-a-glance)
2. [Prerequisites](#2-prerequisites)
3. [DNS Configuration](#3-dns-configuration)
4. [Deploy the Backend (Vercel)](#4-deploy-the-backend-vercel)
5. [Deploy the Web Portal (Vercel)](#5-deploy-the-web-portal-vercel)
6. [Deploy the Marketing Site (Vercel)](#6-deploy-the-marketing-site-vercel)
7. [Flutter App Distribution (Android + iOS)](#7-flutter-app-distribution-android--ios)
8. [Post-Deployment Verification](#8-post-deployment-verification)
9. [Monitoring Setup](#9-monitoring-setup)
10. [Rollback Procedure](#10-rollback-procedure)
11. [Secrets Rotation](#11-secrets-rotation)
12. [Appendix A: Environment Variable Checklist](#appendix-a-environment-variable-checklist-all-surfaces)

---

## 1. Architecture at a Glance

| Surface | Repository path | Hosting | Domain |
|---------|----------------|---------|--------|
| NestJS backend API | `backend/` | Vercel (Serverless) | `brightpath-backend-delta.vercel.app` |
| React/Vite portal + PWA | `/` (root) | Vercel | `bright-path-ten.vercel.app` |
| Next.js marketing site | `apps/marketing/` | Vercel | `marketing-plum-sigma.vercel.app` |
| Database | Supabase (managed) | Supabase cloud | *(internal)* |
| Best-effort cache | Process-local bounded LRU | Vercel function instance | *(internal)* |
| Durable job queue | PostgreSQL-backed | Supabase cloud | *(internal)* |
| Search | Meilisearch cloud | Meilisearch | *(internal)* |
| Android app | `apps/flutter/` | Google Play | Play Store |

SSL is handled automatically by Vercel (automatic TLS) — no manual certificate management required.

---

## 2. Prerequisites

Before beginning, ensure you have:

- [ ] Vercel Pro or Enterprise account for the backend project, **or** an
      approved replacement scheduler. The checked-in backend schedule contains
      per-minute and hourly jobs; Vercel Hobby permits cron jobs only once per
      day and will reject those expressions at deployment. See Vercel's
      [Cron Jobs usage and pricing](https://vercel.com/docs/cron-jobs/usage-and-pricing).
- [ ] Domain `marketing-plum-sigma.vercel.app` registered and DNS manageable
- [ ] Supabase project already provisioned and migrations applied
- [ ] Meilisearch endpoint ready if the approved release scope requires search;
      otherwise the capability is explicitly disabled with a visible degraded state
- [ ] Africa's Talking account (for SMS; can be added post-launch)
- [ ] SMTP credentials (Resend/SendGrid/AWS SES)
- [ ] GitHub repository connected to Vercel

---

## 3. DNS Configuration

All DNS changes are made at your domain registrar or DNS provider (Cloudflare, Route 53, etc.).

### 3.1 Records to add

| Type | Name | Value | TTL | Notes |
|------|------|-------|-----|-------|
| `A` or `CNAME` | `@` (apex) | Vercel IP or `cname.vercel-dns.com` | 300 | Marketing site |
| `CNAME` | `www` | `cname.vercel-dns.com` | 300 | www redirect |
| `CNAME` | `app` | `cname.vercel-dns.com` | 300 | Portal SPA |
| `CNAME` | `api` | `cname.vercel-dns.com` | 300 | Backend API |

> **Cloudflare users:** Set the `api` CNAME proxy status to **DNS only** (grey cloud), not proxied,
> and verify the resulting Vercel TLS and health responses before promotion.

### 3.2 Vercel domain assignment

After DNS propagates, assign domains inside each Vercel project:

```
marketing-plum-sigma.vercel.app project  → add domain: marketing-plum-sigma.vercel.app
                             add domain: www.marketing-plum-sigma.vercel.app
bright-path-ten.vercel.app project → add domain: bright-path-ten.vercel.app
```

### 3.3 Backend custom domain (Vercel)

In Vercel → backend project → **Settings → Domains**:

```
Add domain: brightpath-backend-delta.vercel.app
```

Vercel provisions TLS automatically within a few minutes.

---

## 4. Deploy the Backend (Vercel)

### 4.1 Create the Vercel project

1. Go to **vercel.com → Add New → Project**
2. Import your GitHub repository
3. Configure:
   - **Name:** `brightpath-backend`
   - **Root Directory:** `backend` *(the NestJS app lives here; Git CD is wired to this)*
   - **Framework Preset:** Other
   - **Build Command:** *(leave default — `backend/vercel.json` drives the serverless build)*
   - **Production Branch:** `main`
   - **Auto-Deploy:** Yes (Git push to `main` triggers a production deploy)

Health and exact artifact identity are verified via both health endpoints and
the repository verifier in Section 8.

### 4.2 Set environment variables

In Vercel → backend project → **Settings → Environment Variables**, add every
variable from `backend/.env.production.example`.

All secret variables must be set manually — Vercel will not pull them
from the repo.

**Minimum required set to boot successfully:**

```
NODE_ENV=production
DATABASE_URL=...
SUPABASE_URL=...
SUPABASE_SERVICE_ROLE_KEY=...
SUPABASE_JWT_SECRET=...
FRONTEND_URL=https://bright-path-ten.vercel.app
ENCRYPTION_KEY=...
APP_VERSION_ANDROID_CURRENT=...
APP_VERSION_ANDROID_MINIMUM=...
APP_VERSION_IOS_CURRENT=...
APP_VERSION_IOS_MINIMUM=...
APP_STORE_URL_ANDROID=...
APP_STORE_URL_IOS=...
```

> **Generate ENCRYPTION_KEY:**
> ```bash
> openssl rand -hex 16
> ```

### 4.3 First deploy

Promote an approved `dev` commit to protected `main` through the governed pull
request path. Vercel's Git integration deploys that exact production commit.
Do not use an unbound dashboard redeploy as release evidence.

Watch the build log. A successful deploy ends with the serverless function
bundled and the deployment promoted to production.

### 4.4 Verify the backend is live

```bash
curl https://brightpath-backend-delta.vercel.app/api/v1/health
# Expected: {"status":"ok","timestamp":"..."}

node scripts/verify-vercel-deployment.mjs \
  --expected-sha "$(git rev-parse HEAD)"
# Expected: status=verified and observed_sha exactly equals the approved SHA
```

The basic health response proves liveness only. While no profile is approved,
`GET /api/v1/health/detailed` MUST return `503` with `releaseAuthority: down`;
neither a successful deploy nor basic liveness is release readiness.

---

## 5. Deploy the Web Portal (Vercel)

The portal is the React/Vite SPA at the repository root. The `vercel.json` at
the project root configures the build, SPA rewrites, and security headers.

### 5.1 Create the Vercel project

1. **vercel.com → Add New → Project**
2. Import your GitHub repository
3. Configure:
   - **Framework Preset:** Vite *(auto-detected)*
   - **Root Directory:** `.` *(repository root)*
   - **Build Command:** *(use the checked-in root `vercel.json` command)*
   - **Output Directory:** `apps/portal/dist`
4. Set **Production Branch** to `main`

### 5.2 Set environment variables in Vercel

In the project → **Settings → Environment Variables**, add:

| Variable | Example value | Notes |
|----------|--------------|-------|
| `VITE_SUPABASE_URL` | `https://<ref>.supabase.co` | Required |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | `eyJhbG...` | Supabase anon key |
| `VITE_SUPABASE_PROJECT_ID` | `abcdefghijk` | Project ref slug |
| `VITE_API_URL` | `https://brightpath-backend-delta.vercel.app/api/v1` | Backend base URL |
| `VITE_BACKEND_URL` | `https://brightpath-backend-delta.vercel.app` | For health check hook |
| `VITE_SENTRY_DSN` | `***REMOVED***` | Optional but recommended |
| `VITE_ENV` | `production` | Sentry environment tag |
| `VITE_APP_VERSION` | `1.0.0` | Shown in Sentry releases |
| `VITE_ENABLE_PWA` | `true` | Enables service worker |
| `VITE_STORAGE_ENCRYPTION_KEY` | *(random 32+ character value)* | Required by the current storage-obfuscation compatibility layer; this value is public in the bundle and provides no confidentiality against XSS or bundle readers |
| `VITE_RECAPTCHA_SITE_KEY` | `6L...` | Optional anti-bot on forms |

**Generate VITE_STORAGE_ENCRYPTION_KEY:**
```bash
openssl rand -base64 32
```

> **Never use a `VITE_` variable for payment credentials.** Vite compiles every
> such value into the public browser bundle. M-Pesa, MTN, Airtel, Stripe secret,
> and webhook credentials belong only in the backend or approved edge-function
> environment. A browser may receive only explicitly publishable provider keys.

### 5.3 Assign the custom domain

Vercel → your project → **Settings → Domains**:

```
Add: bright-path-ten.vercel.app
```

Vercel provisions TLS automatically.

### 5.4 Verify the portal is live

Open `https://bright-path-ten.vercel.app` in a browser. Check:
- The login page loads
- The browser console shows no `VITE_` missing-variable errors
- The service worker registers (DevTools → Application → Service Workers)

---

## 6. Deploy the Marketing Site (Vercel)

The Next.js marketing site lives in `apps/marketing/`. The
`apps/marketing/vercel.json` configures security headers.

### 6.1 Create a second Vercel project

> Marketing and portal must be **separate Vercel projects** because they use
> different frameworks and serve different domains.

1. **vercel.com → Add New → Project**
2. Import the same GitHub repository
3. Configure:
   - **Framework Preset:** Next.js *(auto-detected)*
   - **Root Directory:** `apps/marketing`
   - **Build Command:** *(leave default: `next build`)*
   - **Output Directory:** *(leave default: `.next`)*
4. Set **Production Branch** to `main`

### 6.2 Environment variables

The marketing site currently has no required env vars beyond what Next.js
provides. Add any analytics or CMS keys here as the site grows:

| Variable | Example value | Notes |
|----------|--------------|-------|
| `NEXT_PUBLIC_API_URL` | `https://brightpath-backend-delta.vercel.app` | Optional backend origin (or the same URL ending in `/api/v1`); marketing normalizes it to one `/api/v1` prefix and uses its validated origin in CSP |
| `NEXT_PUBLIC_SENTRY_DSN` | `***REMOVED***` | Optional error tracking |

### 6.3 Assign the custom domain

Vercel → marketing project → **Settings → Domains**:

```
Add: marketing-plum-sigma.vercel.app
Add: www.marketing-plum-sigma.vercel.app
```

### 6.4 Verify the marketing site

Open `https://marketing-plum-sigma.vercel.app`. Confirm:
- Home page renders correctly with SSR content
- No broken links to `bright-path-ten.vercel.app` login

---

## 7. Flutter App Distribution (Android + iOS)

### 7.1 Google Play (Android — recommended)

1. Build a signed release AAB from `apps/flutter/`:
   ```bash
   cd apps/flutter
   flutter build appbundle --release
   ```
2. Upload to **Google Play Console → Release → Production**
3. Update env vars on the backend (Vercel) to reflect the new version:
   ```
   APP_VERSION_ANDROID_CURRENT=1.x.x
   APP_VERSION_ANDROID_MINIMUM=1.0.0   # bump only when dropping old version support
   ```

### 7.2 Direct APK distribution (interim, pre-Play Store)

```bash
cd apps/flutter
flutter build apk --release
# Output: build/app/outputs/flutter-apk/app-release.apk
```

Host the APK on Supabase Storage or a CDN. Update `APP_STORE_URL_ANDROID` in
the backend (Vercel) env to point to the direct download URL.

### 7.3 Apple App Store (iOS)

> Requires a macOS machine with Xcode installed.

1. Open the iOS project in Xcode:
   ```bash
   cd apps/flutter
   flutter build ios --release
   open ios/Runner.xcworkspace
   ```
2. In Xcode:
   - Set the **Bundle Identifier** to `school.brightpath.app`
   - Set the **Team** to your Apple Developer account
   - Archive: **Product → Archive**
3. Upload the archive to App Store Connect via **Distribute App → App Store Connect**
4. In **App Store Connect**, create a new version, fill in metadata, and submit for review
5. Update env vars on the backend (Vercel) after approval:
   ```
   APP_VERSION_IOS_CURRENT=1.x.x
   APP_VERSION_IOS_MINIMUM=1.0.0
   APP_STORE_URL_IOS=https://apps.apple.com/app/brightpath/id0000000000
   ```

---

## 8. Post-Deployment Verification Checklist

Run through this checklist after every production deploy.

### 8.1 Backend API

```bash
# Health check
curl https://brightpath-backend-delta.vercel.app/api/v1/health
# Expected: {"status":"ok","timestamp":"..."}

# Exact artifact + dependency readiness (run from the approved checkout)
node scripts/verify-vercel-deployment.mjs \
  --expected-sha "$(git rev-parse HEAD)"
# Expected: verified, provider=vercel, exact approved/observed SHA match

# CORS — confirm the portal origin is allowed
curl -H "Origin: https://bright-path-ten.vercel.app" \
     -H "Access-Control-Request-Method: GET" \
     -X OPTIONS \
     https://brightpath-backend-delta.vercel.app/api/v1/health -v 2>&1 | grep -i "access-control"
# Expected: access-control-allow-origin: https://bright-path-ten.vercel.app

# Security headers
curl -I https://brightpath-backend-delta.vercel.app/api/v1/health | grep -iE "x-frame|hsts|x-content"
# Expected: X-Frame-Options: DENY, Strict-Transport-Security, X-Content-Type-Options

# Swagger is intentionally disabled in production unless explicitly enabled.
curl -o /dev/null -s -w "%{http_code}" https://brightpath-backend-delta.vercel.app/api/v1/docs
# Expected: 404
```

### 8.2 Web Portal

```bash
# SPA loads
curl -o /dev/null -s -w "%{http_code}" https://bright-path-ten.vercel.app
# Expected: 200

# SPA rewrite works (deep link)
curl -o /dev/null -s -w "%{http_code}" https://bright-path-ten.vercel.app/dashboard
# Expected: 200 (served index.html, not 404)

# Security headers
curl -I https://bright-path-ten.vercel.app | grep -iE "x-frame|hsts|csp"
```

### 8.3 Marketing Site

```bash
curl -o /dev/null -s -w "%{http_code}" https://marketing-plum-sigma.vercel.app
# Expected: 200

# www redirect
curl -o /dev/null -s -w "%{http_code}" -L https://www.marketing-plum-sigma.vercel.app
# Expected: 200
```

### 8.4 End-to-end smoke tests

- [ ] Register a new school (complete onboarding flow)
- [ ] Log in as admin, create one student record
- [ ] Log in as teacher, mark attendance
- [ ] Verify a Supabase auth token is accepted by the backend (`Authorization: Bearer <token>`)
- [ ] Trigger a password-reset email and confirm delivery
- [ ] Open the PWA in Chrome mobile → install prompt appears

---

## 9. Monitoring Setup

### 9.1 Vercel built-in monitoring

- **Logs:** Vercel → backend project → **Logs** tab (live tail + search of
  serverless function invocations)
- **Metrics:** Function invocations, error rate, and duration graphs in the
  project **Observability** tab
- **Health checks:** Use external monitoring (Section 9.3) against
  `/api/v1/health` — Vercel does not poll a health path itself

### 9.2 Sentry (error tracking)

**Frontend (wired in `apps/portal/src/lib/monitoring/sentry.ts`, gated by
INV-SEC-032):** the browser starts Sentry only when the recorded telemetry
decision (`apps/portal/src/lib/telemetry/telemetry-decision.ts`, packet
`docs/product/owner-decisions/LB-26-TELEMETRY.md`) permits it **and** the build
sets `VITE_TELEMETRY_SENTRY_ENABLED=true`. A DSN alone starts nothing.
1. Create a Sentry project (React platform)
2. Copy the DSN
3. Set `VITE_SENTRY_DSN=***REMOVED***` in Vercel env vars
4. Set `VITE_TELEMETRY_SENTRY_ENABLED=true` only once the decision permits it
5. Set `VITE_APP_VERSION` to match the current release tag

**Backend:** `@sentry/node` and `SentryService` are already wired in both the
serverless and local entry points. Add `SENTRY_DSN` to the backend Vercel
environment and verify a non-sensitive test event in staging before promotion.

### 9.3 UptimeRobot / Better Uptime (external ping)

Add monitors for:

| URL | Check interval | Alert |
|-----|---------------|-------|
| `https://brightpath-backend-delta.vercel.app/api/v1/health` | 1 min | Email + Slack |
| `https://bright-path-ten.vercel.app` | 5 min | Email |
| `https://marketing-plum-sigma.vercel.app` | 5 min | Email |

### 9.4 Log aggregation (optional, Vercel)

Vercel supports log drains to Datadog, Logtail, and other providers.
Configure in the team **Settings → Log Drains** (Pro plan).

---

## 10. Rollback Procedure

### Backend (Vercel)

1. Go to Vercel → backend project → **Deployments**
2. Find the last known-good deployment
3. Click the **...** menu → **Promote to Production**
4. Verify that the production alias resolves to that exact deployment and run
   the Section 8 health and smoke checks.
5. Inspect the project's active cron jobs and reconcile them with the intended
   rollback state. Vercel does **not** update active cron jobs during Instant
   Rollback, so a code rollback alone is incomplete when schedules changed.

Vercel swaps the production alias to the previous build without a new git push.
Alias rollback is near-instant; cron reconciliation and post-rollback evidence
remain mandatory. See Vercel's
[cron rollback behavior](https://vercel.com/docs/cron-jobs/manage-cron-jobs#rollbacks-with-cron-jobs).

### Frontend / Marketing (Vercel)

1. Go to Vercel → your project → **Deployments**
2. Find the last known-good deployment
3. Click the **...** menu → **Promote to Production**

Zero-downtime rollback — Vercel swaps the CDN edge instantly.

### Database

Database rollbacks require a Supabase point-in-time restore (Pro plan) or
a manual migration reversal. Never roll back the database without
coordinating with a backend rollback to an earlier schema-compatible version.

---

## 11. Secrets Rotation

Rotate these secrets periodically or immediately if a breach is suspected.

| Secret | How to rotate | Impact |
|--------|--------------|--------|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase Dashboard → API → regenerate | All backend service calls fail until the Vercel env is updated |
| `SUPABASE_JWT_SECRET` | Supabase Dashboard → API → regenerate | All active user sessions are invalidated (forced re-login) |
| `ENCRYPTION_KEY` | Generate new key; decrypt + re-encrypt all rows in `integration_credentials` table before switching | Do NOT change without data migration |
| `SMTP_PASS` | SMTP provider dashboard | No active session impact |
| `AFRICASTALKING_API_KEY` | Africa's Talking console | SMS delivery stops until updated |

After rotating any secret:
1. Update the value in Vercel
2. Trigger a manual redeploy (or wait for auto-deploy if a push is pending)
3. Run the post-deployment verification checklist (Section 8)

---

## Appendix A. Environment Variable Checklist (All Surfaces)

Use this checklist when setting up a new environment (staging, production).

### A.1 Backend (Vercel)

| Variable | Required | Where to get it |
|----------|----------|----------------|
| `NODE_ENV` | Yes | Set to `production` |
| `PORT` | No | Local long-lived server only; the Vercel adapter does not listen on a port |
| `DATABASE_URL` | Yes | Supabase → Settings → Database → Connection string |
| `SUPABASE_URL` | Yes | Supabase → Settings → API → URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase → Settings → API → service_role key |
| `SUPABASE_JWT_SECRET` | No | Supabase → Settings → API → JWT Secret. Optional: enables legacy HS256 only; ES256/RS256 tokens verify via the `SUPABASE_URL` JWKS. Absent, `EVENT_FEED_CURSOR_SECRET` is required |
| `EVENT_FEED_CURSOR_SECRET` | Only if `SUPABASE_JWT_SECRET` is unset | Random secret (`openssl rand -hex 32`) for event-feed cursor encryption; the JWT secret takes precedence when both are set |
| `FRONTEND_URL` | Yes | `https://bright-path-ten.vercel.app` |
| `ENCRYPTION_KEY` | Yes | `openssl rand -hex 16` |
| `MEILISEARCH_HOST` | No | Meilisearch Cloud → Instance URL |
| `MEILISEARCH_API_KEY` | No | Meilisearch Cloud → API Key |
| `SMTP_HOST` | No | SMTP provider |
| `SMTP_PORT` | No | `587` |
| `SMTP_USER` | No | SMTP provider |
| `SMTP_PASS` | No | SMTP provider |
| `EMAIL_FROM` | No | `onboarding@resend.dev` |
| `AFRICASTALKING_API_KEY` | No | Africa's Talking console |
| `AFRICASTALKING_USERNAME` | No | Africa's Talking console |
| `SWAGGER_EXPORT` | No | Never set on Vercel. Use `true` only through the local non-serving `npm run swagger:export` entry to regenerate `openapi.json`; it cannot enable deployed docs. |
| `APP_VERSION_ANDROID_CURRENT` | No | Current Play Store version |
| `APP_VERSION_ANDROID_MINIMUM` | No | Minimum supported version |
| `APP_VERSION_IOS_CURRENT` | No | Current App Store version |
| `APP_VERSION_IOS_MINIMUM` | No | Minimum supported version |

### A.2 Web Portal (Vercel)

| Variable | Required | Where to get it |
|----------|----------|----------------|
| `VITE_SUPABASE_URL` | Yes | Supabase → Settings → API → URL |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes | Supabase → Settings → API → anon key |
| `VITE_SUPABASE_PROJECT_ID` | Yes | Supabase project ref slug |
| `VITE_API_URL` | Yes | `https://brightpath-backend-delta.vercel.app/api/v1` |
| `VITE_BACKEND_URL` | Yes | `https://brightpath-backend-delta.vercel.app` |
| `VITE_ENV` | Yes | `production` |
| `VITE_ENABLE_PWA` | Yes | `true` |
| `VITE_STORAGE_ENCRYPTION_KEY` | Yes | Random 32+ character public bundle value for compatibility obfuscation only; never treat it as a secret |
| `VITE_SENTRY_DSN` | No | Sentry → Project → DSN |
| `VITE_APP_VERSION` | No | Current release tag |
| `VITE_RECAPTCHA_SITE_KEY` | No | Google reCAPTCHA console |

### A.3 Marketing Site (Vercel)

| Variable | Required | Where to get it |
|----------|----------|----------------|
| `NEXT_PUBLIC_API_URL` | No | Backend origin, for example `https://brightpath-backend-delta.vercel.app`; `/api/v1` is also accepted and is never duplicated |
| `NEXT_PUBLIC_SENTRY_DSN` | No | Sentry → Project → DSN |

### A.4 Flutter Native Apps (build-time configuration)

Flutter env is configured via `apps/flutter/.env` or `--dart-define` flags at
build time, not runtime env vars. Key values:

| Define | Required | Example |
|--------|----------|---------|
| `API_BASE_URL` | Yes | `https://brightpath-backend-delta.vercel.app/api/v1` |
| `SUPABASE_URL` | Yes | `https://<ref>.supabase.co` |
| `SUPABASE_ANON_KEY` | Yes | Supabase anon key |
| `SENTRY_DSN` | No | Sentry Flutter project DSN |
| `ENVIRONMENT` | Yes | `production` |
