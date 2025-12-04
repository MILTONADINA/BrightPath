# Security Policy

## Supported Versions

We actively support the following versions with security updates:

| Version | Supported          |
| ------- | ------------------ |
| 1.0.x   | :white_check_mark: |
| < 1.0   | :x:                |

## Security Architecture

BrightPath implements **defense-in-depth** security with multiple layers:

### Layer 1: Network Security
- **HTTPS Only** - All traffic encrypted with TLS
- **CORS Configuration** - Restricted origins
- **Rate Limiting** - Prevents abuse and DDoS
- **Security Headers** - CSP, HSTS, X-Frame-Options, X-Content-Type-Options

### Layer 2: Authentication
- **JWT Tokens** - Secure token-based authentication
- **Password Hashing** - bcrypt with salt (handled by Supabase)
- **MFA Support** - Multi-factor authentication ready
- **Session Management** - Secure session handling with expiration

### Layer 3: Authorization
- **Role-Based Access Control (RBAC)** - Role hierarchy with permissions
- **Capability-Based Permissions** - Feature-level access control
- **Row-Level Security (RLS)** - Database-level enforcement (361 policies)
- **Entity Access Control** - Resource-level permission checks

### Layer 4: Data Protection
- **Encryption at Rest** - Supabase handles database encryption
- **Encryption in Transit** - HTTPS/TLS for all communications
- **Secure Storage** - Sensitive data encrypted in IndexedDB
- **Audit Logging** - Complete audit trail for all operations

### Layer 5: Application Security
- **Input Validation** - Zod schemas for all inputs
- **SQL Injection Prevention** - Parameterized queries via Supabase
- **XSS Prevention** - React's built-in escaping + CSP headers
- **CSRF Protection** - SameSite cookies + token validation

## Multi-Tenancy Security

### Tenant Isolation
- **Row-Level Security (RLS)** - Every table enforces tenant isolation
- **Tenant ID Filtering** - All queries automatically filtered by `tenant_id`
- **Cross-Tenant Prevention** - Policies prevent data leakage between tenants

### Example RLS Policy:
```sql
CREATE POLICY "Tenant isolation for students"
ON students FOR ALL
USING (
  tenant_id = auth.jwt() -> 'tenant_id'
);
```

## Reporting a Vulnerability

We take security vulnerabilities seriously. If you discover a security vulnerability, please follow these steps:

### 1. **DO NOT** create a public GitHub issue

### 2. Email security report to: [INSERT SECURITY EMAIL]

Include:
- Description of the vulnerability
- Steps to reproduce
- Potential impact
- Suggested fix (if any)

### 3. Response Timeline

- **Initial Response:** Within 48 hours
- **Status Update:** Within 7 days
- **Fix Timeline:** Depends on severity

### 4. Disclosure Policy

- We will acknowledge receipt of your report
- We will keep you informed of progress
- We will credit you in security advisories (if desired)
- We will coordinate public disclosure

## Security Best Practices

### For Developers

1. **Never commit secrets:**
   - API keys
   - Passwords
   - Private keys
   - Database credentials

2. **Use environment variables:**
   ```bash
   # .env.local (never commit)
   VITE_SUPABASE_URL=...
   VITE_SUPABASE_ANON_KEY=...
   ```

3. **Validate all inputs:**
   ```typescript
   const schema = z.object({
     email: z.string().email(),
     name: z.string().min(1),
   });
   ```

4. **Use parameterized queries:**
   ```typescript
   // ✅ Good - Supabase handles this automatically
   await supabase.from('students').insert({ name, email });

   // ❌ Bad - Never do this
   await supabase.rpc('raw_sql', { query: `INSERT INTO students VALUES ('${name}')` });
   ```

5. **Follow principle of least privilege:**
   - Use `anon` key for client-side operations
   - Use `service_role` key only in Edge Functions
   - Never expose `service_role` key to client

### For Administrators

1. **Keep dependencies updated:**
   ```bash
   npm audit
   npm audit fix
   ```

2. **Review audit logs regularly:**
   - Monitor `audit_logs` table
   - Check for suspicious activity
   - Review failed authentication attempts

3. **Rotate credentials:**
   - API keys
   - Database passwords
   - Service account credentials

4. **Monitor security advisories:**
   - Supabase security updates
   - Dependency vulnerabilities
   - React/Security updates

## Security Checklist

### Development
- [ ] All inputs validated with Zod
- [ ] RLS policies enabled on all tables
- [ ] No secrets in code or commits
- [ ] HTTPS enforced in production
- [ ] Security headers configured
- [ ] Rate limiting enabled

### Deployment
- [ ] Environment variables secured
- [ ] Database backups enabled
- [ ] Monitoring and alerting configured
- [ ] Access logs reviewed
- [ ] Security updates applied

## Known Security Considerations

### Supabase RLS
- RLS policies are enforced at database level
- Client-side code cannot bypass RLS
- Always test with multiple tenants

### Offline Storage
- Sensitive data encrypted in IndexedDB
- Encryption key stored securely
- Data cleared on logout

### Payment Processing
- Payment providers handle PCI compliance
- No card data stored locally
- All payment operations via secure APIs

## Security Resources

- [Supabase Security](https://supabase.com/docs/guides/platform/security)
- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [React Security](https://react.dev/learn/escape-hatches#security)
- [TypeScript Security](https://www.typescriptlang.org/docs/handbook/security.html)

## Security Updates

Security updates will be released as:
- **Patch versions** (1.0.1, 1.0.2) for security fixes
- **Security advisories** in GitHub Security tab
- **Release notes** in CHANGELOG.md

## Contact

For security concerns:
- **Email:** [INSERT SECURITY EMAIL]
- **PGP Key:** [INSERT PGP KEY IF AVAILABLE]

---

**Last Updated:** 2025-01-XX

