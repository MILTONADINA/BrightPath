# Security Model

## Defense in Depth

### Layer 1: Network Security
- **HTTPS Only** - All traffic encrypted
- **CORS Configuration** - Restricted origins
- **Rate Limiting** - Prevents abuse
- **Security Headers** - CSP, HSTS, X-Frame-Options

### Layer 2: Authentication
- **JWT Tokens** - Secure token-based auth
- **Password Hashing** - bcrypt with salt
- **MFA Support** - Multi-factor authentication
- **Session Management** - Secure session handling

### Layer 3: Authorization
- **Role-Based Access Control (RBAC)** - Role hierarchy
- **Capability-Based Permissions** - Feature-level access
- **Row-Level Security (RLS)** - Database-level enforcement
- **Entity Access Control** - Resource-level checks

### Layer 4: Data Protection
- **Encryption at Rest** - Supabase handles encryption
- **Encryption in Transit** - HTTPS/TLS
- **Secure Storage** - Sensitive data encrypted
- **Audit Logging** - Complete audit trail

## Row-Level Security (RLS)

### Tenant Isolation

Every table enforces tenant isolation:

```sql
CREATE POLICY "Tenant isolation"
ON students FOR ALL
USING (
  tenant_id = auth.jwt() -> 'tenant_id'
);
```

### Role-Based Policies

```sql
CREATE POLICY "Admins can manage students"
ON students FOR ALL
USING (
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role IN ('admin', 'principal')
  )
);
```

## Input Validation

- **Server-Side Validation** - All inputs validated
- **SQL Injection Prevention** - Parameterized queries
- **XSS Prevention** - Content sanitization
- **CSRF Protection** - Token-based protection

## API Security

- **Rate Limiting** - 1000 req/min (authenticated)
- **Webhook Verification** - HMAC signature verification
- **JWT Verification** - All authenticated endpoints verified
- **CORS Guards** - Public endpoints protected

## Reporting Vulnerabilities

Report security vulnerabilities to: **security@brightpath.africa**

**Do not** open public issues for security vulnerabilities.

For security reporting, contact: **security@brightpath.africa**
