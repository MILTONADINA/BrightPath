import { ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { FINANCE_COLLECTION_CAPABILITIES } from '../common/capabilities/finance-collection.capabilities';
import { FinanceCollectionCapabilityGuard } from './finance-collection-capability.guard';
import { FinanceCollectionCapabilityService } from './finance-collection-capability.service';

/**
 * FR-005 / BP-RELEASE-AC-001: waivers and disputes are not named by any
 * approved profile, so no grant exists and every route is refused at the
 * server whatever role label the caller holds.
 */
function context(capability: string | undefined, roles: string[]) {
  const req = {
    user: { tenant_id: 't1', sub: 'u1', roles },
    organizationScope: undefined,
  };
  const reflector = {
    getAllAndOverride: () => capability,
  } as unknown as Reflector;
  const ctx = {
    getHandler: () => undefined,
    getClass: () => undefined,
    switchToHttp: () => ({ getRequest: () => req }),
  };
  return { reflector, ctx: ctx as never, req };
}

function emptyGrantStore() {
  const none = { findMany: jest.fn(async () => []) };
  return { access_grants: none, access_grant_revocations: none };
}

describe('FR-005 finance-collection capability denial', () => {
  it.each(FINANCE_COLLECTION_CAPABILITIES.map((c) => [c]))(
    'denies %s with no grant source, even for an admin role label',
    async (capability) => {
      const { reflector, ctx } = context(capability, ['admin', 'finance']);
      const guard = new FinanceCollectionCapabilityGuard(
        reflector,
        // A real grant store with no role grant (OWNER-GRANT-001): an admin
        // label is not a grant, so nothing is held.
        new FinanceCollectionCapabilityService(emptyGrantStore() as never),
      );
      await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
    },
  );

  it('denies a handler that declares no capability', async () => {
    const { reflector, ctx } = context(undefined, ['admin']);
    const guard = new FinanceCollectionCapabilityGuard(reflector, {
      organizationsWith: jest.fn().mockResolvedValue(['s1']),
    } as never);
    await expect(guard.canActivate(ctx)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
  });

  it('narrows scope to exactly the schools holding a stubbed grant', async () => {
    const { reflector, ctx, req } = context('finance.waiver.apply', []);
    const guard = new FinanceCollectionCapabilityGuard(reflector, {
      organizationsWith: jest.fn().mockResolvedValue(['s1']),
    } as never);
    await expect(guard.canActivate(ctx)).resolves.toBe(true);
    expect(req.organizationScope).toEqual({
      tenantWide: false,
      organizationIds: ['s1'],
    });
  });
});
