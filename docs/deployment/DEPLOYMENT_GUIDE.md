# BrightPath — Production Deployment Guide

> Ordered bring-up is superseded by [HOSTED_RUNBOOK.md](HOSTED_RUNBOOK.md).
> Use that single sequence from an empty project to the first-school smoke.
> The sections below are retained configuration/hosting references and historical
> procedures, not an alternative executable deployment order or readiness claim.

> Last updated: 2026-12-08 (portal routing; other readiness gaps remain)
> Configuration census and cron readiness updated: 2026-12-08 (audit A1).
> Other deployment sections retain their own evidence; this is not a release approval.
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

In Vercel → backend project → **Settings → Environment Variables**, select the
Production environment. Use Appendix A.1 as the settings table and
`backend/.env.production.example` as the names-only placeholder inventory. Set
the mandatory inputs, then only the conditional inputs authorized for the
approved release profile. Do not bulk-import the example: test/staging/provider
metadata slots are documented for completeness, not instructions to enable them.

All secret variables must be set manually — Vercel will not pull them from the
repo.

Minimum application boot validation includes `DATABASE_URL`, `SUPABASE_URL`,
`SUPABASE_SERVICE_ROLE_KEY`, `ENCRYPTION_KEY`, `EVENT_FEED_CURSOR_SECRET` and
`FRONTEND_URL`. Set `NODE_ENV=production`. This is NOT the full production
readiness set: scheduled work additionally requires `CRON_SECRET`; BFF keys,
lifetimes, auth budgets, signed release-authority installation, approved
providers and native version policy are conditional prerequisites, listed in
Appendix A.1. `EVENT_FEED_CURSOR_SECRET` is always independent and required;
`SUPABASE_JWT_SECRET` is not its fallback. Production uses JWKS enforcement.

### 4.2.1 Local census and cron proof (no accounts, network or secrets)

From the repository root, with the prepared workspace dependencies installed:

```bash
node --test scripts/check-production-env-census.test.mjs
node scripts/check-production-env-census.mjs
cd backend
export NODE_PATH="$PWD/../node_modules/.pnpm/tslib@2.8.1/node_modules"
npx jest --runTestsByPath src/common/deployment-cron-readiness.spec.ts src/common/deployment-cron-routes.spec.ts --maxWorkers=2
cd ..
```

Expected: all census tests pass, the census prints `PASS: production env census`
with the measured non-test source/name counts, and both Jest suites pass. The
census reads source, the public example and the backend table only. It checks
optional names too so a newly required variable cannot escape through an
unreviewed required-name list. It expands finite app-version and email-purpose
families from their source enums; per-key BFF names use the documented id rule.
It never loads dotenv, prints values or contacts a provider. The HTTP tests use
localhost, disposable credentials and replaced business work, not real jobs.

If the census fails, add the exact reported name to BOTH inventories, classify
its required/conditional/local scope and document the consuming policy. Do not
delete the read, loosen a floor or copy any live value. If an HTTP test fails,
stop promotion: restore authentication/readiness before retrying these commands.
These checks run in local gate [75]; the canonical backend suite also collects
the HTTP specs. The full suites are run by the integration orchestrator.

### 4.2.2 Deployment-day cron configuration and check

This step needs the owner's future Vercel project and approved backend origin;
it is not part of the account-free local proof above.

1. The owner creates an independent high-entropy cron credential in the approved
   secret manager and pastes it into the backend project's Production
   `CRON_SECRET` Sensitive variable. Do not place its value in shell arguments,
   source, logs, screenshots or client/public-prefixed variables. Apply it to
   the next governed deployment of the exact approved artifact; do not deploy
   from an unreviewed branch. Vercel attaches the matching Bearer header to its
   scheduled invocations.
2. After that deployment, enter the non-secret origin and run this read-only
   probe from the approved checkout:

   ```bash
   BACKEND_ORIGIN='https://REPLACE_WITH_APPROVED_BACKEND_HOST'
   curl --silent --show-error --output - --write-out '\nHTTP %{http_code}\n' "$BACKEND_ORIGIN/api/v1/health/detailed"
   ```

   The standard API envelope carries the health body under `data`:
   inspect `data.checks.cron` and `data.status`, not envelope `success`.
   Expected for cron configuration: `checks.cron.status` is `up`. Missing or
   blank configuration MUST yield HTTP 503 and `checks.cron` equal to
   `{"status":"down","finding":"CRON_SECRET_NOT_CONFIGURED"}`. Basic `/health`
   remains liveness only. Overall readiness is HTTP 200/`healthy` ONLY after
   every other check, including release authority, is up. Until an approved
   authority is installed, HTTP 503 is expected, never permission to launch. If
   cron is down, correct the Production variable on the backend project, apply
   through the governed deployment path and repeat this exact probe.

3. Use Vercel → backend project → Cron Jobs/Logs to check every path against the
   repository schedule. Print only paths locally with:

   ```bash
   node -e 'for (const job of require("./backend/vercel.json").crons) console.log(job.path)'
   ```

   Observe the next scheduled invocation for each path and check the recorded
   status/outcome. No 401 is acceptable; 404/profile denial or 503 is also NOT
   completed business work. Missing invocation: inspect the active schedule and
   plan; 401: reconcile project/environment/credential and governed deployment;
   other refusal/failure: resolve the named authority/dependency before launch.
   Do not manually replay mutating jobs just to prove a key. Record timestamp,
   path, invocation id and outcome only, never the bearer. Instant rollback does
   not restore cron schedules (section 10).

### 4.2.3 Backend provider limiter attribution (SEC-087)

Self-host: keep SUPABASE_URL equal to the public issuer and install
SUPABASE_INTERNAL_URL=http://api-gw:8000 on the private compose network. All BFF
password/refresh, recovery/setup/invitation/step-up and online native logout
exchanges use that transport. The existing AUTH_CEREMONY_HASH_KEY is the
server-only derivation key: generate at least 32 random bytes in base64url at
installation, as already named in deploy/selfhost/.env.example. Do not reuse a
JWT signing key, session handle key or session encryption key. Provider limiter
keys are domain-separated HMAC-SHA-256 values; they disclose no mailbox and do
not group a school by its shared address. Missing private attribution/key fails
closed. Preserve the public proxy's overwrite of X-BP-Client-IP. Never expose
the internal gateway or copy this header from a browser request.

Managed provider (deployment-only, not changed by this worker): omit
SUPABASE_INTERNAL_URL. The same transport uses SUPABASE_URL directly and does
not send the self-host-only limiter header. Current documentation checked for
this change:

- https://supabase.com/docs/guides/auth/rate-limits
- https://supabase.com/docs/guides/auth/rate-limits/change

The documented trusted-server attribution is Sb-Forwarded-For containing the
end-user IP, requiring a secret API key and explicit enablement for new
projects. Legacy anon/service_role keys do not support it. It is not an
account-key facility and would still group a school NAT, so BrightPath does not
enable it or invent a per-account hosted header. Operators can change the
documented rate_limit_token_refresh, rate_limit_verify, rate_limit_otp and
rate_limit_email_sent settings under Authentication > Rate Limits or the
Management API; retain read-back receipts for the exact project's effective
configuration. No management credential or live setting is touched here.

Retain the approved ceilings in docs/ops/PROVIDER_AUTH_SETTINGS.md. Before
hosted release, the owner must resolve shared-egress capacity under those
ceilings or approve a separately reviewed provider-capacity change. Merely
raising refill does not establish burst safety: documentation states a usual
30-request bucket capacity and non-customizable MFA limits. A 300/minute failed
password ceiling alone represents 1500 requests per five minutes, before
successful sign-ins and refresh demand. No numeric hosted increase is installed
or authorized by this patch, and NestJS budgets remain unchanged. Hosted
shared-egress denial therefore remains an explicit release risk until measured
cohort sign-in/refresh and adversarial proof plus owner acceptance exist.

Local regression: gate [98] runs the transport/composition tests and
deploy/selfhost/tests/provider-account-limiter.test.mjs. The latter creates its
own bp-job-* compose project, loopback ports and volume using the stack's pinned
images/limits, executes the old exchange from 6ce6f5b2da and the new exchange,
and removes its own containers/volumes. This is not a hosted or staging release
receipt. Rollback must not restore a shared backend limiter key; contain by
keeping affected journeys disabled while repairing transport.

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

# Owner-run hosted verification only; never run this from an agent.
BP_ALLOW_HOSTED_PROJECT=owner node scripts/verify-vercel-deployment.mjs \
  --expected-sha "$(git rev-parse HEAD)" \
  --provenance provenance.json \
  --served-artifact <served-artifact-dir-or-sha256>
# Expected: status=verified, observed_sha equals the approved SHA, and the
# served artifact digest equals the provenance record's digest (FR-014)
```

The basic health response proves liveness only. While no profile is approved,
`GET /api/v1/health/detailed` MUST return `503` with `releaseAuthority: down`;
neither a successful deploy nor basic liveness is release readiness.
Missing production cron credentials independently report `checks.cron: down`
and HTTP 503; a healthy database/cache cannot conceal stopped scheduled work.

---

### 4.5 Scheduled-job transport and admission

Authentication repair does not activate any release profile. There is no
approved production profile; the global release boundary still denies jobs.
Do not remove that boundary to make a scheduler check green.

| Deployment shape | Scheduler and transport | Credential read by the backend |
| --- | --- | --- |
| Vercel | `backend/vercel.json` declares GET cron requests under `/api/v1/internal/jobs` and `/api/v1/internal/cron`. Configure `CRON_SECRET` in the backend project; Vercel's cron request sends `Authorization: Bearer <CRON_SECRET>`. | `CronSecretGuard` reads that exact Authorization value, compares in constant time and creates no user principal. It is not a login JWT or a browser session. |
| Self-host | `deploy/selfhost/crontab.example` is host cron with per-job `flock`; its optional short-lived Docker command runs `node dist/cli/run-cron.js <job>`. The checked-in Compose file has no scheduler service/container. | CLI transport has no HTTP header: the local process invokes the registry handler. `runCronCli` independently refuses restricted runtimes before creating an application context. An independently approved HTTP scheduler must instead send the same cron bearer as Vercel. |

`backend/src/cli/cron-jobs.ts` maps the ten Vercel schedules to the same
handlers, and `deploy/selfhost/crontab.example` now schedules all ten with the
cadences from `backend/vercel.json`; the retired `file-purge` job is gone.
Reconcile the host schedule against the exact approved artifact before
activation; do not install the example unchanged. No live scheduler was
exercised here.

The metadata-derived HTTP regression is
`backend/src/common/guards/machine-routes.http.spec.ts` (gate `[28]`). It boots
the actual AppModule global guards and configureApp middleware, substitutes
only local effect/credential fixtures, admits correct machine credentials on
enabled routes and preserves independent disabled-route refusals. Operator
staging checks must bind the artifact and approved profile, verify the handler's
bounded result and next scheduled run, and alert on missing execution as well
as HTTP failures. A 401 `AUTH.MACHINE.REFUSED` alone deliberately cannot say
whether the credential or operation admission failed. Use the server-generated
correlation id in redacted `machine_request_refused` logs; never log credentials.
Rollback requires restoring both the approved artifact and its schedule, not
weakening authentication or release admission.

Remaining low-impact oracles (ME-R1b-04/05): unknown paths still use the existing
router not-found contract and may include a path outside release containment
(`backend/src/release-catalogue/adr007-unregistered-route.helper.ts:47`,
`backend/src/common/filters/http-exception.filter.ts` normal non-machine branch).
Malformed payment operation labels still meet the DTO parameter validator
(`backend/src/finance-collection/provider/provider-callback.controller.ts:64`)
instead of its contract's constant ACK. These are not widened into a path-based
machine exemption. Classified machine intake errors omit paths and hide
disabled-operation detail. Verified-event conflicts, 429 rate-limit responses
and retryable internal failures retain their recovery contracts.

## 5. Deploy the Web Portal (Vercel)

The source is `apps/portal`, but the Vercel project root is the repository root.
Root `vercel.json` is a template: `/api/(.*)` forwards to
`${BACKEND_ORIGIN}/api/$1` BEFORE the SPA fallback. Keep `/api`: NestJS serves
`/api/v1`, not `/v1`. Root headers remain the single authoritative policy and
match `apps/portal/cloudflare/_headers` (INV-SEC-048).

JSON rewrites cannot interpolate environment variables. Generate effective JSON
BEFORE invoking Vercel, not in its build command (too late). The typed Vercel
configuration package is not installed; this offline path installs nothing.
Never submit either checked-in JSON template directly to Vercel.

### 5.1 Create the Vercel project

1. **vercel.com → Add New → Project**
2. Import your GitHub repository
3. Configure:
   - **Framework Preset:** Other *(configuration sets `framework: null`)*
   - **Root Directory:** `.` *(repository root)*
   - **Build Command:** *(use the generated configuration command, including the typecheck ratchet)*
   - **Output Directory:** `apps/portal/dist`
4. Set **Production Branch** to `main`
5. Disable automatic Git deployments for this portal project. Use the generated
   configuration CLI procedure below until a reviewed pre-deployment wrapper
   invokes it. Git builds do not substitute the template token.

Do not repoint the root to `apps/portal`: its fallback template mirrors routing
but intentionally defines no headers (FR-010). The generator uses the root file.

### 5.2 Set environment variables in Vercel

In the project → **Settings → Environment Variables**, add:

| Variable | Example value | Notes |
|----------|--------------|-------|
| `BACKEND_ORIGIN` | Deployment-day value: approved backend HTTPS origin, no `/api` suffix | Required non-secret generator input, never a browser variable. Record in portal settings and export in the invoking shell; a dashboard setting alone does not reach a local generator. |
| `VITE_ENV` | `production` | Environment tag |
| `VITE_APP_VERSION` | `1.0.0` | Release label |
| `VITE_ENABLE_PWA` | `false` | Current online-only portal ships no service worker |
| `VITE_RECAPTCHA_SITE_PUBLIC_KEY` | `6L...` | Optional anti-bot on forms |

Browser calls are always relative `/api/v1`. Do not configure a public backend
URL or provider-auth variables for the BFF portal. Configure the backend's exact
allowed portal Origin/CSRF settings; CORS does not replace same-origin routing.

Deployment-day commands, from the approved repository checkout, ONLY after the
owner provisions and approves the target:

```bash
# Set BACKEND_ORIGIN to the approved, non-secret backend HTTPS origin first.
set -euo pipefail
: "${BACKEND_ORIGIN:?Set the approved deployment-day backend origin first}"
export BACKEND_ORIGIN
export PORTAL_CONFIG="$PWD/apps/portal/.vercel/portal.generated.json"
node scripts/generate-portal-vercel-config.mjs --output "$PORTAL_CONFIG"
node --test --test-concurrency=2 scripts/portal-vercel-routing.test.mjs
# Only after those checks and the normal release approvals:
vercel deploy --local-config "$PORTAL_CONFIG" --prod
```

Expected generator output: `PASS: generated portal Vercel configuration; API rewrite precedes SPA fallback.`
Tests must have zero failures and exit 0. Unset/invalid origins make generation
exit 1 without echoing the input; correct the origin and regenerate. If a test
fails, stop deployment and repair routing/header parity, never the generated
file or the gate. Origin changes require regeneration and a new deployment.
Retain the previous known-good generated configuration with deployment evidence
for rollback; never revert to browser tokens or cross-origin routing.

No-account rehearsal: [PORTAL_SAME_ORIGIN_PROOF.md](PORTAL_SAME_ORIGIN_PROOF.md).

The portal reads no storage "encryption" key (gate [75]): a `VITE_` value is
compiled into the public bundle and protects nothing. If an older project still
defines `VITE_STORAGE_ENCRYPTION_KEY`, the build ignores it; remove it.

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

Set `PORTAL_ORIGIN` to the approved HTTPS portal origin, then run:

```bash
set -o pipefail
: "${PORTAL_ORIGIN:?Set the approved portal origin first}"
curl --fail --silent --show-error "$PORTAL_ORIGIN/api/v1/health" |
  node -e 'let s="";process.stdin.on("data",c=>s+=c);process.stdin.on("end",()=>{JSON.parse(s);console.log("PASS: same-origin API returns JSON, not the SPA")})'
curl --fail --silent --show-error --output /dev/null "$PORTAL_ORIGIN/portal/settings"
```

Expected: the PASS line and both commands exit 0. HTML at the API path, redirects
to the backend origin, or a failed request blocks promotion. Inspect generated
routing and backend health; do not bypass the BFF with a browser URL setting.
This proves liveness/routing, not release-authority readiness. In a browser:
- The login page loads
- The browser console shows no `VITE_` missing-variable errors
- Login, refresh and logout call the portal origin's `/api/v1` endpoints
- The opaque session cookie is HttpOnly, Secure, Path=/, without Domain;
  unsafe calls carry session-bound CSRF. Record flags only, never cookie values.
  No provider access/refresh token is delivered to browser JavaScript.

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
# Owner-run hosted verification only; never run this from an agent.
BP_ALLOW_HOSTED_PROJECT=owner node scripts/verify-vercel-deployment.mjs \
  --expected-sha "$(git rev-parse HEAD)" \
  --provenance provenance.json \
  --served-artifact <served-artifact-dir-or-sha256>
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
- [ ] Verify portal BFF login, refresh and logout through same-origin `/api/v1`, with no browser bearer/provider token; verify native Bearer separately only if enabled by the release profile
- [ ] Trigger a password-reset email and confirm delivery
- [ ] Open the online-only portal in Chrome mobile; no service-worker/offline install promise is made

---

## 9. Monitoring Setup

### 9.1 Vercel built-in monitoring

- **Logs:** Vercel → backend project → **Logs** tab (live tail + search of
  serverless function invocations)
- **Metrics:** Function invocations, error rate, and duration graphs in the
  project **Observability** tab
- **Health checks:** Use external monitoring (Section 9.3) against
  `/api/v1/health/detailed` for readiness and `/api/v1/health` for liveness —
  Vercel does not poll a health path itself

### 9.2 Sentry (error tracking)

**Frontend:** no browser Sentry. The portal initialises no Sentry, PostHog or web-vitals
SDK (LB-26, INV-SEC-054); browser errors go to `POST /logs/errors` and `error_logs`.

**Backend:** `@sentry/node` and `SentryService` are already wired in both the
serverless and local entry points. Add `SENTRY_DSN` to the backend Vercel
environment and verify a non-sensitive test event in staging before promotion.

### 9.3 UptimeRobot / Better Uptime (external ping)

Add monitors for:

| URL | Check interval | Alert |
|-----|---------------|-------|
| `https://brightpath-backend-delta.vercel.app/api/v1/health` | 1 min | Email + Slack |
| `https://REPLACE_WITH_APPROVED_BACKEND_HOST/api/v1/health/detailed` | 1 min | Approved on-call channel; any non-200 blocks readiness, inspect `checks.cron` and `checks.releaseAuthority` |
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

All names below are backend inputs, not a list to enable wholesale. A commented
`NAME=CHANGE_ME` slot is intentional for conditional/local inputs. Core required
values and conditional profile policy are different from provider metadata.
Never copy placeholder values or local/practice/staging switches to production.
The census requires every name in BOTH this table and the public example; it
never opens a runtime `.env` file or contacts a provider.

| Variable(s) | Required / scope | Source and deployment action |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NODE_ENV` | Yes | Set to `production`; no development-mode fallback is acceptable. |
| `DATABASE_URL` | Yes | Supabase transaction pooler URI; owner enters it as a backend Sensitive variable, never in a command log. |
| `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_URL` | Yes | Supabase project API URL and backend-only service credential; the service role bypasses RLS. |
| `ENCRYPTION_KEY` | Yes | Independent application HKDF root. Owner-generated high-entropy material; escrow under OPS-KEYS-001-CUSTODY. Never rotate without the approved versioned backfill/recovery procedure. |
| `EVENT_FEED_CURSOR_SECRET` | Yes | Dedicated cursor root, always required by `backend/src/app-env-validation.ts`. Never fall back to the provider JWT secret. |
| `CRON_SECRET` | Yes for readiness and scheduled work | Owner-generated high-entropy backend Sensitive variable. Vercel attaches it as a Bearer credential. Absent/blank: every cron refuses and detailed production health reports HTTP 503 with `CRON_SECRET_NOT_CONFIGURED`. See section 4.2.1. |
| `API_PUBLIC_URL`, `FRONTEND_URL` | Runtime origins | Use the approved HTTPS portal origin and backend origin respectively; confirm same-origin portal `/api` routing separately (ADR-005). No host/domain is selected by this table. |
| `AUTH_JWKS_VALIDATION`, `SUPABASE_JWT_SECRET` | Legacy only / enforce | Set the validation mode to `enforce` (also the default); production forbids `dual`. Omit the legacy shared secret on the JWKS-only path; it is never an application key root. See `backend/src/auth/jwks-validation-flag.helper.ts`. |
| `BFF_CEREMONIES_ENABLED`, `BFF_SESSION_LIST_ENABLED`, `BFF_WEB_SESSION_ENABLED` | Approved portal journey | Default-off containment switches, not release authority. Portal launch needs the approved BFF journey; leaving it off is not a working portal. The session switch controls registration of cookie guard/routes, not just validation. |
| `BFF_ENCRYPTION_KEY_V1`, `BFF_HANDLE_KEY_V1`, `BFF_SESSION_ACTIVE_KEY_ID`, `BFF_SESSION_KEYS`, `BFF_SUBJECT_REFERENCE_KEY` | When BFF enabled | Owner supplies 1–8 distinct key ids and two distinct 32-byte canonical unpadded base64url keys per id. Replace V1 by each uppercased listed id. Active id matches the list exactly. Subject-reference key is independent, canonical unpadded base64url, at least 32 bytes; absence refuses sign-in/refresh. Never paste key material into docs or shell arguments. |
| `BFF_ABSOLUTE_TIMEOUT_SECONDS`, `BFF_CEREMONY_CLAIM_ATTEMPTS`, `BFF_CEREMONY_ISSUE_LIMIT`, `BFF_CEREMONY_ISSUE_WINDOW_SECONDS`, `BFF_IDLE_TIMEOUT_SECONDS`, `BFF_INVITATION_EXPIRY_SECONDS`, `BFF_LOGIN_ATTEMPT_SECONDS`, `BFF_PORTAL_ORIGIN`, `BFF_PROVIDER_TIMEOUT_MS`, `BFF_RECOVERY_LINK_SECONDS`, `BFF_REFRESH_ATTEMPT_SECONDS`, `BFF_SETUP_LINK_SECONDS`, `BFF_VERIFICATION_LIMIT`, `BFF_VERIFICATION_WINDOW_SECONDS` | When corresponding BFF workflow enabled | Owner-approved origins, positive lifetimes/budgets (seconds except the provider timeout in ms). Session idle >=60 seconds, absolute <=90 days and >=idle; no guessed policy values. See `backend/src/auth/bff-config.helper.ts`, `backend/src/auth/web-ceremonies/ceremony-limits.config.ts`, and `features/feature-34-session-custody.md`. |
| `ADMIN_TEST_DATA_CLEANUP_ENABLED`, `AUTH_DEV_ROLE_ROUTE_ENABLED`, `BRIGHTPATH_RELEASE_PRACTICE_STACK`, `INVITATION_CAPTURE_ENABLED`, `INVITATION_CAPTURE_FILE`, `JEST_WORKER_ID`, `MAIL_SINK_ENABLED`, `SWAGGER_EXPORT` | Never enable on production | Local/test/export/practice controls only; leave unset on Vercel. A local SMTP sink or sandbox transport is not production email delivery. `SWAGGER_EXPORT`: Never set on Vercel. Use `true` only through the local non-serving `npm run swagger:export` entry to regenerate `openapi.json`; it cannot enable deployed docs. |
| `AUTH_HOOK_SECRET` | When provider auth hook enabled | Owner configures matching provider and NestJS hook credentials through secure stores; missing hook credential refuses the hook. Do not test by copying an actual secret into curl arguments. |
| `AUTH_BUDGET_ADDRESS_MEASUREMENT_ID`, `AUTH_CEREMONY_ADDRESS_LIMIT_PER_MINUTE`, `AUTH_CEREMONY_CLAIM_ATTEMPTS`, `AUTH_CEREMONY_GLOBAL_LIMIT`, `AUTH_CEREMONY_HASH_KEY`, `AUTH_CEREMONY_IDENTIFIER_LIMIT`, `AUTH_CEREMONY_IDENTIFIER_WINDOW_SECONDS`, `AUTH_CEREMONY_ISSUANCE_LIMIT`, `AUTH_CEREMONY_ISSUANCE_WINDOW_SECONDS`, `AUTH_CEREMONY_SOURCE_LIMIT`, `AUTH_CEREMONY_VERIFICATION_LIMIT`, `AUTH_CEREMONY_VERIFICATION_WINDOW_SECONDS`, `AUTH_LOGIN_ADDRESS_LIMIT_PER_MINUTE`, `AUTH_LOGIN_GLOBAL_LIMIT_PER_MINUTE`, `AUTH_LOGIN_IDENTIFIER_LIMIT`, `AUTH_LOGIN_IDENTIFIER_WINDOW_SECONDS`, `AUTH_PASSWORD_LOGIN_GLOBAL_LIMIT`, `AUTH_PASSWORD_LOGIN_GLOBAL_WINDOW_SECONDS`, `AUTH_PASSWORD_LOGIN_IDENTIFIER_LIMIT`, `AUTH_PASSWORD_LOGIN_IDENTIFIER_WINDOW_SECONDS`, `AUTH_PASSWORD_LOGIN_SOURCE_LIMIT`, `AUTH_PASSWORD_LOGIN_SOURCE_WINDOW_SECONDS`, `AUTH_RECOVERY_LINK_TTL_SECONDS`, `AUTH_SETUP_LINK_TTL_SECONDS` | Approved auth workflow policy | Owner supplies independent hash root, positive limits, windows and lifetimes (seconds or per-minute as named), bound to approved security profile and measured address budget. See `backend/src/auth-ceremonies/ceremony-lifetimes.config.ts` and `backend/src/auth-ceremonies/password-login-budget.helper.ts`; absent required policy refuses dependent work. |
| `MFA_BACKUP_CODE_HMAC_KEY`, `SECURITY_PROFILE_ID`, `SECURITY_PROFILE_VERSION`, `SUPPORT_ELEVATION_MAX_MINUTES` | Approved security workflow | Owner-approved profile identity/version, elevation lifetime and independent backup-code HMAC root. See `backend/src/common/session-custody/security-profile.helper.ts`, `backend/src/auth/security-principal-threat.helper.ts`, and `backend/src/security/mfa-backup-code-digest.helper.ts`. |
| `EMAIL_FROM`, `EMAIL_TRANSPORT`, `MAIL_FROM`, `RESEND_API_KEY` | Conditional mail transport | Resend account API credential and verified sender for admitted email consumers. These do not activate a release. In particular `EMAIL_TRANSPORT=resend` selects a sandbox-only adapter and is forbidden in release-restricted runtimes; leave that selector unset on production. SMTP sink is local-only. Verify the approved production email adapter before launch; configuration alone is not delivery proof. |
| `SYSTEM_EMAIL_APPROVED_ORIGINS`, `SYSTEM_EMAIL_ENABLED`, `SYSTEM_EMAIL_FINGERPRINT_KEY`, `SYSTEM_EMAIL_ISSUANCE_WINDOW_SECONDS`, `SYSTEM_EMAIL_MAX_ACCOUNT_SETUP_LINK`, `SYSTEM_EMAIL_MAX_ONBOARDING_VERIFICATION_CODE`, `SYSTEM_EMAIL_MAX_PASSWORD_RECOVERY_LINK`, `SYSTEM_EMAIL_MAX_PAYLOAD_BYTES`, `SYSTEM_EMAIL_MAX_SIGNUP_RESUME_LINK`, `SYSTEM_EMAIL_MAX_SIGNUP_VERIFICATION_CODE`, `SYSTEM_EMAIL_NAMESPACE`, `SYSTEM_EMAIL_PROVIDER_ACCOUNT`, `SYSTEM_EMAIL_SENDER`, `SYSTEM_EMAIL_TEMPLATE_VERSIONS` | When system email admitted | Owner-approved namespace, account, verified sender, HTTPS origin allowlist, template-version map, independent fingerprint key and positive window/payload/per-purpose ceilings. No defaults grant sending authority; missing policy denies initiation. See `backend/src/communication/email/system-email/system-email-config.helper.ts`. Production authority/provider admission remains a separate gate. |
| `SMTP_HOST`, `SMTP_PASS`, `SMTP_PORT`, `SMTP_USER` | Conditional legacy SMTP consumer | Provider host/port/user/password only for the approved consumer; these names do not make the local-only system-email sink production-safe. Never use port 25/plain transport as a production default. |
| `SENTRY_DSN` | Conditional backend monitoring | Backend-only Sentry DSN from the approved project. Absence disables that provider, not database liveness. Approval, minimisation/canary and delivery evidence remain mandatory; never use a browser public-prefix secret. |
| `BRIGHTPATH_OPERATOR_ROSTER_FILE` | Platform operator authority | Absolute runtime path of the owner-signed platform-operator roster (public signed record, no key). It verifies only against the installed boot policy; unset, missing, unreadable, expired or wrongly signed refuses every operator (feature 30 FR-092). |
| `BRIGHTPATH_PRODUCTION_ARTIFACT_MANIFEST_FILE`, `BRIGHTPATH_PRODUCTION_BOOT_POLICY_DIGEST`, `BRIGHTPATH_PRODUCTION_BOOT_POLICY_FILE`, `BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_DIGEST`, `BRIGHTPATH_PRODUCTION_BOOT_RECEIPT_FILE`, `BRIGHTPATH_PRODUCTION_BOOT_ROOT_KEY_ID`, `BRIGHTPATH_PRODUCTION_BOOT_ROOT_PUBLIC_KEY`, `BRIGHTPATH_PRODUCTION_BUILD_PROVENANCE_FILE` | Production authority installation | Public protected files/digests/root key identity and public verification key required by the production boot verifier. Paths must point at the exact bundled/readable protected artifacts; not private signing keys. See `backend/src/release-authority/production-boot-policy.loader.ts`. Hosted delivery rehearsal is a separate A3 deployment blocker; dummy paths do not activate authority. |
| `BP_ARTIFACT_TREE_HASH`, `BP_CATALOGUE_DIGEST`, `BP_RELEASE_ENVIRONMENT`, `BRIGHTPATH_RELEASE_ENVIRONMENT`, `BRIGHTPATH_RELEASE_SHA`, `BRIGHTPATH_SELF_HOSTED_INSTANCE_ID` | Target/build identity as applicable | Bind approved build/environment identity to the exact target. The self-hosted instance id is not a Vercel setting. See `backend/src/release-authority/production-boot-probe.helper.ts`; do not invent target evidence. |
| `RELEASE_BOOT_POLICY_FILE`, `RELEASE_BOOT_POLICY_SHA256`, `RELEASE_BUILD_ALLOWLIST_JSON`, `RELEASE_ENVIRONMENT_ID`, `RELEASE_PROFILE_MANIFEST_FILE` | Staging/build only, not a production bypass | Do not install staging-only authority settings on production. Build allowlist is an input to reviewed artifacts, not an environment grant of business authority. See production/staging boot loaders in `backend/src/release-authority/`. |
| `CLIENT_SUPPORT_POLICY_DIGEST`, `CLIENT_SUPPORT_POLICY_PATH`, `CLIENT_SUPPORT_POLICY_PUBLIC_KEY_PATH`, `CLIENT_SUPPORT_POLICY_SIGNATURE_PATH`, `RELEASE_ARTIFACT_MANIFEST_DIGEST`, `RELEASE_ARTIFACT_MANIFEST_PATH` | Approved signed artifact/policy | Owner-reviewed manifests, detached signatures, public keys and digests; paths must be bundled and readable. See `backend/src/platform/platform-release-readiness.helper.ts` and client-support policy loader. Never point at arbitrary downloaded/owner-private signing material. |
| `RELEASE_PREGATE_LIMIT`, `RELEASE_PREGATE_TTL_MS` | Release ingress budget | Approved positive request ceiling and TTL in ms; must cover the measured per-address login budget. See `backend/src/common/guards/login-address-ceiling.helper.ts`. |
| `BP_API_REPLAY_RETENTION_MS`, `BP_API_REPLAY_WINDOW_MS`, `TRANSCRIPT_RETENTION_MS`, `TRANSCRIPT_RETRIEVAL_TTL_MS` | When replay/transcript workflow enabled | Owner/counsel-approved positive integer milliseconds; replay retention must exceed replay window. Unset policy refuses dependent work. See `backend/src/common/api-replay/api-replay-window.config.ts` and `backend/src/grades/transcript-ttl-config.helper.ts`; no retention period is invented here. |
| `ENCRYPTION_LEGACY_PLAINTEXT_UNTIL`, `PURPOSE_KEY_LEGACY_DIGEST_UNTIL` | Only approved bounded migration window | Unset means closed. If authorized, supply the explicit ISO timestamp and expiry/closure proof; never create a permanent legacy fallback. |
| `BP_FLAG_IDENTITY_CONTEXT_SELECTION`, `BP_FLAG_IDENTITY_RELATIONSHIPS` | Approved identity journey | Feature presentation/admission input only (`on` where the consuming helper requires it); never grants resource authority. See identity context-selection and learner-relationship helpers. |
| `APP_STORE_URL_ANDROID`, `APP_STORE_URL_IOS`, `APP_STORE_URL_MACOS`, `APP_STORE_URL_UNKNOWN`, `APP_STORE_URL_WINDOWS`, `APP_VERSION_ANDROID_CURRENT`, `APP_VERSION_ANDROID_MINIMUM`, `APP_VERSION_IOS_CURRENT`, `APP_VERSION_IOS_MINIMUM`, `APP_VERSION_MACOS_CURRENT`, `APP_VERSION_MACOS_MINIMUM`, `APP_VERSION_UNKNOWN_CURRENT`, `APP_VERSION_UNKNOWN_MINIMUM`, `APP_VERSION_WINDOWS_CURRENT`, `APP_VERSION_WINDOWS_MINIMUM` | Native version-check contract | Android/iOS current and minimum strict MAJOR.MINOR.PATCH settings required in production for those checks; minimum <=current. Store URLs must be HTTPS; iOS needs a real numeric App Store listing. Other enumerated platform names are compatibility inputs, not authorization to ship desktop Flutter. See `backend/src/app-version/app-version.helpers.ts`. |
| `VERCEL`, `VERCEL_ENV`, `VERCEL_GIT_COMMIT_SHA`, `VERCEL_PREVIEW_SCOPE`, `VERCEL_PROJECT_ID` | Provider-populated metadata | Vercel supplies runtime/environment/project/preview scope and exact commit SHA. Do not manufacture production metadata or override it to bypass readiness. |
| `BACKEND_INSTANCES`, `PG_MAX_CONNECTIONS`, `PG_POOL_ACQUIRE_TIMEOUT_MS`, `PG_POOL_IDLE_TIMEOUT_MS`, `PG_POOL_MAX`, `PG_RESERVED_CONNECTIONS` | Pool capacity tuning | Versioned capacity/connection budget and bounded acquire/idle timeout configuration; review `backend/src/prisma/pool-config.helper.ts` against the selected Supabase plan and serverless concurrency. No new capacity promise is made here. |
| `JOB_DRAIN_BATCH`, `JOB_DRAIN_BUDGET_MS`, `JOB_DRAIN_MAX_WORK`, `WEBHOOK_DRAIN_BATCH`, `WEBHOOK_DRAIN_BUDGET_MS` | Optional bounded worker tuning | Batch/work/time limits (ms where named); defaults remain bounded. See job queue and webhook cron controllers/helpers. Configuring a worker does not admit its operation. |
| `AIRTEL_CLIENT_ID`, `AIRTEL_CLIENT_SECRET`, `AIRTEL_ENVIRONMENT`, `MPESA_CALLBACK_URL`, `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET`, `MPESA_ENVIRONMENT`, `MPESA_PASSKEY`, `MPESA_SHORTCODE`, `MPESA_WEBHOOK_SECRET`, `MTN_API_KEY`, `MTN_API_USER`, `MTN_COLLECTION_SUBSCRIPTION_KEY`, `MTN_ENVIRONMENT`, `MTN_SUBSCRIPTION_KEY`, `MTN_TARGET_ENVIRONMENT`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY` | Only approved complete provider set | Provider-bound credentials and matching environment/account/callback configuration; never enable a provider by filling placeholders. M-Pesa webhook secret must be >=32 characters and callback activation remains owner-controlled. See `backend/src/financial/` and `backend/src/subscriptions/`; payment-provider activation is not established by this task. |
| `AFRICASTALKING_API_KEY`, `AFRICASTALKING_SENDER_ID`, `AFRICASTALKING_USERNAME` | Only approved SMS scope | Provider API key, username and pre-registered sender id. Country/provider admission and delivery evidence required; absence must not be presented as delivered. |
| `ANTHROPIC_API_KEY`, `GEMINI_API_KEY` | Only approved AI scope | Provider credentials; leave unset until release scope, privacy and cost controls admit the relevant AI workflow. |
| `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_PROJECT_ID` | Only approved push scope | Project/service-account identity and private key through backend secret custody; native/provider delivery evidence is separate. |
| `MEILISEARCH_API_KEY`, `MEILISEARCH_HOST` | Only approved search scope | Search endpoint and service credential; absent configuration is not working search. Keep search disabled/degraded until provisioned and admitted. |
| `WEBAUTHN_ORIGIN`, `WEBAUTHN_RP_ID`, `WEBAUTHN_RP_NAME` | When passkeys admitted | Approved RP id/name and exact origin; owner supplies values that match the portal/provider ceremony, never copied historical domains. |
| `SUPABASE_INTERNAL_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SUPABASE_URL` | Legacy/local backend consumers only | Documented because backend source still reads these names; not instructions to put service credentials in a browser or enable a direct client data plane. Prefer canonical backend Supabase names; the internal URL is local-stack-specific. |
| `PORT`, `THROTTLE_LONG`, `THROTTLE_MEDIUM`, `THROTTLE_SHORT`, `TRUST_PROXY_HOPS` | Runtime topology/rate tuning | Port is local long-lived server only. Trust proxy hops and throttles require reviewed deployment topology/budgets; see backend app setup. Vercel adapter does not listen on PORT. |
| `THROTTLE_PRINCIPAL_AGGREGATE` | Optional runtime rate tuning | Defaults to 600 requests per 60 seconds per verified principal across routes; per-route tiers remain in force. Override only with reviewed topology/budget evidence. See `backend/src/common/guards/throttler-tiers.helper.ts`. |
| `INTEGRATIONS_OAUTH_REDIRECT_URI`, `MARKETING_URL`, `SCHOOL_NAME` | Optional approved consumer | Additional approved HTTPS origin, provider callback, or display label as consumed by CORS/integration/report configuration; no historical hostname or school is selected by this example. |
| `PAYROLL_APPROVAL_LIMIT_PER_HOUR`, `PAYROLL_APPROVED_PROFILE_REF`, `PAYROLL_DISCLOSURE_MIN_COHORT`, `PAYROLL_ENABLED`, `PAYROLL_EXPORT_ADMISSION_REF`, `PAYROLL_EXPORT_LIMIT_PER_HOUR`, `PAYROLL_INITIATION_LIMIT_PER_HOUR`, `PAYROLL_PROVIDER_ENVIRONMENT`, `PAYROLL_SANDBOX_EVIDENCE_KEY`, `PAYROLL_SEPARATION_OF_DUTIES` | Only approved payroll scope | Owner-approved payroll enablement, profile/export admission references, separation of duties, measured limits, cohort floor and sandbox evidence key. See `backend/src/staff/payroll/payroll-limits.ts` and payroll admission helpers; complete configuration never substitutes for release authority. |

Additional provider and operational names:

| Variable | Required / scope | Source and deployment action |
| ---------- | ------------------ | ------------------------------ |
| `SUPABASE_ANON_KEY` | Required when BFF enabled | Supabase project publishable/anon API key for the backend provider exchange; not a service-role credential. See `backend/src/auth/bff-web-session.runtime.ts`. |
| `BRIGHTPATH_ALLOW_BOOTSTRAP_HOST` | Operator CLI only | Exact-host acknowledgement for a separately authorized non-local bootstrap; never a hosted runtime bypass. See `backend/src/cli/bootstrap-platform-operator.ts`. |
| `npm_package_version` | Package-manager metadata | Optional local health version fallback. Vercel readiness still requires its exact commit SHA; do not manufacture it with a package label. |

### A.2 Web Portal (Vercel)

| Variable | Required | Where to get it |
|----------|----------|----------------|
| `BACKEND_ORIGIN` | Yes | Deployment-day approved backend HTTPS origin, no path; export before generating configuration (section 5.2) |
| `VITE_ENV` | Yes | `production` |
| `VITE_ENABLE_PWA` | Yes | `false` (online-only portal) |
| `VITE_APP_VERSION` | No | Current release tag |
| `VITE_RECAPTCHA_SITE_PUBLIC_KEY` | No | Google reCAPTCHA console |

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
