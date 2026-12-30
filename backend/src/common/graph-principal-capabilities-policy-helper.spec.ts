import {
  decideAuthority,
  evaluatePrincipalAuthority,
  grantCoversOperation,
  isCompleteMetadata,
  recheckDelayedWork,
  type AuthorityQuery,
} from './graph-principal-capabilities-policy-helper';
import { type PrincipalOperationMetadata } from './capabilities/principal-capabilities.capabilities';
import { type GrantRecord } from '../auth/principal-grant.store';

const NOW = new Date('2026-06-01T00:00:00Z');
const OP = 'fees.invoice.read';

const meta = (
  o: Partial<PrincipalOperationMetadata> = {},
): PrincipalOperationMetadata => ({
  operationId: OP,
  scope: 'SCHOOL',
  relationship: 'NONE',
  purpose: 'NONE',
  time: 'GRANT_WINDOW',
  mfa: 'NONE',
  duty: 'NONE',
  delegable: false,
  paths: ['request', 'job'],
  ...o,
});

const grant = (o: Partial<GrantRecord> = {}): GrantRecord => ({
  id: 'g1',
  tenant_id: 't1',
  scope_kind: 'SCHOOL',
  organization_id: 's1',
  principal_id: 'p1',
  operations: [OP],
  purposes: [],
  forbidden_purposes: [],
  delegable: false,
  mfa_condition: 'NONE',
  effective_from: new Date('2026-01-01T00:00:00Z'),
  effective_to: null,
  status: 'ACTIVE',
  version: 1,
  parent_grant_id: null,
  granted_by: 'admin',
  intent_id: 'i',
  request_digest: 'd',
  grant_key: 'k',
  created_at: new Date('2026-01-01T00:00:00Z'),
  ...o,
});

const query = (o: Partial<AuthorityQuery> = {}): AuthorityQuery => ({
  tenantId: 't1',
  organizationId: 's1',
  principalId: 'p1',
  operationId: OP,
  at: NOW,
  context: { path: 'request', mfaVerified: false },
  ...o,
});

const decide = (
  grants: GrantRecord[],
  q: AuthorityQuery = query(),
  m: PrincipalOperationMetadata | null = meta(),
) => decideAuthority(grants, q, m ? { [OP]: m } : {});

describe('isCompleteMetadata', () => {
  it('accepts a fully declared record', () => {
    expect(isCompleteMetadata(meta())).toBe(true);
  });
  it.each([
    ['undefined', undefined],
    ['non-string operationId', { ...meta(), operationId: 7 }],
    ['unknown condition value', { ...meta(), mfa: 'MAYBE' }],
    ['missing condition', { ...meta(), duty: undefined }],
    ['non-boolean delegable', { ...meta(), delegable: 'yes' }],
    ['empty paths', meta({ paths: [] })],
    ['undeclared path', meta({ paths: ['telepathy' as never] })],
  ])('rejects %s', (_n, m) => {
    expect(isCompleteMetadata(m as never)).toBe(false);
  });
});

describe('grantCoversOperation', () => {
  const q = query();
  it('covers a matching live school grant', () => {
    expect(grantCoversOperation(grant(), meta(), q)).toBe(true);
  });
  it.each([
    ['revoked', { status: 'REVOKED' as const }],
    ['other tenant', { tenant_id: 't2' }],
    ['other principal', { principal_id: 'p2' }],
    ['other operation', { operations: ['x.y'] }],
    ['future grant', { effective_from: new Date('2026-07-01T00:00:00Z') }],
    ['expired exactly at now', { effective_to: NOW }],
    ['other school', { organization_id: 's2' }],
    [
      'tenant-kind grant for school op',
      { scope_kind: 'TENANT' as const, organization_id: null },
    ],
  ])('does not cover %s', (_n, patch) => {
    expect(grantCoversOperation(grant(patch), meta(), q)).toBe(false);
  });
  it('requires a concrete school for a school op', () => {
    expect(
      grantCoversOperation(grant(), meta(), { ...q, organizationId: null }),
    ).toBe(false);
  });
  it('tenant ops need a tenant-wide grant with no school', () => {
    const m = meta({ scope: 'TENANT' });
    expect(
      grantCoversOperation(
        grant({ scope_kind: 'TENANT', organization_id: null }),
        m,
        q,
      ),
    ).toBe(true);
    expect(grantCoversOperation(grant({ scope_kind: 'TENANT' }), m, q)).toBe(
      false,
    );
    expect(grantCoversOperation(grant(), m, q)).toBe(false);
  });
  it('honours a future effective_to', () => {
    const g = grant({ effective_to: new Date('2026-12-01T00:00:00Z') });
    expect(grantCoversOperation(g, meta(), q)).toBe(true);
  });
});

describe('decideAuthority', () => {
  const reason = (d: ReturnType<typeof decide>) =>
    d.allowed ? 'ALLOWED' : d.reason;

  it('allows and reports the covering grant', () => {
    expect(decide([grant()])).toEqual({
      allowed: true,
      operationId: OP,
      grantId: 'g1',
      organizationId: 's1',
      effectiveFrom: new Date('2026-01-01T00:00:00Z'),
      effectiveTo: null,
    });
  });
  it('denies without identity', () => {
    expect(reason(decide([grant()], query({ tenantId: null })))).toBe(
      'NO_IDENTITY',
    );
    expect(reason(decide([grant()], query({ principalId: undefined })))).toBe(
      'NO_IDENTITY',
    );
  });
  it('denies missing and incomplete metadata', () => {
    expect(reason(decide([grant()], query(), null))).toBe('METADATA_MISSING');
    expect(
      reason(decide([grant()], query(), { ...meta(), mfa: 'x' } as never)),
    ).toBe('METADATA_INCOMPLETE');
    expect(
      reason(decide([grant()], query(), meta({ operationId: 'other' }))),
    ).toBe('METADATA_INCOMPLETE');
  });
  it('denies a school op without a school', () => {
    expect(reason(decide([grant()], query({ organizationId: null })))).toBe(
      'SCOPE_MISSING',
    );
  });
  it('denies an undeclared path', () => {
    const q = query({ context: { path: 'export', mfaVerified: true } });
    expect(reason(decide([grant()], q))).toBe('PATH_NOT_DECLARED');
  });
  it('denies when required purpose, mfa, relationship or distinct duty is absent', () => {
    expect(
      reason(decide([grant()], query(), meta({ purpose: 'REQUIRED' }))),
    ).toBe('PURPOSE_REQUIRED');
    expect(reason(decide([grant()], query(), meta({ mfa: 'REQUIRED' })))).toBe(
      'MFA_REQUIRED',
    );
    expect(
      reason(decide([grant()], query(), meta({ relationship: 'REQUIRED' }))),
    ).toBe('RELATIONSHIP_REQUIRED');
    const duty = meta({ duty: 'DISTINCT_PRINCIPAL' });
    expect(reason(decide([grant()], query(), duty))).toBe('DUTY_CONFLICT');
    const same = query({
      context: {
        path: 'request',
        mfaVerified: false,
        counterpartPrincipalId: 'p1',
      },
    });
    expect(reason(decide([grant()], same, duty))).toBe('DUTY_CONFLICT');
    const other = query({
      context: {
        path: 'request',
        mfaVerified: false,
        counterpartPrincipalId: 'p9',
      },
    });
    expect(reason(decide([grant()], other, duty))).toBe('ALLOWED');
  });
  it('allows once relationship is verified', () => {
    const q = query({
      context: {
        path: 'request',
        mfaVerified: false,
        relationshipVerified: true,
      },
    });
    expect(
      reason(decide([grant()], q, meta({ relationship: 'REQUIRED' }))),
    ).toBe('ALLOWED');
  });
  it('denies with no covering grant', () => {
    expect(reason(decide([]))).toBe('NO_GRANT');
    expect(reason(decide([grant({ organization_id: 's2' })]))).toBe('NO_GRANT');
  });
  it('a forbidden purpose on any covering grant beats an allowing grant', () => {
    const q = query({
      context: { path: 'request', mfaVerified: false, purpose: 'marketing' },
    });
    const grants = [
      grant({ id: 'a' }),
      grant({ id: 'b', forbidden_purposes: ['marketing'] }),
    ];
    expect(reason(decide(grants, q))).toBe('PURPOSE_FORBIDDEN');
  });
  it('requires the purpose to be in a purpose-limited grant', () => {
    const limited = grant({ purposes: ['billing'] });
    expect(reason(decide([limited]))).toBe('PURPOSE_FORBIDDEN');
    const wrong = query({
      context: { path: 'request', mfaVerified: false, purpose: 'x' },
    });
    expect(reason(decide([limited], wrong))).toBe('PURPOSE_FORBIDDEN');
    const ok = query({
      context: { path: 'request', mfaVerified: false, purpose: 'billing' },
    });
    expect(reason(decide([limited], ok))).toBe('ALLOWED');
  });
  it('denies MFA_REQUIRED when only an mfa-conditioned grant covers and mfa is unverified', () => {
    expect(reason(decide([grant({ mfa_condition: 'REQUIRED' })]))).toBe(
      'MFA_REQUIRED',
    );
    const verified = query({ context: { path: 'request', mfaVerified: true } });
    expect(
      reason(decide([grant({ mfa_condition: 'REQUIRED' })], verified)),
    ).toBe('ALLOWED');
  });
  it('falls through to a later allowing grant', () => {
    const grants = [
      grant({ id: 'a', mfa_condition: 'REQUIRED' }),
      grant({ id: 'b' }),
    ];
    const d = decide(grants);
    expect(d.allowed && d.grantId).toBe('b');
  });
  it('uses the default registry (unknown operation denies)', () => {
    const d = decideAuthority([grant()], query({ operationId: 'no.such.op' }));
    expect(d).toEqual({
      allowed: false,
      operationId: 'no.such.op',
      reason: 'METADATA_MISSING',
    });
  });
});

describe('evaluatePrincipalAuthority', () => {
  it('does not touch the store without identity', async () => {
    const store = { findLiveGrantSet: jest.fn() };
    const d = await evaluatePrincipalAuthority(
      store,
      query({ tenantId: undefined }),
    );
    expect(d).toEqual({
      allowed: false,
      operationId: OP,
      reason: 'NO_IDENTITY',
    });
    expect(store.findLiveGrantSet).not.toHaveBeenCalled();
  });
  it('scopes the grant lookup to tenant, principal, school and instant', async () => {
    const store = {
      findLiveGrantSet: jest
        .fn()
        .mockResolvedValue({ grants: [], complete: true }),
    };
    const d = await evaluatePrincipalAuthority(
      store,
      query({ operationId: 'no.such.op' }),
    );
    expect(store.findLiveGrantSet).toHaveBeenCalledWith({
      tenantId: 't1',
      principalId: 'p1',
      organizationId: 's1',
      at: NOW,
    });
    expect(d.allowed).toBe(false);
  });
  describe('a capped live-grant read (row 87a, INV-TRUTH-004)', () => {
    const FENCE = 'access.exit.fence';
    const allowing = grant({ operations: [FENCE] });
    const capped = (grants: GrantRecord[], complete: boolean) => ({
      findLiveGrantSet: jest.fn().mockResolvedValue({ grants, complete }),
    });
    const fenceQuery = (purpose: string | null) =>
      query({
        operationId: FENCE,
        context: { path: 'request', mfaVerified: true, purpose },
      });

    it('denies a purposeful allow when the read hit its cap: an unread grant may forbid the purpose', async () => {
      const d = await evaluatePrincipalAuthority(
        capped([allowing], false),
        fenceQuery('audit'),
      );
      expect(d).toEqual({
        allowed: false,
        operationId: FENCE,
        reason: 'GRANT_READ_INCOMPLETE',
      });
    });
    it('reports a capped read with no covering grant as incomplete, not as NO_GRANT', async () => {
      const d = await evaluatePrincipalAuthority(
        capped([], false),
        fenceQuery(null),
      );
      expect(d).toEqual({
        allowed: false,
        operationId: FENCE,
        reason: 'GRANT_READ_INCOMPLETE',
      });
    });
    it('still allows a capped read when no purpose is asserted: a forbidden purpose cannot apply', async () => {
      const d = await evaluatePrincipalAuthority(
        capped([allowing], false),
        fenceQuery(null),
      );
      expect(d.allowed).toBe(true);
    });
    it('allows the same purposeful query when the read is complete', async () => {
      const d = await evaluatePrincipalAuthority(
        capped([allowing], true),
        fenceQuery('audit'),
      );
      expect(d.allowed).toBe(true);
    });
    it('denies delayed work decided from a capped read', async () => {
      const out = await recheckDelayedWork(
        capped([allowing], false),
        {
          path: 'job',
          tenantId: 't1',
          organizationId: 's1',
          principalId: 'p1',
          operationId: FENCE,
          initiatedAt: NOW,
          purpose: 'audit',
          mfaVerified: true,
        },
        NOW,
      );
      expect(out.outcome).toBe('DENY');
    });
  });
  it('propagates store failure (fail closed)', async () => {
    const store = {
      findLiveGrantSet: jest.fn().mockRejectedValue(new Error('db down')),
    };
    await expect(evaluatePrincipalAuthority(store, query())).rejects.toThrow(
      'db down',
    );
  });
});

describe('recheckDelayedWork', () => {
  const work = {
    path: 'job' as const,
    tenantId: 't1',
    organizationId: 's1',
    principalId: 'p1',
    operationId: 'no.such.op',
    initiatedAt: new Date('2026-05-01T00:00:00Z'),
    carriedAuthority: { role: 'admin' },
  };
  const empty = {
    findLiveGrantSet: jest
      .fn()
      .mockResolvedValue({ grants: [], complete: true }),
  };

  it('denies delayed work and ignores carried authority', async () => {
    const out = await recheckDelayedWork(empty, work, NOW);
    expect(out.outcome).toBe('DENY');
    expect(out.decision.allowed).toBe(false);
  });
  it('sends a provider effect that already left the system to reconciliation', async () => {
    const out = await recheckDelayedWork(
      empty,
      { ...work, path: 'provider_effect', externalEffectInitiated: true },
      NOW,
    );
    expect(out.outcome).toBe('RECONCILE');
  });
  it('denies an un-sent provider effect', async () => {
    const out = await recheckDelayedWork(
      empty,
      { ...work, path: 'provider_effect' },
      NOW,
    );
    expect(out.outcome).toBe('DENY');
  });
  it('proceeds when the registry operation is granted now, with step-up carried', async () => {
    const store = {
      findLiveGrantSet: jest.fn().mockResolvedValue({
        grants: [grant({ operations: ['access.exit.fence'] })],
        complete: true,
      }),
    };
    const base = { ...work, operationId: 'access.exit.fence' };
    const out = await recheckDelayedWork(
      store,
      { ...base, mfaVerified: true },
      NOW,
    );
    expect(out.outcome).toBe('PROCEED');
    expect(store.findLiveGrantSet).toHaveBeenCalledWith({
      tenantId: 't1',
      principalId: 'p1',
      organizationId: 's1',
      at: NOW,
    });
    const denied = await recheckDelayedWork(store, base, NOW);
    expect(denied.outcome).toBe('DENY');
  });
});
