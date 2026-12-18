/**
 * Tests for lib/security/cspPolicy.ts
 */

import { describe, it, expect } from 'vitest';

// We need import.meta.env.DEV to be controllable
// Default: DEV = false (production mode for most tests)

import {
  generateCSPHeader,
  PRODUCTION_CSP,
  DEVELOPMENT_CSP,
  applySecurityHeaders,
  validateCSPCompliance,
  type CSPDirectives,
} from '@/lib/security/cspPolicy';

describe('generateCSPHeader', () => {
  it('produces a semicolon-separated string of directives', () => {
    const directives: Partial<CSPDirectives> = {
      'default-src': ["'self'"],
      'script-src': ["'self'", 'https://example.com'],
    };
    const header = generateCSPHeader(directives);
    expect(header).toContain("default-src 'self'");
    expect(header).toContain("script-src 'self' https://example.com");
    expect(header).toContain(';');
  });

  it('handles single directive', () => {
    const header = generateCSPHeader({ 'object-src': ["'none'"] });
    expect(header).toBe("object-src 'none'");
  });

  it('handles empty directives object', () => {
    expect(generateCSPHeader({})).toBe('');
  });
});

describe('PRODUCTION_CSP', () => {
  it("restricts default-src to 'self'", () => {
    expect(PRODUCTION_CSP['default-src']).toEqual(["'self'"]);
  });

  it('allows Stripe in script-src', () => {
    expect(PRODUCTION_CSP['script-src']).toContain('https://js.stripe.com');
  });

  it("sets object-src to 'none'", () => {
    expect(PRODUCTION_CSP['object-src']).toEqual(["'none'"]);
  });

  it("sets frame-ancestors to 'self' to prevent clickjacking", () => {
    expect(PRODUCTION_CSP['frame-ancestors']).toEqual(["'self'"]);
  });

  it('allows only one exact Supabase project host in connect-src (INV-SEC-085)', () => {
    const supabaseHosts = PRODUCTION_CSP['connect-src'].filter((src) => src.endsWith('.supabase.co'));
    expect(supabaseHosts).toHaveLength(1);
    expect(supabaseHosts[0]).not.toContain('*');
    expect(PRODUCTION_CSP['connect-src']).not.toContain('https://*.supabase.co');
    expect(PRODUCTION_CSP['connect-src']).not.toContain('wss://*.supabase.co');
  });

  it('admits no public package CDN or wildcard host in script-src (INV-SEC-085)', () => {
    expect(PRODUCTION_CSP['script-src']).not.toContain('https://cdn.jsdelivr.net');
    for (const src of PRODUCTION_CSP['script-src']) expect(src).not.toContain('*');
  });

  it('allows Google Fonts in font-src and style-src', () => {
    expect(PRODUCTION_CSP['font-src']).toContain('https://fonts.gstatic.com');
    expect(PRODUCTION_CSP['style-src']).toContain('https://fonts.googleapis.com');
  });
});

describe('DEVELOPMENT_CSP', () => {
  it('includes all production directives as a base', () => {
    // Every production default-src source should be present
    expect(PRODUCTION_CSP['default-src'].length).toBeGreaterThan(0);
    for (const src of PRODUCTION_CSP['default-src']) {
      expect(DEVELOPMENT_CSP['default-src']).toContain(src);
    }
  });

  it("adds 'unsafe-eval' for dev tools", () => {
    expect(DEVELOPMENT_CSP['script-src']).toContain("'unsafe-eval'");
  });

  it('allows localhost connections for HMR', () => {
    expect(DEVELOPMENT_CSP['connect-src']).toContain('http://localhost:*');
    expect(DEVELOPMENT_CSP['connect-src']).toContain('ws://localhost:*');
  });
});

describe('applySecurityHeaders', () => {
  it('merges security headers into provided headers', () => {
    const base = { 'X-Custom': 'value' };
    const result = applySecurityHeaders(base);
    expect(result['X-Custom']).toBe('value');
    expect(result['X-Content-Type-Options']).toBe('nosniff');
    expect(result['X-Frame-Options']).toBe('DENY');
    expect(result['X-XSS-Protection']).toBe('1; mode=block');
  });

  it('does not mutate the input headers object', () => {
    const base = { 'X-Custom': 'value' };
    applySecurityHeaders(base);
    expect(Object.keys(base)).toHaveLength(1);
  });

  it('sets Permissions-Policy header', () => {
    const result = applySecurityHeaders({});
    expect(result['Permissions-Policy']).toContain('camera=()');
    expect(result['Permissions-Policy']).toContain('geolocation=(self)');
  });
});

describe('validateCSPCompliance', () => {
  it('returns compliant for clean content', () => {
    const result = validateCSPCompliance('<p>Hello world</p>');
    expect(result.isCompliant).toBe(true);
    expect(result.violations).toHaveLength(0);
  });

  it('detects inline scripts', () => {
    const result = validateCSPCompliance('<script>alert(1)</script>');
    expect(result.isCompliant).toBe(false);
    expect(result.violations.some((v) => v.includes('Inline script'))).toBe(true);
  });

  it('detects inline event handlers', () => {
    const result = validateCSPCompliance('<button onclick="doThing()">Click</button>');
    expect(result.isCompliant).toBe(false);
    expect(result.violations.some((v) => v.includes('event handler'))).toBe(true);
  });

  it('detects inline styles', () => {
    const result = validateCSPCompliance('<div style="color:red">Text</div>');
    expect(result.isCompliant).toBe(false);
    expect(result.violations.some((v) => v.includes('Inline style'))).toBe(true);
  });

  it('detects javascript: URLs', () => {
    const result = validateCSPCompliance('<a href="javascript:void(0)">Link</a>');
    expect(result.isCompliant).toBe(false);
    expect(result.violations.some((v) => v.includes('javascript:'))).toBe(true);
  });

  it('accumulates multiple violations', () => {
    const html = '<script>x</script><div onclick="y()"></div>';
    const result = validateCSPCompliance(html);
    expect(result.violations.length).toBeGreaterThanOrEqual(2);
  });
});
