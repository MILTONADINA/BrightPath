import { ForbiddenException } from '@nestjs/common';
import { PrincipalCapabilityGuard } from './principal-capabilities.guard';
import { recheckDelayedWork } from '../common/graph-principal-capabilities-policy-helper';
import {
  ADMIN,
  MemoryGrantStore,
  NOW,
  SCHOOL_A,
  T1,
  adminGrant,
} from './principal-capabilities.spec-helper';
import * as storeModule from './principal-grant.store';

jest.mock('./session-reauth-proof.helper', () => ({
  findRecentSessionReauthProof: jest.fn().mockResolvedValue(null),
}));

/** FR-018: a revoked entitlement removes the action; direct URL, deep link, server read and offline replay all deny. */
describe('FR-018 revoked entitlement denies on every entry point', () => {
  const run = (store: MemoryGrantStore) => {
    jest.spyOn(storeModule, 'createPrismaGrantStore').mockReturnValue(store);
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue({ operationId: 'access.grant.read', scope: 'query' }),
    };
    const guard = new PrincipalCapabilityGuard(reflector as never, {} as never);
    const req = {
      user: { sub: ADMIN, tenant_id: T1 },
      query: { organization_id: SCHOOL_A },
    };
    const ctx = {
      getHandler: () => null,
      getClass: () => null,
      switchToHttp: () => ({ getRequest: () => req }),
    };
    return guard.canActivate(ctx as never);
  };

  it('the server read (direct URL or deep link) is allowed while the grant is live', async () => {
    await expect(run(new MemoryGrantStore([adminGrant()]))).resolves.toBe(true);
  });

  it('the same direct URL or deep link is refused by the server after revocation', async () => {
    await expect(
      run(new MemoryGrantStore([adminGrant({ status: 'REVOKED' })])),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('an offline intent replayed after revocation is denied', async () => {
    const store = new MemoryGrantStore([adminGrant({ status: 'REVOKED' })]);
    const r = await recheckDelayedWork(
      store,
      {
        path: 'replay',
        tenantId: T1,
        organizationId: SCHOOL_A,
        principalId: ADMIN,
        operationId: 'access.exit.fence',
        initiatedAt: NOW,
      },
      NOW,
    );
    expect(r.outcome).toBe('DENY');
  });
});
