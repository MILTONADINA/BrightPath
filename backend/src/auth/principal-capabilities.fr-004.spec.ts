import {
  AUTHORITY_PATHS,
  PRINCIPAL_OPERATION_METADATA,
} from '../common/capabilities/principal-capabilities.capabilities';
import {
  evaluatePrincipalAuthority,
  recheckDelayedWork,
} from '../common/graph-principal-capabilities-policy-helper';
import {
  ADMIN,
  MemoryGrantStore,
  NOW,
  SCHOOL_A,
  T1,
  grant,
} from './principal-capabilities.spec-helper';

const OP = 'test.fixture.retained';

/** FR-004: a stored token, cached authorization or retained payload never supplies past authority. */
describe('FR-004 no stored or carried authority at a later boundary', () => {
  beforeAll(() => {
    PRINCIPAL_OPERATION_METADATA[OP] = {
      operationId: OP,
      scope: 'SCHOOL',
      relationship: 'NONE',
      purpose: 'NONE',
      time: 'GRANT_WINDOW',
      mfa: 'NONE',
      duty: 'NONE',
      delegable: false,
      paths: AUTHORITY_PATHS,
    };
  });
  afterAll(() => {
    delete PRINCIPAL_OPERATION_METADATA[OP];
  });

  it('a payload carrying an earlier allow decision is ignored once the grant is revoked', async () => {
    const g = grant({ operations: [OP] });
    const store = new MemoryGrantStore([g]);
    g.status = 'REVOKED';
    const result = await recheckDelayedWork(
      store,
      {
        path: 'job',
        tenantId: T1,
        organizationId: SCHOOL_A,
        principalId: ADMIN,
        operationId: OP,
        initiatedAt: NOW,
        carriedAuthority: {
          allowed: true,
          grantId: g.id,
          token: 'stale-jwt-with-claims',
        },
      },
      NOW,
    );
    expect(result.outcome).toBe('DENY');
  });

  it('each evaluation re-reads the store: the same caller flips from allow to deny after revocation', async () => {
    const g = grant({ operations: [OP] });
    const store = new MemoryGrantStore([g]);
    const spy = jest.spyOn(store, 'findLiveGrants');
    const q = {
      tenantId: T1,
      principalId: ADMIN,
      organizationId: SCHOOL_A,
      operationId: OP,
      at: NOW,
      context: { path: 'request' as const, mfaVerified: false },
    };
    expect((await evaluatePrincipalAuthority(store, q)).allowed).toBe(true);
    g.status = 'REVOKED';
    expect((await evaluatePrincipalAuthority(store, q)).allowed).toBe(false);
    expect(spy).toHaveBeenCalledTimes(2);
  });

  it('a store failure denies by propagating, never by allowing', async () => {
    const store = new MemoryGrantStore();
    jest
      .spyOn(store, 'findLiveGrants')
      .mockRejectedValue(new Error('unreachable'));
    await expect(
      evaluatePrincipalAuthority(store, {
        tenantId: T1,
        principalId: ADMIN,
        organizationId: SCHOOL_A,
        operationId: OP,
        at: NOW,
        context: { path: 'request', mfaVerified: false },
      }),
    ).rejects.toThrow('unreachable');
  });
});
