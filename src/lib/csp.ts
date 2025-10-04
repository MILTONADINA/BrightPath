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
}

const productionCSP: CSPDirectives = {
  'default-src': ["'self'"],
  'script-src': [
    "'self'",
    'https://cdn.jsdelivr.net',
    // Note: No 'unsafe-inline' or 'unsafe-eval' in production
  ],
  'style-src': [
    "'self'",
    'https://fonts.googleapis.com',
    // Note: No 'unsafe-inline' in production
  ],
  'img-src': [
    "'self'",
    'data:',
    'https:',
    'blob:',
  ],
  'font-src': [
    "'self'",
    'https://fonts.gstatic.com',
    'data:',
  ],
  'connect-src': [
    "'self'",
    'https://*.supabase.co',
    'wss://*.supabase.co',
  ],
  'frame-src': [
    "'self'",
  ],
  'object-src': ["'none'"],
  'base-uri': ["'self'"],
  'form-action': ["'self'"],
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
    ...productionCSP['connect-src'],
    'ws://localhost:*',
    'wss://localhost:*',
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
    console.log('[CSP] Applied Content Security Policy (Development Mode)');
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
