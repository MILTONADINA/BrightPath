# Operations Playbook — SchoolHub

## Zero-Downtime Deployment Strategy

### Expand & Contract (Parallel Change)

The expand-contract pattern allows database and API changes without service interruption.

**Three Phases**:
1. **Expand**: Add new schema/API alongside old (both work)
2. **Migrate**: Gradually move clients/data to new version
3. **Contract**: Remove old schema/API once migration complete

---

### Example: Renaming a Database Column

**Current**: `students` table has column `guardian_phone`  
**Goal**: Rename to `parent_phone`

#### Phase 1: Expand (Add New Column)
```sql
-- Migration: Add new column
ALTER TABLE students ADD COLUMN parent_phone TEXT;

-- Copy existing data
UPDATE students SET parent_phone = guardian_phone WHERE parent_phone IS NULL;

-- Create trigger to keep both in sync
CREATE OR REPLACE FUNCTION sync_phone_columns()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.guardian_phone IS DISTINCT FROM OLD.guardian_phone THEN
    NEW.parent_phone := NEW.guardian_phone;
  END IF;
  IF NEW.parent_phone IS DISTINCT FROM OLD.parent_phone THEN
    NEW.guardian_phone := NEW.parent_phone;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER sync_students_phone
BEFORE UPDATE ON students
FOR EACH ROW EXECUTE FUNCTION sync_phone_columns();
```

**Result**: Both columns exist; writes update both via trigger.

#### Phase 2: Migrate (Update Application Code)
```typescript
// Old code (keep working)
const phone = student.guardian_phone;

// New code (deployed gradually)
const phone = student.parent_phone;
```

**Deployment**:
- Deploy new code using feature flag
- Monitor for errors
- Gradually roll out to 10% → 50% → 100%

#### Phase 3: Contract (Remove Old Column)
```sql
-- Once 100% migrated and stable for 7+ days
DROP TRIGGER sync_students_phone ON students;
DROP FUNCTION sync_phone_columns();
ALTER TABLE students DROP COLUMN guardian_phone;
```

**Acceptance**:
- ✅ No downtime during any phase
- ✅ Rollback possible (just disable feature flag)
- ✅ Old and new columns consistent during migration

---

### Example: Changing Plan Pricing

**Goal**: Update Silver plan from KES 30,000 → KES 35,000

#### Phase 1: Expand (New Plan Version)
```sql
-- Create new version of template
INSERT INTO plan_templates (
  name, tier, version, status, features, parameters, pricing
) SELECT
  name,
  tier,
  version + 1, -- Increment version
  'active'::plan_status,
  features,
  parameters,
  jsonb_set(pricing, '{monthly}', '35000') -- New price
FROM plan_templates
WHERE tier = 'silver' AND status = 'active';

-- Archive old version
UPDATE plan_templates
SET status = 'archived'
WHERE tier = 'silver' AND version < (
  SELECT MAX(version) FROM plan_templates WHERE tier = 'silver'
);
```

**Result**: New signups get v2 (KES 35,000); existing customers remain on v1 (KES 30,000).

#### Phase 2: Migrate (Notify & Offer Upgrade)
```typescript
// In-app notification to existing customers
"Silver plan pricing will increase to KES 35,000 on [date]. Your current rate is locked until renewal."

// At renewal:
if (renewalDate >= priceChangeEffectiveDate) {
  // Apply new pricing
  planInstance.monthly_price = 35000;
  planInstance.template_id = newTemplateId;
}
```

#### Phase 3: Contract (No action needed)
- Old version remains archived
- Existing instances stay on v1 until renewal
- All new instances use v2

**Acceptance**:
- ✅ Existing customers unaffected until renewal
- ✅ New customers get new price immediately
- ✅ Clear communication of change
- ✅ No surprise bills

---

## Canary Deployments

### Process
1. Deploy new version to **10%** of traffic (canary)
2. Monitor for 1-2 hours:
   - Error rates
   - Response times (P50, P95, P99)
   - Database query performance
   - User-reported issues
3. If stable → increase to **50%**
4. Monitor again → increase to **100%**
5. If issues → rollback to 0% (keep old version)

### Infrastructure Setup
```yaml
# Example: Two server pools
production_stable: 90% traffic
production_canary: 10% traffic

# Feature flag controls which version
feature_flags:
  new_grading_ui: 
    enabled: false # Start disabled
    rollout: 10% # Canary
```

### Rollback Plan
```typescript
// If canary shows issues:
1. Set rollout to 0% (instant)
2. Investigate logs/errors
3. Fix issue
4. Redeploy to canary
5. Retry rollout
```

**Acceptance**:
- ✅ Issues caught before affecting all users
- ✅ Rollback is instant (<1 min)
- ✅ Alerts trigger if canary errors spike

---

## Long-Running Migrations

### Problem
Large table changes (e.g., 10M rows) can lock tables for minutes/hours.

### Solution: Batched Backfills

#### Example: Add `student_code` column
```sql
-- Step 1: Add column (instant)
ALTER TABLE students ADD COLUMN student_code TEXT;

-- Step 2: Create index concurrently (non-blocking)
CREATE INDEX CONCURRENTLY idx_students_code ON students(student_code);

-- Step 3: Backfill in batches (background job)
DO $$
DECLARE
  batch_size INT := 1000;
  offset_val INT := 0;
  rows_updated INT;
BEGIN
  LOOP
    UPDATE students
    SET student_code = CONCAT('STU', LPAD(id::TEXT, 8, '0'))
    WHERE id IN (
      SELECT id FROM students
      WHERE student_code IS NULL
      ORDER BY id
      LIMIT batch_size
    );
    
    GET DIAGNOSTICS rows_updated = ROW_COUNT;
    EXIT WHEN rows_updated = 0;
    
    -- Pause between batches (avoid overwhelming DB)
    PERFORM pg_sleep(0.5);
  END LOOP;
END $$;
```

**Result**: Table never locked; backfill happens gradually.

**Acceptance**:
- ✅ App remains responsive during backfill
- ✅ Backfill can be paused/resumed
- ✅ Progress trackable (log rows updated)

---

## Queue Drain Strategy

### Scenario: Deprecating Old Notification Format

**Goal**: Switch from `notifications_v1` to `notifications_v2` table.

#### Phase 1: Dual Writes
```typescript
// Write to both tables
await db.notifications_v1.insert(notification);
await db.notifications_v2.insert(notificationV2);
```

#### Phase 2: Drain Old Queue
```typescript
// Background worker
while (hasUnprocessedV1) {
  const batch = await db.notifications_v1
    .where('processed', false)
    .limit(100);
  
  for (const notif of batch) {
    await migrateToV2(notif);
    await markProcessed(notif.id);
  }
  
  await sleep(1000);
}
```

#### Phase 3: Stop Writing to V1
```typescript
// Remove dual writes
await db.notifications_v2.insert(notification);
// ❌ No longer write to v1
```

#### Phase 4: Drop V1 Table
```sql
-- Once queue fully drained and stable for 7+ days
DROP TABLE notifications_v1;
```

**Acceptance**:
- ✅ No notifications lost during migration
- ✅ Old queue fully processed before removal
- ✅ Rollback possible until V1 dropped

---

## Retryable Webhooks

### Problem
External services (M-Pesa, SMS) may fail temporarily.

### Solution: Exponential Backoff with Dead Letter Queue

```typescript
interface WebhookJob {
  id: string;
  url: string;
  payload: any;
  attempts: number;
  max_attempts: number;
  next_retry_at: Date;
  status: 'pending' | 'processing' | 'success' | 'failed';
}

async function processWebhook(job: WebhookJob) {
  try {
    const response = await fetch(job.url, {
      method: 'POST',
      body: JSON.stringify(job.payload),
      headers: { 'Content-Type': 'application/json' },
      timeout: 10_000 // 10s
    });
    
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    
    // Success
    await markSuccess(job.id);
  } catch (error) {
    // Retry with exponential backoff
    const nextRetry = calculateBackoff(job.attempts);
    
    if (job.attempts >= job.max_attempts) {
      // Move to dead letter queue
      await moveToDeadLetter(job, error);
    } else {
      await scheduleRetry(job.id, nextRetry);
    }
  }
}

function calculateBackoff(attempts: number): Date {
  // 1min, 5min, 15min, 1h, 4h, 12h
  const delays = [60, 300, 900, 3600, 14400, 43200];
  const delaySecs = delays[Math.min(attempts, delays.length - 1)];
  return new Date(Date.now() + delaySecs * 1000);
}
```

### Dead Letter Queue Handling
```typescript
// Owner Console: View failed webhooks
async function getDeadLetterQueue() {
  return db.webhook_jobs
    .where('status', 'failed')
    .where('attempts', '>=', 'max_attempts')
    .orderBy('updated_at', 'desc');
}

// Manual retry
async function retryDeadLetter(jobId: string) {
  await db.webhook_jobs.update(jobId, {
    status: 'pending',
    attempts: 0,
    next_retry_at: new Date()
  });
}
```

**Acceptance**:
- ✅ Webhooks retry automatically
- ✅ Exponential backoff prevents overwhelming services
- ✅ Dead letter queue allows manual intervention
- ✅ All attempts logged

---

## Feature Flags

### Use Cases
1. **Gradual Rollout**: Enable for 10% → 50% → 100%
2. **A/B Testing**: 50% see variant A, 50% see variant B
3. **Kill Switch**: Disable feature instantly if broken
4. **Per-Tenant Overrides**: Enable beta features for specific schools

### Implementation
```typescript
interface FeatureFlag {
  key: string;
  enabled: boolean;
  rollout_percentage: number; // 0-100
  tenant_overrides: string[]; // Tenant IDs with explicit enable/disable
}

function isFeatureEnabled(
  flagKey: string,
  tenantId: string,
  userId: string
): boolean {
  const flag = getFlag(flagKey);
  if (!flag) return false;
  
  // Check tenant override
  if (flag.tenant_overrides.includes(tenantId)) {
    return true;
  }
  
  // Check rollout percentage (hash user ID for stability)
  const hash = hashCode(userId);
  const bucket = hash % 100;
  return bucket < flag.rollout_percentage;
}
```

### Example: Rolling Out New Grading UI
```typescript
// In component
const useNewGradingUI = useFeatureFlag('new_grading_ui');

return useNewGradingUI 
  ? <GradingUIV2 /> 
  : <GradingUIV1 />;
```

**Rollout Steps**:
1. Deploy code with flag disabled (`enabled: false, rollout: 0%`)
2. Enable for internal testing (`tenant_overrides: ['internal_tenant_id']`)
3. Gradual rollout: 10% → 50% → 100%
4. Once stable, remove flag and old code

**Acceptance**:
- ✅ Feature can be disabled instantly
- ✅ Rollout percentage adjustable in real-time
- ✅ Specific tenants can opt in early
- ✅ No code deployment needed to toggle

---

## Maintenance Mode

### When to Use (Rare)
- Critical schema changes requiring table locks
- Data corruption recovery
- Emergency security patching

### Implementation
```typescript
// Set maintenance mode flag
await db.system_config.upsert({
  key: 'maintenance_mode',
  value: { enabled: true, message: 'System upgrade in progress. Back in 15 minutes.' }
});

// In middleware
if (isMaintenanceMode() && !isOwnerRequest(req)) {
  return res.status(503).render('maintenance', {
    message: getMaintenanceMessage(),
    estimatedEnd: getMaintenanceEnd()
  });
}
```

### Maintenance Page
```html
<!DOCTYPE html>
<html>
<head>
  <title>SchoolHub - System Maintenance</title>
</head>
<body>
  <h1>🔧 We'll be right back</h1>
  <p>{{ message }}</p>
  <p>Estimated completion: {{ estimatedEnd }}</p>
  <p>Follow updates: <a href="https://status.schoolhub.africa">status.schoolhub.africa</a></p>
</body>
</html>
```

### Communication
**Before Maintenance** (24h notice):
- In-app banner
- Email to all principals
- SMS to critical roles

**During Maintenance**:
- Status page updates
- Twitter/social media

**After Maintenance**:
- Email confirmation
- In-app notification

**Acceptance**:
- ✅ Maintenance page is user-friendly
- ✅ Estimated time is accurate (or updated if delayed)
- ✅ Owner Console remains accessible
- ✅ Communication sent before, during, and after

---

## Idempotent Migrations

### Why
Migrations may run multiple times (e.g., deploy fails mid-migration and retries).

### Pattern: Check Before Execute
```sql
-- Bad: Fails on second run
ALTER TABLE students ADD COLUMN email TEXT;

-- Good: Idempotent
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'students' AND column_name = 'email'
  ) THEN
    ALTER TABLE students ADD COLUMN email TEXT;
  END IF;
END $$;
```

### Versioned Migrations
```sql
-- migrations/001_add_email.sql
-- Apply only if not already applied
INSERT INTO schema_migrations (version, name)
VALUES (1, 'add_email_to_students')
ON CONFLICT DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM schema_migrations WHERE version = 1
  ) THEN
    ALTER TABLE students ADD COLUMN email TEXT;
    UPDATE schema_migrations SET applied_at = NOW() WHERE version = 1;
  END IF;
END $$;
```

**Acceptance**:
- ✅ Migration runs successfully first time
- ✅ Re-running migration has no effect (no errors)
- ✅ Schema migrations table tracks applied versions

---

## Monitoring & Alerts

### Key Metrics
1. **Error Rate**: % of requests failing
2. **Response Time**: P50, P95, P99 latencies
3. **Database Performance**: Query times, connection pool
4. **Queue Depth**: Pending jobs in background queues
5. **Webhook Failures**: Rate of webhook retries/failures

### Alert Thresholds
```yaml
alerts:
  error_rate:
    warning: 1% (over 5 minutes)
    critical: 5% (over 5 minutes)
  
  response_time:
    warning: P95 > 2s
    critical: P95 > 5s
  
  database:
    warning: avg_query_time > 500ms
    critical: connection_pool_exhausted
  
  queue:
    warning: depth > 10,000
    critical: depth > 50,000
  
  webhooks:
    warning: failure_rate > 5%
    critical: failure_rate > 20%
```

### Notification Channels
- **Slack**: All alerts
- **PagerDuty**: Critical alerts (24/7 on-call)
- **Email**: Warning alerts (during business hours)

---

## Rollback Checklist

### Before Deploying
- ✅ Feature flag enabled? (for gradual rollout)
- ✅ Database migrations idempotent?
- ✅ Rollback plan documented?
- ✅ Monitoring/alerts configured?
- ✅ Team notified of deployment?

### During Deployment
- ✅ Canary deployed to 10%
- ✅ Metrics stable for 1 hour
- ✅ No error spikes
- ✅ Gradually increase to 100%

### If Issues Detected
1. **Disable feature flag** (instant rollback)
2. **Check error logs** (identify root cause)
3. **Notify team** (Slack/PagerDuty)
4. **Fix issue** (code or hotfix)
5. **Redeploy canary** (test again)

### Post-Deployment
- ✅ Monitor for 24 hours
- ✅ Review error logs
- ✅ Check user feedback
- ✅ Document lessons learned

---

## Acceptance Criteria

### Deployment Process
- ✅ Expand-contract migrations testable locally
- ✅ Canary deployments configured in infrastructure
- ✅ Feature flags work in dev/staging/prod
- ✅ Rollback takes <5 minutes

### Database Migrations
- ✅ All migrations idempotent
- ✅ Long-running migrations batched
- ✅ No table locks on production

### Webhooks & Jobs
- ✅ Retries with exponential backoff
- ✅ Dead letter queue visible in Owner Console
- ✅ Manual retry possible

### Communication
- ✅ In-app banners for scheduled maintenance
- ✅ Status page publicly accessible
- ✅ Email templates for maintenance notifications

### Monitoring
- ✅ Alerts configured for key metrics
- ✅ On-call rotation defined
- ✅ Dashboards accessible to team
