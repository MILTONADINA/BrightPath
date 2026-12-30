import { HeaderPolicy } from './header-policy.helper';
import {
  CapturePlan,
  Fetcher,
  captureResponsePolicy,
} from './response-policy-capture.helper';
import {
  ResponsePolicyEvidenceService,
  headersDigest,
} from './response-policy-evidence.service';
import { PrismaService } from '../../prisma/prisma.service';

const POLICY: HeaderPolicy = {
  surface: 'portal',
  environment: 'production',
  firstPartyOrigins: ['https://api.example.org'],
  approvedProviderOrigins: [],
  requireCsp: true,
  hstsPreloadApproved: false,
  allowViolationReporting: false,
};
const CSP =
  "default-src 'self'; script-src 'self' 'sha256-abc='; style-src 'self' 'sha256-def='; connect-src 'self' https://api.example.org; " +
  "frame-ancestors 'none'; object-src 'none'; base-uri 'self'";
const BASE = {
  'cross-origin-embedder-policy': 'credentialless',
  'content-security-policy': CSP,
  'strict-transport-security': 'max-age=86400',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': 'camera=()',
};
const RESPONSES: Record<
  string,
  { status: number; headers: Record<string, string> }
> = {
  'https://portal.example.org/': {
    status: 200,
    headers: { ...BASE, 'cache-control': 'no-store' },
  },
  'https://portal.example.org/missing': {
    status: 404,
    headers: { ...BASE, 'cache-control': 'no-store' },
  },
  'https://api.example.org/api/v1/__probe_500': {
    status: 500,
    headers: { ...BASE, 'cache-control': 'no-store' },
  },
  'https://portal.example.org/assets/app.js': {
    status: 200,
    headers: {
      ...BASE,
      'cache-control': 'public, max-age=31536000, immutable',
    },
  },
  'https://portal.example.org/sw.js': {
    status: 200,
    headers: {
      ...BASE,
      'cache-control': 'no-cache, no-store, must-revalidate',
    },
  },
};
const fetcher: Fetcher = async (url) => RESPONSES[url];
const PLAN: CapturePlan = {
  artifactId: 'dpl_123',
  environment: 'production',
  policy: POLICY,
  targets: [
    { kind: 'success', url: 'https://portal.example.org/', sensitive: true },
    {
      kind: 'client_error',
      url: 'https://portal.example.org/missing',
      sensitive: false,
    },
    {
      kind: 'server_error',
      url: 'https://api.example.org/api/v1/__probe_500',
      sensitive: false,
    },
    {
      kind: 'static_asset',
      url: 'https://portal.example.org/assets/app.js',
      sensitive: false,
    },
    {
      kind: 'service_worker',
      url: 'https://portal.example.org/sw.js',
      sensitive: false,
    },
  ],
};
const NOW = new Date('2026-11-10T00:00:00Z');

describe('FR-011 deployed-response evidence capture', () => {
  it('T03 missing portal COEP changes the retained digest and fails every response class', async () => {
    const good = await captureResponsePolicy(PLAN, fetcher, NOW);
    const missing: Fetcher = async (url) => {
      const response = RESPONSES[url];
      const headers = { ...response.headers };
      delete headers['cross-origin-embedder-policy'];
      return { ...response, headers };
    };
    const bad = await captureResponsePolicy(PLAN, missing, NOW);
    expect(bad.outcome).toBe('fail');
    for (const [index, record] of bad.records.entries()) {
      expect(record.headersDigest).not.toBe(good.records[index].headersDigest);
      expect(record.decision).toEqual({
        outcome: 'fail',
        violations: [
          {
            header: 'cross-origin-embedder-policy',
            reason: 'portal_policy_mismatch',
          },
        ],
      });
    }
  });

  it('passes when every required kind is captured and conforms', async () => {
    const report = await captureResponsePolicy(PLAN, fetcher, NOW);
    expect(report.outcome).toBe('pass');
    expect(report.missingKinds).toEqual([]);
    expect(report.capturedAt).toBe('2026-11-10T00:00:00.000Z');
    expect(report.records.map((r) => r.headersDigest)).toHaveLength(5);
  });

  it('mutation: a broad origin added to the deployed CSP fails the evidence', async () => {
    const mutated: Fetcher = async (url) => {
      const r = RESPONSES[url];
      return {
        ...r,
        headers: {
          ...r.headers,
          'content-security-policy': `${CSP} https://*.supabase.co`,
        },
      };
    };
    expect((await captureResponsePolicy(PLAN, mutated, NOW)).outcome).toBe(
      'fail',
    );
  });

  it('mutation: removing no-store from the sensitive route fails the evidence', async () => {
    const mutated: Fetcher = async (url) => {
      const r = RESPONSES[url];
      return url.endsWith('.org/')
        ? { ...r, headers: { ...r.headers, 'cache-control': 'public' } }
        : r;
    };
    const report = await captureResponsePolicy(PLAN, mutated, NOW);
    expect(report.outcome).toBe('fail');
    expect(report.records[0].decision).toEqual({
      outcome: 'fail',
      violations: [{ header: 'cache-control', reason: 'missing_no_store' }],
    });
  });

  it('fails a capture that misses a required kind or gets an unexpected status', async () => {
    const partial = await captureResponsePolicy(
      { ...PLAN, targets: PLAN.targets.slice(0, 3) },
      fetcher,
      NOW,
    );
    expect(partial).toMatchObject({
      outcome: 'fail',
      missingKinds: ['static_asset', 'service_worker'],
    });
    const wrong: Fetcher = async (url) => ({ ...RESPONSES[url], status: 200 });
    const report = await captureResponsePolicy(PLAN, wrong, NOW);
    expect(report.records[1].decision).toEqual({
      outcome: 'fail',
      violations: [{ header: ':status', reason: 'unexpected_status_200' }],
    });
    const both: Fetcher = async () => ({ status: 200, headers: {} });
    const r2 = await captureResponsePolicy(
      { ...PLAN, targets: [PLAN.targets[2]] },
      both,
      NOW,
    );
    expect(
      r2.records[0].decision.outcome === 'fail' &&
        r2.records[0].decision.violations.at(-1),
    ).toEqual({
      header: ':status',
      reason: 'unexpected_status_200',
    });
  });

  it('the API surface does not require static asset or service worker captures', async () => {
    const api = { ...POLICY, surface: 'api' as const, requireCsp: false };
    const report = await captureResponsePolicy(
      { ...PLAN, policy: api, targets: PLAN.targets.slice(0, 3) },
      fetcher,
      NOW,
    );
    expect(report.missingKinds).toEqual([]);
  });

  it('refuses a capture that is not bound to an artifact', async () => {
    await expect(
      captureResponsePolicy({ ...PLAN, artifactId: ' ' }, fetcher, NOW),
    ).rejects.toThrow('deployed artifact');
  });
});

describe('ResponsePolicyEvidenceService (append-only CONTROL_PLANE evidence)', () => {
  const create = jest.fn().mockResolvedValue({ id: 'e1' });
  const findMany = jest.fn();
  const prisma = {
    response_policy_evidence: { create, findMany },
  } as unknown as PrismaService;
  const service = new ResponsePolicyEvidenceService(prisma);
  beforeEach(() => {
    create.mockClear();
    findMany.mockReset();
  });

  it('stores digest and verdict only, never header values', async () => {
    const captured = {
      url: 'https://portal.example.org/',
      status: 200,
      kind: 'success' as const,
      sensitive: true,
      headers: { ...BASE, 'cache-control': 'public' },
      artifactId: 'dpl_1',
      environment: 'production',
      capturedAt: NOW,
    };
    const decision = await service.record(captured, POLICY);
    expect(decision.outcome).toBe('fail');
    const data = create.mock.calls[0][0].data;
    expect(data).toMatchObject({
      artifact_id: 'dpl_1',
      result: 'fail',
      headers_digest: headersDigest(captured.headers),
    });
    expect(JSON.stringify(data)).not.toContain('nosniff');
    const ok = await service.record(
      { ...captured, headers: { ...BASE, 'cache-control': 'no-store' } },
      POLICY,
    );
    expect(ok.outcome).toBe('pass');
    expect(create.mock.calls[1][0].data.violations).toEqual([]);
  });

  it('digests are order- and case-insensitive over header names', () => {
    expect(headersDigest({ A: '1', b: ['2', '3'] })).toBe(
      headersDigest({ b: '2, 3', a: '1', c: undefined }),
    );
  });

  it('artifactPasses needs every kind and no failure', async () => {
    const all = [
      'success',
      'client_error',
      'server_error',
      'static_asset',
      'service_worker',
    ];
    findMany.mockResolvedValueOnce(
      all.map((k) => ({ response_kind: k, result: 'pass' })),
    );
    await expect(service.artifactPasses('dpl_1', 'production')).resolves.toBe(
      true,
    );
    findMany.mockResolvedValueOnce(
      all.slice(0, 4).map((k) => ({ response_kind: k, result: 'pass' })),
    );
    await expect(service.artifactPasses('dpl_1', 'production')).resolves.toBe(
      false,
    );
    findMany.mockResolvedValueOnce(
      all.map((k, i) => ({ response_kind: k, result: i ? 'pass' : 'fail' })),
    );
    await expect(service.artifactPasses('dpl_1', 'production')).resolves.toBe(
      false,
    );
    findMany.mockResolvedValueOnce([]);
    await expect(service.artifactPasses('dpl_1', 'production')).resolves.toBe(
      false,
    );
  });
});
