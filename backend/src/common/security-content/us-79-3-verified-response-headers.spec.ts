/**
 * Feature 79 US-79.3 (BP-BLUEPRINT-0424-AC-001): deployed responses with broad
 * origins or missing cache controls fail release evidence, and a conforming
 * deployment passes with one effective CSP.
 *
 * The canonical backend battery mounts only backend/, so the portal policies
 * are literals here. They are byte-identical to the repository-root vercel.json
 * values, and scripts/fr-010-portal-csp-single-layer.test.mjs asserts the same
 * TARGET string against that file.
 */
import {
  HeaderPolicy,
  ObservedResponse,
  evaluateResponseHeaders,
} from './header-policy.helper';
import {
  ResponseInterceptor,
  SENSITIVE_NO_STORE_CACHE_CONTROL,
} from '../interceptors/response.interceptor';
import { of } from 'rxjs';

const BACKEND = 'https://brightpath-backend-delta.vercel.app';

/** Root vercel.json Content-Security-Policy-Report-Only (rollout step 5). */
const TARGET =
  "default-src 'self'; script-src 'self'; script-src-attr 'none'; " +
  "style-src 'self' 'sha256-47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU='; font-src 'self' data:; " +
  `img-src 'self' data: blob:; connect-src 'self' ${BACKEND}; frame-src 'self'; worker-src 'self'; ` +
  "manifest-src 'self'; media-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; " +
  "frame-ancestors 'none'";

/** Root vercel.json Content-Security-Policy (the frozen legacy, enforced at step 5). */
const LEGACY =
  "default-src 'self'; script-src 'self' https://cdn.jsdelivr.net https://js.stripe.com https://checkout.flutterwave.com https://js.paystack.co; " +
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; " +
  "img-src 'self' data: https: blob:; connect-src 'self' https://*.supabase.co " +
  `${BACKEND} https://api.stripe.com https://m.stripe.com https://checkout.stripe.com ` +
  'https://api.safaricom.co.ke https://sandbox.safaricom.co.ke https://api.africastalking.com https://momoapi.mtn.com ' +
  'https://sandbox.momodeveloper.mtn.com https://api.flutterwave.com https://api.paystack.co https://api.resend.com ' +
  "https://graph.facebook.com; frame-src 'self' https://js.stripe.com https://hooks.stripe.com " +
  "https://checkout.flutterwave.com https://checkout.paystack.com; worker-src 'self' blob:; frame-ancestors 'none'; " +
  "base-uri 'self'; form-action 'self'; object-src 'none'; media-src 'self'; manifest-src 'self'";

const PORTAL_V1: HeaderPolicy = {
  surface: 'portal',
  environment: 'production',
  firstPartyOrigins: [BACKEND],
  approvedProviderOrigins: [], // FIRST_SCHOOL_PORTAL_V1 lists none (O-79-2).
  requireCsp: true,
  hstsPreloadApproved: false, // LB-29 not approved (O-79-1).
  allowViolationReporting: false, // O-79-7.
};

const API: HeaderPolicy = { ...PORTAL_V1, surface: 'api', requireCsp: false };

/** The root vercel.json catch-all security headers, with the given CSP enforced. */
function portalHeaders(
  csp: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
    'Permissions-Policy': 'geolocation=(), microphone=(), camera=()',
    'Cross-Origin-Opener-Policy': 'same-origin-allow-popups',
    'Cross-Origin-Embedder-Policy': 'credentialless',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'Content-Security-Policy': csp,
    'Cache-Control': 'public, max-age=0, must-revalidate',
    ...extra,
  };
}

function observe(
  kind: ObservedResponse['kind'],
  headers: Record<string, string>,
  sensitive = false,
): ObservedResponse {
  const status =
    kind === 'client_error' ? 404 : kind === 'server_error' ? 500 : 200;
  return { url: 'https://portal.example/x', status, kind, sensitive, headers };
}

function reasons(r: ObservedResponse, p: HeaderPolicy): string[] {
  const d = evaluateResponseHeaders(r, p);
  return d.outcome === 'pass'
    ? []
    : d.violations.map((v) => `${v.directive ?? v.header}:${v.reason}`);
}

describe('US-79.3 verified restrictive response headers on the real topology', () => {
  it('a conforming portal deployment (the step-6 target enforced) passes with one effective CSP', () => {
    expect(
      reasons(observe('success', portalHeaders(TARGET)), PORTAL_V1),
    ).toEqual([]);
    expect(
      reasons(
        observe(
          'static_asset',
          portalHeaders(TARGET, {
            'Cache-Control': 'public, max-age=31536000, immutable',
          }),
        ),
        PORTAL_V1,
      ),
    ).toEqual([]);
  });

  it('the enforced legacy policy still fails evidence, so step 6 stays a release blocker', () => {
    const r = reasons(observe('success', portalHeaders(LEGACY)), PORTAL_V1);
    expect(r).toEqual(
      expect.arrayContaining([
        'connect-src:wildcard_source',
        'img-src:broad_wildcard',
        'style-src:unsafe_inline',
      ]),
    );
    expect(r).toContain('connect-src:unapproved_origin'); // Stripe, Paystack, Resend, Meta ...
  });

  it('a broad unused provider origin added to the target fails', () => {
    for (const origin of [
      'https://js.stripe.com',
      'https://api.resend.com',
      'https://*.supabase.co',
    ]) {
      const widened = TARGET.replace(
        "connect-src 'self'",
        `connect-src 'self' ${origin}`,
      );
      expect(
        reasons(observe('success', portalHeaders(widened)), PORTAL_V1),
      ).not.toEqual([]);
    }
  });

  it('a second effective CSP fails', () => {
    const r = observe('success', portalHeaders(TARGET));
    const doubled = {
      ...r,
      headers: { ...r.headers, 'Content-Security-Policy': [TARGET, TARGET] },
    };
    expect(reasons(doubled as ObservedResponse, PORTAL_V1)).toContain(
      'content-security-policy:multiple_policies',
    );
  });

  it('an empty header value and HSTS preload before LB-29 fail', () => {
    expect(
      reasons(
        observe('success', portalHeaders(TARGET, { 'Referrer-Policy': '' })),
        PORTAL_V1,
      ),
    ).toContain('referrer-policy:empty_value');
    expect(
      reasons(
        observe(
          'success',
          portalHeaders(TARGET, {
            'Strict-Transport-Security':
              'max-age=31536000; includeSubDomains; preload',
          }),
        ),
        PORTAL_V1,
      ),
    ).toContain('strict-transport-security:preload_before_domain_approval');
  });

  it('an authenticated API response keeps no-store through the interceptor; dropping it fails evidence', async () => {
    const headers: Record<string, string> = {
      'cache-control': 'public, max-age=600',
    };
    const response = {
      statusCode: 200,
      headersSent: false,
      getHeader: (n: string) => headers[n.toLowerCase()],
      setHeader: (n: string, v: string) => {
        headers[n.toLowerCase()] = v;
      },
    };
    const ctx = {
      switchToHttp: () => ({
        getRequest: () => ({ method: 'GET', user: { id: 'u1' }, headers: {} }),
        getResponse: () => response,
      }),
    } as any;
    await new ResponseInterceptor()
      .intercept(ctx, { handle: () => of({ ok: true }) })
      .toPromise();
    expect(headers['cache-control']).toBe(SENSITIVE_NO_STORE_CACHE_CONTROL);

    const apiHeaders = {
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
      'Cache-Control': headers['cache-control'],
    };
    expect(reasons(observe('success', apiHeaders, true), API)).toEqual([]);
    expect(
      reasons(
        observe(
          'success',
          { ...apiHeaders, 'Cache-Control': 'public, max-age=600' },
          true,
        ),
        API,
      ),
    ).toContain('cache-control:missing_no_store');
    expect(
      reasons(
        observe('server_error', {
          ...apiHeaders,
          'Cache-Control': 'public, max-age=600',
        }),
        API,
      ),
    ).toContain('cache-control:missing_no_store');
  });
});
