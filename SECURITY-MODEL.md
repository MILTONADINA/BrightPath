# Security Model

## Authentication

### Supabase Auth

- Email/password authentication
- Email verification required
- Password strength requirements
- Session management (JWT)

### Multi-Factor Authentication

- TOTP (Google Authenticator)
- SMS codes (optional)
- Backup codes provided

## Authorization

### Row-Level Security (RLS)

Every table has RLS policies:

```sql
ALTER TABLE students ENABLE ROW LEVEL SECURITY;

CREATE POLICY "tenant_isolation" ON students
  USING (tenant_id = current_tenant_id());
```

### Role-Based Access

Permissions checked at:

1. Database level (RLS)
2. API endpoint level
3. Frontend component level

## Data Protection

### Encryption

- **In transit**: TLS 1.3
- **At rest**: AES-256 (Supabase managed)
- **Local storage**: Encrypted with user key

### Sensitive Data

- Passwords: bcrypt hashed
- PII: Encrypted at rest
- Financial: Audit logged

## Security Headers

```
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
X-XSS-Protection: 1; mode=block
Content-Security-Policy: default-src 'self'
Strict-Transport-Security: max-age=31536000
```

## Rate Limiting

| Endpoint     | Limit            |
| ------------ | ---------------- |
| Login        | 5/min per IP     |
| API calls    | 100/min per user |
| File uploads | 10/min per user  |

## Input Validation

- Zod schemas for all inputs
- SQL injection prevented by RLS
- XSS prevented by React escaping
- CSRF tokens for forms

## Audit Logging

Logged events:

- Authentication attempts
- Permission changes
- Data modifications
- Payment transactions

## Vulnerability Response

1. Report to security@schoolhub.africa
2. 48-hour acknowledgment SLA
3. 90-day disclosure timeline
