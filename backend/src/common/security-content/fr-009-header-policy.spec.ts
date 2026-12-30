import {
  HeaderPolicy,
  ObservedResponse,
  compareEnvironmentHeaderSets,
  evaluateResponseHeaders,
  parseCsp,
} from './header-policy.helper';

const API = 'https://api.example.org';
const PORTAL_POLICY: HeaderPolicy = {
  surface: 'portal',
  environment: 'production',
  firstPartyOrigins: [API],
  approvedProviderOrigins: [],
  requireCsp: true,
  hstsPreloadApproved: false,
  allowViolationReporting: false,
};
const GOOD_CSP =
  "default-src 'self'; script-src 'self' 'nonce-abc123'; style-src 'self' 'nonce-abc123'; " +
  `connect-src 'self' ${API}; img-src 'self' data: blob:; font-src 'self'; ` +
  "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";
const GOOD_HEADERS = {
  'Cross-Origin-Embedder-Policy': 'credentialless',
  'Content-Security-Policy': GOOD_CSP,
  'Strict-Transport-Security': 'max-age=86400; includeSubDomains',
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'geolocation=(), camera=()',
  'Cache-Control': 'no-store',
};
const page = (
  headers: ObservedResponse['headers'],
  over: Partial<ObservedResponse> = {},
): ObservedResponse => ({
  url: 'https://portal.example.org/',
  status: 200,
  kind: 'success',
  sensitive: true,
  headers,
  ...over,
});
const reasons = (r: ObservedResponse, p = PORTAL_POLICY) => {
  const d = evaluateResponseHeaders(r, p);
  return d.outcome === 'pass'
    ? []
    : d.violations.map(
        (v) => `${v.header}${v.directive ? `:${v.directive}` : ''}:${v.reason}`,
      );
};

describe('FR-009 / FR-010 / FR-012 header policy evaluator', () => {
  it('passes the reviewed nonce-based policy', () => {
    expect(evaluateResponseHeaders(page(GOOD_HEADERS), PORTAL_POLICY)).toEqual({
      outcome: 'pass',
    });
  });

  it('fails a broad unused provider origin (FR-010)', () => {
    const csp = GOOD_CSP.replace(
      `connect-src 'self' ${API}`,
      `connect-src 'self' ${API} https://api.stripe.com https://*.supabase.co`,
    );
    expect(
      reasons(page({ ...GOOD_HEADERS, 'Content-Security-Policy': csp })),
    ).toEqual([
      'content-security-policy:connect-src:unapproved_origin',
      'content-security-policy:connect-src:wildcard_source',
    ]);
  });

  it('admits an origin once the signed profile approves it', () => {
    const csp = GOOD_CSP.replace(
      `connect-src 'self' ${API}`,
      `connect-src 'self' ${API} https://js.provider.example`,
    );
    const p = {
      ...PORTAL_POLICY,
      approvedProviderOrigins: ['https://js.provider.example'],
    };
    expect(
      reasons(page({ ...GOOD_HEADERS, 'Content-Security-Policy': csp }), p),
    ).toEqual([]);
  });

  it.each([
    [
      "script-src 'self' 'unsafe-inline'",
      'content-security-policy:script-src:unsafe_inline',
    ],
    [
      "script-src 'self' 'unsafe-eval'",
      'content-security-policy:script-src:unsafe_eval',
    ],
    [
      "script-src 'self' https:",
      'content-security-policy:script-src:broad_wildcard',
    ],
    [
      "script-src 'self' *",
      'content-security-policy:script-src:broad_wildcard',
    ],
    [
      "script-src 'self' data:",
      'content-security-policy:script-src:scheme_source_not_allowed',
    ],
    [
      "script-src 'self' not-a-url",
      'content-security-policy:script-src:malformed_source',
    ],
  ])('fails unsafe script source %p', (script, reason) => {
    const csp = GOOD_CSP.replace("script-src 'self' 'nonce-abc123'", script);
    expect(
      reasons(page({ ...GOOD_HEADERS, 'Content-Security-Policy': csp })),
    ).toContain(reason);
  });

  it("fails style-src 'unsafe-inline' unless a decision receipt admits it", () => {
    const csp = GOOD_CSP.replace(
      "style-src 'self' 'nonce-abc123'",
      "style-src 'self' 'unsafe-inline'",
    );
    const r = page({ ...GOOD_HEADERS, 'Content-Security-Policy': csp });
    expect(reasons(r)).toEqual([
      'content-security-policy:style-src:unsafe_inline',
    ]);
    expect(
      reasons(r, { ...PORTAL_POLICY, styleUnsafeInlineReceipt: 'DEC-1' }),
    ).toEqual([]);
  });

  it('fails two CSPs, a comma-joined CSP and duplicate directives (singular policy)', () => {
    expect(
      reasons(
        page({
          ...GOOD_HEADERS,
          'Content-Security-Policy': [GOOD_CSP, GOOD_CSP],
        }),
      ),
    ).toContain('content-security-policy:multiple_policies');
    expect(
      reasons(
        page({
          ...GOOD_HEADERS,
          'Content-Security-Policy': `${GOOD_CSP}, default-src *`,
        }),
      ),
    ).toContain('content-security-policy:multiple_policies');
    expect(parseCsp("a 'self'; A 'none'; ;").duplicates).toEqual(['a']);
  });

  it('fails a missing CSP, missing script, frame, object and base directives', () => {
    expect(
      reasons(page({ ...GOOD_HEADERS, 'Content-Security-Policy': undefined })),
    ).toEqual(['content-security-policy:missing']);
    expect(
      reasons(
        page({ ...GOOD_HEADERS, 'Content-Security-Policy': "img-src 'self'" }),
      ),
    ).toEqual([
      'content-security-policy:script-src:missing',
      'content-security-policy:frame-ancestors:not_restricted',
      'content-security-policy:object-src:not_none',
      'content-security-policy:base-uri:missing',
    ]);
  });

  it('fails report-uri in production and allows it in staging (O-79-7)', () => {
    const csp = `${GOOD_CSP}; report-uri /api/v1/csp-report`;
    expect(
      reasons(page({ ...GOOD_HEADERS, 'Content-Security-Policy': csp })),
    ).toEqual(['content-security-policy:report-uri:reporting_not_permitted']);
    expect(
      reasons(page({ ...GOOD_HEADERS, 'Content-Security-Policy': csp }), {
        ...PORTAL_POLICY,
        allowViolationReporting: true,
      }),
    ).toEqual([]);
  });

  it('fails HSTS preload before LB-29 and a malformed or missing HSTS (O-79-1)', () => {
    expect(
      reasons(
        page({
          ...GOOD_HEADERS,
          'Strict-Transport-Security':
            'max-age=31536000; includeSubDomains; preload',
        }),
      ),
    ).toEqual(['strict-transport-security:preload_before_domain_approval']);
    expect(
      reasons(
        page({
          ...GOOD_HEADERS,
          'Strict-Transport-Security': 'max-age=31536000; preload',
        }),
        { ...PORTAL_POLICY, hstsPreloadApproved: true },
      ),
    ).toEqual([]);
    expect(
      reasons(
        page({ ...GOOD_HEADERS, 'Strict-Transport-Security': 'max-age=0' }),
      ),
    ).toEqual(['strict-transport-security:malformed']);
    expect(
      reasons(
        page({ ...GOOD_HEADERS, 'Strict-Transport-Security': undefined }),
      ),
    ).toEqual(['strict-transport-security:missing']);
  });

  it('fails an empty security header value and a wildcard ACAO (FR-012)', () => {
    expect(
      reasons(page({ ...GOOD_HEADERS, 'Access-Control-Allow-Origin': '' })),
    ).toEqual(['access-control-allow-origin:empty_value']);
    expect(
      reasons(page({ ...GOOD_HEADERS, 'Access-Control-Allow-Origin': '*' })),
    ).toEqual(['access-control-allow-origin:broad_wildcard']);
  });

  it('fails missing nosniff, frame protection, referrer and permissions policies', () => {
    const csp = GOOD_CSP.replace("frame-ancestors 'none'; ", '');
    expect(
      reasons(
        page({
          'Content-Security-Policy': csp,
          'Cross-Origin-Embedder-Policy': 'credentialless',
          'Strict-Transport-Security': 'max-age=1',
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'unsafe-url',
        }),
      ),
    ).toEqual([
      'content-security-policy:frame-ancestors:not_restricted',
      'x-content-type-options:missing_nosniff',
      'x-frame-options:missing_frame_protection',
      'referrer-policy:missing_or_permissive',
      'permissions-policy:missing',
    ]);
  });

  it('requires no-store on sensitive and error responses (FR-009, FR-013)', () => {
    const h = { ...GOOD_HEADERS, 'Cache-Control': 'public, max-age=60' };
    expect(reasons(page(h))).toEqual(['cache-control:missing_no_store']);
    expect(
      reasons(page(h, { sensitive: false, kind: 'client_error', status: 404 })),
    ).toEqual(['cache-control:missing_no_store']);
    expect(
      reasons(page(h, { sensitive: false, kind: 'server_error', status: 500 })),
    ).toEqual(['cache-control:missing_no_store']);
    expect(
      reasons(page(h, { sensitive: false, kind: 'static_asset' })),
    ).toEqual([]);
    expect(
      reasons(
        page(
          { ...GOOD_HEADERS, 'Cache-Control': undefined },
          { sensitive: false, kind: 'static_asset' },
        ),
      ),
    ).toEqual(['cache-control:missing']);
  });

  it('requires an uncacheable service worker script', () => {
    const sw = (cc: string) =>
      page(
        { ...GOOD_HEADERS, 'Cache-Control': cc },
        { sensitive: false, kind: 'service_worker' },
      );
    expect(reasons(sw('no-cache'))).toEqual([]);
    expect(reasons(sw('public, max-age=3600'))).toEqual([
      'cache-control:service_worker_cacheable',
    ]);
  });

  it('does not require a CSP or Permissions-Policy on the JSON API surface', () => {
    const api: HeaderPolicy = {
      ...PORTAL_POLICY,
      surface: 'api',
      requireCsp: false,
    };
    const h = {
      ...GOOD_HEADERS,
      'Content-Security-Policy': undefined,
      'Permissions-Policy': undefined,
    };
    expect(reasons(page(h), api)).toEqual([]);
  });

  it('fails unjustified cross-environment drift and accepts a justified one (FR-012)', () => {
    const prod = page(GOOD_HEADERS);
    const staging = page({
      ...GOOD_HEADERS,
      'Referrer-Policy': 'no-referrer',
      'Strict-Transport-Security': 'max-age=1',
    });
    expect(compareEnvironmentHeaderSets(prod, staging)).toEqual({
      outcome: 'fail',
      violations: [{ header: 'referrer-policy', reason: 'environment_drift' }],
    });
    expect(compareEnvironmentHeaderSets(prod, staging, 'DEC-2')).toEqual({
      outcome: 'pass',
    });
    expect(compareEnvironmentHeaderSets(prod, page(GOOD_HEADERS))).toEqual({
      outcome: 'pass',
    });
  });

  it.each([undefined, '', '  '])(
    'T03 COEP absence is environment_drift without a nonblank receipt: %p',
    (receipt) => {
      const withCoep = page(GOOD_HEADERS);
      const missing = page({
        ...GOOD_HEADERS,
        'Cross-Origin-Embedder-Policy': undefined,
      });
      expect(compareEnvironmentHeaderSets(withCoep, missing, receipt)).toEqual({
        outcome: 'fail',
        violations: [
          {
            header: 'cross-origin-embedder-policy',
            reason: 'environment_drift',
          },
        ],
      });
      expect(compareEnvironmentHeaderSets(missing, withCoep, receipt)).toEqual({
        outcome: 'fail',
        violations: [
          {
            header: 'cross-origin-embedder-policy',
            reason: 'environment_drift',
          },
        ],
      });
      expect(
        compareEnvironmentHeaderSets(
          withCoep,
          missing,
          'APPROVED-SCOPED-EXCEPTION',
        ),
      ).toEqual({ outcome: 'pass' });
    },
  );

  it.each([
    'success',
    'client_error',
    'server_error',
    'static_asset',
    'service_worker',
  ] as const)(
    'T03 static portal %s requires the reviewed credentialless policy',
    (kind) => {
      expect(reasons(page(GOOD_HEADERS, { kind }))).toEqual([]);
      for (const value of [undefined, 'unsafe-none', 'require-corp']) {
        expect(
          reasons(
            page(
              { ...GOOD_HEADERS, 'Cross-Origin-Embedder-Policy': value },
              { kind },
            ),
          ),
        ).toContain('cross-origin-embedder-policy:portal_policy_mismatch');
      }
    },
  );

  it('T03 preserves JSON API non-applicability without imposing static portal COEP', () => {
    expect(
      reasons(
        page({ ...GOOD_HEADERS, 'Cross-Origin-Embedder-Policy': undefined }),
        { ...PORTAL_POLICY, surface: 'api', requireCsp: false },
      ),
    ).toEqual([]);
  });
});
