# Security Testing Guide

This document describes how to run security checks for the BrightPath application.

## Overview

Security testing is divided into:
1. **Static Analysis** - Code scanning, dependency checks
2. **Behavioral Testing** - E2E tests for security scenarios
3. **Configuration Verification** - Security headers, environment setup

## Static Security Checks

### 1. Dependency Vulnerability Scanning

```powershell
# Run npm audit to check for known vulnerabilities
npm audit

# Get detailed JSON report
npm audit --json > security-audit-results.json

# Fix automatically fixable issues
npm audit fix

# Review and manually fix remaining issues
npm audit fix --force  # Use with caution - may break dependencies
```

**Expected Result:** No high or critical vulnerabilities. Medium/low vulnerabilities should be reviewed and addressed based on risk.

### 2. Hardcoded Secrets Check

The security audit script checks for hardcoded secrets:

```powershell
node scripts/security-audit.js
```

**What it checks:**
- API keys in source code
- Passwords in code
- Private keys
- Database connection strings
- OAuth secrets

**Expected Result:** No secrets found in source code (beyond safe example/demo values).

### 3. TypeScript Type Safety

```powershell
# Check for type errors
npm run typecheck
```

**Expected Result:** No type errors. All `any` types should be justified.

### 4. ESLint Security Rules

```powershell
# Run linting
npm run lint

# Check for security-specific issues
npm run lint -- --rule "no-eval" --rule "no-implied-eval"
```

**Expected Result:** No security-related linting errors.

## Behavioral Security Testing

### 1. Cross-Tenant Isolation Tests

E2E tests verify that users cannot access data from other tenants:

```powershell
# Run E2E tests (includes security tests)
npm run test:e2e

# Run specific security test file (if created)
npx playwright test e2e/security.spec.ts
```

**Test Scenarios:**
- User from Tenant A cannot see Tenant B's students
- User from Tenant A cannot modify Tenant B's data
- RLS policies prevent cross-tenant queries
- API calls are properly scoped by tenant_id

### 2. Role-Based Access Control Tests

Verify that users can only access features allowed by their role:

```powershell
npx playwright test e2e/rbac.spec.ts
```

**Test Scenarios:**
- Student cannot access admin dashboard
- Teacher cannot access finance data
- Parent can only see their child's data
- Principal can access all school data
- Owner can manage tenant settings

### 3. Authentication & Authorization Tests

```powershell
npx playwright test e2e/auth.spec.ts
```

**Test Scenarios:**
- Unauthenticated users are redirected to login
- Invalid credentials are rejected
- Session expiration works correctly
- Password reset flow is secure
- Email verification is enforced (in production)

### 4. Input Validation Tests

Test that malicious input is properly sanitized:

```powershell
npx playwright test e2e/input-validation.spec.ts
```

**Test Scenarios:**
- SQL injection attempts are blocked
- XSS attempts are sanitized
- File upload validation
- Form input validation

## Configuration Verification

### 1. Security Headers

Verify security headers are configured in production:

**For Netlify:**
- Check `netlify.toml` has security headers configured
- Headers include: CSP, HSTS, X-Frame-Options, X-Content-Type-Options

**For Vercel:**
- Check `vercel.json` has security headers configured
- Same headers as Netlify

**Verification:**
```powershell
# Use browser DevTools → Network tab
# Check response headers for:
# - Content-Security-Policy
# - Strict-Transport-Security
# - X-Frame-Options
# - X-Content-Type-Options
# - Referrer-Policy
```

### 2. Environment Variables

Verify no secrets are exposed:

```powershell
# Check .env files are in .gitignore
git check-ignore .env .env.local .env.production

# Verify required env vars are documented
# See [ENVIRONMENT-VARIABLES.md](ENVIRONMENT-VARIABLES.md)
```

### 3. Database Security

**RLS Policies:**
- All tables have RLS enabled
- Policies enforce tenant isolation
- Policies enforce role-based access

**Verification:**
```sql
-- Check RLS is enabled on all tables
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
AND rowsecurity = false;
-- Should return no rows

-- Count RLS policies
SELECT COUNT(*) FROM pg_policies WHERE schemaname = 'public';
-- Should match expected policy count (361+)
```

## Security Test Files

### E2E Security Tests

Create `e2e/security.spec.ts`:

```typescript
import { test, expect } from '@playwright/test';

test.describe('Security Tests', () => {
  test('Cross-tenant data isolation', async ({ page }) => {
    // Test that tenant A cannot access tenant B's data
  });

  test('Unauthorized route access', async ({ page }) => {
    // Test that users are redirected when accessing unauthorized routes
  });

  test('SQL injection prevention', async ({ page }) => {
    // Test that SQL injection attempts are blocked
  });

  test('XSS prevention', async ({ page }) => {
    // Test that XSS attempts are sanitized
  });
});
```

## Running All Security Checks

```powershell
# Run all static checks
npm audit
npm run typecheck
npm run lint
node scripts/security-audit.js

# Run all behavioral tests
npm run test:e2e

# Manual verification
# 1. Check security headers in production
# 2. Verify RLS policies in database
# 3. Review environment variable configuration
```

## Security Audit Schedule

- **Daily:** Automated dependency scanning (via CI/CD)
- **Weekly:** Manual security header verification
- **Monthly:** Full security audit (run all checks)
- **Before Release:** Complete security review

## Reporting Vulnerabilities

If you discover a security vulnerability:

1. **Do NOT** open a public issue
2. Email: **security@brightpath.africa**
3. Include:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
   - Suggested fix (if any)

## Security Best Practices

1. **Never commit secrets** - Use environment variables
2. **Keep dependencies updated** - Run `npm audit` regularly
3. **Use parameterized queries** - Never concatenate SQL
4. **Validate all input** - Server-side and client-side
5. **Enable RLS** - Database-level security
6. **Use HTTPS** - Always in production
7. **Implement rate limiting** - Prevent abuse
8. **Log security events** - Audit trail for investigations

## References

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Supabase Security Best Practices](https://supabase.com/docs/guides/platform/security)
- [React Security Best Practices](https://reactjs.org/docs/security.html)

