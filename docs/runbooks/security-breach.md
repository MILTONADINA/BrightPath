# Runbook: Security Breach Response

**Last Updated:** December 18, 2025  
**Classification:** CONFIDENTIAL

---

## ⚠️ CRITICAL: Security Incident Severity

| Level             | Description                                                | Examples                                        |
| ----------------- | ---------------------------------------------------------- | ----------------------------------------------- |
| **S1 - Critical** | Active data breach, unauthorized access to production data | Database dump leaked, admin account compromised |
| **S2 - High**     | Potential data exposure, successful attack attempt         | SQL injection attempt, XSS exploit, DDoS attack |
| **S3 - Medium**   | Vulnerability discovered, unsuccessful attack              | Dependency CVE, exposed API endpoint            |
| **S4 - Low**      | Security concern, no immediate threat                      | Security header missing, outdated library       |

**For S1/S2: Page Security Lead IMMEDIATELY**

---

## Immediate Response (First 15 Minutes)

### Step 1: Containment

**Goal**: Stop the bleeding

Do ONE of the following based on attack vector:

**If database compromised:**

```bash
# Rotate database credentials immediately
1. Go to Supabase Dashboard > Settings > Database
2. Click "Reset database password"
3. Update VITE_SUPABASE_SERVICE_KEY in all environments
4. Restart application
```

**If admin account compromised:**

```sql
-- Revoke all sessions for compromised user
DELETE FROM auth.sessions WHERE user_id = '[COMPROMISED_USER_ID]';

-- Disable account
UPDATE auth.users
SET banned_until = NOW() + INTERVAL '24 hours'
WHERE id = '[COMPROMISED_USER_ID]';
```

**If API key leaked:**

```bash
# Rotate API keys
1. Generate new keys in provider dashboard
2. Update environment variables
3. Revoke old keys
4. Deploy new config
```

**If DDoS attack:**

```bash
# Enable Cloudflare "Under Attack" mode
# Or rate limit at application level
# Block offending IPs in firewall
```

### Step 2: Assessment

```bash
# Check recent database activity
SELECT
  timestamp,
  user_email,
  action,
  table_name,
  record_id
FROM audit_logs
WHERE timestamp > NOW() - INTERVAL '24 hours'
ORDER BY timestamp DESC
LIMIT 100;

# Check authentication logs
SELECT
  created_at,
  email,
  event_type,
  ip_address
FROM auth.audit_log_entries
WHERE created_at > NOW() - INTERVAL '24 hours'
ORDER BY created_at DESC;

# Check recent deployments
git log --since="24 hours ago" --oneline
```

### Step 3: Evidence Preservation

```bash
# Export relevant logs BEFORE any remediation
supabase db dump > breach_evidence_$(date +%Y%m%d_%H%M%S).sql

# Screenshot Sentry errors
# Export access logs
# Save network traffic dumps if available
```

---

## Investigation Checklist

- [ ] Identify attack vector (how did they get in?)
- [ ] Determine scope (what data was accessed?)
- [ ] Identify attacker (IP, user agent, patterns)
- [ ] Assess data exfiltration (was data copied/exported?)
- [ ] Check for backdoors (did they create new admin accounts?)
- [ ] Review recent code changes (was malicious code deployed?)

---

## Common Attack Scenarios

### Scenario 1: SQL Injection

**Detection**:

- Sentry errors showing SQL syntax errors
- Unusual database queries in logs
- User reporting seeing other users' data

**Response**:

```bash
# 1. Identify vulnerable endpoint
# Check Sentry for stack traces

# 2. Deploy the urgent fix immediately (feature/* → dev → main promotion)
# Add parameterized queries
# Validate all user inputs

# 3. Check for data exfiltration
SELECT * FROM audit_logs
WHERE action = 'SELECT'
  AND table_name IN ('students', 'users', 'payments')
  AND timestamp > NOW() - INTERVAL '24 hours';
```

**Prevention**:

- Use Supabase RLS policies (already implemented)
- Never use string concatenation for queries
- Validate all user inputs with Zod

### Scenario 2: Cross-Site Scripting (XSS)

**Detection**:

- User reports unexpected popups
- Sentry errors from injected scripts
- Malicious content in database fields

**Response**:

```bash
# 1. Sanitize affected data
UPDATE announcements
SET content = regexp_replace(content, '<script.*?</script>', '', 'gi')
WHERE content LIKE '%<script%';

# 2. Deploy fix (ensure React escaping is working)
# 3. Review CSP headers in vite.config.ts
```

**Prevention**:

- React escapes by default (already in place)
- CSP headers configured (check vite.config.ts)
- Never use `dangerouslySetInnerHTML` without sanitization

### Scenario 3: Compromised Credentials

**Detection**:

- Login from unusual location
- Multiple failed login attempts
- Password reset requests

**Response**:

```sql
-- Force password reset for all users (nuclear option)
UPDATE auth.users SET encrypted_password = NULL;
-- Users will need to use "Forgot Password"

-- Or for specific organization
UPDATE auth.users
SET encrypted_password = NULL
WHERE id IN (
  SELECT user_id FROM user_organizations
  WHERE organization_id = '[AFFECTED_ORG]'
);
```

**Enable MFA for all admin accounts**:

```sql
-- Check MFA status
SELECT email, phone, phone_confirmed
FROM auth.users
WHERE raw_user_meta_data->>'role' = 'super_admin';
```

### Scenario 4: Data Breach / Unauthorized Access

**Detection**:

- Large data exports in logs
- Access to records outside user's organization
- Bulk download of student records

**Response**:

```bash
# 1. Identify affected records
SELECT
  user_id,
  table_name,
  COUNT(*) as records_accessed
FROM audit_logs
WHERE timestamp > NOW() - INTERVAL '24 hours'
  AND action = 'SELECT'
GROUP BY user_id, table_name
HAVING COUNT(*) > 100;

# 2. Route the notification decision to the competent authority (feature 81 FR-011)
# 3. File any regulator report within the deadline named by the approved
#    jurisdiction profile (counsel-owned field; no default deadline applies)
```

---

## Legal & Compliance

### Data Breach Notification Requirements

> Feature 81 (FR-011): notification deadlines, thresholds and recipients are
> counsel-owned fields of an approved jurisdiction profile. Until counsel
> approves one, no deadline below is a default, and the decision is routed to
> the competent authority rather than computed by BrightPath.

**GDPR (EU)**:

- Notify supervisory authority within: `<counsel-owned: approved jurisdiction profile>`
- Notify affected individuals if high risk
- Document breach in records

**Kenya Data Protection Act**:

- Notify Data Commissioner within: `<counsel-owned: approved jurisdiction profile>`
- Notify affected data subjects

**FERPA (US Schools)**:

- Notify affected parents/students
- Report to Department of Education

### Notification Template

```
Subject: Important Security Notice - BrightPath Data Incident

Dear [User],

We are writing to inform you of a security incident that may have
affected your personal information stored in BrightPath.

What happened: [Brief description]
What information was involved: [List data types]
What we are doing: [Actions taken]
What you can do: [User actions, e.g., reset password]

We sincerely apologize for this incident. For questions, contact:
security@brightpath.education

Sincerely,
BrightPath Security Team
```

---

## Post-Incident Actions

### Immediate (< 24 hours)

- [ ] Deploy security patches
- [ ] Rotate all credentials
- [ ] Enable additional monitoring
- [ ] Create incident report
- [ ] Notify affected users
- [ ] File legal notifications

### Short-term (< 1 week)

- [ ] Conduct full security audit
- [ ] Pen testing of affected systems
- [ ] Review access controls
- [ ] Update security policies
- [ ] Staff security training

### Long-term (< 1 month)

- [ ] Implement additional security controls
- [ ] Bug bounty program consideration
- [ ] Third-party security review
- [ ] SOC 2 compliance audit
- [ ] Incident response drill

---

## Contacts

| Role                        | Contact                       | Purpose                  |
| --------------------------- | ----------------------------- | ------------------------ |
| **Security Lead**           | security@brightpath.education | Immediate escalation     |
| **Legal Counsel**           | legal@brightpath.education    | Breach notifications     |
| **Data Protection Officer** | dpo@brightpath.education      | GDPR compliance          |
| **Kenya Data Commissioner** | commissioner@odpc.go.ke       | Breach reporting (Kenya) |
| **Law Enforcement**         | [Local cybercrime unit]       | Criminal investigation   |

---

## Prevention Checklist

- [ ] Regular security audits (quarterly)
- [ ] Dependency updates (weekly automated via Dependabot)
- [ ] Penetration testing (annually)
- [ ] Security training for developers (quarterly)
- [ ] Code review process enforced
- [ ] Secrets scanning in CI/CD (already implemented)
- [ ] WAF (Web Application Firewall) configured
- [ ] DDoS protection enabled
- [ ] Regular backup testing
- [ ] Incident response drills (quarterly)

---

**Document Control**:

- **Classification**: CONFIDENTIAL
- **Owner**: Security Team
- **Review**: After every incident + quarterly
