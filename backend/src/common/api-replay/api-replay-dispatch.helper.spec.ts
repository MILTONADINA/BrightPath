import { DomainException } from '../errors/domain.exception';
import { ErrorCode } from '../errors/error-codes';
import {
  API_REPLAY_BASE_ABSENT,
  apiReplayBaseVersions,
  apiReplayBinding,
  apiReplayIdempotencyKey,
  apiReplayIntentId,
  apiReplayOrganizationId,
  apiReplayRequestPolicy,
  apiReplaySemanticDigest,
  apiReplayTenantId,
  type ApiReplayRequest,
} from './api-replay-dispatch.helper';
import {
  resolveApiReplayBodyPolicy,
  resolveApiReplayParamPolicy,
  resolveApiReplayPolicy,
} from './api-replay-policy.decorator';

const INTENT = '3f2c9b6e-8a1d-4d5e-9b7a-1c2d3e4f5a6b';
const policy = resolveApiReplayPolicy({
  catalogueOperationId: 'fees.invoice.create',
  semantic: 'CREATE',
  schoolScoped: true,
  digestVersion: 2,
  baseVersionFields: ['_base_updated_at'],
});
const tenantPolicy = resolveApiReplayPolicy({ ...policy, schoolScoped: false });

const req = (o: Record<string, unknown> = {}): ApiReplayRequest =>
  ({
    headers: { 'idempotency-key': 'key-123' },
    body: { intent_id: INTENT, amount: 5 },
    user: { sub: 'u1', tenant_id: 't1' },
    organizationScope: { tenantWide: false, organizationIds: ['s1'] },
    query: {},
    params: {},
    ...o,
  }) as unknown as ApiReplayRequest;

function refusal(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(DomainException);
    expect((e as DomainException).getResponse()).toMatchObject({
      code: ErrorCode.IDEMPOTENCY_KEY_UNSUPPORTED,
    });
    return (e as DomainException).message;
  }
  throw new Error('expected a refusal');
}

describe('apiReplayIdempotencyKey', () => {
  it('reads Idempotency-Key, then the legacy X-Idempotency-Key, trimming', () => {
    expect(
      apiReplayIdempotencyKey(
        req({ headers: { 'idempotency-key': '  abc ' } }),
      ),
    ).toBe('abc');
    expect(
      apiReplayIdempotencyKey(
        req({ headers: { 'x-idempotency-key': 'legacy' } }),
      ),
    ).toBe('legacy');
    expect(
      apiReplayIdempotencyKey(
        req({ headers: { 'idempotency-key': ['first', 'second'] } }),
      ),
    ).toBe('first');
    expect(
      apiReplayIdempotencyKey(
        req({
          headers: { 'idempotency-key': 'new', 'x-idempotency-key': 'old' },
        }),
      ),
    ).toBe('new');
  });
  it.each([
    ['missing', {}],
    ['blank', { 'idempotency-key': '   ' }],
    ['non-string', { 'idempotency-key': 5 }],
    ['containing a space', { 'idempotency-key': 'a b' }],
    ['containing a control character', { 'idempotency-key': 'a\u0007b' }],
    ['non-ascii', { 'idempotency-key': 'kéy' }],
    ['over 255 characters', { 'idempotency-key': 'k'.repeat(256) }],
  ])('refuses a %s key before any write', (_n, headers) => {
    expect(refusal(() => apiReplayIdempotencyKey(req({ headers })))).toMatch(
      /Idempotency-Key/,
    );
  });
  it('accepts the 255 character bound', () => {
    expect(
      apiReplayIdempotencyKey(
        req({ headers: { 'idempotency-key': 'k'.repeat(255) } }),
      ),
    ).toHaveLength(255);
  });
});

describe('apiReplayIntentId', () => {
  it('needs a client-minted UUID in the body', () => {
    expect(apiReplayIntentId(req())).toBe(INTENT);
    expect(
      apiReplayIntentId(req({ body: { intent_id: INTENT.toUpperCase() } })),
    ).toBe(INTENT.toUpperCase());
  });
  it.each([
    undefined,
    null,
    '',
    'not-a-uuid',
    5,
    '3f2c9b6e-8a1d-0d5e-9b7a-1c2d3e4f5a6b',
    '3f2c9b6e-8a1d-4d5e-1b7a-1c2d3e4f5a6b',
  ])('refuses %p', (intentId) => {
    expect(
      refusal(() => apiReplayIntentId(req({ body: { intent_id: intentId } }))),
    ).toMatch(/intent_id/);
  });
  it.each([null, 'text', [INTENT], undefined])(
    'refuses a non-object body %p',
    (body) => {
      expect(refusal(() => apiReplayIntentId(req({ body })))).toMatch(
        /intent_id/,
      );
    },
  );
});

describe('apiReplayTenantId (only the validated principal names the tenant)', () => {
  it('uses the JWT tenant and tolerates a matching resolved tenant', () => {
    expect(apiReplayTenantId(req())).toBe('t1');
    expect(apiReplayTenantId(req({ tenantId: 't1' }))).toBe('t1');
  });
  it('refuses no tenant, an empty tenant and a conflicting resolved tenant', () => {
    expect(
      refusal(() => apiReplayTenantId(req({ user: { sub: 'u1' } }))),
    ).toMatch(/tenant-bound/);
    expect(
      refusal(() =>
        apiReplayTenantId(req({ user: { sub: 'u1', tenant_id: '' } })),
      ),
    ).toMatch(/tenant-bound/);
    expect(refusal(() => apiReplayTenantId(req({ user: undefined })))).toMatch(
      /tenant-bound/,
    );
    expect(
      refusal(() => apiReplayTenantId(req({ tenantId: 'other' }))),
    ).toMatch(/does not match/);
  });
});

describe('apiReplayOrganizationId (the school comes only from authorized scope)', () => {
  it('is null for a tenant-level operation, whatever the scope', () => {
    expect(
      apiReplayOrganizationId(
        req({ organizationScope: undefined }),
        tenantPolicy,
      ),
    ).toBeNull();
  });
  it('is the single authorized school for a school-scoped operation', () => {
    expect(apiReplayOrganizationId(req(), policy)).toBe('s1');
  });
  it.each([
    ['no scope', undefined],
    ['a tenant-wide caller', { tenantWide: true, organizationIds: ['s1'] }],
    ['no schools', { tenantWide: false, organizationIds: [] }],
    ['two schools', { tenantWide: false, organizationIds: ['s1', 's2'] }],
    ['missing id list', { tenantWide: false }],
  ])('refuses %s', (_n, scope) => {
    expect(
      refusal(() =>
        apiReplayOrganizationId(req({ organizationScope: scope }), policy),
      ),
    ).toMatch(/exactly one authorized school/);
  });
});

describe('apiReplayBaseVersions', () => {
  it('collects only string or number base_versions entries from the body', () => {
    const r = req({
      body: { base_versions: { a: '1', b: 2, c: null, d: { x: 1 }, e: [1] } },
    });
    expect(apiReplayBaseVersions(r)).toEqual({ a: '1', b: 2 });
  });
  it('ignores a non-object base_versions', () => {
    for (const bv of ['x', [1], null, 5]) {
      expect(
        apiReplayBaseVersions(req({ body: { base_versions: bv } })),
      ).toEqual({});
    }
  });
  it('binds declared fields, marking an absent one ABSENT and letting declared fields win', () => {
    expect(
      apiReplayBaseVersions(
        req({ body: { _base_updated_at: '2026-01-01' } }),
        policy,
      ),
    ).toEqual({
      _base_updated_at: '2026-01-01',
    });
    expect(apiReplayBaseVersions(req({ body: {} }), policy)).toEqual({
      _base_updated_at: API_REPLAY_BASE_ABSENT,
    });
    expect(
      apiReplayBaseVersions(
        req({
          body: {
            _base_updated_at: {},
            base_versions: { _base_updated_at: 'spoof' },
          },
        }),
        policy,
      ),
    ).toEqual({
      _base_updated_at: API_REPLAY_BASE_ABSENT,
    });
    expect(
      apiReplayBaseVersions(req({ body: { _base_updated_at: 7 } }), policy),
    ).toEqual({ _base_updated_at: 7 });
  });
});

describe('apiReplayRequestPolicy (undeclared values are refused before any write)', () => {
  const byParam = resolveApiReplayParamPolicy({
    param: 'table',
    operations: { students: { ...policy } },
  });
  const byBody = resolveApiReplayBodyPolicy({
    field: 'operation_id',
    operations: { 'fees.invoice.create': { ...policy } },
  });

  it('a fixed declaration applies as is', () => {
    expect(apiReplayRequestPolicy(req(), policy)).toBe(policy);
  });
  it('selects by path parameter and by body field', () => {
    expect(
      apiReplayRequestPolicy(req({ params: { table: 'students' } }), byParam)
        .catalogueOperationId,
    ).toBe('fees.invoice.create');
    expect(
      apiReplayRequestPolicy(
        req({ body: { operation_id: 'fees.invoice.create' } }),
        byBody,
      ).catalogueOperationId,
    ).toBe('fees.invoice.create');
  });
  it('refuses an unlisted or missing selector value', () => {
    expect(
      refusal(() =>
        apiReplayRequestPolicy(req({ params: { table: 'grades' } }), byParam),
      ),
    ).toMatch(/no declared replay contract/);
    expect(
      refusal(() =>
        apiReplayRequestPolicy(req({ params: undefined }), byParam),
      ),
    ).toMatch(/no declared replay contract/);
    expect(
      refusal(() =>
        apiReplayRequestPolicy(req({ body: { operation_id: 'x' } }), byBody),
      ),
    ).toMatch(/no declared replay contract/);
    expect(
      refusal(() => apiReplayRequestPolicy(req({ body: null }), byBody)),
    ).toMatch(/no declared replay contract/);
  });
});

describe('apiReplaySemanticDigest', () => {
  it('binds principal, operation and effect inputs but not transport metadata', () => {
    const base = apiReplaySemanticDigest(req(), policy);
    expect(base).toBe(
      apiReplaySemanticDigest(
        req({ headers: { 'idempotency-key': 'different' } }),
        policy,
      ),
    );
    expect(base).not.toBe(
      apiReplaySemanticDigest(
        req({ user: { sub: 'u2', tenant_id: 't1' } }),
        policy,
      ),
    );
    expect(base).not.toBe(
      apiReplaySemanticDigest(
        req({ body: { intent_id: INTENT, amount: 6 } }),
        policy,
      ),
    );
    expect(base).not.toBe(
      apiReplaySemanticDigest(req({ query: { a: '1' } }), policy),
    );
    expect(base).not.toBe(
      apiReplaySemanticDigest(req({ params: { id: '1' } }), policy),
    );
    expect(base).not.toBe(
      apiReplaySemanticDigest(req(), {
        ...policy,
        catalogueOperationId: 'other.op',
      }),
    );
    expect(base).not.toBe(
      apiReplaySemanticDigest(req(), { ...policy, digestVersion: 3 }),
    );
  });
  it('tolerates an anonymous principal', () => {
    expect(
      typeof apiReplaySemanticDigest(req({ user: undefined }), policy),
    ).toBe('string');
  });
});

describe('apiReplayBinding', () => {
  it('builds the full server-derived binding', () => {
    const b = apiReplayBinding(
      req({ body: { intent_id: INTENT, _base_updated_at: 'v1' } }),
      policy,
    );
    expect(b).toMatchObject({
      idempotencyKey: 'key-123',
      intentId: INTENT,
      tenantId: 't1',
      organizationId: 's1',
      baseVersions: { _base_updated_at: 'v1' },
    });
    expect(typeof b.semanticDigest).toBe('string');
  });
  it('refuses an unauthenticated actor first, and each unbindable piece in turn', () => {
    expect(
      refusal(() => apiReplayBinding(req({ user: undefined }), policy)),
    ).toMatch(/authenticated actor/);
    expect(
      refusal(() => apiReplayBinding(req({ headers: {} }), policy)),
    ).toMatch(/Idempotency-Key/);
    expect(refusal(() => apiReplayBinding(req({ body: {} }), policy))).toMatch(
      /intent_id/,
    );
    expect(
      refusal(() => apiReplayBinding(req({ user: { sub: 'u1' } }), policy)),
    ).toMatch(/tenant-bound/);
    expect(
      refusal(() =>
        apiReplayBinding(
          req({ organizationScope: { tenantWide: true, organizationIds: [] } }),
          policy,
        ),
      ),
    ).toMatch(/exactly one authorized school/);
  });
});
