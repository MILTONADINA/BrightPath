# Threat Model

## Assets

| Asset | Sensitivity | Description |
|-------|-------------|-------------|
| Student PII | High | Names, IDs, photos, academic records |
| Payment data | Critical | Transaction records, M-Pesa/Stripe tokens |
| User credentials | Critical | Passwords (hashed), 2FA secrets |
| Academic records | High | Grades, transcripts, assessments |
| Financial records | High | Invoices, payment history |
| System secrets | Critical | API keys, database credentials |

---

## Threat Actors

| Actor | Motivation | Capability |
|-------|------------|------------|
| External hacker | Data theft, ransomware | Medium-High |
| Malicious insider | Data theft, fraud | High (with access) |
| Competitor | Industrial espionage | Low-Medium |
| Script kiddie | Defacement, chaos | Low |

---

## Attack Vectors & Mitigations

### Authentication Attacks

| Attack | Mitigation |
|--------|------------|
| Brute force | Rate limiting (5 attempts / 15 min) |
| Credential stuffing | 2FA, breach detection |
| Session hijacking | HttpOnly cookies, short expiry |
| Password spray | Account lockout, monitoring |

### Authorization Attacks

| Attack | Mitigation |
|--------|------------|
| Privilege escalation | RLS, server-side RBAC |
| IDOR | RLS, tenant isolation |
| Cross-tenant access | RLS policies on ALL tables |

### Injection Attacks

| Attack | Mitigation |
|--------|------------|
| SQL injection | Parameterized queries (Supabase) |
| XSS | React escaping, CSP headers |
| CSRF | CSRF tokens, SameSite cookies |

### Data Exposure

| Attack | Mitigation |
|--------|------------|
| Data breach | Encryption at rest (AES-256) |
| API key exposure | Server-side only, rotation |
| Log leakage | PII redaction in logs |

---

## Risk Matrix

| Risk | Likelihood | Impact | Score | Priority |
|------|------------|--------|-------|----------|
| Cross-tenant data leak | Low | Critical | High | P1 |
| Credential compromise | Medium | High | High | P1 |
| Payment fraud | Medium | Critical | High | P1 |
| XSS attack | Low | Medium | Medium | P2 |
| DoS attack | Medium | Medium | Medium | P2 |

---

## Security Controls Status

| Control | Status | Notes |
|---------|--------|-------|
| MFA | ✅ Implemented | TOTP-based |
| RLS | ✅ Implemented | 100+ tables |
| Encryption | ✅ Implemented | AES-256 at rest |
| Rate limiting | ✅ Implemented | Auth + API |
| Audit logging | ✅ Implemented | Sensitive actions |
| WAF | 🚧 Roadmap | Cloudflare/AWS |
