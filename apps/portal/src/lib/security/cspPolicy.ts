/**
 * Content Security Policy Configuration
 * Provides strict CSP headers for production security
 *
 * INV-SEC-029: telemetry origins are never listed by hand. They come from the
 * telemetry gate and appear only for providers the recorded owner decision
 * permits, so this policy cannot admit an origin no initializer may use.
 */
import { permittedTelemetryOrigins } from '@/lib/telemetry/telemetry-gate';

export interface CSPDirectives {
  'default-src': string[];
  'script-src': string[];
  'style-src': string[];
  'img-src': string[];
  'font-src': string[];
  'connect-src': string[];
  'frame-src': string[];
  'worker-src': string[];
  'frame-ancestors': string[];
  'base-uri': string[];
  'form-action': string[];
  'script-src-attr': string[];
  'object-src': string[];
  'media-src': string[];
}

/**
 * Generate CSP header value from directives
 */
export function generateCSPHeader(directives: Partial<CSPDirectives>): string {
  return Object.entries(directives)
    .map(([directive, sources]) => `${directive} ${sources.join(' ')}`)
    .join('; ');
}

/**
 * Production CSP Policy
 * Strict security with no unsafe-inline or unsafe-eval
 */
export const PRODUCTION_CSP: CSPDirectives = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "https://cdn.jsdelivr.net", // For external libraries if needed
    "https://js.stripe.com", // Stripe payments
    ...permittedTelemetryOrigins('script-src'), // INV-SEC-029: decision-gated
  ],
  'style-src': [
    "'self'",
    "https://fonts.googleapis.com", // Google Fonts
    "'unsafe-inline'", // Required for Tailwind CSS - consider removing in future
  ],
  'img-src': [
    "'self'",
    "data:", // For base64 images
    "https:", // Allow HTTPS images
    "blob:", // For generated images
  ],
  'font-src': [
    "'self'",
    "https://fonts.gstatic.com", // Google Fonts
    "data:", // For base64 fonts
  ],
  'connect-src': [
    "'self'",
    "https://brightpath-backend-delta.vercel.app", // BrightPath NestJS backend API
    "https://*.supabase.co", // Supabase Auth only; business data uses NestJS
    "https://api.stripe.com", // Stripe API
    ...permittedTelemetryOrigins('connect-src'), // INV-SEC-029: decision-gated
  ],
  'frame-src': [
    "'self'",
    "https://js.stripe.com", // Stripe Elements
  ],
  'worker-src': [
    "'self'",
    "blob:", // For service workers
  ],
  'frame-ancestors': ["'self'"], // Prevent clickjacking
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'script-src-attr': ["'none'"], // No inline event handlers
  'object-src': ["'none'"], // No plugins
  'media-src': ["'self'"],
};

/**
 * Development CSP Policy
 * More permissive for development tools
 */
export const DEVELOPMENT_CSP: CSPDirectives = {
  ...PRODUCTION_CSP,
  'script-src': [
    ...PRODUCTION_CSP['script-src'],
    "'unsafe-eval'", // For dev tools and HMR
    "http://localhost:*", // Local dev servers
    "ws://localhost:*", // WebSocket for HMR
  ],
  'connect-src': [
    ...PRODUCTION_CSP['connect-src'],
    "http://localhost:*", // Local dev servers
    "ws://localhost:*", // WebSocket for HMR
    "wss://localhost:*", // Secure WebSocket
  ],
};

/**
 * Get appropriate CSP based on environment
 */
export function getCSPForEnvironment(): string {
  const isDevelopment = import.meta.env.DEV;
  const directives = isDevelopment ? DEVELOPMENT_CSP : PRODUCTION_CSP;
  return generateCSPHeader(directives);
}

/**
 * Security Headers Configuration
 */
export const SECURITY_HEADERS = {
  // Content Security Policy
  'Content-Security-Policy': getCSPForEnvironment(),

  // Prevent MIME type sniffing
  'X-Content-Type-Options': 'nosniff',

  // XSS Protection (legacy but still useful)
  'X-XSS-Protection': '1; mode=block',

  // Referrer Policy
  'Referrer-Policy': 'strict-origin-when-cross-origin',

  // Frame Options (clickjacking protection)
  'X-Frame-Options': 'DENY',

  // HSTS (HTTPS only - enable in production with HTTPS)
  // 'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',

  // Permissions Policy (formerly Feature Policy)
  'Permissions-Policy': [
    'camera=()',
    'microphone=()',
    'geolocation=(self)',
    'payment=(self)',
    'usb=()',
    'magnetometer=()',
    'accelerometer=()',
    'gyroscope=()',
  ].join(', '),
};

/**
 * Apply security headers to response (for server-side rendering)
 */
export function applySecurityHeaders(headers: Record<string, string>): Record<string, string> {
  return {
    ...headers,
    ...SECURITY_HEADERS,
  };
}

/**
 * Validate CSP compliance for dynamic content
 */
export function validateCSPCompliance(content: string): {
  isCompliant: boolean;
  violations: string[];
} {
  const violations: string[] = [];

  // Check for inline scripts
  if (content.includes('<script') && !content.includes('src=')) {
    violations.push('Inline script detected - violates script-src policy');
  }

  // Check for inline event handlers
  const inlineEventPattern = /on\w+\s*=/gi;
  if (inlineEventPattern.test(content)) {
    violations.push('Inline event handler detected - violates script-src-attr policy');
  }

  // Check for inline styles
  if (content.includes('style=')) {
    violations.push('Inline style detected - consider using CSS classes instead');
  }

  // Check for javascript: URLs
  if (content.includes('javascript:')) {
    violations.push('javascript: URL detected - security risk');
  }

  return {
    isCompliant: violations.length === 0,
    violations,
  };
}
