# Runbook: Authentication Outage

**Last Updated:** December 18, 2025

---

## Symptoms

- Users unable to login
- "Invalid credentials" errors for valid users
- Session timeouts
- "Authentication failed" errors
- Infinite redirect loops on login page
- Sentry errors from auth module

---

## Quick Diagnostics

### Step 1: Check Supabase Auth Status

```bash
# Check Supabase dashboard
# Go to: Project > Authentication > Users
# Look for recent activity and error rates

# Test authentication endpoint
curl -X POST https://[PROJECT_REF].supabase.co/auth/v1/token \
  -H "apikey: [ANON_KEY]" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "testpassword",
    "grant_type": "password"
  }'

# Expected: 200 (success) or 400 (invalid creds, but auth is working)
# If 5xx or timeout: Supabase auth service is down
```

### Step 2: Check Recent Auth Activity

```sql
-- Check recent login attempts
SELECT
  created_at,
  user_id,
  event_type,
  ip_address
FROM auth.audit_log_entries
WHERE created_at > NOW() - INTERVAL '1 hour'
ORDER BY created_at DESC
LIMIT 50;

-- Check for unusual patterns
SELECT
  event_type,
  COUNT(*) as count
FROM auth.audit_log_entries
WHERE created_at > NOW() - INTERVAL '1 hour'
GROUP BY event_type
ORDER BY count DESC;
```

### Step 3: Check Application Logs

```bash
# Check Sentry for auth-related errors
# Filter by: error.type contains "auth"

# Check Vercel logs
vercel logs --filter="auth" --limit=50

# Look for:
# - JWT token errors
# - Session validation failures
# - CORS errors
```

---

## Common Issues & Fixes

### Issue 1: Supabase Auth Service Down

**Cause**: Supabase infrastructure issue

**Diagnostic**:

- Check https://status.supabase.com
- Test auth endpoint returns 5xx errors or timeouts

**Fix**:

- **Immediate**: No action possible; wait for Supabase recovery
- **Communication**: Update status page, notify users
- **Monitoring**: Set up alert when service recovers

**Workaround**: None - full dependency on Supabase Auth

**Prevention**: Consider implementing auth service health check in app

---

### Issue 2: Invalid JWT Secret / Anon Key

**Cause**: Environment variables misconfigured or rotated

**Diagnostic**:

```bash
# Check if keys are set
echo $VITE_SUPABASE_URL
echo $VITE_SUPABASE_ANON_KEY

# Verify against Supabase dashboard
# Settings > API > Project API keys
```

**Fix**:

```bash
# 1. Get correct keys from Supabase dashboard
# 2. Update environment variables
vercel env rm VITE_SUPABASE_ANON_KEY production
vercel env add VITE_SUPABASE_ANON_KEY production

# 3. Redeploy
vercel --prod

# 4. Clear user browser caches (they may have old tokens)
```

**Prevention**:

- Document key rotation procedure
- Set up alerts for auth failures >10% in 5 minutes

---

### Issue 3: Session Expired / Token Issues

**Cause**: JWT tokens expired, stale sessions

**Diagnostic**:

```sql
-- Check session expiry settings
SELECT * FROM auth.config WHERE key = 'JWT_EXP';

-- Check for expired sessions
SELECT
  user_id,
  created_at,
  updated_at,
  expires_at
FROM auth.sessions
WHERE expires_at < NOW()
  AND updated_at > NOW() - INTERVAL '1 hour';
```

**Fix**:

```typescript
// Client-side: Force token refresh
// src/integrations/supabase/client.ts

// Add auto-refresh logic
supabase.auth.onAuthStateChange((event, session) => {
  if (event === "TOKEN_REFRESHED") {
    console.log("Token refreshed successfully");
  }
  if (event === "SIGNED_OUT") {
    // Redirect to login
    window.location.href = "/login";
  }
});

// Manual refresh in app
const { data, error } = await supabase.auth.refreshSession();
```

**Clean up stale sessions**:

```sql
-- Delete sessions older than 7 days (automated cleanup)
DELETE FROM auth.sessions
WHERE updated_at < NOW() - INTERVAL '7 days';
```

---

### Issue 4: CORS Errors on Auth Requests

**Cause**: Incorrect domain configuration

**Diagnostic**:

```bash
# Check browser console for errors like:
# "Access-Control-Allow-Origin" header is missing
# CORS policy: No 'Access-Control-Allow-Origin' header

# Check Supabase allowed domains
# Supabase Dashboard > Authentication > URL Configuration
```

**Fix**:

```bash
# 1. Add production domain to Supabase
# Go to: Authentication > URL Configuration
# Add to "Site URL": https://app.brightpath.education
# Add to "Redirect URLs":
#   - https://app.brightpath.education/auth/callback
#   - https://app.brightpath.education/**

# 2. Verify in code
# src/integrations/supabase/client.ts
const supabase = createClient(
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  {
    auth: {
      redirectTo: 'https://app.brightpath.education/auth/callback'
    }
  }
);
```

---

### Issue 5: Row Level Security (RLS) Blocking Access

**Cause**: RLS policies preventing user data access

**Diagnostic**:

```sql
-- Test if user can access their own data
SET SESSION ROLE authenticated;
SET REQUEST.jwt.claim.sub = '[USER_ID]';

SELECT * FROM users WHERE id = '[USER_ID]';
-- Should return user data, if not: RLS issue

-- Check RLS policies
SELECT schemaname, tablename, policyname, cmd, qual
FROM pg_policies
WHERE tablename = 'users';
```

**Fix**:

```sql
-- Example: Fix user access policy
DROP POLICY IF EXISTS "Users can read own data" ON users;

CREATE POLICY "Users can read own data"
ON users FOR SELECT
TO authenticated
USING (auth.uid() = id);

-- Verify policy
SET SESSION ROLE authenticated;
SET REQUEST.jwt.claim.sub = '[USER_ID]';
SELECT * FROM users WHERE id = '[USER_ID]';
```

---

### Issue 6: Email Confirmation Required

**Cause**: Users not confirming email, can't login

**Diagnostic**:

```sql
-- Check unconfirmed users
SELECT
  id,
  email,
  created_at,
  email_confirmed_at,
  confirmation_sent_at
FROM auth.users
WHERE email_confirmed_at IS NULL
  AND created_at > NOW() - INTERVAL '24 hours'
ORDER BY created_at DESC;
```

**Fix**:

```sql
-- Manually confirm user (emergency only)
UPDATE auth.users
SET email_confirmed_at = NOW()
WHERE email = 'user@example.com';

-- Or resend confirmation email
-- Via Supabase Dashboard: Authentication > Users > [User] > Resend Confirmation
```

**Check email sending**:

```bash
# Verify email settings
# Supabase Dashboard > Authentication > Email Templates
# Check SMTP settings or use Supabase's default emails
```

---

### Issue 7: Password Reset Not Working

**Cause**: Email not sending or reset link expired

**Diagnostic**:

```sql
-- Check recent password reset requests
SELECT
  user_id,
  created_at,
  email
FROM auth.users
WHERE updated_at > NOW() - INTERVAL '1 hour'
ORDER BY updated_at DESC;
```

**Fix**:

```bash
# 1. Check email template
# Supabase > Authentication > Email Templates > Reset Password

# 2. Verify redirect URL
# Should be: https://app.brightpath.education/auth/reset-password

# 3. Check email delivery logs
# If using external SMTP, check provider logs
```

**Manual password reset** (emergency):

```sql
-- Generate temporary password for user
-- They MUST change it after login
UPDATE auth.users
SET encrypted_password = crypt('TempPassword123!', gen_salt('bf'))
WHERE email = 'user@example.com';

-- Notify user via alternative channel (phone, in-person)
```

---

## Emergency Actions

### Scenario: Complete Auth Lockout (No One Can Login)

**Immediate Steps**:

1. **Verify Supabase Status**

   ```bash
   curl -I https://[PROJECT_REF].supabase.co/auth/v1/health
   # If down: Wait for Supabase, update status page
   ```

2. **Check Environment Variables**

   ```bash
   # Production
   vercel env ls production

   # Verify keys match Supabase dashboard
   ```

3. **Check Recent Deployments**

   ```bash
   # Did we just deploy?
   vercel deployments list --limit=5

   # If recent deployment: ROLLBACK
   vercel rollback [previous-deployment-url]
   ```

4. **Check Database Connection**

   ```bash
   # Can we connect to database?
   psql "postgres://postgres:[PASSWORD]@db.[PROJECT_REF].supabase.co:5432/postgres"

   # If timeout: Database issue, escalate
   ```

---

### Scenario: Specific Organization Can't Login

**Steps**:

1. **Check RLS Policies**

   ```sql
   -- Test org-specific access
   SELECT * FROM user_organizations
   WHERE organization_id = '[ORG_ID]'
   LIMIT 5;
   ```

2. **Check User Status**

   ```sql
   SELECT
     u.email,
     u.banned_until,
     u.email_confirmed_at,
     uo.organization_id
   FROM auth.users u
   JOIN user_organizations uo ON u.id = uo.user_id
   WHERE uo.organization_id = '[ORG_ID]'
   LIMIT 10;
   ```

3. **Unban Users if Accidentally Banned**
   ```sql
   UPDATE auth.users
   SET banned_until = NULL
   WHERE id IN (
     SELECT user_id FROM user_organizations
     WHERE organization_id = '[ORG_ID]'
   );
   ```

---

## Testing Authentication

### Local Testing

```bash
# Test login flow
npm run dev

# Navigate to /login
# Try logging in with test user

# Check browser console for errors
# Check network tab for failed requests
```

### Manual API Testing

```bash
# Sign up
curl -X POST https://[PROJECT_REF].supabase.co/auth/v1/signup \
  -H "apikey: [ANON_KEY]" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!"
  }'

# Sign in
curl -X POST https://[PROJECT_REF].supabase.co/auth/v1/token \
  -H "apikey: [ANON_KEY]" \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "TestPassword123!",
    "grant_type": "password"
  }'

# Should return access_token and refresh_token
```

---

## Monitoring

### Key Metrics

- Login success rate (should be >95%)
- Failed login attempts per user (alert if >5 in 10 min)
- Session creation rate
- Token refresh failures

### Alerts to Set Up

```yaml
# Example alert configuration
- alert: HighAuthFailureRate
  expr: (failed_logins / total_login_attempts) > 0.20
  for: 5m
  annotations:
    summary: "Authentication failure rate above 20%"

- alert: NoSuccessfulLogins
  expr: successful_logins == 0
  for: 10m
  annotations:
    summary: "No successful logins in 10 minutes"
```

---

## Escalation

Escalate to **Platform Team Lead** if:

- Supabase auth service down >15 minutes
- Unable to identify root cause within 30 minutes
- Database connection issues
- Requires Supabase support intervention

**Supabase Support**:

- Email: support@supabase.io
- Dashboard: https://supabase.com/dashboard/support
- Status: https://status.supabase.com

---

## Post-Resolution Checklist

- [ ] Verify login works for all user types
- [ ] Check session persistence
- [ ] Test password reset flow
- [ ] Clear any orphaned sessions
- [ ] Update monitoring if new failure mode discovered
- [ ] Document root cause in incident ticket
- [ ] Consider adding health checks if infrastructure issue

---

## Prevention

- Monitor auth success rates continuously
- Set up alerts for auth failures >10%
- Test login flow in staging before production deploys
- Document all auth configuration changes
- Keep Supabase SDK updated
- Regular review of RLS policies
- Backup authentication configuration

---

## References

- [Supabase Auth Documentation](https://supabase.com/docs/guides/auth)
- [BrightPath Auth Integration](file:////Users/milto/Projects/BrightPath/src/integrations/supabase/client.ts)
- [Supabase Status Page](https://status.supabase.com)
