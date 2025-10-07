# Security Implementation Guide

This document outlines all security measures implemented in the SchoolSync platform.

## Table of Contents

1. [Overview](#overview)
2. [Authentication & Authorization](#authentication--authorization)
3. [Data Protection](#data-protection)
4. [Input Validation & Sanitization](#input-validation--sanitization)
5. [Rate Limiting](#rate-limiting)
6. [CSRF Protection](#csrf-protection)
7. [Webhook Security](#webhook-security)
8. [Secure Storage](#secure-storage)
9. [Logging & Monitoring](#logging--monitoring)
10. [Configuration Management](#configuration-management)

## Overview

Security is paramount in SchoolSync. All security measures are implemented with defense-in-depth principles.

## Authentication & Authorization

### Role-Based Access Control (RBAC)

Roles are stored in a separate `user_roles` table to prevent privilege escalation:

```sql
CREATE TABLE user_roles (
  id UUID PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id),
  role app_role NOT NULL,
  school_id UUID REFERENCES schools(id)
);
```

**CRITICAL:** Never store roles in localStorage or check admin status client-side.

### Session Management

- Sessions expire after 1 hour (configurable in `src/lib/config.ts`)
- Refresh tokens are used for seamless re-authentication
- Sessions are invalidated on logout
- Concurrent session detection available

### Password Security

Password requirements (configurable):
- Minimum 8 characters
- At least 1 uppercase letter
- At least 1 lowercase letter
- At least 1 number
- At least 1 special character
- No common patterns (e.g., "password123")

Implementation: `src/lib/security.ts` - `validatePasswordStrength()`

## Data Protection

### Encryption at Rest

Sensitive data in localStorage is encrypted using XOR cipher:

```typescript
import { secureStorage } from '@/lib/secure-storage';

// Store encrypted
secureStorage.setItem('sensitive', data, 60); // 60 min TTL

// Retrieve and decrypt
const data = secureStorage.getItem('sensitive');
```

**Note:** For production, consider upgrading to Web Crypto API for stronger encryption.

### Encryption in Transit

- All API calls use HTTPS
- TLS 1.2+ required
- Certificate pinning recommended for mobile apps

## Input Validation & Sanitization

### Client-Side Validation

All inputs are validated and sanitized using Zod schemas:

```typescript
import { emailSchema, phoneSchema } from '@/lib/validation-schemas';
import { sanitizeInput } from '@/lib/input-sanitization';

// Validate email
const result = emailSchema.safeParse(userInput);

// Sanitize string
const clean = sanitizeInput(userInput);
```

### Server-Side Validation

**CRITICAL:** Always validate on the server side. Client-side validation is for UX only.

Edge functions should use the same validation schemas:

```typescript
// In edge function
import { z } from 'zod';

const schema = z.object({
  email: z.string().email(),
  phone: z.string().regex(/^(\+?[1-9]\d{1,14})$/),
});

const validated = schema.parse(payload);
```

### XSS Prevention

- All user inputs are sanitized before storage
- HTML content is escaped before rendering
- Never use `dangerouslySetInnerHTML` with user content
- CSP headers configured (see `netlify.toml`)

### SQL Injection Prevention

- All database queries use parameterized statements
- Search queries have wildcards escaped
- ORM (Supabase) prevents direct SQL injection

## Rate Limiting

### Client-Side Rate Limiting

Prevents excessive API calls:

```typescript
import { useRateLimiter } from '@/hooks/useRateLimiter';

const { checkLimit } = useRateLimiter({
  key: 'api_call',
  maxRequests: 100,
  windowMs: 60000, // 1 minute
});

if (!checkLimit()) {
  return; // Rate limit exceeded
}
```

Configuration: `src/lib/config.ts` - `rateLimit` section

### Server-Side Rate Limiting

Implemented in edge functions using IP-based limiting.

## CSRF Protection

Cross-Site Request Forgery protection is built-in:

```typescript
import { generateCSRFToken, validateCSRFToken } from '@/lib/csrf-protection';

// Generate token (done automatically)
const token = generateCSRFToken();

// Validate token (in API handler)
const isValid = validateCSRFToken(requestToken);
```

### SecureForm Component

For automatic CSRF protection:

```typescript
import { SecureForm } from '@/components/shared/SecureForm';

<SecureForm
  onSubmit={handleSubmit}
  rateLimitKey="login"
  csrfProtection={true}
>
  {/* Form fields */}
</SecureForm>
```

## Webhook Security

### Signature Validation

All webhooks must be verified:

```typescript
import { verifyWebhookSignature } from '@/lib/webhook-validation';

const isValid = await verifyWebhookSignature(
  payload,
  signature,
  secret
);

if (!isValid) {
  throw new Error('Invalid signature');
}
```

### Timestamp Validation

Prevents replay attacks:

```typescript
import { validateWebhookTimestamp } from '@/lib/webhook-validation';

// Rejects webhooks older than 5 minutes
const isValid = validateWebhookTimestamp(timestamp);
```

### Implementation in Edge Functions

Edge functions should validate all incoming webhooks:

```typescript
// supabase/functions/_shared/webhook-validator.ts
export async function verifyWebhookSignature(...) {
  // HMAC SHA-256 verification
}
```

## Secure Storage

Never store sensitive data in plain localStorage:

```typescript
// ❌ WRONG
localStorage.setItem('token', authToken);

// ✅ CORRECT
import { secureStorage } from '@/lib/secure-storage';
secureStorage.setItem('token', authToken, 60); // 60 min expiry
```

Features:
- Automatic encryption
- Time-based expiry
- Secure deletion
- No XSS exposure

## Logging & Monitoring

### Production-Safe Logging

Never log sensitive data:

```typescript
import { logger } from '@/lib/logger';

// ❌ WRONG
console.log('User logged in:', { password: user.password });

// ✅ CORRECT
logger.info('User logged in', {
  userId: user.id,
  // Sensitive fields automatically redacted
});
```

Automatically redacted fields:
- password
- token
- secret
- apiKey
- passkey
- consumerKey
- consumerSecret

### Log Levels

- `debug`: Development only, not in production
- `info`: Informational messages
- `warn`: Warning messages (always logged)
- `error`: Error messages with stack traces (in dev)

Configuration: `src/lib/logger.ts`

## Configuration Management

### Environment Variables

**CRITICAL:** Never commit secrets to Git!

```bash
# .env.example (template only)
VITE_API_BASE_URL=https://your-domain.com
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_PUBLISHABLE_KEY=your_anon_key_here
```

### Centralized Configuration

All config in one place:

```typescript
import { getConfig, getConfigSection } from '@/lib/config';

const config = getConfig();
const authConfig = getConfigSection('auth');
```

Configuration can be overridden at runtime:

```typescript
import { initializeConfig } from '@/lib/config';

initializeConfig({
  auth: {
    sessionTimeout: 7200000, // 2 hours
  },
});
```

### Per-Tenant Configuration

Tenant-specific settings are stored in the database and loaded dynamically.

## Security Checklist

Before deployment, verify:

- [ ] All secrets removed from code
- [ ] Environment variables configured
- [ ] RLS policies enabled on all tables
- [ ] Webhook signatures validated
- [ ] Rate limiting enabled
- [ ] CSRF protection enabled
- [ ] Input sanitization on all forms
- [ ] HTTPS enforced
- [ ] Security headers configured
- [ ] Error messages don't leak sensitive info
- [ ] Logging redacts sensitive data
- [ ] Password requirements enforced
- [ ] Session timeout configured
- [ ] Role-based access control working
- [ ] Backup secrets stored securely

## Reporting Security Issues

If you discover a security issue, please email: security@schoolsync.app

**DO NOT** create a public GitHub issue for security vulnerabilities.

## Additional Resources

- [OWASP Top 10](https://owasp.org/www-project-top-ten/)
- [Supabase Security Best Practices](https://supabase.com/docs/guides/platform/security)
- [Web Security Guidelines](https://infosec.mozilla.org/guidelines/web_security)

## Updates

This document is updated regularly. Last updated: 2025-01-04
