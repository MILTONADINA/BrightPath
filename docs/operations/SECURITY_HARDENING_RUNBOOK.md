# Security Hardening Runbook

**Purpose**: Pre-deployment security verification checklist
**Use**: Execute before every production deployment
**Last Updated**: 2025-01-24

---

## Critical Security Checklist

### 1. Secrets Management ✅

#### 1.1 Git History Security
- [ ] Verify no `.env` files in Git history:
  ```bash
  git log --all --full-history -- .env
  git log --all --full-history -- supabase/.env
  # Should return no results
  ```

- [ ] If secrets found in history:
  - [ ] Rotate ALL exposed secrets immediately
  - [ ] Clean Git history (if repo was public):
    ```bash
    pip install git-filter-repo
    git filter-repo --path .env --path supabase/.env --invert-paths
    git push --force-with-lease
    ```

#### 1.2 Environment Variables
- [ ] Verify no secrets in code (search for common patterns):
  ```bash
  grep -r "sk_live\|sk_test\|password\|secret\|key" --exclude-dir=node_modules --exclude="*.md" src/
  # Should only show legitimate references, not actual secrets
  ```

- [ ] Verify `.gitignore` includes:
  - [ ] `.env`
  - [ ] `.env.local`
  - [ ] `.env.production`
  - [ ] `supabase/.env`
  - [ ] `*.key`
  - [ ] `*.pem`

#### 1.3 Supabase Key Rotation (If Required)
- [ ] If anon key was exposed, rotate:
  1. Go to Supabase Dashboard → Settings → API
  2. Click "Rotate" next to anon/public key
  3. Copy NEW key
  4. Update in deployment platform
  5. Update all edge functions using the key

### 2. CORS Configuration ✅

#### 2.1 Edge Function CORS
- [ ] Verify `ALLOWED_ORIGINS` secret set:
  - [ ] Production: Explicit domains only (NO WILDCARDS)
  - [ ] Format: `https://yourdomain.com,https://www.yourdomain.com`
  - [ ] NOT: `https://*.example.com` or `*`

- [ ] Verify `SANDBOX_MODE`:
  - [ ] Production: `false` or unset
  - [ ] NOT: `true`

- [ ] Test CORS rejection:
  ```bash
  curl -X POST https://your-project.supabase.co/functions/v1/health \
    -H "Origin: https://evil-site.com" \
    -H "Content-Type: application/json"
  # Expected: 403 Forbidden
  ```

#### 2.2 CORS Allowlist Verification
- [ ] List all allowed origins:
  ```bash
  # In Supabase Dashboard → Edge Functions → Secrets
  # Check ALLOWED_ORIGINS value
  ```
- [ ] Verify no wildcards for production
- [ ] Verify no `localhost` or `*.lovable.*` in production

### 3. Security Headers ✅

#### 3.1 Content Security Policy (CSP)
- [ ] Verify CSP in `nginx.conf` / `vercel.json` / `netlify.toml`:
  - [ ] No `*.lovable.app` or `*.lovable.dev` in production
  - [ ] `frame-ancestors` set to `'self'` only (production)
  - [ ] No `'unsafe-eval'` or `'unsafe-inline'` in script-src (production)

- [ ] Test CSP headers:
  ```bash
  curl -I https://yourdomain.com | grep -i "content-security-policy"
  # Or use: https://securityheaders.com
  ```

#### 3.2 Other Security Headers
- [ ] Verify headers present:
  - [ ] `X-Frame-Options: DENY` (or `SAMEORIGIN` if needed)
  - [ ] `X-Content-Type-Options: nosniff`
  - [ ] `X-XSS-Protection: 1; mode=block`
  - [ ] `Referrer-Policy: strict-origin-when-cross-origin`
  - [ ] `Permissions-Policy` configured

- [ ] Test headers: https://securityheaders.com
  - [ ] Expected grade: A or higher

### 4. Edge Function Security ✅

#### 4.1 HMAC Authentication
- [ ] Verify all `verify_jwt=false` functions have HMAC:
  - [ ] `mpesa-callback` - Has HMAC ✅
  - [ ] `stripe-webhook` - Has signature verification ✅
  - [ ] `process-payment-webhook` - Has HMAC ✅
  - [ ] `process-notifications` - Has HMAC ✅
  - [ ] All scheduled/cron jobs - Have HMAC ✅

- [ ] Verify HMAC secrets configured:
  - [ ] Each function has unique secret
  - [ ] Secrets stored in Supabase Edge Function secrets
  - [ ] Secrets are 32+ characters

#### 4.2 Rate Limiting
- [ ] Verify rate limiting active on:
  - [ ] Payment webhooks (20 req/min)
  - [ ] OTP endpoints (10 req/min)
  - [ ] Notification processing (per function limits)

- [ ] Test rate limiting:
  ```bash
  # Send 25 rapid requests
  for i in {1..25}; do
    curl -X POST https://your-project.supabase.co/functions/v1/your-function
  done
  # Should see 429 responses after limit
  ```

### 5. Database Security ✅

#### 5.1 Row-Level Security (RLS)
- [ ] Verify RLS enabled on all tables:
  ```sql
  SELECT tablename, rowsecurity
  FROM pg_tables
  WHERE schemaname = 'public'
  AND rowsecurity = false;
  -- Should return zero rows (or only system tables)
  ```

#### 5.2 Security Definer Functions
- [ ] Verify critical functions use `SECURITY DEFINER`:
  ```sql
  SELECT routine_name, security_type
  FROM information_schema.routines
  WHERE routine_schema = 'public'
  AND security_type = 'DEFINER';
  -- Should include: has_role, get_user_tenant
  ```

- [ ] Verify `search_path` set correctly:
  ```sql
  SELECT routine_name, routine_definition
  FROM information_schema.routines
  WHERE routine_name IN ('has_role', 'get_user_tenant')
  AND routine_definition LIKE '%SET search_path%';
  -- Should find SET search_path = public
  ```

#### 5.3 Explicit Column Selection
- [ ] Verify no `SELECT *` in codebase:
  ```bash
  grep -r "SELECT \*" --exclude-dir=node_modules src/ supabase/
  # Should return minimal results (only system queries)
  ```

### 6. Authentication & Authorization ✅

#### 6.1 Authentication
- [ ] Verify email verification required
- [ ] Verify password policies enforced
- [ ] Verify MFA available (if applicable)

#### 6.2 Authorization
- [ ] Verify route protection:
  - [ ] Protected routes use `ProtectedRoute` component
  - [ ] Role-based routes use `RBACRoute` component
  - [ ] Capability checks in place

#### 6.3 Session Management
- [ ] Verify session timeout configured
- [ ] Verify session revocation works
- [ ] Verify logout clears sessions

### 7. Input Validation ✅

#### 7.1 Client-Side Validation
- [ ] Verify Zod schemas for all forms
- [ ] Verify input sanitization
- [ ] Verify XSS prevention (React auto-escapes)

#### 7.2 Server-Side Validation
- [ ] Verify edge functions validate input
- [ ] Verify database constraints enforced
- [ ] Verify SQL injection prevention (parameterized queries)

### 8. Data Protection ✅

#### 8.1 Encryption
- [ ] Verify storage encryption key configured:
  - [ ] `VITE_STORAGE_ENCRYPTION_KEY` set
  - [ ] Key is 32+ characters
  - [ ] Key is unique (not shared)

- [ ] Verify database encryption (Supabase managed)
- [ ] Verify TLS 1.3 enforced (HTTPS only)

#### 8.2 PII Protection
- [ ] Verify PII redaction in logs
- [ ] Verify sensitive fields not logged
- [ ] Verify audit logs don't contain PII

### 9. API Security ✅

#### 9.1 API Key Management
- [ ] Verify API keys stored securely (Vault/secrets)
- [ ] Verify keys rotated regularly (quarterly)
- [ ] Verify keys not exposed in logs

#### 9.2 Webhook Security
- [ ] Verify webhook signature verification:
  - [ ] Stripe webhooks - Signature verified ✅
  - [ ] M-Pesa callbacks - HMAC verified ✅
  - [ ] Other webhooks - HMAC verified ✅

#### 9.3 Idempotency
- [ ] Verify idempotency keys for payment processing
- [ ] Verify duplicate prevention for webhooks

### 10. Compliance ✅

#### 10.1 GDPR
- [ ] Verify GDPR export endpoint functional
- [ ] Verify GDPR deletion endpoint functional
- [ ] Verify data retention policies configured

#### 10.2 Audit Logging
- [ ] Verify audit logs captured for:
  - [ ] Role assignments/revocations
  - [ ] Payment overrides
  - [ ] Data exports/deletions
  - [ ] Security configuration changes

#### 10.3 Privacy
- [ ] Verify privacy policy published
- [ ] Verify terms of service published
- [ ] Verify consent management functional

---

## Security Testing

### Automated Tests
```bash
# 1. Lint security rules
npm run lint

# 2. Type check
npm run typecheck

# 3. Security scan dependencies
npm audit

# 4. Test CORS restrictions
curl -X POST https://your-project.supabase.co/functions/v1/health \
  -H "Origin: https://evil-site.com"
# Expected: 403

# 5. Test rate limiting
for i in {1..25}; do
  curl -X POST https://your-project.supabase.co/functions/v1/otp-endpoint
done
# Should see 429 after limit
```

### Manual Verification
- [ ] Test CSP headers: https://securityheaders.com
- [ ] Test CORS with unauthorized origin
- [ ] Test rate limiting by sending rapid requests
- [ ] Review audit logs for anomalies
- [ ] Test authentication flows (login, logout, password reset)

---

## Incident Response

### If Security Issue Detected

1. **Immediate Actions**:
   - [ ] Rotate affected secrets immediately
   - [ ] Revoke compromised API keys
   - [ ] Review audit logs for unauthorized access
   - [ ] Notify security team

2. **Investigation**:
   - [ ] Determine scope of compromise
   - [ ] Review affected systems
   - [ ] Document incident

3. **Remediation**:
   - [ ] Fix security vulnerability
   - [ ] Deploy fix to production
   - [ ] Verify fix effective

4. **Post-Incident**:
   - [ ] Conduct postmortem
   - [ ] Update security procedures
   - [ ] Rotate all secrets (full rotation)

---

## Security Contacts

- **Security Team**: security@yourdomain.com
- **On-Call Engineer**: [Contact Info]
- **DevOps Lead**: [Contact Info]

---

## Related Documentation

- [Security Edge Function Audit](docs/SECURITY_EDGE_FUNCTION_AUDIT.md)
- [Secrets Rotation Policy](docs/SECURITY_SECRETS_ROTATION.md)
- [CSP Policy](docs/SECURITY_CSP_POLICY.md)
- [Security Fixes Applied](docs/SECURITY_FIXES_APPLIED.md)

---

**Last Updated**: 2025-01-24
**Next Review**: Quarterly

