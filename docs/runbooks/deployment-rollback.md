# Runbook: Deployment Rollback

**Last Updated:** December 18, 2025

---

## When to Rollback

Rollback when:

- Critical bugs discovered in production
- Performance degradation >50%
- Database migrations failed
- Payment processing broken
- Security vulnerability introduced
- User-impacting errors >5% of requests

**⚠️ Time is critical: Decide within 15 minutes of detecting issue**

---

## Rollback Decision Matrix

| Issue Severity | Impact                                    | Action                  | Timeframe   |
| -------------- | ----------------------------------------- | ----------------------- | ----------- |
| **P0**         | Complete outage, data loss risk           | Immediate rollback      | <5 min      |
| **P1**         | Major feature broken, >20% users affected | Rollback likely         | <15 min     |
| **P2**         | Minor feature broken, <20% users affected | Fix forward or rollback | <30 min     |
| **P3**         | Cosmetic issue                            | Fix forward             | Next deploy |

---

## Pre-Rollback Checklist

Before rolling back, quickly verify:

1. **Is the issue confirmed from the deployment?**

   ```bash
   # Check deployment time vs issue start time
   vercel deployments list --limit=3

   # Compare timestamps with Sentry error spike
   ```

2. **Can we fix forward faster?**

   - If fix is a 1-line change: Fix forward
   - If complex or unknown: Rollback

3. **What's the blast radius?**

   ```sql
   -- Check how many users affected
   SELECT COUNT(DISTINCT user_id)
   FROM error_logs
   WHERE created_at > (SELECT deployed_at FROM deployments ORDER BY deployed_at DESC LIMIT 1);
   ```

4. **Are there database migrations?**
   ```bash
   # Check if recent deploy included migrations
   git log --since="1 hour ago" -- supabase/migrations/
   ```
   - **If YES**: Rollback is complex, see special section below
   - **If NO**: Proceed with standard rollback

---

## Standard Rollback (No Database Changes)

### Option 1: Vercel Dashboard (Fastest)

1. **Go to Vercel Dashboard**

   - Navigate to: https://vercel.com/[team]/brightpath

2. **Find Last Known Good Deployment**

   - Look for green checkmark deployment before current
   - Verify timestamp (should be before issue started)

3. **Promote to Production**

   - Click on the deployment
   - Click "Promote to Production"
   - Confirm

4. **Verify**
   ```bash
   # Check deployment is live
   curl -I https://app.brightpath.education
   # Look for x-vercel-id header to confirm new deployment
   ```

**⏱️ Time: 2-3 minutes**

---

### Option 2: Vercel CLI

```bash
# 1. List recent deployments
vercel list

# 2. Identify last good deployment
# Look for deployment before current (usually second in list)

# 3. Promote to production
vercel promote [deployment-url] --scope=[team]

# Example:
vercel promote brightpath-abc123.vercel.app --scope=brightpath-team

# 4. Verify
curl -I https://app.brightpath.education
```

**⏱️ Time: 1-2 minutes**

---

### Option 3: Git Revert + Redeploy

```bash
# 1. Find the bad commit
git log --oneline -n 5

# 2. Revert the commit
git revert [bad-commit-hash] --no-edit

# 3. Push to main (triggers auto-deploy)
git push origin main

# 4. Monitor GitHub Actions
# https://github.com/[org]/BrightPath/actions

# 5. Wait for deployment (usually 3-5 minutes)
```

**⏱️ Time: 5-7 minutes**

---

## Database Migration Rollback (Complex)

**⚠️ DANGER ZONE: Database rollbacks can cause data loss!**

### Step 1: Assess Migration Impact

```sql
-- Check what the migration changed
\d+ [table_name]  -- View table structure

-- Check for data modifications
SELECT COUNT(*) FROM [affected_table];

-- Check recent migration
SELECT * FROM supabase_migrations.schema_migrations
ORDER BY version DESC
LIMIT 1;
```

### Step 2: Determine Rollback Strategy

**Scenario A: Migration Added Columns (Safe)**

```sql
-- Can safely rollback application first
-- Then drop columns in next migration
-- No immediate action needed on database
```

**Scenario B: Migration Removed Columns (DANGEROUS)**

```sql
-- Application rollback will try to use non-existent columns
-- Must restore columns first before app rollback

-- Emergency column restore:
ALTER TABLE [table_name]
ADD COLUMN [column_name] [column_type];

-- Then rollback application
```

**Scenario C: Migration Modified Data (VERY DANGEROUS)**

```bash
# 1. STOP: Do not rollback without backup
# 2. Restore from backup (see below)
# 3. Contact DBA/Senior Engineer
```

### Step 3: Database Rollback Procedure

```bash
# 1. Create emergency backup
supabase db dump -f emergency_backup_$(date +%Y%m%d_%H%M%S).sql --project-ref [PROD_REF]

# 2. Revert migration locally
cd supabase/migrations
# Find migration file: [timestamp]_migration_name.sql

# 3. Create down migration
supabase migration new revert_[migration_name]

# Edit the new migration file with REVERT logic
# Example for added column:
ALTER TABLE students DROP COLUMN IF EXISTS new_field;

# 4. Push to production
supabase db push --project-ref [PROD_REF]

# 5. Rollback application (after database is reverted)
vercel rollback [previous-deployment]
```

---

## Edge Function Rollback

No production profile is currently approved. Never restore a pre-containment
Edge revision: that would turn rollback into an authorization bypass. In the
no-profile state, recovery is a roll-forward of the reviewed containment bytes
across the reconciled live inventory, followed by non-effectful proof that each
hosted endpoint returns `503 EDGE_RELEASE_AUTHORITY_UNAVAILABLE`. Follow
`docs/OWNER_ACTIONS.md`; do not exercise a real callback or provider action.

The generic procedure below applies only after ADR-007 is accepted and the
approved profile's signed recovery contract identifies the exact recoverable
artifact and operation scope:

```bash
# 1. Check function version history
git log -- supabase/functions/[function-name]/

# 2. Checkout previous version
git checkout [previous-commit] -- supabase/functions/[function-name]/

# 3. Redeploy function
supabase functions deploy [function-name] --project-ref [PROD_REF]

# 4. Verify
curl -i https://[PROJECT_REF].supabase.co/functions/v1/[function-name]

# 5. Commit the revert
git commit -m "revert: rollback [function-name] to stable version"
git push
```

**⏱️ Time: 2-3 minutes**

---

## Environment Variable Rollback

If rollback is due to environment variable change:

```bash
# 1. Check current production vars
vercel env ls production

# 2. Remove problematic variable
vercel env rm [VAR_NAME] production

# 3. Add correct value
vercel env add [VAR_NAME] production
# Paste correct value when prompted

# 4. Redeploy current code with new env vars
vercel --prod

# 5. Or rollback to previous deployment
vercel promote [previous-deployment]
```

**⏱️ Time: 2-3 minutes**

---

## Emergency Database Restore

**Only use if data corruption or loss occurred!**

```bash
# 1. Identify backup to restore
# Supabase Dashboard > Database > Backups
# Or use pitr (point-in-time recovery) if enabled

# 2. Create new Supabase project (do NOT restore to production directly)
supabase projects create brightpath-emergency-recovery

# 3. Restore backup to recovery project
# Via Supabase Dashboard: Database > Backups > Restore

# 4. Verify data integrity
psql "postgres://postgres:[PASSWORD]@db.[RECOVERY_REF].supabase.co:5432/postgres"
# Run validation queries

# 5. If data is good, update production connection string
# Point application to recovery database (dangerous!)
# OR better: pg_dump from recovery and pg_restore to production

# 6. Update DNS/env vars to point to recovery database
vercel env add VITE_SUPABASE_URL https://[RECOVERY_REF].supabase.co production
```

**⚠️ This is a LAST RESORT. Consult senior engineer first!**

**⏱️ Time: 15-30 minutes**

---

## Post-Rollback Checklist

### Immediate (< 5 minutes)

- [ ] Verify application is working
- [ ] Check error rates in Sentry (should drop)
- [ ] Test critical user flows (login, payments)
- [ ] Update status page to "Operational"

### Short-term (< 30 minutes)

- [ ] Communicate rollback to team
- [ ] Update incident ticket with rollback time
- [ ] Identify root cause of failed deployment
- [ ] Create fix branch for failed feature

### Medium-term (< 24 hours)

- [ ] Schedule post-incident review (PIR)
- [ ] Document what went wrong
- [ ] Add tests/checks to prevent recurrence
- [ ] Plan re-deployment with fixes

---

## Verification Checklist

After rollback, verify:

```bash
# 1. Deployment is previous version
vercel list
# Confirm deployment timestamp

# 2. Application loads
curl -I https://app.brightpath.education
# Should return 200

# 3. Login works
# Test manually or:
curl -X POST https://[PROJECT_REF].supabase.co/auth/v1/token \
  -H "apikey: [ANON_KEY]" \
  -H "Content-Type: application/json" \
  -d '{"email":"test@example.com","password":"password","grant_type":"password"}'

# 4. Database accessible
psql "postgres://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres" -c "SELECT 1"

# 5. Error rate normalized
# Check Sentry dashboard: https://sentry.io/organizations/[org]/issues/

# 6. Performance restored
# Check Grafana/monitoring dashboard
```

---

## Common Rollback Scenarios

### Scenario 1: Bad CSS/UI Deploy

- **Impact**: Low (UI broken but functionality works)
- **Action**: Rollback via Vercel dashboard
- **Time**: 2 minutes

### Scenario 2: Broken API Integration

- **Impact**: High (payments/auth/critical feature broken)
- **Action**: Immediate rollback + fix forward
- **Time**: 2-5 minutes

### Scenario 3: Performance Degradation

- **Impact**: Medium (slow but working)
- **Action**: Rollback if >50% slower, else fix forward
- **Time**: 5-10 minutes

### Scenario 4: Database Schema Change

- **Impact**: Very High (potential data loss)
- **Action**: Complex rollback (see database section)
- **Time**: 15-30 minutes

### Scenario 5: Security Vulnerability Introduced

- **Impact**: Critical
- **Action**: IMMEDIATE rollback (no decision needed)
- **Time**: <2 minutes

---

## Prevention

### Pre-Deployment

- [ ] All tests pass in CI/CD
- [ ] Staging tested for >1 hour
- [ ] Database migrations tested in staging
- [ ] Breaking changes documented
- [ ] Rollback plan documented for risky changes

### Deployment

- [ ] Deploy during low-traffic hours
- [ ] Monitor deployment closely for first 30 minutes
- [ ] Have rollback command ready
- [ ] Team member on standby

### Post-Deployment

- [ ] Monitor error rates for 1 hour
- [ ] Check performance metrics
- [ ] Verify critical user flows
- [ ] Document any issues

---

## Escalation

Escalate to **CTO** if:

- Database restore required
- Data loss occurred
- Rollback fails
- Multiple rollback attempts needed
- Incident >1 hour unresolved

---

## Contact List

| Role                | Contact             | When to Call              |
| ------------------- | ------------------- | ------------------------- |
| On-Call Engineer    | [PagerDuty]         | All rollbacks             |
| Database Specialist | [Phone]             | Database migrations       |
| CTO                 | [Phone]             | Data loss, complex issues |
| Vercel Support      | support@vercel.com  | Platform issues           |
| Supabase Support    | support@supabase.io | Database issues           |

---

## Rollback Log Template

Document every rollback in incident ticket:

```markdown
# Rollback Details

**Deployment Rolled Back:** [deployment-url]
**Rolled Back To:** [previous-deployment-url]
**Rollback Time:** [timestamp]
**Rollback Method:** [Vercel Dashboard / CLI / Git Revert]
**Database Changes:** [Yes/No - details]
**Downtime:** [duration]
**Users Impacted:** [count / percentage]
**Root Cause:** [brief description]
```

---

**Remember**: It's always better to rollback quickly than to debug in production!
