# BrightPath Cloud Infrastructure Setup

> **Current architecture.** The production API runs on Vercel, not Render.
> [`ADR-002`](architecture/ADR/ADR-002-BACKEND-HOSTING-VERCEL.md) is the hosting
> decision; [`DEPLOYMENT_GUIDE.md`](deployment/DEPLOYMENT_GUIDE.md) is the
> executable release procedure. This page is a concise provisioning inventory,
> not an authorization to deploy or alter production.

## Managed services

| Boundary | Provider | Repository configuration | Required state |
| --- | --- | --- | --- |
| Marketing | Vercel | `apps/marketing/` | Git-integrated project with production and preview environments |
| Portal/PWA | Vercel | root `vercel.json`, `apps/portal/` | Git-integrated project with production and preview environments |
| NestJS API | Vercel Functions | `backend/vercel.json`, `backend/api/index.js` | Git-integrated project rooted at `backend/`; frequent crons require a plan that supports the checked-in schedules |
| Database, Auth, Storage | Supabase | `supabase/migrations/`, `supabase/functions/` | PostgreSQL project, ordered migrations, RLS, backups, and least-privilege keys |
| Native delivery | Apple App Store / Google Play | `apps/flutter/` | iOS and Android signing/release accounts |
| Search | Meilisearch-compatible managed service | backend environment | Optional until a release requirement depends on search; omission must degrade explicitly |

BrightPath has no Redis runtime dependency. Disposable cache entries live in
each Vercel instance; durable jobs, idempotency, and distributed throttling use
PostgreSQL. MySQL Workbench is neither required nor suitable for the Supabase
PostgreSQL schema.

## Provisioning invariants

- Connect every Vercel production project to the approved `main` promotion
  path. Preview deployments come from reviewed pull requests.
- Root the API project at `backend/`; its serverless adapter must never depend
  on a long-lived process, in-memory queue, or local disk surviving a request.
- Enable Vercel deployment metadata so `/api/v1/health/detailed` can expose the
  exact 40-character `VERCEL_GIT_COMMIT_SHA`. Missing or malformed artifact
  identity makes readiness fail closed.
- Use Supabase's transaction pooler connection string for Vercel Functions.
- Never expose `SUPABASE_SERVICE_ROLE_KEY`, database credentials, signing keys,
  provider secrets, or production `.env` files to a client bundle or Git.
- Route client business data through NestJS. Supabase clients on web/mobile are
  limited to approved authentication operations.
- Apply database changes only through ordered files in
  `supabase/migrations/`; new transactional tables require `tenant_id`, RLS,
  explicit grants, rollback/forward-recovery planning, and verification.
- Treat native push as a wake-up hint. Durable realtime recovery uses the
  backend-mediated event contract in
  [`ADR-003`](architecture/ADR/ADR-003-DURABLE-REALTIME-ON-VERCEL.md).

## Backend environment

Use [`backend/.env.production.example`](../backend/.env.production.example) as
the variable inventory and configure real values in Vercel's encrypted
environment settings. At minimum, production needs:

```text
NODE_ENV
DATABASE_URL
SUPABASE_URL
SUPABASE_SERVICE_ROLE_KEY
SUPABASE_JWT_SECRET
ENCRYPTION_KEY
FRONTEND_URL
APP_VERSION_ANDROID_CURRENT
APP_VERSION_ANDROID_MINIMUM
APP_VERSION_IOS_CURRENT
APP_VERSION_IOS_MINIMUM
APP_STORE_URL_ANDROID
APP_STORE_URL_IOS
```

Provider credentials are required only for capabilities approved for that
release. Their absence must be visible as unavailable/degraded behavior, never
fabricated success. Do not manually define `VERCEL_GIT_COMMIT_SHA`; it must be
deployment metadata bound to the deployed Git source.

## Local verification

Local development uses the checked-in package commands and Docker only for the
isolated verification database. Docker is not the production host.

```bash
pnpm install
pnpm --filter backend start:dev
pnpm --filter @brightpath/portal dev
pnpm --filter marketing dev
```

Before release, run the canonical battery from
[`docs/audit/VERIFICATION.md`](audit/VERIFICATION.md). A basic infrastructure
smoke check is:

```bash
curl --fail-with-body https://brightpath-backend-delta.vercel.app/api/v1/health
curl --fail-with-body https://brightpath-backend-delta.vercel.app/api/v1/health/detailed
```

The detailed response must identify provider `vercel`, report the approved Git
SHA as `version`, and show required checks healthy. Availability alone does not
prove that the approved artifact is live.

## Promotion and recovery

Deployment is performed by the approved Git/Vercel integration after all
required GitHub checks and human approval gates pass. The release record binds:

```text
approved commit
→ tested immutable artifact
→ Vercel deployment
→ database migration state
→ post-deploy user-journey evidence
→ monitoring window
→ rollback or forward-recovery decision
```

Vercel rollback does not automatically restore the cron definitions associated
with the old deployment. Follow the cron reconciliation and database recovery
steps in the deployment guide before declaring rollback complete.
