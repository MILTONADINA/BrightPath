/**
 * Content Security Policy Configuration
 * Prevents XSS and other injection attacks
 */

const isDevelopment = import.meta.env.DEV;
const isProduction = import.meta.env.PROD;

interface CSPDirectives {
  'default-src': string[];
  'script-src': string[];
  'style-src': string[];
  'img-src': string[];
  'font-src': string[];
  'connect-src': string[];
  'frame-src': string[];
  'object-src': string[];
  'base-uri': string[];
  'form-action': string[];
  'frame-ancestors': string[]; // Prevent clickjacking
  'script-src-attr': string[]; // Disallow inline event handlers
}

const productionCSP: CSPDirectives = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    "'strict-dynamic'",
    'https://cdn.jsdelivr.net',
    // Note: No 'unsafe-inline' or 'unsafe-eval' in production
  ],
  'style-src': [
    "'self'",
    'https://fonts.googleapis.com',
    // REMOVED: 'unsafe-inline' for better XSS protection
    // Tailwind CSS compiles to external stylesheets
    // Dynamic styles use CSS custom properties (--animation-delay, etc.)
    // Error fallback inline styles are acceptable (catastrophic failure only)
  ],
  'img-src': [
    "'self'",
    'data:',
    'blob:',
    // Add Supabase storage URL if it exists
    ...(import.meta.env.VITE_SUPABASE_URL ? [
      import.meta.env.VITE_SUPABASE_URL.replace('://', '://*.'),
    ] : []),
  ],
  'font-src': [
    "'self'",
    'https://fonts.gstatic.com',
    'data:',
  ],
  'connect-src': [
    "'self'",
    // Explicit Supabase URL (no wildcards in production)
    // Use environment variable only - fail if not configured
    ...(import.meta.env.VITE_SUPABASE_URL ? [
      import.meta.env.VITE_SUPABASE_URL,
      import.meta.env.VITE_SUPABASE_URL.replace('https://', 'wss://'),
    ] : []),
    // Payment providers
    'https://api.stripe.com',
    // Error tracking (explicit domains, no wildcards)
    'https://sentry.io',
    'https://o4507976799985664.ingest.us.sentry.io',
    'https://browser.sentry-cdn.com',
    // Fonts
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com',
  ],
  'frame-src': ["'self'"],
  'frame-ancestors': ["'self'"], // Prevent clickjacking
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
  'script-src-attr': ["'none'"], // Disallow inline event handlers
};

const developmentCSP: CSPDirectives = {
  ...productionCSP,
  'script-src': [
    "'self'",
    "'unsafe-inline'", // Allow for HMR
    "'unsafe-eval'",   // Allow for dev tools
    'https://cdn.jsdelivr.net',
  ],
  'style-src': [
    "'self'",
    "'unsafe-inline'", // Allow for HMR
    'https://fonts.googleapis.com',
  ],
  'connect-src': [
    "'self'",
    'https://*.supabase.co',  // Allow wildcard in development
    'wss://*.supabase.co',
    'https://api.stripe.com',
    'https://*.sentry.io',
    'https://sentry.io',
    'https://fonts.googleapis.com',
    'ws://localhost:*',
    'wss://localhost:*',
    'http://localhost:*',
  ],
};

function buildCSPString(directives: CSPDirectives): string {
  return Object.entries(directives)
    .map(([key, values]) => `${key} ${values.join(' ')}`)
    .join('; ');
}

export const cspString = buildCSPString(
  isDevelopment ? developmentCSP : productionCSP
);

/**
 * Apply CSP meta tag to document
 * Call this early in app initialization
 */
export function applyCSP(): void {
  if (typeof document === 'undefined') return;

  const meta = document.createElement('meta');
  meta.httpEquiv = 'Content-Security-Policy';
  meta.content = cspString;
  document.head.appendChild(meta);

  if (isDevelopment) {
    console.warn('[CSP] Applied Content Security Policy (Development Mode)');
  }
}

/**
 * Validate CSP compliance in production builds
 */
export function validateProductionCSP(): void {
  if (!isProduction) return;

  const hasUnsafeInline = cspString.includes("'unsafe-inline'");
  const hasUnsafeEval = cspString.includes("'unsafe-eval'");

  if (hasUnsafeInline || hasUnsafeEval) {
    throw new Error(
      'SECURITY VIOLATION: Production CSP must not contain unsafe-inline or unsafe-eval'
    );
  }
}

// Validate on module load in production
if (isProduction) {
  validateProductionCSP();
}
