# Incident Runbooks

**Version**: 1.0  
**Last Updated**: 2025-10-25  
**Owner**: DevOps & Security Team  
**Review Cadence**: Quarterly + After Each P0 Incident

---

## Document Purpose

This document provides **actionable playbooks** for the 5 most critical incident types in our school management system. Each runbook is designed to guide on-call engineers through detection, triage, containment, recovery, and postmortem.

**Related Documentation**:
- [INCIDENT_RESPONSE.md](./INCIDENT_RESPONSE.md) - General incident response framework
- [SECURITY.md](../SECURITY.md) - Security policies and contacts
- Stack: React + TypeScript + Supabase + Edge Functions (Deno)

---

## Quick Index

| Runbook | Severity | RTO | Owner |
|---------|----------|-----|-------|
| [A. Webhook Replay/Abuse](#runbook-a-webhook-replayabuse) | P0-P1 | 30 min | DevOps |
| [B. Payment Provider Outage](#runbook-b-payment-provider-outage) | P0 | 1 hour | DevOps + Finance |
| [C. RLS Breach/Misconfiguration](#runbook-c-rls-breach-or-misconfiguration) | P0 | 15 min | Security + DevOps |
| [D. Failed DB Migration/Rollback](#runbook-d-failed-db-migration--rollback) | P0-P1 | 2 hours | DevOps + DBA |
| [E. Suspected PII Exposure](#runbook-e-suspected-pii-exposure) | P0 | 1 hour | Security + Legal |

---

## Runbook A: Webhook Replay/Abuse

### Severity
**P0** if payment integrity compromised; **P1** if detecting anomalies

### Symptoms
- Duplicate payment records for same transaction reference
- Webhook endpoint receiving unusual volume (> 100 req/min)
- Failed HMAC signature validation logs
- Invoices marked as paid multiple times
- Webhook replay attacks detected in logs
- M-Pesa/Stripe callbacks with identical transaction IDs

### Triage Steps (5 minutes)

#### 1. Verify the Alert
```bash
# Check webhook function logs (last 1 hour)
supabase functions logs subscription-payment-webhook --tail

# Check for duplicate transaction refs
SELECT 
  transaction_ref, 
  COUNT(*) as occurrence_count, 
  array_agg(id) as payment_ids,
  array_agg(created_at) as timestamps
FROM subscription_payments
WHERE created_at > now() - interval '2 hours'
GROUP BY transaction_ref
HAVING COUNT(*) > 1
ORDER BY occurrence_count DESC;

# Check webhook request rate
SELECT 
  date_trunc('minute', created_at) as minute,
  COUNT(*) as webhook_calls
FROM subscription_payments
WHERE created_at > now() - interval '1 hour'
GROUP BY minute
ORDER BY webhook_calls DESC;
```

#### 2. Identify Attack Vector
```sql
-- Check for signature validation failures (requires audit log)
SELECT 
  created_at,
  metadata->>'source_ip' as ip,
  metadata->>'signature_valid' as valid,
  COUNT(*) as attempts
FROM billing_history
WHERE event_type = 'webhook_received'
AND created_at > now() - interval '1 hour'
GROUP BY created_at, ip, valid
ORDER BY attempts DESC;

-- Check for replay attempts (identical payloads)
SELECT 
  metadata->>'checksum' as payload_hash,
  COUNT(*) as replay_count,
  array_agg(created_at) as timestamps
FROM billing_history
WHERE event_type = 'webhook_received'
AND created_at > now() - interval '2 hours'
GROUP BY payload_hash
HAVING COUNT(*) > 1;
```

#### 3. Assess Financial Impact
```sql
-- Check overpaid invoices
SELECT 
  i.id,
  i.invoice_number,
  i.total_amount,
  i.paid_amount,
  (i.paid_amount - i.total_amount) as overpayment,
  i.organization_id
FROM subscription_invoices i
WHERE i.paid_amount > i.total_amount
AND i.updated_at > now() - interval '2 hours';

-- Sum total overpayments
SELECT 
  SUM(paid_amount - total_amount) as total_overpayment,
  COUNT(*) as affected_invoices
FROM subscription_invoices
WHERE paid_amount > total_amount
AND updated_at > now() - interval '2 hours';
```

### Containment Actions (Immediate)

#### 1. Stop Processing Webhooks (if active attack)
```bash
# Disable webhook function temporarily
# Option 1: Update function to reject all requests
cat > /tmp/emergency_disable.ts << 'EOF'
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
serve(() => {
  console.log("Webhook temporarily disabled for incident response");
  return new Response(
    JSON.stringify({ error: "Service temporarily unavailable" }), 
    { status: 503 }
  );
});
EOF

# Deploy emergency function
supabase functions deploy subscription-payment-webhook /tmp/emergency_disable.ts

# OR Option 2: Rotate webhook secret immediately
# Generate new secret: openssl rand -hex 32
# Update in Supabase Dashboard > Edge Functions > Secrets
# SUBSCRIPTION_PAYMENT_WEBHOOK_SECRET=<new_value>
```

#### 2. Block Malicious IPs (if identified)
```bash
# Update CORS/firewall rules in Edge Function
# Add IP blocklist to supabase/functions/_shared/ip-blocklist.ts
export const BLOCKED_IPS = [
  "203.0.113.42",  # Example malicious IP
  # Add identified attacker IPs
];

# Redeploy webhook with IP check
supabase functions deploy subscription-payment-webhook
```

#### 3. Add Idempotency Key Enforcement
```sql
-- Create idempotency tracking table (if not exists)
CREATE TABLE IF NOT EXISTS webhook_idempotency (
  transaction_ref TEXT PRIMARY KEY,
  payload_hash TEXT NOT NULL,
  processed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  webhook_type TEXT NOT NULL,
  response JSONB
);

CREATE INDEX IF NOT EXISTS idx_webhook_idempotency_processed 
ON webhook_idempotency(processed_at);

-- Add cleanup function for old entries (> 24 hours)
CREATE OR REPLACE FUNCTION cleanup_webhook_idempotency()
RETURNS void AS $$
BEGIN
  DELETE FROM webhook_idempotency 
  WHERE processed_at < now() - interval '24 hours';
END;
$$ LANGUAGE plpgsql;
```

### Recovery Steps

#### 1. Fix Duplicate Payments
```sql
-- Start transaction
BEGIN;

-- Identify duplicates and keep only the first
WITH duplicates AS (
  SELECT 
    transaction_ref,
    array_agg(id ORDER BY created_at) as payment_ids,
    COUNT(*) as count
  FROM subscription_payments
  WHERE created_at > now() - interval '4 hours'
  GROUP BY transaction_ref
  HAVING COUNT(*) > 1
)
-- Mark later payments as 'duplicate' status
UPDATE subscription_payments p
SET 
  status = 'duplicate',
  metadata = jsonb_set(
    COALESCE(metadata, '{}'::jsonb),
    '{incident}',
    '"webhook_replay_incident"'
  )
FROM duplicates d
WHERE p.transaction_ref = d.transaction_ref
AND p.id != d.payment_ids[1];  -- Keep first payment

-- Recalculate invoice paid amounts
UPDATE subscription_invoices i
SET paid_amount = (
  SELECT COALESCE(SUM(amount), 0)
  FROM subscription_payments p
  WHERE p.subscription_invoice_id = i.id
  AND p.status IN ('completed', 'cleared')
),
status = CASE
  WHEN paid_amount >= total_amount THEN 'paid'::invoice_status
  WHEN paid_amount > 0 THEN 'partial'::invoice_status
  ELSE 'pending'::invoice_status
END,
updated_at = now()
WHERE updated_at > now() - interval '4 hours';

COMMIT;
```

#### 2. Implement Webhook Deduplication
Update `supabase/functions/subscription-payment-webhook/index.ts`:

```typescript
// Add at start of webhook handler (after HMAC verification)
const { transactionRef, payloadChecksum } = payload;

// Check idempotency
const { data: existing } = await supabase
  .from('webhook_idempotency')
  .select('response')
  .eq('transaction_ref', transactionRef)
  .single();

if (existing) {
  console.log('Duplicate webhook ignored', { transactionRef });
  return new Response(
    JSON.stringify(existing.response),
    { headers: corsHeaders, status: 200 }
  );
}

// Process webhook...
// After successful processing:
await supabase.from('webhook_idempotency').insert({
  transaction_ref: transactionRef,
  payload_hash: payloadChecksum,
  webhook_type: 'subscription_payment',
  response: { success: true, payment_id: payment.id }
});
```

#### 3. Re-enable Webhook (after fixes deployed)
```bash
# Deploy fixed webhook function
supabase functions deploy subscription-payment-webhook

# Verify deployment
curl -X POST https://<project-ref>.supabase.co/functions/v1/subscription-payment-webhook/health \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY"

# Monitor logs for 15 minutes
supabase functions logs subscription-payment-webhook --tail
```

### Postmortem Checklist

- [ ] Document attack timeline (first occurrence, detection, mitigation)
- [ ] Calculate financial impact (overpayments, refund liability)
- [ ] Review HMAC signature validation implementation
- [ ] Verify timestamp validation in webhook handler (reject old requests)
- [ ] Add rate limiting per IP/transaction ref
- [ ] Implement nonce/replay token system
- [ ] Update webhook documentation with security best practices
- [ ] Notify affected organizations if data integrity compromised
- [ ] Review access logs for other webhook endpoints
- [ ] Add monitoring alert for duplicate transaction refs (> 2 in 5 min)

### Owner & SLA

**Primary Owner**: DevOps Lead  
**Secondary**: Security Engineer  
**Notify**: Finance Team (if financial impact > KES 50,000)  
**RTO**: 30 minutes (containment), 4 hours (full recovery)  
**RPO**: 0 (no data loss acceptable)

---

## Runbook B: Payment Provider Outage

### Severity
**P0** - Payment processing down affects revenue and user operations

### Symptoms
- M-Pesa STK Push failures (Connection timeout, API errors)
- Stripe checkout sessions failing to create
- Webhook callbacks stopped arriving (no payments for > 15 minutes)
- Payment provider status page shows degradation
- Users reporting "Payment method unavailable"
- Increased support tickets about payment failures

### Triage Steps (5 minutes)

#### 1. Verify Provider Status
```bash
# Check M-Pesa Daraja API status
curl -I https://api.safaricom.co.ke/health
# Expected: 200 OK (or check official status page)

# Check Stripe status
curl https://status.stripe.com/api/v2/status.json | jq '.page.name, .status.indicator'
# Expected: "All Systems Operational"

# Check our payment function logs
supabase functions logs mpesa-stk-push --tail
supabase functions logs stripe-checkout --tail
```

#### 2. Assess Impact Scope
```sql
-- Check failed payment attempts (last 30 min)
SELECT 
  payment_method,
  status,
  COUNT(*) as attempts,
  COUNT(DISTINCT student_id) as affected_users
FROM payments
WHERE created_at > now() - interval '30 minutes'
GROUP BY payment_method, status;

-- Check pending invoices that need payment
SELECT 
  COUNT(*) as pending_invoices,
  SUM(total_amount - COALESCE(paid_amount, 0)) as pending_amount
FROM invoices
WHERE status IN ('pending', 'partial', 'overdue')
AND due_date <= CURRENT_DATE + interval '7 days';

-- Check subscription invoices at risk
SELECT 
  COUNT(*) as at_risk_subscriptions,
  SUM(total_amount) as revenue_at_risk
FROM subscription_invoices
WHERE status = 'pending'
AND due_date <= CURRENT_DATE
AND created_at < now() - interval '3 days';
```

#### 3. Determine Root Cause
```bash
# Test M-Pesa access token generation
curl -X GET https://api.safaricom.co.ke/oauth/v1/generate?grant_type=client_credentials \
  -u "<MPESA_CONSUMER_KEY>:<MPESA_CONSUMER_SECRET>" \
  -H "Content-Type: application/json"

# Test Stripe API
curl https://api.stripe.com/v1/checkout/sessions \
  -u "<STRIPE_SECRET_KEY>:" \
  -X POST \
  -d "success_url=https://example.com/success" \
  -d "cancel_url=https://example.com/cancel" \
  -d "mode=payment" \
  -d "line_items[0][price]=price_test"

# Check Edge Function environment variables
echo "Verify these secrets are set:"
echo "- MPESA_CONSUMER_KEY"
echo "- MPESA_CONSUMER_SECRET"
echo "- MPESA_SHORTCODE"
echo "- MPESA_PASSKEY"
echo "- STRIPE_SECRET_KEY"
echo "- STRIPE_PUBLISHABLE_KEY"
```

### Containment Actions (Immediate)

#### 1. Enable Manual Payment Recording
```sql
-- Grant finance team ability to manually record payments
-- (This should already exist; verify permissions)
SELECT 
  grantee,
  privilege_type
FROM information_schema.role_table_grants
WHERE table_name = 'payments'
AND grantee IN ('finance_team', 'authenticated');

-- Add audit trail for manual payments
CREATE TABLE IF NOT EXISTS manual_payment_audit (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_id UUID REFERENCES payments(id),
  recorded_by UUID REFERENCES profiles(id),
  recorded_at TIMESTAMPTZ DEFAULT now(),
  verification_method TEXT,
  evidence_url TEXT,
  notes TEXT
);
```

#### 2. Update Status Page
```markdown
🔴 PAYMENT PROCESSING DEGRADED

Issue: Payment provider experiencing technical difficulties
Impact: Online payments temporarily unavailable
Workaround: Please use the following alternatives:
  1. Bank transfer to: [Account Details]
  2. Manual payment at school office
  3. Wait for system restoration (ETA: monitoring provider)
  
How to record manual payment:
  1. Make payment via alternative method
  2. Email receipt to finance@school.example.com
  3. Quote your invoice number
  4. Payment will be reconciled within 24 hours

Next Update: [TIME]
```

#### 3. Queue Failed Payment Attempts
```sql
-- Create payment retry queue
CREATE TABLE IF NOT EXISTS payment_retry_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_id UUID REFERENCES invoices(id),
  student_id UUID REFERENCES students(id),
  amount NUMERIC(10, 2) NOT NULL,
  payment_method TEXT NOT NULL,
  phone_number TEXT,
  metadata JSONB,
  attempts INT DEFAULT 0,
  status TEXT DEFAULT 'queued',  -- queued, processing, completed, failed
  scheduled_for TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Insert failed attempts from last hour
INSERT INTO payment_retry_queue (invoice_id, student_id, amount, payment_method, phone_number, metadata)
SELECT 
  invoice_id,
  student_id,
  amount,
  payment_method,
  phone_number,
  metadata
FROM payments
WHERE status = 'failed'
AND created_at > now() - interval '1 hour'
AND payment_method IN ('mpesa', 'stripe')
ON CONFLICT DO NOTHING;
```

### Recovery Steps

#### 1. Test Payment Provider Restoration
```bash
# Create test payment (small amount)
# M-Pesa test
curl -X POST https://<project>.supabase.co/functions/v1/mpesa-stk-push \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "phone_number": "254712345678",  # Use test number
    "amount": 10,
    "invoice_id": "<test_invoice_id>",
    "reference": "TEST_RECOVERY"
  }'

# Monitor for callback
supabase functions logs mpesa-callback --tail

# Stripe test
curl -X POST https://<project>.supabase.co/functions/v1/stripe-checkout \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "invoice_id": "<test_invoice_id>",
    "success_url": "https://school.example.com/success",
    "cancel_url": "https://school.example.com/cancel"
  }'
```

#### 2. Process Retry Queue
Create edge function: `supabase/functions/process-payment-retry-queue/index.ts`

```typescript
import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from '@supabase/supabase-js@2.58.0'

serve(async (req) => {
  const supabase = createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  );

  // Get queued payments
  const { data: queued } = await supabase
    .from('payment_retry_queue')
    .select('*')
    .eq('status', 'queued')
    .lt('attempts', 3)
    .lte('scheduled_for', new Date().toISOString())
    .limit(50);

  if (!queued) return new Response(JSON.stringify({ processed: 0 }));

  let processed = 0;
  for (const item of queued) {
    try {
      // Mark as processing
      await supabase.from('payment_retry_queue')
        .update({ status: 'processing', attempts: item.attempts + 1 })
        .eq('id', item.id);

      // Invoke payment function
      const { data, error } = await supabase.functions.invoke(
        item.payment_method === 'mpesa' ? 'mpesa-stk-push' : 'stripe-checkout',
        { body: { ...item.metadata, invoice_id: item.invoice_id } }
      );

      if (error) throw error;

      // Mark as completed
      await supabase.from('payment_retry_queue')
        .update({ status: 'completed' })
        .eq('id', item.id);

      processed++;
    } catch (error) {
      // Reschedule or mark as failed
      const status = item.attempts >= 2 ? 'failed' : 'queued';
      const scheduledFor = new Date(Date.now() + 15 * 60 * 1000); // 15 min delay

      await supabase.from('payment_retry_queue')
        .update({ status, scheduled_for: scheduledFor })
        .eq('id', item.id);
    }
  }

  return new Response(JSON.stringify({ processed }));
});
```

```bash
# Deploy retry processor
supabase functions deploy process-payment-retry-queue

# Invoke manually or set up cron
supabase functions invoke process-payment-retry-queue
```

#### 3. Reconcile Manual Payments
```sql
-- Finance team reviews manual_payment_audit and updates invoices
-- Create reconciliation report
SELECT 
  i.invoice_number,
  i.student_id,
  s.name as student_name,
  i.total_amount,
  i.paid_amount,
  i.status,
  mpa.verification_method,
  mpa.recorded_at,
  p.name as recorded_by
FROM invoices i
JOIN students s ON s.id = i.student_id
LEFT JOIN manual_payment_audit mpa ON mpa.payment_id IN (
  SELECT id FROM payments WHERE invoice_id = i.id
)
LEFT JOIN profiles p ON p.id = mpa.recorded_by
WHERE i.updated_at > now() - interval '24 hours'
AND mpa.recorded_at IS NOT NULL
ORDER BY mpa.recorded_at DESC;
```

### Postmortem Checklist

- [ ] Document outage duration and provider incident report link
- [ ] Calculate revenue impact (delayed payments, failed transactions)
- [ ] Review retry logic and exponential backoff implementation
- [ ] Add health check monitoring for payment providers (every 5 min)
- [ ] Test failover to alternative payment method (if available)
- [ ] Update payment UI to show provider status before checkout
- [ ] Create customer communication templates for future outages
- [ ] Review SLA with payment provider and escalation process
- [ ] Verify all manual payments reconciled correctly
- [ ] Update payment provider credentials rotation schedule

### Owner & SLA

**Primary Owner**: DevOps Lead + Finance Manager  
**Secondary**: Backend Engineer  
**Notify**: Executive Team (if outage > 1 hour), All Users (via email)  
**RTO**: 1 hour (containment + workaround), 24 hours (full reconciliation)  
**RPO**: 0 (all payment intents must be preserved for retry)

---

## Runbook C: RLS Breach or Misconfiguration

### Severity
**P0** - Critical security incident with potential data exposure

### Symptoms
- User reports seeing data from other tenants/schools
- Audit logs show cross-tenant data access
- RLS policy violation logs in Supabase
- Failed database queries with "permission denied" for legitimate users
- New migration disabled RLS on critical table
- Bulk data export shows unauthorized records
- Security scan detects missing RLS policies

### Triage Steps (2 minutes - URGENT)

#### 1. Identify Affected Tables
```sql
-- Check ALL tables for RLS status
SELECT 
  schemaname,
  tablename,
  rowsecurity AS rls_enabled,
  (SELECT COUNT(*) 
   FROM pg_policies 
   WHERE schemaname = pt.schemaname 
   AND tablename = pt.tablename) AS policy_count
FROM pg_tables pt
WHERE schemaname = 'public'
ORDER BY rls_enabled, tablename;

-- CRITICAL: Identify tables with RLS disabled
SELECT 
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
AND rowsecurity = false
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;
```

#### 2. Check for Data Exposure
```sql
-- Review recent queries (last 15 minutes)
SELECT 
  usename,
  application_name,
  client_addr,
  state,
  query,
  query_start
FROM pg_stat_activity
WHERE state != 'idle'
AND usename != 'postgres'
AND query_start > now() - interval '15 minutes'
ORDER BY query_start DESC;

-- Check audit logs for suspicious access
SELECT 
  u.email,
  a.action,
  a.entity_type,
  a.entity_id,
  a.metadata->>'tenant_id' as accessed_tenant,
  u.tenant_id as user_tenant,
  a.created_at
FROM activities a
JOIN profiles u ON u.id = a.user_id
WHERE a.created_at > now() - interval '30 minutes'
AND (a.metadata->>'tenant_id')::uuid != u.tenant_id  -- Cross-tenant access
ORDER BY a.created_at DESC
LIMIT 100;
```

#### 3. Identify Root Cause
```bash
# Check recent migrations
ls -lth supabase/migrations/ | head -10

# Review last migration
LAST_MIGRATION=$(ls -t supabase/migrations/*.sql | head -1)
echo "Last migration: $LAST_MIGRATION"
grep -i "alter table\|drop policy\|disable.*row level security" "$LAST_MIGRATION"

# Check git log for RLS changes
git log --oneline --all -S "ROW LEVEL SECURITY" --since="24 hours ago"
```

### Containment Actions (IMMEDIATE - 5 minutes)

#### 1. Enable RLS on ALL Tables
```sql
-- EMERGENCY: Enable RLS on all public tables immediately
DO $$
DECLARE
  t record;
BEGIN
  FOR t IN 
    SELECT tablename 
    FROM pg_tables 
    WHERE schemaname = 'public' 
    AND rowsecurity = false
  LOOP
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY;', t.tablename);
    RAISE NOTICE 'Enabled RLS on: %', t.tablename;
  END LOOP;
END $$;

-- Verify all tables now have RLS
SELECT tablename
FROM pg_tables
WHERE schemaname = 'public'
AND rowsecurity = false;
-- Should return 0 rows
```

#### 2. Revoke Public Access
```sql
-- Immediately revoke any dangerous grants
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;

-- Grant only SELECT (read) temporarily while we verify policies
GRANT SELECT ON ALL TABLES IN SCHEMA public TO authenticated;
```

#### 3. Block Affected Users (if malicious access detected)
```sql
-- Identify potentially compromised accounts
SELECT 
  DISTINCT u.id,
  u.email,
  u.tenant_id,
  COUNT(*) as suspicious_actions
FROM activities a
JOIN profiles u ON u.id = a.user_id
WHERE a.created_at > now() - interval '1 hour'
AND (a.metadata->>'tenant_id')::uuid != u.tenant_id
GROUP BY u.id, u.email, u.tenant_id
ORDER BY suspicious_actions DESC;

-- Temporarily disable accounts (if needed)
UPDATE auth.users
SET banned_until = now() + interval '2 hours',
    updated_at = now()
WHERE id IN (
  -- List of compromised user IDs
  SELECT id FROM profiles WHERE email IN ('suspicious@example.com')
);
```

### Recovery Steps

#### 4. Restore Missing RLS Policies

Review and apply tenant isolation policies:

```sql
-- TEMPLATE: Tenant-scoped tables
DO $$
DECLARE
  tables text[] := ARRAY['profiles', 'students', 'teachers', 'invoices', 
                          'payments', 'assessments', 'grades', 'attendance_records',
                          'class_sections', 'enrollments', 'subjects', 'terms',
                          'activities', 'notifications'];
  t text;
BEGIN
  FOREACH t IN ARRAY tables LOOP
    -- Drop existing policies (idempotent)
    EXECUTE format('DROP POLICY IF EXISTS tenant_isolation ON public.%I;', t);
    
    -- Create tenant isolation policy
    EXECUTE format('
      CREATE POLICY tenant_isolation ON public.%I
      FOR ALL
      USING (tenant_id = (SELECT tenant_id FROM auth.users WHERE id = auth.uid()))
      WITH CHECK (tenant_id = (SELECT tenant_id FROM auth.users WHERE id = auth.uid()));
    ', t);
    
    RAISE NOTICE 'Applied tenant_isolation policy to: %', t;
  END LOOP;
END $$;

-- Verify policies applied
SELECT 
  schemaname,
  tablename,
  policyname,
  permissive,
  roles,
  cmd,
  qual,
  with_check
FROM pg_policies
WHERE schemaname = 'public'
AND policyname = 'tenant_isolation'
ORDER BY tablename;
```

#### 5. Apply Role-Based Policies
```sql
-- Admin override policy (for tenant admins)
CREATE OR REPLACE FUNCTION is_tenant_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM profiles
    WHERE id = auth.uid()
    AND role IN ('super_admin', 'tenant_admin', 'school_admin')
  );
$$ LANGUAGE sql SECURITY DEFINER;

-- Example: Students table with role-based access
DROP POLICY IF EXISTS students_select_policy ON public.students;
CREATE POLICY students_select_policy ON public.students
FOR SELECT
USING (
  tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())
  AND (
    -- Students can see themselves
    profile_id = auth.uid()
    -- Teachers can see their students
    OR EXISTS (
      SELECT 1 FROM profiles p
      WHERE p.id = auth.uid()
      AND p.role IN ('teacher', 'school_admin', 'tenant_admin', 'super_admin')
    )
    -- Parents can see their children
    OR EXISTS (
      SELECT 1 FROM parent_student_relationship psr
      JOIN profiles p ON p.id = psr.parent_profile_id
      WHERE p.id = auth.uid()
      AND psr.student_id = students.id
    )
  )
);

-- Repeat for other tables with role-specific logic
```

#### 6. Grant Proper Permissions
```sql
-- Restore authenticated user permissions
GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;

-- Verify service role has full access (for Edge Functions)
-- This should already be configured, but verify:
SELECT 
  grantee,
  privilege_type,
  table_name
FROM information_schema.role_table_grants
WHERE grantee = 'service_role'
AND table_schema = 'public'
LIMIT 10;
```

### Postmortem Checklist

- [ ] Identify all users who accessed data across tenant boundaries
- [ ] Determine scope of data exposure (which records, which tenants)
- [ ] Review all recent migrations for RLS changes
- [ ] Audit all policies on critical tables (students, invoices, payments, grades)
- [ ] Run comprehensive RLS test suite across all tables
- [ ] Document the breach timeline and root cause
- [ ] Notify affected tenants/users per GDPR/data breach laws (if PII exposed)
- [ ] File security incident report with leadership
- [ ] Add pre-commit hook to block migrations that disable RLS
- [ ] Implement automated RLS policy verification in CI/CD
- [ ] Add Supabase dashboard monitoring for RLS status changes
- [ ] Review backup/restore procedures to include RLS policy backup
- [ ] Schedule security training for developers on RLS best practices

### Owner & SLA

**Primary Owner**: Security Engineer + DevOps Lead  
**Secondary**: Database Administrator  
**Notify**: CTO, Legal Team, Data Protection Officer (immediate)  
**RTO**: 15 minutes (containment - enable RLS), 4 hours (policy restoration)  
**RPO**: 0 (no data loss), but potential data exposure must be documented  
**Compliance**: May require breach notification under GDPR/CCPA if PII exposed

---

## Runbook D: Failed DB Migration / Rollback

### Severity
**P0** if migration breaks production; **P1** if staging/dev issue

### Symptoms
- Application errors after deployment: "relation does not exist", "column not found"
- Supabase migration job failed
- Edge functions returning 500 errors
- TypeScript compilation errors referencing database types
- RLS policies referencing dropped columns
- Foreign key constraint violations
- Data inconsistencies after migration

### Triage Steps (5 minutes)

#### 1. Identify Failed Migration
```bash
# Check Supabase migration history
supabase db remote commit --list

# Or query directly
psql $SUPABASE_DB_URL -c "
SELECT 
  version,
  name,
  executed_at,
  execution_time_ms
FROM supabase_migrations.schema_migrations
ORDER BY executed_at DESC
LIMIT 10;
"

# Review migration logs from dashboard
# Supabase Dashboard > Database > Migrations
```

#### 2. Assess Database State
```sql
-- Check for broken foreign keys
SELECT 
  tc.table_name, 
  tc.constraint_name,
  kcu.column_name,
  ccu.table_name AS foreign_table_name,
  ccu.column_name AS foreign_column_name 
FROM information_schema.table_constraints AS tc 
JOIN information_schema.key_column_usage AS kcu
  ON tc.constraint_name = kcu.constraint_name
JOIN information_schema.constraint_column_usage AS ccu
  ON ccu.constraint_name = tc.constraint_name
WHERE tc.constraint_type = 'FOREIGN KEY'
AND tc.table_schema = 'public';

-- Check for invalid constraints
SELECT 
  conname AS constraint_name,
  conrelid::regclass AS table_name,
  convalidated
FROM pg_constraint
WHERE convalidated = false;

-- Check for tables with data but no RLS
SELECT 
  t.tablename,
  t.rowsecurity,
  (SELECT COUNT(*) FROM pg_policies p 
   WHERE p.schemaname = t.schemaname 
   AND p.tablename = t.tablename) AS policy_count,
  (SELECT reltuples::bigint 
   FROM pg_class 
   WHERE oid = (t.schemaname||'.'||t.tablename)::regclass) AS row_count
FROM pg_tables t
WHERE t.schemaname = 'public'
AND t.rowsecurity = false
ORDER BY row_count DESC;
```

#### 3. Check Application Impact
```bash
# Test API endpoints
curl https://<project>.supabase.co/rest/v1/students \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer $USER_JWT"

# Check Edge Function logs for errors
supabase functions logs --tail | grep -i error

# Check TypeScript types (if auto-generated)
grep "export interface" src/integrations/supabase/types.ts | wc -l
```

### Containment Actions (Immediate)

#### 1. Stop Further Deployments
```bash
# If using CI/CD, pause the pipeline
# GitHub Actions: Disable workflow
# CircleCI: Hold pipeline
# Manual: Add .deployment-lock file

touch .deployment-lock
git add .deployment-lock
git commit -m "Emergency: Lock deployments during incident"
git push
```

#### 2. Assess Rollback Feasibility
```sql
-- Check if migration is reversible (no data loss)
-- Review the failed migration file
-- Questions to answer:
-- 1. Did it drop columns/tables with data?
-- 2. Did it modify existing data (UPDATE/DELETE)?
-- 3. Are there dependent objects (views, functions, policies)?

-- Check for data in potentially dropped columns
-- (Replace 'table_name' and 'column_name' with actual values)
-- This only works if column still exists
SELECT COUNT(*), COUNT(column_name) AS non_null_count
FROM table_name
WHERE created_at > now() - interval '7 days';
```

#### 3. Create Backup Before Rollback
```bash
# Immediate backup via Supabase dashboard
# Dashboard > Database > Backups > Create Backup Now

# Or via CLI (if configured)
pg_dump $SUPABASE_DB_URL > "backup_$(date +%Y%m%d_%H%M%S).sql"

# Backup specific tables if needed
pg_dump -t students -t invoices -t payments $SUPABASE_DB_URL > critical_tables_backup.sql
```

### Recovery Steps

#### Option A: Rollback Migration (if safe)

```sql
-- Manual rollback template (customize per migration)
BEGIN;

-- 1. Restore dropped columns (if data exists in backup)
ALTER TABLE students ADD COLUMN IF NOT EXISTS old_column_name TEXT;

-- 2. Restore dropped tables
CREATE TABLE IF NOT EXISTS old_table_name (
  -- Schema from backup
);

-- 3. Remove added columns (if they caused issues)
ALTER TABLE invoices DROP COLUMN IF EXISTS new_problematic_column;

-- 4. Restore old constraints
ALTER TABLE payments 
  DROP CONSTRAINT IF EXISTS new_constraint,
  ADD CONSTRAINT old_constraint CHECK (amount > 0);

-- 5. Restore RLS policies (from previous migration)
CREATE POLICY old_policy_name ON students
FOR SELECT USING (tenant_id = auth.uid());

-- 6. Record rollback in migration history
INSERT INTO supabase_migrations.schema_migrations (version, name, executed_at)
VALUES (
  'rollback_' || to_char(now(), 'YYYYMMDDHH24MISS'),
  'Rollback of migration [migration_name]',
  now()
);

COMMIT;
```

#### Option B: Forward Fix (if rollback not safe)

```sql
-- Fix migration errors by moving forward
BEGIN;

-- Example: Rename instead of drop
ALTER TABLE students RENAME COLUMN dropped_column TO deprecated_column;
-- Mark as deprecated in documentation

-- Example: Add back required constraint
ALTER TABLE invoices 
ADD CONSTRAINT invoices_tenant_id_fkey 
FOREIGN KEY (tenant_id) REFERENCES tenants(id);

-- Example: Fix RLS policy referencing wrong column
DROP POLICY IF EXISTS broken_policy ON students;
CREATE POLICY fixed_policy ON students
FOR ALL USING (
  tenant_id = (SELECT tenant_id FROM profiles WHERE id = auth.uid())
);

COMMIT;
```

#### Option C: Restore from Backup (last resort)

```bash
# WARNING: This will lose all data since backup timestamp

# 1. Download backup from Supabase Dashboard
# Dashboard > Database > Backups > Download

# 2. Restore to new instance (recommended) or current instance
# Create new Supabase project (staging)
supabase projects create restored-db --org-id <org>

# Restore backup
psql $NEW_SUPABASE_DB_URL < backup_file.sql

# 3. Verify data integrity
psql $NEW_SUPABASE_DB_URL -c "
SELECT 
  (SELECT COUNT(*) FROM students) AS students,
  (SELECT COUNT(*) FROM invoices) AS invoices,
  (SELECT COUNT(*) FROM payments) AS payments;
"

# 4. Update application to point to new database (if using new instance)
# Update SUPABASE_URL and SUPABASE_ANON_KEY in environment
# Redeploy application

# 5. Migrate forward from last good state
supabase db push
```

### Prevention Measures

#### 1. Add Pre-Migration Checks

Create `supabase/migrations/migration_safety_check.sql`:

```sql
-- Run this before every migration
DO $$
BEGIN
  -- Check: All tables have RLS enabled
  IF EXISTS (
    SELECT 1 FROM pg_tables 
    WHERE schemaname = 'public' 
    AND rowsecurity = false
  ) THEN
    RAISE EXCEPTION 'Safety check failed: Some tables have RLS disabled';
  END IF;

  -- Check: No orphaned foreign keys
  IF EXISTS (
    SELECT 1
    FROM information_schema.table_constraints AS tc 
    JOIN information_schema.key_column_usage AS kcu
      ON tc.constraint_name = kcu.constraint_name
    WHERE tc.constraint_type = 'FOREIGN KEY'
    AND NOT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = kcu.table_schema
      AND table_name = kcu.table_name
      AND column_name = kcu.column_name
    )
  ) THEN
    RAISE EXCEPTION 'Safety check failed: Orphaned foreign keys detected';
  END IF;

  -- Check: Critical tables exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.tables 
    WHERE table_schema = 'public' 
    AND table_name IN ('profiles', 'students', 'invoices', 'payments')
    GROUP BY table_schema
    HAVING COUNT(*) = 4
  ) THEN
    RAISE EXCEPTION 'Safety check failed: Critical tables missing';
  END IF;

  RAISE NOTICE 'Migration safety checks passed';
END $$;
```

#### 2. Add Migration Testing Script

Create `.github/workflows/test-migrations.yml`:

```yaml
name: Test Database Migrations

on:
  pull_request:
    paths:
      - 'supabase/migrations/**'

jobs:
  test-migration:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Supabase CLI
        uses: supabase/setup-cli@v1
        
      - name: Start local Supabase
        run: supabase start
        
      - name: Apply migrations
        run: supabase db push
        
      - name: Run migration tests
        run: |
          # Test RLS policies
          supabase db test
          
          # Test data integrity
          psql $SUPABASE_DB_URL -f tests/migration_tests.sql
          
      - name: Generate new types
        run: supabase gen types typescript --local > types.ts
        
      - name: Check for type changes
        run: git diff --exit-code types.ts || echo "Types changed - review required"
```

#### 3. Create Rollback Migrations

For every migration, create a corresponding rollback:

```bash
# Example: Create migration pair
supabase migration create add_student_grade_column

# Manually create rollback
cat > "supabase/migrations/$(date +%Y%m%d%H%M%S)_rollback_add_student_grade_column.sql" << 'EOF'
-- Rollback for: add_student_grade_column
BEGIN;

ALTER TABLE students DROP COLUMN IF EXISTS grade_level;

-- Record rollback
INSERT INTO migration_rollbacks (
  original_migration,
  rollback_migration,
  rollback_safe,
  notes
) VALUES (
  'add_student_grade_column',
  'rollback_add_student_grade_column',
  true,
  'Safe to rollback - no data loss'
);

COMMIT;
EOF
```

### Postmortem Checklist

- [ ] Document exact migration that failed and error messages
- [ ] Identify why migration passed local testing but failed in production
- [ ] Calculate data loss (if any) and business impact
- [ ] Review migration approval process
- [ ] Add specific test case for this failure scenario
- [ ] Update migration documentation with lessons learned
- [ ] Verify all dependent systems (Edge Functions, frontend) are working
- [ ] Re-generate TypeScript types from database schema
- [ ] Test full user flow end-to-end
- [ ] Schedule post-incident review with engineering team
- [ ] Update migration checklist with new safety checks
- [ ] Consider schema versioning strategy (Liquibase, Flyway)

### Owner & SLA

**Primary Owner**: Database Administrator + Backend Lead  
**Secondary**: DevOps Engineer  
**Notify**: Engineering Team (immediate), Users (if downtime > 30 min)  
**RTO**: 2 hours (rollback or forward fix), 8 hours (restore from backup)  
**RPO**: Last backup (typically < 24 hours) - may lose recent data  
**Testing**: All migrations must pass staging tests before production

---

## Runbook E: Suspected PII Exposure

### Severity
**P0** - Legal and compliance critical incident

### Symptoms
- User reports receiving another user's personal data
- Audit log shows unauthorized PII access
- Exposed API endpoint returning unmasked PII
- Database dump/backup leaked to unauthorized party
- Email sent to wrong recipient containing student/parent data
- Public S3 bucket or storage container with PII files
- Third-party integration sending PII without consent
- Cross-tenant data leak in exports or reports

### Triage Steps (IMMEDIATE - 10 minutes)

#### 1. Confirm PII Exposure
```sql
-- Check recent data access patterns
SELECT 
  u.email AS accessor,
  u.role,
  u.tenant_id AS accessor_tenant,
  a.entity_type,
  a.entity_id,
  a.action,
  a.metadata->>'accessed_fields' AS fields,
  a.metadata->>'record_tenant_id' AS record_tenant,
  a.created_at,
  a.ip_address
FROM activities a
JOIN profiles u ON u.id = a.user_id
WHERE a.created_at > now() - interval '2 hours'
AND a.entity_type IN ('student', 'parent', 'invoice', 'payment')
AND a.action IN ('view', 'export', 'download')
ORDER BY a.created_at DESC
LIMIT 200;

-- Identify cross-tenant access (potential breach)
SELECT 
  u.email,
  u.tenant_id AS user_tenant,
  a.entity_type,
  a.metadata->>'tenant_id' AS accessed_tenant,
  COUNT(*) AS suspicious_accesses
FROM activities a
JOIN profiles u ON u.id = a.user_id
WHERE a.created_at > now() - interval '24 hours'
AND (a.metadata->>'tenant_id')::uuid IS NOT NULL
AND (a.metadata->>'tenant_id')::uuid != u.tenant_id
GROUP BY u.email, u.tenant_id, a.entity_type, a.metadata->>'tenant_id'
HAVING COUNT(*) > 0;
```

#### 2. Identify Exposed Data

Define PII fields to check:
- Student: name, date_of_birth, address, phone, email, national_id, medical_info
- Parent: name, phone, email, address, id_number
- Financial: payment card details, bank account numbers
- Academic: grades, disciplinary records, special needs info

```sql
-- Check if exposed records contain sensitive PII
-- Example for students table
SELECT 
  id,
  tenant_id,
  name,
  date_of_birth,
  email,
  phone_number,
  national_id,
  address,
  CASE 
    WHEN medical_info IS NOT NULL THEN 'HAS_MEDICAL_INFO'
    ELSE 'NO_MEDICAL_INFO'
  END AS medical_status,
  CASE
    WHEN special_needs IS NOT NULL THEN 'HAS_SPECIAL_NEEDS'
    ELSE 'NO_SPECIAL_NEEDS'
  END AS special_needs_status
FROM students
WHERE id IN (
  -- List of potentially exposed student IDs from audit log
  SELECT (metadata->>'entity_id')::uuid 
  FROM activities 
  WHERE created_at > now() - interval '2 hours'
  AND entity_type = 'student'
);
```

#### 3. Determine Exposure Scope

```sql
-- Count affected records by type
SELECT 
  entity_type,
  COUNT(DISTINCT entity_id) AS unique_records_accessed,
  COUNT(DISTINCT user_id) AS unique_accessors,
  COUNT(DISTINCT ip_address) AS unique_ips,
  MIN(created_at) AS first_access,
  MAX(created_at) AS last_access
FROM activities
WHERE created_at > now() - interval '24 hours'
AND entity_type IN ('student', 'parent', 'invoice', 'payment')
GROUP BY entity_type;

-- Identify affected tenants/organizations
SELECT DISTINCT
  o.id,
  o.name,
  o.billing_contact_email,
  COUNT(DISTINCT a.entity_id) AS exposed_records
FROM activities a
JOIN profiles u ON u.id = a.user_id
JOIN organizations o ON o.id = u.tenant_id
WHERE a.created_at > now() - interval '24 hours'
AND (a.metadata->>'tenant_id')::uuid != u.tenant_id
GROUP BY o.id, o.name, o.billing_contact_email;
```

### Containment Actions (IMMEDIATE)

#### 1. Stop Data Leak

```sql
-- Revoke access from compromised accounts
UPDATE auth.users
SET banned_until = now() + interval '24 hours',
    updated_at = now()
WHERE id IN (
  SELECT DISTINCT user_id 
  FROM activities 
  WHERE created_at > now() - interval '2 hours'
  AND (metadata->>'tenant_id')::uuid IS NOT NULL
  AND (metadata->>'tenant_id')::uuid != (
    SELECT tenant_id FROM profiles WHERE id = activities.user_id
  )
);

-- Force re-authentication for all users (if wide breach)
UPDATE auth.users
SET updated_at = now();  -- Invalidates existing sessions
```

#### 2. Disable Vulnerable Endpoint

```bash
# If exposure via API endpoint
# Option 1: Deploy emergency fix to mask PII
git checkout -b emergency/pii-masking

# Edit the vulnerable endpoint to mask PII
# Example: src/api/students.ts
# Replace: return student
# With: return maskPII(student)

git commit -am "Emergency: Mask PII in student endpoint"
git push origin emergency/pii-masking

# Deploy immediately
npm run build
# Deploy to production

# Option 2: Disable endpoint temporarily
# Add to Edge Function
if (req.url.includes('/vulnerable-endpoint')) {
  return new Response(
    JSON.stringify({ error: 'Temporarily disabled for security' }),
    { status: 503 }
  );
}
```

#### 3. Secure Exposed Data

```bash
# If data exposed in file storage
# Check for public buckets
supabase storage list-buckets

# Make all buckets private
supabase storage update-bucket student-documents --public false
supabase storage update-bucket parent-uploads --public false

# Check for publicly accessible files
# Remove public access
gsutil iam ch -d allUsers:objectViewer gs://bucket-name
# Or for S3:
aws s3api put-bucket-acl --bucket bucket-name --acl private
```

### Recovery Steps

#### 1. Implement PII Masking

Create utility function: `src/lib/pii-masking.ts`

```typescript
interface PIIMaskingRules {
  full: string[];      // Fully mask these fields
  partial: string[];   // Partially mask these fields
  hash: string[];      // Hash these fields
}

const STUDENT_PII_RULES: PIIMaskingRules = {
  full: ['national_id', 'medical_info', 'ssn'],
  partial: ['phone_number', 'email', 'address'],
  hash: ['id_number']
};

export function maskPII<T extends Record<string, any>>(
  data: T,
  rules: PIIMaskingRules,
  userRole: string
): T {
  // Admins see full data
  if (['super_admin', 'tenant_admin'].includes(userRole)) {
    return data;
  }

  const masked = { ...data };

  // Full masking
  rules.full.forEach(field => {
    if (masked[field]) {
      masked[field] = '***REDACTED***';
    }
  });

  // Partial masking
  rules.partial.forEach(field => {
    if (masked[field]) {
      if (field === 'phone_number') {
        // +254712345678 -> +254****5678
        masked[field] = masked[field].replace(/(\+\d{3})(\d+)(\d{4})/, '$1****$3');
      } else if (field === 'email') {
        // john.doe@example.com -> j***@example.com
        masked[field] = masked[field].replace(/^(.)(.*)(@.*)$/, '$1***$3');
      } else if (field === 'address') {
        // Show only city
        masked[field] = masked[field].split(',').slice(-2).join(',');
      }
    }
  });

  // Hash (one-way)
  rules.hash.forEach(field => {
    if (masked[field]) {
      const hash = crypto.createHash('sha256')
        .update(masked[field])
        .digest('hex');
      masked[field] = hash.substring(0, 8);
    }
  });

  return masked;
}
```

#### 2. Add Access Controls

```sql
-- Create PII access log
CREATE TABLE IF NOT EXISTS pii_access_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id),
  entity_type TEXT NOT NULL,
  entity_id UUID NOT NULL,
  pii_fields TEXT[] NOT NULL,
  access_reason TEXT,
  ip_address INET,
  user_agent TEXT,
  approved_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Create index for audit queries
CREATE INDEX IF NOT EXISTS idx_pii_access_log_user_time 
ON pii_access_log(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_pii_access_log_entity 
ON pii_access_log(entity_type, entity_id);

-- Create function to require justification for PII access
CREATE OR REPLACE FUNCTION require_pii_justification()
RETURNS TRIGGER AS $$
BEGIN
  -- Require access reason for sensitive fields
  IF NEW.pii_fields && ARRAY['national_id', 'medical_info', 'ssn'] THEN
    IF NEW.access_reason IS NULL OR LENGTH(NEW.access_reason) < 10 THEN
      RAISE EXCEPTION 'Access to sensitive PII requires justification (min 10 chars)';
    END IF;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_require_pii_justification
  BEFORE INSERT ON pii_access_log
  FOR EACH ROW
  EXECUTE FUNCTION require_pii_justification();
```

#### 3. Notify Affected Parties

```sql
-- Generate breach notification list
SELECT DISTINCT
  s.id AS student_id,
  s.name AS student_name,
  s.email AS student_email,
  p.name AS parent_name,
  p.phone_number AS parent_phone,
  p.email AS parent_email,
  o.name AS school_name,
  o.billing_contact_email AS school_contact,
  a.created_at AS exposure_time,
  a.metadata->>'accessed_by' AS accessed_by
FROM activities a
JOIN students s ON s.id = (a.metadata->>'entity_id')::uuid
LEFT JOIN parent_student_relationship psr ON psr.student_id = s.id
LEFT JOIN profiles p ON p.id = psr.parent_profile_id
JOIN organizations o ON o.id = s.tenant_id
WHERE a.created_at BETWEEN '2025-10-25 10:00:00' AND '2025-10-25 11:00:00'  -- Incident window
AND a.entity_type = 'student'
AND (a.metadata->>'tenant_id')::uuid != (
  SELECT tenant_id FROM profiles WHERE id = a.user_id
)
ORDER BY a.created_at;

-- Export for notification
\copy (SELECT * FROM breach_notification_query) TO '/tmp/affected_parties.csv' CSV HEADER;
```

**Email Template** (send within 72 hours per GDPR):

```
Subject: Important Security Notice - Data Privacy Incident

Dear [Parent/Guardian Name],

We are writing to inform you of a data security incident that may have affected your 
information in our school management system.

WHAT HAPPENED:
On [DATE] at [TIME], we discovered that [BRIEF DESCRIPTION]. This resulted in 
unauthorized access to personal information.

INFORMATION INVOLVED:
The following information may have been accessed:
- Student name
- Date of birth
- [Other fields]

WHAT WE ARE DOING:
- Immediately secured the system to prevent further access
- Launched full investigation
- Implemented additional security controls
- Reported incident to relevant authorities

WHAT YOU CAN DO:
- Monitor account statements for unusual activity (if financial data exposed)
- Be alert for phishing attempts using exposed information
- Contact us if you notice suspicious activity

We deeply regret this incident and are committed to protecting your information.

For questions, contact:
Security Team: security@school.example.com
Phone: [NUMBER]

Sincerely,
[School Management]
```

### Postmortem Checklist

- [ ] Document exact PII fields exposed and number of records
- [ ] Identify all individuals who accessed exposed data
- [ ] Determine root cause (RLS failure, API bug, human error)
- [ ] Calculate GDPR fine risk (up to €20M or 4% revenue)
- [ ] File breach report with Data Protection Authority (within 72 hours)
- [ ] Notify affected individuals (without undue delay)
- [ ] Review all API endpoints for PII exposure vulnerabilities
- [ ] Implement mandatory PII access logging
- [ ] Add automated PII masking in development/staging environments
- [ ] Conduct security training for all developers
- [ ] Review and update data retention policies
- [ ] Implement data classification (public, internal, confidential, restricted)
- [ ] Add PII detection in code review process
- [ ] Schedule external security audit
- [ ] Update privacy policy and terms of service
- [ ] Consider cyber insurance claim (if policy covers breach)

### Legal & Compliance

#### GDPR Requirements (EU/UK)
- **Notification to Authority**: Within 72 hours to ICO/DPA
- **Notification to Individuals**: "Without undue delay" if high risk
- **Documentation**: Maintain detailed breach register
- **Penalties**: Up to €20 million or 4% of global turnover

#### CCPA Requirements (California)
- **Notification to Individuals**: "Most expedient time possible"
- **Notification to Attorney General**: If > 500 California residents
- **Penalties**: $100-$750 per incident per consumer

#### FERPA Requirements (US Education)
- **Notification to Parents**: Required for education records
- **Loss of Funding**: Risk of losing federal education funding

### Owner & SLA

**Primary Owner**: Security Officer + Legal Counsel  
**Secondary**: CTO, Data Protection Officer  
**Notify**: Board of Directors, Insurance Provider, Data Protection Authority  
**RTO**: 1 hour (containment), 72 hours (full remediation + notification)  
**RPO**: N/A (exposure cannot be undone)  
**Compliance**: Document everything for regulatory investigation

---

## Appendix: Emergency Contacts

### Internal

| Role | Name | Email | Phone | Availability |
|------|------|-------|-------|--------------|
| On-Call Engineer | [TBD] | oncall@school.example.com | [TBD] | 24/7 |
| DevOps Lead | [TBD] | devops-lead@school.example.com | [TBD] | 24/7 |
| Security Officer | [TBD] | security@school.example.com | [TBD] | 24/7 |
| CTO | [TBD] | cto@school.example.com | [TBD] | On-demand |
| Legal Counsel | [TBD] | legal@school.example.com | [TBD] | Business hours |
| DPO (Data Protection Officer) | [TBD] | dpo@school.example.com | [TBD] | Business hours |

### External

| Service | Contact | URL | SLA |
|---------|---------|-----|-----|
| Supabase Support | support@supabase.com | https://supabase.com/support | P0: 1 hour |
| M-Pesa Support | [TBD] | https://developer.safaricom.co.ke/ | Business hours |
| Stripe Support | https://support.stripe.com | https://dashboard.stripe.com/support | 24/7 |
| Security Incident Response | [Third-party firm] | [TBD] | On-demand |

### Regulatory

| Authority | Jurisdiction | Notification Email | Phone |
|-----------|-------------|-------------------|--------|
| DPA (Data Protection Authority) | [Country] | [TBD] | [TBD] |
| ICO (UK) | UK | casework@ico.org.uk | +44 303 123 1113 |
| Attorney General | California | [TBD] | [TBD] |
| Department of Education | [Country] | [TBD] | [TBD] |

---

## Appendix: Useful SQL Queries

### Tenant Isolation Verification

```sql
-- Verify RLS policies enforce tenant isolation
SELECT 
  schemaname,
  tablename,
  policyname,
  pg_get_expr(qual, (schemaname||'.'||tablename)::regclass) AS using_expression
FROM pg_policies
WHERE schemaname = 'public'
AND pg_get_expr(qual, (schemaname||'.'||tablename)::regclass) LIKE '%tenant_id%'
ORDER BY tablename, policyname;

-- Test tenant isolation (run as different users)
SET ROLE authenticated;
SET request.jwt.claim.sub = '<user_id>';
SELECT COUNT(*) FROM students WHERE tenant_id != '<expected_tenant_id>';
-- Should return 0
```

### Payment Reconciliation

```sql
-- Find payments with mismatched amounts
SELECT 
  p.id AS payment_id,
  p.transaction_ref,
  p.amount AS payment_amount,
  i.total_amount AS invoice_total,
  i.paid_amount AS invoice_paid,
  p.status AS payment_status,
  i.status AS invoice_status
FROM subscription_payments p
JOIN subscription_invoices i ON i.id = p.subscription_invoice_id
WHERE p.status = 'completed'
AND (
  i.paid_amount != (
    SELECT SUM(amount) 
    FROM subscription_payments 
    WHERE subscription_invoice_id = i.id 
    AND status = 'completed'
  )
  OR (i.paid_amount >= i.total_amount AND i.status != 'paid')
);
```

### Audit Trail Review

```sql
-- Recent suspicious activities
SELECT 
  u.email,
  u.role,
  a.action,
  a.entity_type,
  a.ip_address,
  a.metadata,
  a.created_at
FROM activities a
JOIN profiles u ON u.id = a.user_id
WHERE a.created_at > now() - interval '24 hours'
AND (
  a.action IN ('delete', 'export', 'bulk_update')
  OR a.ip_address NOT IN (SELECT ip FROM trusted_ips)
  OR (a.metadata->>'record_count')::int > 100
)
ORDER BY a.created_at DESC;
```

---

## Document Version History

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2025-10-25 | DevOps Team | Initial runbooks created |

---

**Review Schedule**: 
- After every P0 incident (immediate)
- Quarterly security review
- After major platform changes

**Distribution**:
- All engineering team members
- Security team
- On-call rotation members
- Management (executive summary)

**Training**:
- New engineer onboarding: Review all runbooks
- Quarterly incident response drill
- Annual tabletop exercise for P0 scenarios

---

*This document is confidential and for internal use only. Contains sensitive operational procedures.*
