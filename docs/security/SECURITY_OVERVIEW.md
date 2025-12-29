# Security Overview

## Security Architecture

BrightPath implements defense-in-depth security:

```
┌─────────────────────────────────────────────────────────────┐
│                    User Request                              │
└────────────────────────┬────────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────────┐
│ Layer 1: Edge (CORS, Rate Limiting, HTTPS)                  │
└────────────────────────┬────────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────────┐
│ Layer 2: Authentication (Supabase Auth, JWT, 2FA)           │
└────────────────────────┬────────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────────┐
│ Layer 3: Authorization (RBAC, Permissions)                  │
└────────────────────────┬────────────────────────────────────┘
                         ▼
┌─────────────────────────────────────────────────────────────┐
│ Layer 4: Data (RLS, Tenant Isolation, Encryption)           │
└─────────────────────────────────────────────────────────────┘
```

---

## Authentication

| Feature | Implementation |
|---------|---------------|
| Password auth | Supabase Auth (bcrypt) |
| 2FA | TOTP via Edge Function |
| Session management | JWT with refresh token |
| Rate limiting | 5 attempts / 15 min |

---

## Authorization

| Level | Enforcement |
|-------|-------------|
| Route | ProtectedRoute component |
| Component | useAuth() hooks |
| API | RLS policies |
| Database | Row-Level Security |

---

## Data Protection

| Data | Protection |
|------|-----------|
| Passwords | Never stored (bcrypt hash) |
| PII | Encrypted at rest (AES-256) |
| Session tokens | HttpOnly cookies |
| API keys | Server-side only |

---

## Security Headers

```
Content-Security-Policy: default-src 'self'; ...
X-Frame-Options: DENY
X-Content-Type-Options: nosniff
Referrer-Policy: strict-origin-when-cross-origin
```

---

## Audit Logging

All sensitive actions are logged:

- Login/logout events
- Permission changes
- Data exports
- Admin actions

---

## Vulnerability Reporting

See [SECURITY.md](../../SECURITY.md) for:
- How to report vulnerabilities
- Disclosure timeline
- Bug bounty (if applicable)

---

## Compliance

| Standard | Status |
|----------|--------|
| OWASP Top 10 | Addressed |
| GDPR | Compliant |
| Data encryption | AES-256 |
| TLS | 1.3 |

---

## Related Documentation

- [ACCESS_CONTROL.md](ACCESS_CONTROL.md)
- [THREAT_MODEL.md](THREAT_MODEL.md)
