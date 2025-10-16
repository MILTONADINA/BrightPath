# Incident Response Runbook

## Quick Reference

### On-Call Contact Tree
```
P0 Incident
  ├─ On-Call Engineer → Lead DevOps → CTO
  ├─ Notify: Product Manager, Customer Success
  └─ Comms: Update status page within 15 minutes

P1 Incident
  ├─ On-Call Engineer → Team Lead
  └─ Notify: Product Manager (within 1 hour)

P2/P3
  ├─ Assign to relevant team member
  └─ Track in issue tracker
```

### Severity Matrix
| Level | Impact | RTO | Examples |
|-------|--------|-----|----------|
| P0 | Critical - Platform down | 1 hour | Auth failure, database down, payment outage |
| P1 | High - Feature degraded | 4 hours | Slow queries, partial feature failure |
| P2 | Medium - Non-critical issue | 1 day | UI bug, isolated tenant issue |
| P3 | Low - Cosmetic | Next sprint | Minor visual glitch |

---

## P0: Authentication System Down

### Symptoms
- Users cannot log in
- "Unauthorized" errors across the platform
- Supabase auth service unreachable

### Immediate Actions (within 5 minutes)
1. **Verify outage**: Check [Supabase Status](https://status.supabase.com/)
2. **Update status page**: "Investigating login issues"
3. **Check recent deployments**: Rollback if deployed < 1 hour ago

### Investigation (5-15 minutes)
```bash
# Check auth logs
curl https://api.supabase.com/v1/projects/{project_id}/logs/auth

# Test auth manually
curl -X POST https://{project_id}.supabase.co/auth/v1/token \
  -H "apikey: {anon_key}" \
  -d '{"email":"test@example.com","password":"test"}'
```

### Resolution Paths

**If Supabase outage**: 
- Monitor status page, ETA will be provided
- Update users: "We're aware of login issues due to infrastructure provider outage. ETA: [X]"

**If configuration issue**:
```bash
# Check JWT secret mismatch
grep SUPABASE_JWT_SECRET .env
# Verify in Supabase dashboard: Settings > API

# Check CORS allowlist
grep ALLOWED_ORIGIN supabase/functions/_shared/cors.ts
```

**If database issue**:
```sql
-- Check if auth schema accessible
SELECT * FROM auth.users LIMIT 1;

-- Check RLS on profiles table
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE tablename='profiles';
```

### Communication Template
```
Status: Investigating
Issue: Users unable to log in
Impact: All users
Next Update: 15 minutes
Workaround: None at this time
```

---

## P0: Database Down / Connection Errors

### Symptoms
- "Connection refused" errors
- All API calls returning 500
- Supabase dashboard unreachable

### Immediate Actions
1. **Verify outage**: Check Supabase status + connection pool
2. **Update status page**: "Database connectivity issues"
3. **Preserve logs**: Capture error messages from Edge Functions

### Investigation
```bash
# Check connection string
echo $SUPABASE_DB_URL

# Test direct connection
psql $SUPABASE_DB_URL -c "SELECT version();"

# Check active connections
SELECT count(*) FROM pg_stat_activity;
SELECT * FROM pg_stat_activity WHERE state = 'active';
```

### Resolution Paths

**If connection pool exhausted**:
- Increase max connections in Supabase settings
- Identify long-running queries: `SELECT * FROM pg_stat_activity WHERE state_change < now() - interval '5 minutes';`
- Kill blocking queries: `SELECT pg_terminate_backend(pid);`

**If Supabase outage**:
- Monitor status, coordinate with support
- Estimate data loss: Check last successful backup timestamp

**If need to restore from backup**:
1. Navigate to Supabase Dashboard > Database > Backups
2. Select most recent backup
3. Click "Restore" (creates new instance)
4. Update `SUPABASE_URL` and `SUPABASE_ANON_KEY` in all deployments
5. Redeploy edge functions
6. Test auth flow

### Post-Incident
- Run data integrity checks (row counts vs. pre-incident)
- Document RTO achieved
- Review backup cadence

---

## P0: Payment Processing Failure (M-Pesa)

### Symptoms
- Users report failed payments but money deducted
- M-Pesa callback function returning errors
- Invoices stuck in "pending" despite payment

### Immediate Actions
1. **Check M-Pesa Daraja status**: [M-Pesa Status](https://developer.safaricom.co.ke/)
2. **Review callback logs**:
```bash
# Check edge function logs
supabase functions logs mpesa-callback --project-ref {project_id}
```
3. **Update status page**: "Payment processing delays"

### Investigation
```sql
-- Check recent payments
SELECT * FROM payments 
WHERE created_at > now() - interval '1 hour'
ORDER BY created_at DESC;

-- Check invoices pending payment
SELECT i.id, i.student_id, i.status, i.total_amount, i.paid_amount
FROM invoices i
WHERE i.status IN ('pending', 'partial')
AND EXISTS (
  SELECT 1 FROM payments p 
  WHERE p.invoice_id = i.id 
  AND p.created_at > now() - interval '2 hours'
);
```

### Resolution Paths

**If callback signature verification failing**:
```typescript
// Check webhook secret matches
const secret = Deno.env.get("MPESA_WEBHOOK_SECRET");
console.log("Expected secret hash:", crypto.createHmac('sha256', secret).digest('hex'));
```

**If payments stuck**:
- Manually query M-Pesa transaction status API
- Update payment records via SQL:
```sql
UPDATE payments 
SET status = 'completed', 
    updated_at = now()
WHERE checkout_request_id = '{request_id}';
```
- Trigger receipt generation

**If M-Pesa outage**:
- Enable manual payment recording: Finance team can mark payments via UI
- Log in audit trail: `AUDIT_ACTIONS.PAYMENT_MANUAL`

### Post-Incident
- Reconcile all transactions with M-Pesa statement
- Generate report of affected invoices
- Contact affected families with apology + confirmation

---

## P1: Performance Degradation (Slow Queries)

### Symptoms
- Pages taking > 5 seconds to load
- Database CPU/memory spike
- User complaints about timeouts

### Investigation
```sql
-- Find slow queries
SELECT 
  query, 
  calls, 
  total_exec_time, 
  mean_exec_time,
  max_exec_time
FROM pg_stat_statements
WHERE mean_exec_time > 1000  -- queries taking > 1 second
ORDER BY total_exec_time DESC
LIMIT 20;

-- Check table sizes
SELECT 
  schemaname, 
  tablename, 
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY pg_total_relation_size(schemaname||'.'||tablename) DESC;

-- Check missing indexes
SELECT 
  schemaname, 
  tablename, 
  attname,
  n_distinct,
  most_common_vals
FROM pg_stats
WHERE schemaname = 'public'
AND (
  n_distinct > 100  -- high cardinality, might need index
  OR most_common_vals IS NULL  -- no stats collected
);
```

### Resolution
1. **Add indexes** for common queries:
```sql
-- Example: Invoices by tenant and status
CREATE INDEX CONCURRENTLY idx_invoices_tenant_status 
ON invoices(tenant_id, status, due_date);

-- Attendance by session
CREATE INDEX CONCURRENTLY idx_attendance_session 
ON attendance_records(session_id, student_id);
```

2. **Optimize queries**: Add `LIMIT`, refactor N+1 queries

3. **Upgrade plan**: If database consistently hitting resource limits

---

## P1: Edge Function Timeout

### Symptoms
- Specific function returning 504 Gateway Timeout
- Users seeing "Request failed" on specific features

### Investigation
```bash
# Check function logs
supabase functions logs {function-name} --tail

# Check function deployment status
supabase functions list
```

### Resolution
1. **Increase timeout** (if < 60s):
```toml
# supabase/config.toml
[functions.{function-name}]
verify_jwt = false
timeout = 60000  # milliseconds
```

2. **Optimize function**:
   - Reduce external API calls
   - Add caching for repeated queries
   - Use database functions for complex logic

3. **Split into smaller functions** if doing too much

---

## Communication Templates

### Initial Alert
```
🔴 INCIDENT DETECTED
Severity: P0
Issue: [Brief description]
Impact: [% users affected]
Status: Investigating
Next Update: [15 minutes for P0, 1 hour for P1]
```

### Update
```
🟡 INCIDENT UPDATE
Severity: P0
Issue: [Issue name]
Status: Identified root cause - [brief explanation]
ETA to Resolution: [time]
Workaround: [if available]
Next Update: [time]
```

### Resolution
```
🟢 INCIDENT RESOLVED
Severity: P0
Issue: [Issue name]
Resolution: [What was done]
Duration: [total time]
Impact: [summary]
Next Steps: [postmortem, monitoring]
```

---

## Postmortem Template

Use after P0 and P1 incidents.

```markdown
# Incident Postmortem: [Title]

**Date**: YYYY-MM-DD
**Severity**: P0 / P1
**Duration**: [start] to [end] ([X] hours)
**Impact**: [X]% of users, [feature] unavailable

## Summary
[2-3 sentence overview]

## Timeline (all times UTC)
- HH:MM - Incident detected
- HH:MM - Team alerted
- HH:MM - Root cause identified
- HH:MM - Fix deployed
- HH:MM - Incident resolved
- HH:MM - Verified stable

## Root Cause
[Technical explanation]

## Resolution
[What was done to fix it]

## What Went Well
- [Item 1]
- [Item 2]

## What Went Wrong
- [Item 1]
- [Item 2]

## Action Items
- [ ] [Action] - Owner: [Name] - Due: [Date]
- [ ] [Action] - Owner: [Name] - Due: [Date]

## Lessons Learned
[Key takeaways]
```

---

## Monitoring & Alerting Setup

### Recommended Monitors

1. **Uptime Checks** (UptimeRobot, Pingdom):
   - https://yourapp.com/health (every 1 minute)
   - https://yourapp.supabase.co/rest/v1/ (every 5 minutes)
   - M-Pesa callback URL (every 5 minutes)

2. **Error Rate** (Sentry):
   - Alert if > 5% of requests error
   - Alert on new error types

3. **Performance** (Web Vitals):
   - LCP > 3s for 5 consecutive minutes
   - TTFB > 1s for 5 consecutive minutes

4. **Database** (Supabase metrics):
   - CPU > 80% for 5 minutes
   - Connection pool > 90% for 5 minutes
   - Disk space > 90%

---

## Useful Commands

### Supabase CLI
```bash
# View logs
supabase functions logs {function-name} --tail

# Deploy function
supabase functions deploy {function-name}

# Get database URL
supabase projects list
supabase link --project-ref {ref}
supabase db remote print-url

# Run migration
supabase db push
```

### Database
```sql
-- Check RLS on all tables
SELECT 
  schemaname, 
  tablename, 
  rowsecurity AS rls_enabled
FROM pg_tables
WHERE schemaname = 'public';

-- Kill long-running query
SELECT pg_terminate_backend(pid) 
FROM pg_stat_activity 
WHERE pid = {pid};

-- Vacuum tables
VACUUM ANALYZE;
```

---

**Last Updated**: 2025
**Owner**: DevOps Team
**Review Cadence**: After each P0/P1 incident
