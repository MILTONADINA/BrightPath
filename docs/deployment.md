> **DEPRECATED** — This document is outdated. For current deployment instructions, see [`docs/deployment/DEPLOYMENT_GUIDE.md`](deployment/DEPLOYMENT_GUIDE.md).

# BrightPath Deployment Guide

**Version:** 1.0  
**Last Updated:** December 18, 2025

---

## Overview

This guide covers deploying BrightPath to staging and production environments using Vercel (frontend) and Supabase (backend).

---

## Prerequisites

### Required Access

- [ ] GitHub repository access
- [ ] Vercel account with team access
- [ ] Supabase project (staging + production)
- [ ] Domain DNS access
- [ ] Payment gateway credentials (M-Pesa, Airtel, MTN, Stripe)

### Required Tools

```bash
# Install dependencies
npm install -g vercel
npm install -g supabase

# Verify installations
vercel --version
supabase --version
node --version  # v18 or higher required
```

---

## Environment Setup

### 1. Supabase Projects

Create two Supabase projects:

- **Staging**: `brightpath-staging`
- **Production**: `brightpath-production`

For each project:

```bash
# Initialize Supabase locally
supabase init

# Link to remote project
supabase link --project-ref [PROJECT_REF]

# Push migrations
supabase db push

# Deploy edge functions
supabase functions deploy mpesa-webhook
supabase functions deploy health
```

### 2. Environment Variables

#### Required Variables

Create `.env.production` with:

```bash # Supabase
VITE_SUPABASE_URL=https://[PROJECT_REF].supabase.co
VITE_SUPABASE_ANON_KEY=[your-anon-key]
SUPABASE_SERVICE_KEY=[your-service-role-key]

# M-Pesa (Production)
VITE_MPESA_CONSUMER_KEY=[production-key]
VITE_MPESA_CONSUMER_SECRET=[production-secret]
VITE_MPESA_SHORTCODE=[business-shortcode]
VITE_MPESA_PASSKEY=[business-passkey]
VITE_MPESA_ENVIRONMENT=production
VITE_MPESA_CALLBACK_URL=https://[PROJECT_REF].supabase.co/functions/v1/mpesa-webhook

# Airtel Money
VITE_AIRTEL_CLIENT_ID=[your-client-id]
VITE_AIRTEL_CLIENT_SECRET=[your-secret]
VITE_AIRTEL_ENVIRONMENT=production

# MTN MoMo
VITE_MTN_SUBSCRIPTION_KEY=[your-key]
VITE_MTN_API_USER=[your-api-user]
VITE_MTN_API_KEY=[your-api-key]
VITE_MTN_ENVIRONMENT=production

# Stripe
VITE_STRIPE_PUBLIC_KEY=[your-publishable-key]
STRIPE_SECRET_KEY=[your-secret-key]

# Monitoring
VITE_SENTRY_DSN=[your-sentry-dsn]
SENTRY_ORG=[your-org]
SENTRY_PROJECT=[your-project]
SENTRY_AUTH_TOKEN=[your-token]

# Application
VITE_APP_URL=https://app.brightpath.education
VITE_APP_ENV=production
```

---

## Deployment Steps

### Staging Deployment (Automatic via CI/CD)

Staging deploys automatically when pushing to `develop` branch:

```bash
# 1. Create feature branch
git checkout -b feature/my-feature

# 2. Make changes and commit
git add .
git commit -m "feat: add new feature"

# 3. Push to develop
git checkout develop
git merge feature/my-feature
git push origin develop

# GitHub Actions will automatically deploy to staging
```

**Verify Deployment:**

- Check GitHub Actions: https://github.com/[org]/BrightPath/actions
- Visit staging URL: https://staging.brightpath.education
- Check Vercel dashboard

### Production Deployment (Manual via GitHub Actions)

Production deploys are manual and require version input:

```bash
# 1. Ensure all tests pass on develop
git checkout develop
npm run test
npm run build

# 2. Create release branch
git checkout -b release/v2.1.0

# 3. Update version in package.json
npm version 2.1.0

# 4. Merge to main
git checkout main
git merge release/v2.1.0
git push origin main

# 5. Tag the release
git tag -a v2.1.0 -m "Version 2.1.0"
git push origin v2.1.0

# 6. Trigger GitHub Actions
# Go to: Actions > Deploy to Production > Run workflow
# Enter version: 2.1.0
```

**Deployment will:**

1. Run full test suite (unit, E2E, security)
2. Build production bundle
3. Deploy to Vercel
4. Create Sentry release
5. Notify team in Slack

---

## Database Migrations

### Running Migrations

**Staging:**

```bash
# Generate migration
supabase db diff -f new_migration_name

# Review migration SQL
cat supabase/migrations/[timestamp]_new_migration_name.sql

# Push to staging
supabase link --project-ref [STAGING_REF]
supabase db push
```

**Production:**

```bash
# Link to production
supabase link --project-ref [PRODUCTION_REF]

# Run migration (with backup first!)
supabase db dump -f backup_$(date +%Y%m%d_%H%M%S).sql
supabase db push

# Verify migration
supabase db remote changes
```

### Migration Safety Checklist

- [ ] Migration tested in staging
- [ ] Backup created before production migration
- [ ] Migration is reversible or has rollback plan
- [ ] No breaking schema changes during peak hours
- [ ] RLS policies updated if tables modified

---

## Edge Functions Deployment

```bash
# Deploy specific function
supabase functions deploy mpesa-webhook --project-ref [PROJECT_REF]

# Deploy all functions
supabase functions deploy --project-ref [PROJECT_REF]

# Set function secrets
supabase secrets set MPESA_CONSUMER_KEY="value" --project-ref [PROJECT_REF]

# Test function
curl -i https://[PROJECT_REF].supabase.co/functions/v1/health
```

---

## Vercel Configuration

### Project Settings

1. **Build Settings:**

   - Framework Preset: Vite
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - Install Command: `npm install`

2. **Environment Variables:**

   - Add all variables from `.env.production`
   - Mark sensitive variables as "Secret"

3. **Domains:**

   - Production: `app.brightpath.education`
   - Staging: `staging.brightpath.education`

4. **Branch Configuration:**
   - Production Branch: `main`
   - Preview Branches: `develop`, `feature/*`

---

## DNS Configuration

### Domain Setup

```dns
# A/CNAME Records
app.brightpath.education.     CNAME   cname.vercel-dns.com.
staging.brightpath.education. CNAME   cname.vercel-dns.com.

# CAA Record (for SSL)
brightpath.education.         CAA     0 issue "letsencrypt.org"
```

### SSL Certificates

- Managed automatically by Vercel
- Let's Encrypt certificates
- Auto-renewal enabled

---

## Post-Deployment Verification

### Automated Checks (via CI/CD)

- ✅ Build succeeds
- ✅ All tests pass
- ✅ Security scans pass
- ✅ Performance budgets met

### Manual Verification Checklist

**Functionality:**

- [ ] Login/logout works
- [ ] Student enrollment works
- [ ] Attendance marking works
- [ ] M-Pesa payment works (test transaction)
- [ ] Notifications send correctly

**Performance:**

- [ ] Lighthouse score >90
- [ ] Page load <3s
- [ ] API responses <500ms (P95)

**Security:**

- [ ] HTTPS working
- [ ] Security headers present
- [ ] CSP not blocking resources
- [ ] No console errors

**Monitoring:**

- [ ] Sentry receiving events
- [ ] UptimeRobot monitoring active
- [ ] Grafana dashboards showing data

### Quick Test Script

```bash
# Run post-deployment smoke tests
npm run test:smoke

# Or manual
curl -I https://app.brightpath.education  # Check headers
curl https://app.brightpath.education/api/health  # Health check
```

---

## Rollback Procedures

### Vercel Rollback (Frontend)

**Option 1: Via Dashboard**

1. Go to Vercel dashboard
2. Select deployment
3. Click "Promote to Production" on previous deployment

**Option 2: Via CLI**

```bash
# List recent deployments
vercel list

# Rollback to specific deployment
vercel rollback [deployment-url]
```

### Database Rollback

**⚠️ WARNING: Database rollbacks are risky!**

```bash
# Restore from backup
supabase db restore backup_20251218_120000.sql

# Or manually revert migration
supabase migration revert [migration-name]
```

### Edge Function Rollback

```bash
# Redeploy previous version
git checkout [previous-commit]
supabase functions deploy [function-name]
git checkout main
```

---

## Monitoring & Alerts

### Health Checks

**Application:**

- UptimeRobot: https://app.brightpath.education (1-min intervals)
- Health Endpoint: https://app.brightpath.education/api/health

**Database:**

- Supabase dashboard metrics
- Connection pool usage <80%
- Query performance p95 <500ms

**Payments:**

- M-Pesa success rate >95%
- Payment confirmation time <60s

### Alert Configuration

**Critical Alerts (PagerDuty):**

- Application down >5 minutes
- Database CPU >90%
- Payment failure rate >20%
- Error rate >1% of requests

**Warning Alerts (Slack):**

- Response time >3s
- Memory usage >80%
- Disk usage >85%

---

## Troubleshooting

### Deployment Fails

**Build Error:**

```bash
# Check build locally
npm run build

# Check dependency issues
npm audit fix
npm install
```

**Environment Variable Missing:**

```bash
# Verify in Vercel dashboard
vercel env ls

# Add missing variable
vercel env add [VAR_NAME] production
```

### Application Errors After Deployment

1. **Check Sentry** for error reports
2. **Check Vercel Logs:** `vercel logs`
3. **Check Supabase Logs:** Supabase Dashboard > Logs
4. **Rollback if critical:** See Rollback Procedures above

### Database Connection Issues

```bash
# Test connection
psql "postgres://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres"

# Check connection pool
SELECT count(*) FROM pg_stat_activity;
```

---

## Maintenance Windows

### Scheduled Maintenance

- **Preferred Time:** Sundays, 2-4 AM EAT (lowest traffic)
- **Notification:** 48 hours advance notice
- **Status Page:** Update before, during, after

### Emergency Maintenance

- Immediate for P0 incidents
- Status page updated within 5 minutes
- Post-incident report within 48 hours

---

## Backup & Recovery

### Automated Backups

- **Supabase:** Daily automatic backups (7-day retention)
- **Point-in-time Recovery:** Enable for production (up to 30 days)

### Manual Backup

```bash
# Full database backup
supabase db dump -f backup_$(date +%Y%m%d).sql

# Specific tables
pg_dump -t students -t users > critical_tables.sql
```

### Backup Verification

```bash
# Test restore in staging
supabase db restore backup.sql --project-ref [STAGING_REF]
```

---

## Security Checklist

Pre-deployment security review:

- [ ] No secrets in code (run: `git secrets --scan`)
- [ ] Dependencies updated (`npm audit`)
- [ ] Security scan passed (GitHub Actions)
- [ ] RLS policies tested
- [ ] CORS configured correctly
- [ ] Rate limiting enabled
- [ ] CSP headers configured
- [ ] HTTPS enforced

---

## Contacts & Support

### Deployment Issues

- **Primary:** DevOps Lead - devops@bright path.education
- **Secondary:** CTO - cto@brightpath.education

### Provider Support

- **Vercel:** support@vercel.com | https://vercel.com/support
- **Supabase:** support@supabase.io | https://supabase.com/support
- **M-Pesa:** apisupport@safaricom.co.ke

---

**Document Maintained By:** DevOps Team  
**Review Frequency:** After each major release
