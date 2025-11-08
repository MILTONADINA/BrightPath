# Incident Response Runbooks

**Purpose:** Step-by-step procedures for handling production incidents  
**Owner:** Operations Team / SRE  
**Last Updated:** November 8, 2025

---

## Table of Contents

1. [Payment Webhook Failure](#1-payment-webhook-failure)
2. [User Locked Out](#2-user-locked-out)
3. [Grade Release Error](#3-grade-release-error)
4. [Service Outage](#4-service-outage)
5. [Payment Dispute Resolution](#5-payment-dispute-resolution)
6. [Data Breach Response](#6-data-breach-response)
7. [Database Migration Failure](#7-database-migration-failure)
8. [Supabase Downtime](#8-supabase-downtime)

---

## 1. Payment Webhook Failure

### Symptoms
- Payment shown as pending but money received
- Webhook not processing (check `security_audit_log` for payment_amount_mismatch)
- Invoice not updated despite payment

### Immediate Actions (5 minutes)

1. **Check security audit log:**
   ```sql
   SELECT * FROM security_audit_log 
   WHERE event_type = 'payment_amount_mismatch'
   AND created_at > NOW() - INTERVAL '1 hour'
   ORDER BY created_at DESC;
   ```

2. **Check payment status:**
   ```sql
   SELECT p.*, i.total_amount, i.paid_amount, i.status as invoice_status
   FROM payments p
   JOIN invoices i ON i.id = p.invoice_id
   WHERE p.status = 'pending'
   AND p.created_at > NOW() - INTERVAL '1 hour';
   ```

3. **Check webhook retry logs** in Supabase Edge Function logs

### Resolution Steps

**If webhook failed due to amount mismatch:**
1. Verify actual payment amount from provider (Stripe dashboard / M-Pesa portal)
2. Check invoice outstanding balance matches
3. If legitimate, manually update:
   ```sql
   -- Update payment status
   UPDATE payments SET status = 'completed', paid_at = NOW()
   WHERE id = '<payment_id>';
   
   -- Update invoice
   UPDATE invoices 
   SET paid_amount = paid_amount + <amount>,
       balance = total_amount - (paid_amount + <amount>),
       status = CASE 
         WHEN (total_amount - (paid_amount + <amount>)) <= 0 THEN 'paid'
         ELSE 'partial'
       END
   WHERE id = '<invoice_id>';
   
   -- Generate receipt
   INSERT INTO receipts (receipt_number, payment_id, issued_at)
   VALUES ('RCP-MANUAL-' || TO_CHAR(NOW(), 'YYYYMMDDHH24MISS'), '<payment_id>', NOW());
   ```

**If webhook failed due to transient error:**
1. Check if retry exhausted (max 3-5 retries)
2. Manually trigger webhook reprocess:
   ```bash
   # For Stripe: Resend event from Stripe dashboard → Webhooks → Event → Resend
   # For M-Pesa: Contact Safaricom to resend callback
   ```

### Prevention
- Monitor `security_audit_log` for payment mismatches
- Set up alert for payment_amount_mismatch events
- Review webhook retry logs weekly

---

## 2. User Locked Out

### Symptoms
- User cannot log in
- "Account not properly set up" error
- Missing tenant_id or school_id

### Immediate Actions (2 minutes)

1. **Verify user exists:**
   ```sql
   SELECT p.*, ur.role 
   FROM profiles p
   LEFT JOIN user_roles ur ON ur.user_id = p.id
   WHERE p.email = '<user_email>';
   ```

2. **Check for missing data:**
   - If `tenant_id` is NULL → Orphaned account
   - If `school_id` is NULL → Incomplete setup
   - If no roles → Not assigned

### Resolution Steps

**Missing tenant/school:**
```sql
-- Assign to correct tenant and school
UPDATE profiles
SET tenant_id = '<tenant_id>',
    school_id = '<school_id>'
WHERE id = '<user_id>';
```

**Missing role:**
```sql
-- Assign appropriate role
INSERT INTO user_roles (user_id, role, school_id)
VALUES ('<user_id>', '<role>', '<school_id>');
```

**Account locked due to failed login attempts:**
```sql
-- Check security audit log
SELECT * FROM security_audit_log
WHERE user_id = '<user_id>'
AND event_type = 'login_failure'
AND created_at > NOW() - INTERVAL '15 minutes';

-- Reset rate limit (clear from application cache/Redis if used)
-- User can retry after 15 minutes automatically
```

### Prevention
- Validate onboarding completion before allowing access
- Add admin tools for user account recovery
- Log all account setup failures

---

## 3. Grade Release Error

### Symptoms
- Grade release fails
- Students cannot see grades despite release
- Partial grade visibility

### Immediate Actions (5 minutes)

1. **Check assessment status:**
   ```sql
   SELECT a.*, COUNT(g.id) as grades_count
   FROM assessments a
   LEFT JOIN grades g ON g.assessment_id = a.id
   WHERE a.id = '<assessment_id>'
   GROUP BY a.id;
   ```

2. **Check grade verification status:**
   ```sql
   SELECT 
     COUNT(*) FILTER (WHERE verified_by IS NULL) as unverified,
     COUNT(*) FILTER (WHERE verified_by IS NOT NULL) as verified,
     COUNT(*) as total
   FROM grades
   WHERE assessment_id = '<assessment_id>';
   ```

### Resolution Steps

**If assessment status stuck:**
```sql
-- Check if all grades verified
-- If yes, update assessment to 'verified' or 'released'
UPDATE assessments
SET status = 'released'
WHERE id = '<assessment_id>'
AND NOT EXISTS (
  SELECT 1 FROM grades
  WHERE assessment_id = '<assessment_id>'
  AND verified_by IS NULL
);
```

**If individual grades not visible:**
```sql
-- Check RLS is not blocking student access
SET ROLE TO authenticated;
SET request.jwt.claims TO '{"sub": "<student_user_id>"}';

SELECT g.* FROM grades g
JOIN students s ON s.id = g.student_id
WHERE s.profile_id = '<student_user_id>'
AND g.assessment_id = '<assessment_id>';

RESET ROLE;
```

**Rollback grade release:**
```sql
-- If grades need to be hidden again
UPDATE assessments
SET status = 'verified'
WHERE id = '<assessment_id>';

-- Add audit log entry
INSERT INTO grade_audits (grade_id, changed_by, reason, changed_at)
SELECT g.id, '<admin_user_id>', 'Grade release rollback', NOW()
FROM grades WHERE assessment_id = '<assessment_id>';
```

### Prevention
- Require 100% verification before release
- Add grade release preview/confirm dialog
- Log all grade status changes

---

## 4. Service Outage

### Symptoms
- Application not loading
- 500 errors
- Database connection errors

### Immediate Actions (1 minute)

1. **Check status pages:**
   - Supabase Status: https://status.supabase.com
   - Vercel Status: https://www.vercel-status.com
   - Your monitoring dashboard

2. **Check Sentry for errors:**
   - Go to Sentry dashboard
   - Filter by last 15 minutes
   - Look for spike in error rate

3. **Post status update:**
   - Update status page (if you have one)
   - Post on social media / communication channels
   - Template: "We're aware of an issue affecting BrightPath. Investigating now. ETA: XX minutes."

### Resolution Steps

**If Supabase is down:**
1. Check Supabase status page
2. Enable maintenance mode (if configured)
3. Communicate ETA to users
4. Consider failover to read-only mode if possible

**If application error:**
1. Check Sentry for stack traces
2. Review recent deployments:
   ```bash
   git log --oneline -10
   ```
3. Rollback if needed:
   ```bash
   # Vercel
   vercel rollback
   
   # Netlify
   netlify rollback
   ```

**If database migration issue:**
- See [Database Migration Failure](#7-database-migration-failure)

### Post-Incident

1. Write post-mortem
2. Update runbook with lessons learned
3. Add monitoring/alerting if gap identified

---

## 5. Payment Dispute Resolution

### Symptoms
- User claims payment made but not reflected
- Duplicate charges
- Wrong amount charged

### Immediate Actions (10 minutes)

1. **Gather information:**
   - Invoice number
   - Payment reference number
   - Date and time of payment
   - Amount claimed vs expected
   - Payment method (M-Pesa receipt / Stripe payment ID)

2. **Verify in database:**
   ```sql
   SELECT p.*, i.total_amount, i.paid_amount, i.status
   FROM payments p
   JOIN invoices i ON i.id = p.invoice_id
   WHERE p.transaction_ref = '<mpesa_receipt>'
      OR p.payment_reference = '<payment_reference>'
      OR p.id = '<payment_id>';
   ```

3. **Check provider dashboard:**
   - Stripe: Dashboard → Payments → Search by ID
   - M-Pesa: Daraja portal → Transaction history

### Resolution Steps

**Payment made but not recorded:**
1. Verify payment in provider dashboard
2. Check if webhook was received:
   ```sql
   SELECT * FROM stripe_webhook_events
   WHERE event_id LIKE '%<transaction_id>%'
   ORDER BY processed_at DESC;
   ```
3. If webhook never received, manually process:
   ```sql
   -- Update payment
   UPDATE payments
   SET status = 'completed', 
       paid_at = '<payment_date>',
       transaction_ref = '<provider_reference>'
   WHERE id = '<payment_id>';
   
   -- Update invoice
   UPDATE invoices
   SET paid_amount = paid_amount + <amount>,
       balance = total_amount - (paid_amount + <amount>),
       status = CASE 
         WHEN (total_amount - (paid_amount + <amount>)) <= 0 THEN 'paid'
         ELSE 'partial'
       END
   WHERE id = '<invoice_id>';
   
   -- Generate receipt
   INSERT INTO receipts (receipt_number, payment_id, issued_at, issued_by)
   VALUES ('RCP-MANUAL-' || TO_CHAR(NOW(), 'YYYYMMDDHH24MISS'), '<payment_id>', NOW(), '<admin_user_id>');
   ```

**Duplicate charge:**
1. Verify both charges in provider
2. Initiate refund for duplicate:
   ```bash
   # Stripe CLI
   stripe refunds create --payment-intent <payment_intent_id>
   ```
3. Update database:
   ```sql
   UPDATE payments
   SET status = 'refunded'
   WHERE id = '<duplicate_payment_id>';
   ```

**Wrong amount:**
1. If overcharged: Process refund for difference
2. If undercharged: Create adjustment invoice
3. Document in payment metadata

### Communication Template

```
Subject: Payment Issue Resolution - Invoice #<invoice_number>

Dear [Student/Parent],

We have reviewed your payment inquiry for Invoice #<invoice_number>.

[Resolution details]

Your updated balance is: [amount]
Receipt number: [receipt_number]

If you have any questions, please contact our finance office.

Best regards,
[School Name] Finance Team
```

---

## 6. Data Breach Response

### Immediate Actions (CRITICAL - 15 minutes)

**DO NOT DELAY. Follow this checklist immediately.**

1. **Contain the breach:**
   - Revoke compromised API keys immediately
   - Reset database passwords
   - Enable IP whitelisting if not already enabled

2. **Assess scope:**
   - Check `security_audit_log` for unauthorized access attempts
   - Review Supabase audit logs
   - Identify affected users/data

3. **Notify stakeholders:**
   - Security team
   - Management
   - Legal/compliance (if PII exposed)

### Resolution Steps (24-72 hours)

**Hour 1-2: Immediate containment**
```bash
# Rotate all secrets
# 1. Supabase: Dashboard → Settings → API → Reset keys
# 2. Stripe: Dashboard → Developers → API Keys → Roll keys
# 3. Update in Vercel/Netlify immediately

# Force logout all users
```

```sql
-- Invalidate all sessions (if token storage in DB)
-- Supabase handles this automatically when keys rotated
```

**Hour 2-24: Investigation**
```sql
-- Find suspicious activity
SELECT * FROM security_audit_log
WHERE severity IN ('high', 'critical')
AND created_at > '<breach_window_start>'
ORDER BY created_at DESC;

-- Check for data exfiltration
SELECT * FROM security_audit_log
WHERE event_type IN ('data_export', 'bulk_download')
AND created_at > '<breach_window_start>';
```

**Hour 24-72: Notification & remediation**
1. Notify affected users (email template)
2. Offer credit monitoring if PII exposed
3. File breach report with authorities (if required)
4. Implement additional controls

### Prevention
- Enable 2FA for all admin accounts
- Regular security audits
- Penetration testing
- Staff security training

---

## 7. Database Migration Failure

### Symptoms
- Deployment fails
- Application shows errors
- Database in inconsistent state

### Immediate Actions (5 minutes)

1. **Check migration status:**
   ```bash
   # If using Supabase CLI locally
   supabase db status
   ```

2. **Review migration file:**
   - Check syntax errors
   - Verify table names
   - Check for breaking changes

3. **Check Supabase dashboard:**
   - Database → Migrations
   - Look for failed migrations

### Resolution Steps

**If migration failed partway:**
```sql
-- Check what got applied
SELECT * FROM supabase_migrations.schema_migrations
ORDER BY version DESC LIMIT 10;

-- Manually rollback if needed (create rollback script)
-- Example for payment constraints migration:
ALTER TABLE invoices DROP CONSTRAINT IF EXISTS check_paid_amount_not_exceeds_total;
DROP TRIGGER IF EXISTS ensure_invoice_balance_correct ON invoices;
DROP FUNCTION IF EXISTS check_invoice_balance();
```

**Fix and retry:**
1. Fix migration file locally
2. Test locally:
   ```bash
   supabase db reset
   supabase db push
   ```
3. Deploy fixed migration
4. Verify in production

### Prevention
- Always test migrations locally first
- Create rollback scripts for each migration
- Use transactions where possible
- Add verification queries to migrations

---

## 8. Supabase Downtime

### Symptoms
- All API calls failing
- "Failed to fetch" errors
- Sentry showing spike in network errors

### Immediate Actions (2 minutes)

1. **Verify Supabase status:**
   - https://status.supabase.com
   - Check your project specifically

2. **Enable offline mode messaging:**
   - App already has `OfflineIndicator` component
   - Communicates outage to users automatically

3. **Post status update:**
   - "BrightPath is experiencing connectivity issues due to our database provider. Your data is safe. We're monitoring the situation."

### During Outage

**Communicate regularly:**
- Update every 30 minutes
- Share ETA if available
- Provide workarounds if possible

**Monitor:**
- Supabase status page
- Your Sentry error rate
- Social media for user reports

### After Resolution

1. **Verify services restored:**
   ```bash
   curl https://your-supabase-url.supabase.co/rest/v1/
   ```

2. **Check data integrity:**
   ```sql
   -- Verify no data corruption
   SELECT COUNT(*) FROM profiles;
   SELECT COUNT(*) FROM students;
   SELECT COUNT(*) FROM payments WHERE created_at > NOW() - INTERVAL '2 hours';
   ```

3. **Post resolution update:**
   - "BrightPath services are fully restored. Thank you for your patience."

### Prevention
- Consider multi-region Supabase setup (Enterprise)
- Implement edge caching for read-heavy data
- Have backup data export strategy

---

## Escalation Matrix

| Severity | Response Time | Escalate To | Communication |
|----------|---------------|-------------|---------------|
| **P0 - Critical** | 15 min | CTO, All hands | Immediate public update |
| **P1 - High** | 1 hour | Engineering Lead | Status page + email |
| **P2 - Medium** | 4 hours | On-call engineer | Internal notification |
| **P3 - Low** | 24 hours | Support team | Ticket system |

**Critical (P0):**
- Complete outage
- Data breach
- Payment system down
- Security vulnerability exploited

**High (P1):**
- Partial outage (one feature down)
- Payment webhook failures
- Grade release failures
- User lockouts affecting >10 users

**Medium (P2):**
- Single user issues
- Non-critical feature bugs
- Performance degradation

**Low (P3):**
- UI glitches
- Documentation errors
- Feature requests

---

## Contact Information

**On-Call Engineer:** [Phone number]  
**CTO:** [Email]  
**Supabase Support:** support@supabase.com  
**Stripe Support:** https://support.stripe.com  
**Safaricom M-Pesa:** [Support number]

**Monitoring Dashboards:**
- Sentry: [URL]
- Vercel: [URL]
- Supabase: [URL]

---

## Post-Incident Review Template

After resolving any P0 or P1 incident, complete this within 48 hours:

### Incident Summary
- **Date/Time:** [When it occurred]
- **Duration:** [How long]
- **Severity:** [P0/P1/P2]
- **Impact:** [Number of users affected]

### Timeline
- Detection: [How we found out]
- Response: [Actions taken]
- Resolution: [How it was fixed]

### Root Cause
[What caused the incident]

### Contributing Factors
- [Factor 1]
- [Factor 2]

### Resolution
[What fixed it]

### Action Items
- [ ] [Preventive measure 1] - Owner: [Name] - Due: [Date]
- [ ] [Preventive measure 2] - Owner: [Name] - Due: [Date]
- [ ] [Monitoring improvement] - Owner: [Name] - Due: [Date]

### Lessons Learned
[What we learned]

---

**Runbook Maintenance:**
- Review quarterly
- Update after each P0/P1 incident
- Test procedures annually

**Last Reviewed:** November 8, 2025  
**Next Review:** February 8, 2026

