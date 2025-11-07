# Deployment Runbook

**System:** SchoolHub Africa
**Deployment Method:** CI/CD (Automatic) + Manual (Emergency)
**Date:** November 7, 2025

---

## Deployment Overview

### Deployment Flow

```
Code Changes → GitHub Push → CI/CD Pipeline → Automated Tests → Build → Deploy → Verify
```

**Frequency:** Multiple times per day (continuous deployment)
**Rollback Time:** <5 minutes
**Deployment Window:** Anytime (zero-downtime deployments)

---

## Pre-Deployment Checklist

### Code Quality

- [ ] All tests passing (`npm run test`)
- [ ] E2E tests passing (`npm run test:e2e`)
- [ ] Linter checks passing (`npm run lint`)
- [ ] TypeScript compilation successful (`npm run typecheck`)
- [ ] No console.log statements in code
- [ ] Code reviewed and approved
- [ ] Branch up-to-date with main

### Database Migrations

- [ ] Migrations tested in development
- [ ] Migrations reviewed for safety
- [ ] Rollback migration prepared (if needed)
- [ ] Backup taken before migration
- [ ] Migration tested in staging

### Environment Configuration

- [ ] Environment variables updated (if needed)
- [ ] Secrets rotated (if needed)
- [ ] Feature flags configured
- [ ] Third-party services configured

### Documentation

- [ ] CHANGELOG updated
- [ ] API documentation updated (if API changes)
- [ ] User-facing documentation updated
- [ ] Team notified of changes

---

## Standard Deployment (Automatic)

### Step 1: Merge to Main

```bash
# Ensure branch is up-to-date
git checkout main
git pull origin main

# Merge feature branch
git merge feature-branch

# Push to trigger deployment
git push origin main
```

### Step 2: CI/CD Pipeline

**Automatic Steps:**
1. Checkout code
2. Install dependencies
3. Run linter
4. Run tests
5. Build application
6. Deploy to CDN
7. Deploy edge functions
8. Run database migrations
9. Run smoke tests
10. Notify team

**Duration:** 5-10 minutes

### Step 3: Verification

**Automatic Checks:**
- [ ] Health endpoint responding
- [ ] Smoke tests passing
- [ ] No immediate errors in Sentry
- [ ] Key pages loading

**Manual Checks:**
- [ ] Login works
- [ ] Dashboard loads
- [ ] Recent changes visible
- [ ] No console errors

### Step 4: Monitoring

**Watch for 30 minutes:**
- Sentry error rate
- API response times
- Database performance
- User reports

**If issues detected:**
- Rollback immediately (see Emergency Rollback)
- Investigate in staging
- Fix and redeploy

---

## Emergency Deployment (Hotfix)

### When to Use

- Critical bug in production
- Security vulnerability
- Data integrity issue
- P0/P1 incident resolution

### Procedure

```bash
# 1. Create hotfix branch from main
git checkout main
git pull
git checkout -b hotfix/critical-bug-fix

# 2. Make minimal fix
# [Edit files]

# 3. Test locally
npm run test
npm run lint
npm run build

# 4. Commit and push
git add .
git commit -m "hotfix: [description]"
git push origin hotfix/critical-bug-fix

# 5. Fast-track PR
# - Skip normal review if emergency
# - Merge immediately

# 6. Merge to main
git checkout main
git merge hotfix/critical-bug-fix
git push origin main

# 7. Verify deployment
curl https://schoolhub.africa/api/health

# 8. Monitor closely
# Watch Sentry for 30 minutes
```

**Approval Required:**
- Engineering Manager (or above)
- On-call engineer can approve if manager unavailable

---

## Rollback Procedures

### Automatic Rollback (Preferred)

**Via Vercel/Lovable Dashboard:**
1. Go to deployments
2. Find previous successful deployment
3. Click "Promote to Production"
4. Verify rollback

**Duration:** <2 minutes

### Manual Rollback (If needed)

```bash
# 1. Identify last good commit
git log --oneline -10

# 2. Revert to that commit
git revert HEAD
# or
git checkout [commit-hash]

# 3. Force push (emergency only!)
git push origin main --force

# 4. Verify
curl https://schoolhub.africa/api/health
```

**⚠️  Warning:** Force push should be last resort only

### Database Migration Rollback

```bash
# If migration needs rollback
# 1. Create rollback migration
create-migration rollback-[original-migration-name]

# 2. Write reverse SQL
# 3. Test in staging
# 4. Deploy rollback migration
```

**Note:** Some migrations cannot be rolled back (e.g., DROP TABLE). Plan carefully.

---

## Deployment Environments

### 1. Development

**URL:** http://localhost:8080
**Purpose:** Local development
**Data:** Mock/test data
**Deploy:** Automatic (Vite HMR)

### 2. Staging

**URL:** https://staging.schoolhub.africa (if configured)
**Purpose:** Pre-production testing
**Data:** Sanitized production clone
**Deploy:** Automatic on push to `staging` branch

### 3. Production

**URL:** https://schoolhub.africa
**Purpose:** Live users
**Data:** Real data
**Deploy:** Automatic on push to `main` branch

---

## Feature Flags

### Using Feature Flags

**Why:**
- Deploy code without enabling feature
- A/B testing
- Gradual rollout
- Emergency disable

**Implementation:**
```typescript
import { getConfig } from '@/lib/config';

const config = getConfig();
if (config.features.newFeature) {
  // Show new feature
}
```

**Configuration:**
- Set in environment variables
- Can be toggled without redeployment
- Logged for audit trail

---

## Database Migrations

### Migration Best Practices

**Safe Migrations:**
- ✅ Add columns (with defaults)
- ✅ Create new tables
- ✅ Add indexes (CONCURRENTLY)
- ✅ Add constraints (validated)

**Risky Migrations:**
- ⚠️  Rename columns (use views for transition)
- ⚠️  Delete columns (ensure not in use first)
- ⚠️  Change data types (test thoroughly)
- ⚠️  Drop tables (backup first!)

**Migration Template:**
```sql
-- Migration: [Description]
-- Date: [Date]
-- Author: [Name]

-- Add column with default (safe)
ALTER TABLE students
ADD COLUMN middle_name TEXT DEFAULT '';

-- Create index concurrently (no table lock)
CREATE INDEX CONCURRENTLY idx_students_name
ON students(first_name, last_name);

-- Update statistics
ANALYZE students;
```

### Zero-Downtime Migrations

**Strategy:**
1. Add new column (with default)
2. Deploy code that writes to both old and new
3. Backfill data
4. Deploy code that reads from new
5. Remove old column (next deployment)

---

## Monitoring During Deployment

### Watch These Metrics

**During Deployment (5-10 min):**
- Error rate in Sentry
- API response time
- Database query performance
- Health check status

**After Deployment (30 min):**
- User login rate
- Feature usage rate
- Page load times
- Conversion rates (payments, etc.)

### Alert Thresholds

**Rollback if:**
- Error rate >5% above baseline
- Response time >2x normal
- Health check fails
- User complaints spike

---

## Deployment Commands

### Frontend Deployment

```bash
# Install dependencies
npm ci

# Run tests
npm run test
npm run test:e2e

# Build
npm run build

# Preview build
npm run preview

# Deploy (via CI/CD or manual)
# Vercel/Lovable handles this automatically
```

### Edge Functions Deployment

```bash
# Deploy all functions
supabase functions deploy

# Deploy specific function
supabase functions deploy send-email

# Check function logs
supabase functions logs send-email
```

### Database Migrations

```bash
# Create migration
supabase migration new [name]

# Check migration status
supabase migration list

# Apply migrations
supabase db push

# Rollback migration (if needed)
supabase db reset --db-url [staging-url]
```

---

## Deployment Schedule

### Regular Deployments

**Monday-Thursday:**
- Morning: 9 AM - 12 PM EAT (low traffic)
- Afternoon: 2 PM - 5 PM EAT (moderate traffic)

**Friday:**
- Morning only (allow time for monitoring)
- Avoid afternoon deployments (limited weekend support)

**Weekend:**
- Emergency hotfixes only
- Requires manager approval

### Deployment Freeze

**No deployments during:**
- End of term (grade entry period)
- Peak enrollment periods
- Major exams
- National holidays

**Exceptions:** Critical security or data integrity fixes

---

## Troubleshooting Deployments

### Issue: Deployment Fails

**Check:**
1. CI/CD logs
2. Build errors
3. Test failures
4. Linter errors

**Fix:**
1. Fix the error
2. Commit fix
3. Push again

### Issue: Deployment Succeeds but Site Broken

**Check:**
1. Console errors (F12)
2. Network tab (failed requests)
3. Sentry errors
4. Environment variables

**Fix:**
1. Verify env vars set correctly
2. Check for breaking changes
3. Rollback if necessary

### Issue: Database Migration Fails

**Check:**
1. Migration SQL syntax
2. Table/column exists
3. Constraints violated
4. Permissions

**Fix:**
1. Fix migration SQL
2. Test in staging
3. Redeploy

**Emergency:**
- Rollback code
- Fix migration
- Redeploy with fixed migration

---

## Post-Deployment Checklist

### Immediate (0-30 min)

- [ ] Verify key pages load
- [ ] Check error rate (should be normal)
- [ ] Verify new features work
- [ ] Check user reports
- [ ] Monitor performance

### Short-term (1-24 hours)

- [ ] Review analytics
- [ ] Check for regressions
- [ ] Monitor user feedback
- [ ] Review logs for anomalies

### Long-term (1-7 days)

- [ ] Feature adoption metrics
- [ ] Performance trends
- [ ] Bug reports
- [ ] User satisfaction

---

## Best Practices

### Do's

✅ Deploy small changes frequently
✅ Test thoroughly before deploying
✅ Monitor after deployment
✅ Have rollback plan ready
✅ Communicate with team
✅ Document changes
✅ Use feature flags for big changes

### Don'ts

❌ Deploy late Friday
❌ Deploy during peak hours
❌ Deploy without testing
❌ Deploy without review
❌ Deploy without monitoring
❌ Ignore deployment errors
❌ Skip documentation

---

## Emergency Contacts

**On-Call Engineer:** [Check PagerDuty schedule]
**Engineering Manager:** engineering-manager@schoolhub.africa
**DevOps Team:** devops@schoolhub.africa
**CTO:** cto@schoolhub.africa

**Vendor Support:**
- Supabase: support@supabase.com (Priority support)
- Vercel: vercel.com/support
- Stripe: https://support.stripe.com

---

**Last Updated:** November 7, 2025
**Owner:** DevOps Team
**Next Review:** February 7, 2026

