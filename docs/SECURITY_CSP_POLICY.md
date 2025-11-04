# Content Security Policy (CSP) Documentation

## Overview

This document describes the Content Security Policy (CSP) configuration for BrightPath/SchoolHub Africa. CSP is a security feature that helps prevent XSS attacks and other code injection vulnerabilities.

## Production CSP Configuration

### Current Policy

The production CSP policy is configured as follows:

- **default-src**: `'self'` - Only allow resources from same origin
- **script-src**: `'self' https://cdn.jsdelivr.net` - Allow scripts from same origin and jsdelivr CDN
- **style-src**: `'self' 'unsafe-inline'` - Allow styles from same origin and inline styles (required for some UI libraries)
- **img-src**: `'self' data: https: blob:` - Allow images from same origin, data URIs, HTTPS, and blob URLs
- **font-src**: `'self' data:` - Allow fonts from same origin and data URIs
- **connect-src**: `'self' https://*.supabase.co wss://*.supabase.co` - Allow connections to Supabase (API and WebSocket)
- **frame-ancestors**: `'self'` - **Production: Only allow same-origin framing** (no wildcards)
- **base-uri**: `'self'` - Restrict base tag URLs to same origin
- **form-action**: `'self'` - Restrict form submissions to same origin

### Security Hardening

**Production environments MUST NOT include wildcard patterns** in `frame-ancestors`. The following are removed for production:

- ❌ `https://*.lovable.app`
- ❌ `https://*.lovable.dev`

These wildcards are only allowed in development/preview environments where iframe embedding is needed.

## Configuration Files

### 1. nginx.conf

Used for Docker deployments. The CSP header is set in the `server` block:

```nginx
add_header Content-Security-Policy "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data: https: blob:; font-src 'self' data:; connect-src 'self' https://*.supabase.co wss://*.supabase.co; frame-ancestors 'self'; base-uri 'self'; form-action 'self'" always;
```

### 2. vercel.json

Used for Vercel deployments. CSP is set in the headers configuration:

```json
{
  "key": "Content-Security-Policy",
  "value": "default-src 'self'; ...; frame-ancestors 'self'; ..."
}
```

### 3. netlify.toml

Used for Netlify deployments. CSP is set in the headers section:

```toml
[headers.values]
Content-Security-Policy = "default-src 'self'; ...; frame-ancestors 'self'; ..."
```

### 4. src/lib/csp.ts

Client-side CSP configuration (used for meta tags). This file already has proper production CSP without wildcards.

## Preview/Development Configuration

For preview or development environments where iframe embedding is needed, you can add the following to `frame-ancestors`:

```
frame-ancestors 'self' https://*.lovable.app https://*.lovable.dev
```

**Note:** This should only be done in preview environments, not production.

## Environment-Specific Configuration

### Vercel

Vercel allows environment-specific headers. To add Lovable domains for preview:

1. Go to Vercel Project Settings → Environment Variables
2. Create environment-specific headers for Preview deployments
3. Or use Vercel's `_headers` file for static deployments

### Netlify

Netlify supports environment-specific headers via `netlify.toml` context blocks:

```toml
[context.production]
  [[context.production.headers]]
    for = "/*"
    [context.production.headers.values]
      Content-Security-Policy = "... frame-ancestors 'self'; ..."

[context.preview]
  [[context.preview.headers]]
    for = "/*"
    [context.preview.headers.values]
      Content-Security-Policy = "... frame-ancestors 'self' https://*.lovable.app https://*.lovable.dev; ..."
```

## Testing CSP

### Verify CSP in Production

1. Deploy to production
2. Open browser DevTools → Network tab
3. Check response headers for `Content-Security-Policy`
4. Verify `frame-ancestors` contains only `'self'` (no wildcards)

### Test CSP Violations

1. Open browser DevTools → Console
2. CSP violations will be logged automatically
3. Check for any violations in production

## Future Enhancements

### Nonce-Based script-src

Consider implementing nonce-based `script-src` for enhanced security:

```html
<script nonce="random-nonce-value">...</script>
```

This would allow removing `'unsafe-inline'` from script-src while still supporting inline scripts.

**Implementation steps:**
1. Generate random nonce per request
2. Add nonce to all inline scripts
3. Update CSP to use nonce: `script-src 'self' 'nonce-{nonce-value}'`
4. Update build process to inject nonces

## References

- [MDN: Content Security Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/CSP)
- [CSP Evaluator](https://csp-evaluator.withgoogle.com/) - Tool to evaluate CSP policies
- [OWASP: Content Security Policy](https://cheatsheetseries.owasp.org/cheatsheets/Content_Security_Policy_Cheat_Sheet.html)

## Last Updated

2025-01-24 - Production CSP hardened (removed wildcard patterns)

