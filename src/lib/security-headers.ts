/**
 * Security headers configuration
 */

const isDev = import.meta.env.DEV;
const isSandbox = import.meta.env.VITE_SANDBOX === '1';

// Relaxed frame-ancestors for dev/sandbox to allow Lovable iframe embedding
const frameAncestors = (isDev || isSandbox)
  ? "frame-ancestors 'self' https://*.lovable.app https://*.lovable.dev"
  : "frame-ancestors 'none'";

export const securityHeaders = {
  // Content Security Policy
  // PRODUCTION: Strict CSP without unsafe-inline or unsafe-eval
  // DEV: Relaxed for HMR (Hot Module Replacement)
  'Content-Security-Policy': [
    "default-src 'self'",
    `script-src 'self' ${isDev ? "'unsafe-inline' 'unsafe-eval'" : ""} https://cdn.jsdelivr.net`,
    `style-src 'self' ${isDev ? "'unsafe-inline'" : ""} https://fonts.googleapis.com`,
    "img-src 'self' data: https: blob:",
    "font-src 'self' data: https://fonts.gstatic.com",
    "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://api.stripe.com https://sentry.io",
    frameAncestors,
    "base-uri 'self'",
    "form-action 'self'",
    "script-src-attr 'none'",
  ].join('; '),

  // Strict Transport Security (HSTS)
  // Force HTTPS for 1 year, include subdomains, allow preload list submission
  // Only applied in production to avoid issues with local development
  ...(isDev || isSandbox ? {} : {
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload'
  }),

  // Prevent MIME type sniffing
  'X-Content-Type-Options': 'nosniff',

  // Enable XSS protection
  'X-XSS-Protection': '1; mode=block',

  // Prevent clickjacking (omit in dev/sandbox to allow iframe embedding)
  ...(isDev || isSandbox ? {} : { 'X-Frame-Options': 'DENY' }),

  // Referrer policy
  'Referrer-Policy': 'strict-origin-when-cross-origin',

  // Permissions policy
  'Permissions-Policy': [
    'camera=()',
    'microphone=()',
    'geolocation=()',
    'payment=()',
  ].join(', '),
};

/**
 * Apply security headers to the app
 * Note: This is mainly for documentation; actual headers should be set in production
 */
export function logSecurityHeaders() {
  if (import.meta.env.DEV) {
    // eslint-disable-next-line no-console
    console.log('Security Headers (should be configured in production):', securityHeaders);
  }
}
