# BrightPath Administrator Guide

**Version:** 1.0  
**Last Updated:** December 18, 2025  
**Audience:** System Administrators, School IT Staff

---

## Table of Contents

1. [Getting Started](#getting-started)
2. [User Management](#user-management)
3. [Organization Management](#organization-management)
4. [System Administration](#system-administration)
5. [Monitoring & Maintenance](#monitoring--maintenance)
6. [Troubleshooting](#troubleshooting)
7. [Security](#security)
8. [Backup & Recovery](#backup--recovery)

---

## Getting Started

### Admin Dashboard Access

1. **Login** at `https://app.brightpath.education/login`
2. **Navigate** to Admin Panel (top-right menu → "Administration")
3. **Verify Role**: Ensure you have `super_admin` or `school_admin` role

### Admin Roles

| Role             | Capabilities                      |
| ---------------- | --------------------------------- |
| **Super Admin**  | Full system access, all schools   |
| **School Admin** | Manage single school/organization |
| **Teacher**      | Class and student management      |
| **Parent**       | View own children only            |
| **Student**      | View own data only                |

---

## User Management

### Creating Users

#### Via Admin Dashboard

1. Navigate to **Users** > **Add New User**
2. Fill in required fields:
   - Email address (primary identifier)
   - Full name
   - Role (super_admin, school_admin, teacher, parent, student)
   - Organization assignment
3. Optional: Set temporary password or send invitation email
4. Click **Create User**

#### Via SQL (Database Access)

```sql
-- Create new user
INSERT INTO auth.users (email, encrypted_password, email_confirmed_at)
VALUES (
  'newuser@school.edu',
  crypt('TemporaryPassword123', gen_salt('bf')),
  NOW()
) RETURNING id;

-- Assign to organization
INSERT INTO user_organizations (user_id, organization_id, role)
VALUES (
  '[USER_ID_FROM_ABOVE]',
  '[ORGANIZATION_ID]',
  'teacher'
);
```

### Resetting Passwords

**Method 1: Self-Service**

- User clicks "Forgot Password" on login page
- Receives email with reset link
- Sets new password

**Method 2: Admin Reset**

```sql
-- Manually reset user password
UPDATE auth.users
SET encrypted_password = crypt('NewTemporaryPassword123', gen_salt('bf'))
WHERE email = 'user@school.edu';

-- Notify user to change password on first login
```

**Method 3: Force Password Change**

```sql
-- Require password change on next login
UPDATE auth.users
SET password_change_required = TRUE
WHERE email = 'user@school.edu';
```

### Disabling User Accounts

**Temporary Suspension:**

```sql
-- Ban user for 30 days
UPDATE auth.users
SET banned_until = NOW() + INTERVAL '30 days'
WHERE email = 'user@school.edu';

-- Immediately unban
UPDATE auth.users
SET banned_until = NULL
WHERE email = 'user@school.edu';
```

**Permanent Deactivation:**

```sql
-- Soft delete (preferred - keeps audit trail)
UPDATE users
SET deleted_at = NOW(),
    status = 'inactive'
WHERE email = 'user@school.edu';
```

### Bulk User Import

#### CSV Format

```csv
email,full_name,role,organization_id,phone_number
teacher1@school.edu,John Smith,teacher,uuid-here,+254712345678
teacher2@school.edu,Jane Doe,teacher,uuid-here,+254787654321
```

#### Import Script

```bash
# Use provided import script
npm run import:users -- --file users.csv --organization ORG_ID

# Or SQL batch insert
COPY users(email, full_name, role, organization_id)
FROM '/path/to/users.csv'
DELIMITER ','
CSV HEADER;
```

---

## Organization Management

### Creating Organizations (Schools)

```sql
-- 1. Create organization
INSERT INTO organizations (
  name,
  slug,
  type,
  address,
  phone_number,
  email,
  settings
) VALUES (
  'Sunrise Secondary School',
  'sunrise-secondary',
  'secondary',
  '123 Education Road, Nairobi',
  '+254700000000',
  'admin@sunrise.school.ke',
  '{"timezone": "Africa/Nairobi", "currency": "KES"}'::jsonb
) RETURNING id;

-- 2. Assign admin user
INSERT INTO user_organizations (user_id, organization_id, role)
VALUES ('[USER_ID]', '[ORG_ID]', 'school_admin');

-- 3. Create default academic year
INSERT INTO academic_years (organization_id, name, start_date, end_date)
VALUES (
  '[ORG_ID]',
  '2026',
  '2026-01-01',
  '2026-12-31'
);
```

### Organization Settings

```sql
-- Update organization settings
UPDATE organizations
SET settings = settings || '{
  "fee_structure": {
    "currency": "KES",
    "term1_deadline": "2026-04-30",
    "late_fee_percentage": 5
  },
  "academic": {
    "terms_per_year": 3,
    "grading_system": "A-F"
  },
  "features": {
    "enable_payments": true,
    "enable_library": true,
    "enable_timetable": true
  }
}'::jsonb
WHERE id = '[ORG_ID]';
```

### Multi-Tenancy Configuration

**Row Level Security (RLS)** ensures data isolation:

- Users can only access their own organization's data
- RLS policies enforced at database level
- No code changes needed for new organizations

**Checking RLS Policies:**

```sql
-- Verify RLS is enabled
SELECT schemaname, tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
AND row security = true;

-- View active policies
SELECT * FROM pg_policies
WHERE tablename = 'students';
```

---

## System Administration

### Database Management

#### Connection Information

```bash
# Production database (read from Supabase dashboard)
Host: db.[PROJECT_REF].supabase.co
Port: 5432
Database: postgres
User: postgres
Password: [from Supabase dashboard]
```

#### Common Queries

**Check Database Size:**

```sql
SELECT
  pg_size_pretty(pg_database_size('postgres')) as total_size;
```

**Check Table Sizes:**

```sql
SELECT
  schemaname,
  tablename,
  pg_size_pretty(pg_total_relation_size(schemaname||'.'||tablename)) AS size,
  pg_total_relation_size(schemaname||'.'||tablename) AS size_bytes
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY size_bytes DESC
LIMIT 10;
```

**Active Connections:**

```sql
SELECT
  datname,
  usename,
  application_name,
  client_addr,
  state,
  COUNT(*)
FROM pg_stat_activity
GROUP BY datname, usename, application_name, client_addr, state;
```

### Database Maintenance

**Run VACUUM (Weekly):**

```sql
-- Analyze all tables (quick, non-blocking)
VACUUM ANALYZE;

-- Specific table
VACUUM ANALYZE students;

-- Full vacuum (slower, requires maintenance window)
VACUUM FULL students;
```

**Rebuild Indexes (Monthly):**

```sql
-- Reindex all indexes on table
REINDEX TABLE students;

-- Reindex entire database (maintenance window required)
REINDEX DATABASE postgres;
```

### Application Configuration

#### Environment Variables

**Production (.env.production):**

```bash
# Supabase
VITE_SUPABASE_URL=https://[ref].supabase.co
VITE_SUPABASE_ANON_KEY=[key]

# Payment gateways are configured only in backend or approved edge-function
# secret stores. Never use a VITE_-prefixed variable for payment credentials;
# Vite publishes it in the browser bundle.

# Monitoring
VITE_SENTRY_DSN=***REMOVED***

# Features
VITE_ENABLE_ANALYTICS=true
VITE_ENABLE_OFFLINE_MODE=true
```

**Update Environment Variables:**

```bash
# Via Vercel CLI
vercel env add VITE_NEW_FEATURE production
vercel env rm OLD_VAR production

# Then redeploy
vercel --prod
```

### Feature Flags

```sql
-- Enable/disable features per organization
UPDATE organizations
SET settings = settings || '{"features": {"enable_sms_notifications": false}}'::jsonb
WHERE id = '[ORG_ID]';

-- Global feature flags (add to .env)
VITE_FEATURE_LIBRARY_ENABLED=true
VITE_FEATURE_TIMETABLE_ENABLED=true
```

---

## Monitoring & Maintenance

### Health Checks

**Application Health:**

```bash
# Nest liveness only
curl -i https://brightpath-backend-delta.vercel.app/api/v1/health

# No-profile readiness must be unavailable
curl -i https://brightpath-backend-delta.vercel.app/api/v1/health/detailed
# Expected while ADR-007 is Proposed: HTTP 503 and releaseAuthority=down
```

**Legacy Edge Health Containment:**

```bash
curl -i https://[PROJECT_REF].supabase.co/functions/v1/health
# Expected after the containment artifact is deployed: HTTP 503 with
# code EDGE_RELEASE_AUTHORITY_UNAVAILABLE and no handler-owned CORS headers.
```

The Edge health function is not a third readiness authority. Its checked-in
containment is `FIXED_NOT_LIVE`; consult `docs/OWNER_ACTIONS.md` for the measured
deployment mismatch before trusting any live result.

### Monitoring Dashboards

**Access Points:**

- **Grafana**: http://localhost:3000 (if using self-hosted monitoring)
- **Sentry**: https://sentry.io/organizations/[org]/
- **Supabase**: https://app.supabase.com/project/[ref]/
- **Vercel**: https://vercel.com/[team]/brightpath

**Key Metrics to Watch:**

- Response time P95 (target: <3s)
- Error rate (target: <1%)
- Database CPU (alert if >80%)
- Active connections (alert if >80)
- Payment success rate (target: >95%)

### Scheduled Maintenance

**Weekly Tasks:**

- [ ] Review error logs in Sentry
- [ ] Check database performance (slow queries)
- [ ] Run VACUUM ANALYZE
- [ ] Review user-reported issues

**Monthly Tasks:**

- [ ] Update dependencies (npm audit fix)
- [ ] Review and archive old logs
- [ ] Database backup verification
- [ ] Load testing (optional)
- [ ] Reindex database

**Quarterly Tasks:**

- [ ] Security audit
- [ ] Full system backup test
- [ ] Review and update documentation
- [ ] Performance optimization review
- [ ] User feedback review

###Maintenance Windows

**Recommended Schedule:**

- **Day**: Sunday
- **Time**: 2:00 AM - 4:00 AM EAT
- **Frequency**: Monthly or as needed
- **Notification**: 48 hours advance notice

**Maintenance Procedure:**

1. Post notice on status page
2. Email all administrators
3. Apply the approved provider-level containment plan if required (BrightPath
   has no in-app maintenance-mode enforcement)
4. Perform updates/maintenance
5. Verify system health
6. Update status page to "Operational"
7. Send completion email

---

## Troubleshooting

### Common Issues

#### Issue 1: Users Can't Login

**Symptoms:**

- "Invalid credentials" for correct password
- Infinite redirect loop
- Session timeouts

**Diagnosis:**

```sql
-- Check if user exists
SELECT id, email, email_confirmed_at, banned_until
FROM auth.users
WHERE email = 'user@example.com';

-- Check recent login attempts
SELECT created_at, event_type, ip_address
FROM auth.audit_log_entries
WHERE user_email = 'user@example.com'
ORDER BY created_at DESC
LIMIT 10;
```

**Solutions:**

- Email not confirmed → Resend confirmation
- Account banned → Remove ban or explain to user
- Too many failed attempts → Wait or reset rate limit
- See [Authentication Runbook](./runbooks/auth-outage.md)

#### Issue 2: Slow Performance

**Diagnosis:**

```sql
-- Find slow queries
SELECT query, mean_exec_time, calls
FROM pg_stat_statements
ORDER BY mean_exec_time DESC
LIMIT 10;
```

**Solutions:**

- Add missing indexes
- Optimize slow queries
- Scale database tier
- See [Resource Usage Runbook](./runbooks/resource-usage.md)

#### Issue 3: Payment Failures

**Diagnosis:**

```sql
-- Check recent payment errors
SELECT
  id,
  amount,
  payment_method,
  status,
  error_message,
  created_at
FROM payments
WHERE status = 'failed'
  AND created_at > NOW() - INTERVAL '24 hours'
ORDER BY created_at DESC;
```

**Solutions:**

- M-Pesa specific → See [M-Pesa Runbook](./runbooks/mpesa-failures.md)
- Check payment gateway status
- Verify API credentials
- Review error messages

### Accessing Logs

**Application Logs (Vercel):**

```bash
vercel logs --limit=100
vercel logs --filter="error" --limit=50
```

**Edge Function Logs (Supabase):**

```bash
supabase functions logs mpesa-webhook --limit=100
```

**Database Logs:**

```sql
-- Recent errors
SELECT * FROM error_logs
ORDER BY created_at DESC
LIMIT 50;
```

---

## Security

### Security Best Practices

1. **Password Policies:**

   - Minimum 8 characters
   - Require uppercase, lowercase, number
   - Expire passwords every 90 days (optional)
   - No password reuse (last 5 passwords)

2. **Multi-Factor Authentication (MFA):**

   ```sql
   -- Check MFA status for admins
   SELECT email, phone_confirmed
   FROM auth.users
   WHERE raw_user_meta_data->>'role' IN ('super_admin', 'school_admin');
   ```

3. **Session Management:**

   - Sessions expire after 7 days of inactivity
   - Force logout on password change
   - Monitor for suspicious login patterns

4. **Access Control:**
   - Principle of least privilege
   - Regular role/permission audits
   - Disable accounts for departed staff immediately

### Security Incidents

**If you suspect a security breach:**

1. **DO NOT PANIC**
2. Follow [Security Breach Runbook](./runbooks/security-breach.md)
3. Contact security@brightpath.education
4. Preserve evidence (logs, screenshots)
5. Document timeline of events

### Compliance

**GDPR (EU Users):**

- Data export available via UI
- Right to erasure implemented
- Privacy policy published

**FERPA (US Schools):**

- Educational records protected
- Parental access controls in place
- Audit trails maintained

**Kenya Data Protection Act:**

- Data minimization principles followed
- Consent management implemented
- Breach notification procedures in place

---

## Backup & Recovery

### Automated Backups

**Supabase (Database):**

- Daily automated backups (7-day retention)
- Point-in-time recovery (PITR) available
- Access via: Supabase Dashboard > Database > Backups

**File Storage:**

- Supabase Storage has redundancy
- Manual backups recommended for critical documents

### Manual Backup

```bash
# Full database backup
supabase db dump -f backup_$(date +%Y%m%d).sql

# Specific tables
pg_dump -t students -t users > critical_data.sql

# Restore from backup
supabase db restore backup_20251218.sql
```

### Disaster Recovery Plan

**RTO (Recovery Time Objective):** 4 hours  
**RPO (Recovery Point Objective):** 24 hours

**Recovery Steps:**

1. Assess extent of data loss
2. Identify most recent good backup
3. Create new staging environment
4. Restore backup to staging
5. Verify data integrity
6. Update DNS to point to staging (if production unrecoverable)
7. Communicate with users
8. Investigate root cause

---

## Support & Escalation

### Support Tiers

**Tier 1 (User Support):**

- Email: support@brightpath.education
- Response: Within 24 hours
- Handles: Password resets, basic questions

**Tier 2 (Technical Support):**

- Email: tech@brightpath.education
- Response: Within 4 hours
- Handles: Configuration, integrations, bugs

**Tier 3 (Engineering/Emergency):**

- Email: oncall@brightpath.education
- Response: Within 1 hour (P0), 4 hours (P1)
- Handles: System outages, critical bugs, security incidents

### Creating Support Tickets

Include:

1. **Subject**: Concise description
2. **Priority**: P0-P3 (see incident response plan)
3. **Description**: What happened, when, affected users
4. **Steps to Reproduce**: How to recreate the issue
5. **Expected vs Actual**: What should happen vs what does
6. **Screenshots/Logs**: Visual evidence
7. **Environment**: Production, Staging, Local

---

## Appendix

### Useful SQL Queries

**User Statistics:**

```sql
SELECT
  role,
  COUNT(*) as user_count,
  COUNT(*) FILTER (WHERE last_sign_in_at > NOW() - INTERVAL '7 days') as active_last_week
FROM users
GROUP BY role;
```

**Student Enrollment by Organization:**

```sql
SELECT
  o.name as organization,
  COUNT(s.id) as student_count
FROM organizations o
LEFT JOIN students s ON s.organization_id = o.id
GROUP BY o.name
ORDER BY student_count DESC;
```

**Payment Summary:**

```sql
SELECT
  payment_method,
  COUNT(*) as transactions,
  SUM(amount) as total_amount,
  AVG(amount) as avg_amount,
  COUNT(*) FILTER (WHERE status = 'completed') * 100.0 / COUNT(*) as success_rate
FROM payments
WHERE created_at > NOW() - INTERVAL '30 days'
GROUP BY payment_method;
```

### Glossary

- **RLS**: Row Level Security - Database-level data isolation
- **PITR**: Point-in-Time Recovery - Restore database to specific timestamp
- **Edge Function**: Serverless function running on Supabase
- **STK Push**: M-Pesa prompt sent to customer's phone
- **RTO**: Recovery Time Objective - Max acceptable downtime
- **RPO**: Recovery Point Objective - Max acceptable data loss

---

**For additional help:**

- [Deployment Guide](./deployment.md)
- [Runbooks](./runbooks/)
- [Load Testing Guide](./load-testing-guide.md)
- [Incident Response Plan](./incident-response.md)

**Document maintained by:** Operations Team  
**Last reviewed:** December 18, 2025  
**Next review:** March 18, 2026
