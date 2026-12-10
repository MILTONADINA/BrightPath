/**
 * Feature 79 FR-012 (BP-BLUEPRINT-0424-001): a broad unused provider origin, a
 * wildcard source, a missing sensitive cache control, an empty or malformed
 * security header value, a second effective CSP, or a policy that differs
 * between environments without a justification receipt MUST fail the release
 * response-policy evidence, naming the violated header/directive. A
 * conforming set passes, and justified drift passes.
 *
 * Each failure is asserted at three layers: the pure evaluator, the deployed
 * capture report (captureResponsePolicy) and the persisted evidence row
 * (ResponsePolicyEvidenceService.record).
 */
import {
  HeaderPolicy,
  ObservedResponse,
  SecurityHeadersDecision,
  compareEnvironmentHeaderSets,
  evaluateResponseHeaders,
} from './header-policy.helper';
import {
  CapturePlan,
  Fetcher,
  captureResponsePolicy,
} from './response-policy-capture.helper';
import { ResponsePolicyEvidenceService } from './response-policy-evidence.service';
import { PrismaService } from '../../prisma/prisma.service';

const API = 'https://api.example.org';
const POLICY: HeaderPolicy = {
  surface: 'portal',
  environment: 'production',
  firstPartyOrigins: [API],
  approvedProviderOrigins: [],
  requireCsp: true,
  hstsPreloadApproved: false,
  allowViolationReporting: false,
};
const CSP =
  "default-src 'self'; script-src 'self' 'nonce-r4nd0m'; style-src 'self' 'sha256-def='; " +
  `connect-src 'self' ${API}; img-src 'self' data: blob:; font-src 'self'; ` +
  "frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'";
const SENSITIVE: Record<string, string> = {
  'cross-origin-embedder-policy': 'credentialless',
  'content-security-policy': CSP,
  'strict-transport-security': 'max-age=86400; includeSubDomains',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=(), geolocation=()',
  'cache-control': 'no-store',
};

const PORTAL = 'https://portal.example.org';
const URLS = {
  success: `${PORTAL}/dashboard`,
  client_error: `${PORTAL}/missing`,
  server_error: `${API}/api/v1/__probe_500`,
  static_asset: `${PORTAL}/assets/app.js`,
  service_worker: `${PORTAL}/sw.js`,
};
const RESPONSES: Record<
  string,
  { status: number; headers: Record<string, string | string[]> }
> = {
  [URLS.success]: { status: 200, headers: SENSITIVE },
  [URLS.client_error]: { status: 404, headers: SENSITIVE },
  [URLS.server_error]: { status: 500, headers: SENSITIVE },
  [URLS.static_asset]: {
    status: 200,
    headers: {
      ...SENSITIVE,
      'cache-control': 'public, max-age=31536000, immutable',
    },
  },
  [URLS.service_worker]: {
    status: 200,
    headers: { ...SENSITIVE, 'cache-control': 'no-cache' },
  },
};
const PLAN: CapturePlan = {
  artifactId: 'dpl_fr012',
  environment: 'production',
  policy: POLICY,
  targets: [
    { kind: 'success', url: URLS.success, sensitive: true },
    { kind: 'client_error', url: URLS.client_error, sensitive: false },
    { kind: 'server_error', url: URLS.server_error, sensitive: false },
    { kind: 'static_asset', url: URLS.static_asset, sensitive: false },
    { kind: 'service_worker', url: URLS.service_worker, sensitive: false },
  ],
};
const NOW = new Date('2026-11-12T00:00:00Z');

type Headers = Record<string, string | string[] | undefined>;

const observe = (
  headers: Headers,
  over: Partial<ObservedResponse> = {},
): ObservedResponse => ({
  url: URLS.success,
  status: 200,
  kind: 'success',
  sensitive: true,
  headers,
  ...over,
});

const labels = (d: SecurityHeadersDecision): string[] =>
  d.outcome === 'pass'
    ? []
    : d.violations.map(
        (v) => `${v.header}${v.directive ? `:${v.directive}` : ''}:${v.reason}`,
      );

const evaluate = (headers: Headers, p: HeaderPolicy = POLICY) =>
  labels(evaluateResponseHeaders(observe(headers), p));

/** Capture the whole plan with the sensitive success response's headers replaced. */
async function captureWithSuccessHeaders(headers: Headers) {
  const fetcher: Fetcher = async (url) =>
    url === URLS.success
      ? { status: 200, headers: headers as Record<string, string | string[]> }
      : RESPONSES[url];
  return captureResponsePolicy(PLAN, fetcher, NOW);
}

/** Every layer of the release evidence fails and names `expected`. */
async function expectReleaseEvidenceFails(
  headers: Headers,
  expected: string[],
) {
  const direct = evaluate(headers);
  expect(direct).toEqual(expect.arrayContaining(expected));

  const report = await captureWithSuccessHeaders(headers);
  expect(report.outcome).toBe('fail');
  const success = report.records.find((r) => r.kind === 'success');
  expect(success).toBeDefined();
  expect(labels(success!.decision)).toEqual(expect.arrayContaining(expected));
  // Only the mutated response fails; the others still conform.
  expect(
    report.records
      .filter((r) => r.decision.outcome === 'fail')
      .map((r) => r.kind),
  ).toEqual(['success']);

  const create = jest.fn().mockResolvedValue({ id: 'ev_1' });
  const service = new ResponsePolicyEvidenceService({
    response_policy_evidence: { create },
  } as unknown as PrismaService);
  const decision = await service.record(
    {
      ...observe(headers),
      artifactId: 'dpl_fr012',
      environment: 'production',
      capturedAt: NOW,
    },
    POLICY,
  );
  expect(decision.outcome).toBe('fail');
  const data = create.mock.calls[0][0].data as {
    result: string;
    violations: { header: string; directive?: string; reason: string }[];
  };
  expect(data.result).toBe('fail');
  expect(
    data.violations.map(
      (v) => `${v.header}${v.directive ? `:${v.directive}` : ''}:${v.reason}`,
    ),
  ).toEqual(expect.arrayContaining(expected));
}

const withCsp = (csp: string | string[]): Headers => ({
  ...SENSITIVE,
  'content-security-policy': csp,
});

describe('FR-012 release response-policy evidence failures', () => {
  it('passes a conforming header set at every layer', async () => {
    expect(evaluate(SENSITIVE)).toEqual([]);
    const report = await captureResponsePolicy(
      PLAN,
      async (url) => RESPONSES[url],
      NOW,
    );
    expect(report).toMatchObject({ outcome: 'pass', missingKinds: [] });
    const create = jest.fn().mockResolvedValue({ id: 'ev_ok' });
    const service = new ResponsePolicyEvidenceService({
      response_policy_evidence: { create },
    } as unknown as PrismaService);
    await expect(
      service.record(
        {
          ...observe(SENSITIVE),
          artifactId: 'dpl_fr012',
          environment: 'production',
          capturedAt: NOW,
        },
        POLICY,
      ),
    ).resolves.toEqual({ outcome: 'pass' });
    expect(create.mock.calls[0][0].data).toMatchObject({
      result: 'pass',
      violations: [],
    });
  });

  describe('a broad or unused provider origin', () => {
    it('fails an exact provider origin the signed profile does not require', async () => {
      await expectReleaseEvidenceFails(
        withCsp(
          CSP.replace(
            `connect-src 'self' ${API}`,
            `connect-src 'self' ${API} https://api.stripe.com`,
          ),
        ),
        ['content-security-policy:connect-src:unapproved_origin'],
      );
    });

    it('fails a provider origin carrying a path (not an exact origin)', async () => {
      await expectReleaseEvidenceFails(
        withCsp(
          CSP.replace(
            `connect-src 'self' ${API}`,
            `connect-src 'self' ${API}/v1`,
          ),
        ),
        ['content-security-policy:connect-src:unapproved_origin'],
      );
    });

    it('fails a provider script origin even when only connect-src would use it', async () => {
      await expectReleaseEvidenceFails(
        withCsp(
          CSP.replace(
            "script-src 'self' 'nonce-r4nd0m'",
            "script-src 'self' 'nonce-r4nd0m' https://js.paystack.co",
          ),
        ),
        ['content-security-policy:script-src:unapproved_origin'],
      );
    });
  });

  describe('a wildcard source', () => {
    it.each([
      [
        "connect-src 'self' https://*.supabase.co",
        'content-security-policy:connect-src:wildcard_source',
      ],
      [
        "connect-src 'self' *",
        'content-security-policy:connect-src:broad_wildcard',
      ],
      [
        "connect-src 'self' https:",
        'content-security-policy:connect-src:broad_wildcard',
      ],
      [
        "connect-src 'self' http:",
        'content-security-policy:connect-src:broad_wildcard',
      ],
    ])('fails %p', async (directive, expected) => {
      await expectReleaseEvidenceFails(
        withCsp(CSP.replace(`connect-src 'self' ${API}`, directive)),
        [expected],
      );
    });

    it('fails a wildcard image source and a wildcard Access-Control-Allow-Origin', async () => {
      await expectReleaseEvidenceFails(
        withCsp(
          CSP.replace("img-src 'self' data: blob:", "img-src 'self' https:"),
        ),
        ['content-security-policy:img-src:broad_wildcard'],
      );
      await expectReleaseEvidenceFails(
        { ...SENSITIVE, 'access-control-allow-origin': '*' },
        ['access-control-allow-origin:broad_wildcard'],
      );
    });
  });

  describe('a missing sensitive cache control', () => {
    it.each([['private, max-age=60'], ['no-cache'], ['public']])(
      'fails cache-control %p on a sensitive route',
      async (cc) => {
        await expectReleaseEvidenceFails(
          { ...SENSITIVE, 'cache-control': cc },
          ['cache-control:missing_no_store'],
        );
      },
    );

    it('fails an absent cache-control on a sensitive route', async () => {
      await expectReleaseEvidenceFails(
        { ...SENSITIVE, 'cache-control': undefined },
        ['cache-control:missing_no_store'],
      );
    });
  });

  describe('an empty security header value', () => {
    it.each([
      'content-security-policy',
      'strict-transport-security',
      'x-content-type-options',
      'x-frame-options',
      'referrer-policy',
      'permissions-policy',
      'cache-control',
      'access-control-allow-origin',
      'cross-origin-opener-policy',
      'cross-origin-resource-policy',
    ])('fails an empty or blank %s', async (name) => {
      await expectReleaseEvidenceFails({ ...SENSITIVE, [name]: '' }, [
        `${name}:empty_value`,
      ]);
      await expectReleaseEvidenceFails({ ...SENSITIVE, [name]: '   ' }, [
        `${name}:empty_value`,
      ]);
    });
  });

  describe('a malformed security header value', () => {
    it.each([
      ['x-content-type-options', 'nosniff\r\nSet-Cookie: s=1'],
      ['referrer-policy', 'no-referrer\u0000'],
      ['permissions-policy', 'camera=()\u001b[0m'],
      ['cache-control', 'no-store\u007f'],
      ['strict-transport-security', 'max-age=86400\n'],
      ['content-security-policy', `${CSP}\r\nX-Injected: 1`],
    ])('fails control characters in %s', async (name, value) => {
      await expectReleaseEvidenceFails({ ...SENSITIVE, [name]: value }, [
        `${name}:malformed_value`,
      ]);
    });

    it('never treats a control-character value as the valid value it starts with', () => {
      expect(
        evaluate({ ...SENSITIVE, 'x-content-type-options': 'nosniff\r\nX: 1' }),
      ).toEqual([
        'x-content-type-options:malformed_value',
        'x-content-type-options:missing_nosniff',
      ]);
      expect(evaluate({ ...SENSITIVE, 'cache-control': 'no-store\n' })).toEqual(
        ['cache-control:malformed_value', 'cache-control:missing_no_store'],
      );
    });

    it('fails an unparsable CSP: unknown directive name, unterminated keyword, unparsable source', async () => {
      await expectReleaseEvidenceFails(
        withCsp(CSP.replace("script-src 'self'", "script-src: 'self'")),
        ['content-security-policy:unknown_directive'],
      );
      await expectReleaseEvidenceFails(
        withCsp(CSP.replace("default-src 'self'", "default-src 'self")),
        ['content-security-policy:default-src:malformed_source'],
      );
      await expectReleaseEvidenceFails(
        withCsp(
          CSP.replace(
            `connect-src 'self' ${API}`,
            "connect-src 'self' ::not-a-source",
          ),
        ),
        ['content-security-policy:connect-src:malformed_source'],
      );
      await expectReleaseEvidenceFails(withCsp('garbage'), [
        'content-security-policy:unknown_directive',
        'content-security-policy:script-src:missing',
        'content-security-policy:frame-ancestors:not_restricted',
        'content-security-policy:object-src:not_none',
        'content-security-policy:base-uri:missing',
      ]);
    });

    it('does not echo an attacker-shaped directive name in the violation', () => {
      const hostile = 'x-<script>alert(1)</script>';
      const out = evaluateResponseHeaders(
        observe(withCsp(`${CSP}; ${hostile} 'self'; ${hostile} 'none'`)),
        POLICY,
      );
      expect(labels(out)).toEqual([
        'content-security-policy:duplicate_directive',
        'content-security-policy:unknown_directive',
      ]);
      expect(JSON.stringify(out)).not.toContain('<script>');
    });

    it('fails a duplicated directive in one policy', async () => {
      await expectReleaseEvidenceFails(withCsp(`${CSP}; script-src *`), [
        'content-security-policy:script-src:duplicate_directive',
      ]);
    });

    it('fails a malformed X-Frame-Options even when CSP frame-ancestors covers framing', async () => {
      await expectReleaseEvidenceFails(
        { ...SENSITIVE, 'x-frame-options': 'ALLOW-FROM https://evil.example' },
        ['x-frame-options:malformed_value'],
      );
      await expectReleaseEvidenceFails(
        { ...SENSITIVE, 'x-frame-options': ['DENY', 'SAMEORIGIN'] },
        ['x-frame-options:malformed_value'],
      );
    });

    it('fails a malformed HSTS and a permissive or unknown Referrer-Policy', async () => {
      await expectReleaseEvidenceFails(
        { ...SENSITIVE, 'strict-transport-security': 'max-age=abc' },
        ['strict-transport-security:malformed'],
      );
      await expectReleaseEvidenceFails(
        { ...SENSITIVE, 'referrer-policy': 'no-referer' },
        ['referrer-policy:missing_or_permissive'],
      );
    });
  });

  describe('a second effective CSP', () => {
    it('fails two CSP header lines', async () => {
      await expectReleaseEvidenceFails(withCsp([CSP, "default-src 'self'"]), [
        'content-security-policy:multiple_policies',
      ]);
    });

    it('fails one comma-joined header carrying two policies', async () => {
      await expectReleaseEvidenceFails(withCsp(`${CSP}, script-src 'self'`), [
        'content-security-policy:multiple_policies',
      ]);
    });

    it('fails a second CSP sent under a different header-name casing', () => {
      const r = observe({
        ...SENSITIVE,
        'Content-Security-Policy': "default-src 'self'",
      });
      expect(labels(evaluateResponseHeaders(r, POLICY))).toContain(
        'content-security-policy:multiple_policies',
      );
    });
  });

  describe('a policy differing between environments', () => {
    const prod = observe(SENSITIVE);
    const stagingWith = (headers: Headers) =>
      observe(headers, { url: 'https://staging.portal.example.org/dashboard' });

    it('fails CSP drift without a justification receipt, naming the directive', () => {
      const staging = stagingWith(
        withCsp(
          CSP.replace(
            `connect-src 'self' ${API}`,
            `connect-src 'self' ${API} https://staging-api.example.org`,
          ),
        ),
      );
      expect(compareEnvironmentHeaderSets(prod, staging)).toEqual({
        outcome: 'fail',
        violations: [
          {
            header: 'content-security-policy',
            directive: 'connect-src',
            reason: 'environment_drift',
          },
        ],
      });
    });

    it('fails a directive present in one environment only', () => {
      const staging = stagingWith(
        withCsp(CSP.replace("; form-action 'self'", '')),
      );
      expect(labels(compareEnvironmentHeaderSets(prod, staging))).toEqual([
        'content-security-policy:form-action:environment_drift',
      ]);
    });

    it('fails a CSP present in one environment only, or a second policy in one', () => {
      expect(
        labels(
          compareEnvironmentHeaderSets(
            prod,
            stagingWith(withCsp(undefined as unknown as string)),
          ),
        ),
      ).toEqual(['content-security-policy:environment_drift']);
      expect(
        labels(
          compareEnvironmentHeaderSets(prod, stagingWith(withCsp([CSP, CSP]))),
        ),
      ).toEqual(['content-security-policy:environment_drift']);
    });

    it('fails non-CSP security header drift by header', () => {
      const staging = stagingWith({
        ...SENSITIVE,
        'permissions-policy': 'camera=(self)',
        'cache-control': 'no-cache',
      });
      expect(labels(compareEnvironmentHeaderSets(prod, staging))).toEqual([
        'permissions-policy:environment_drift',
        'cache-control:environment_drift',
      ]);
    });

    it('treats a blank receipt as no receipt (fail-closed)', () => {
      const staging = stagingWith({
        ...SENSITIVE,
        'referrer-policy': 'no-referrer',
      });
      expect(compareEnvironmentHeaderSets(prod, staging, '').outcome).toBe(
        'fail',
      );
      expect(compareEnvironmentHeaderSets(prod, staging, '   ').outcome).toBe(
        'fail',
      );
    });

    it('passes drift that carries a justification receipt', () => {
      const staging = stagingWith(
        withCsp(
          `${CSP.replace(`connect-src 'self' ${API}`, "connect-src 'self' https://staging-api.example.org")}`,
        ),
      );
      expect(
        compareEnvironmentHeaderSets(prod, staging, 'DEC-79-STAGING-API-001'),
      ).toEqual({ outcome: 'pass' });
    });

    it('does not count per-request nonces, source order or host-specific HSTS as drift', () => {
      const staging = stagingWith({
        ...SENSITIVE,
        'content-security-policy': CSP.replace(
          "'nonce-r4nd0m'",
          "'nonce-0therN0nce'",
        ).replace(`connect-src 'self' ${API}`, `connect-src ${API} 'self'`),
        'strict-transport-security': 'max-age=60',
      });
      expect(compareEnvironmentHeaderSets(prod, staging)).toEqual({
        outcome: 'pass',
      });
    });
  });
});
