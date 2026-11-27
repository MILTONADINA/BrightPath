import { ForbiddenException, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { PrismaService } from '../prisma/prisma.service';
import { LOCALE_POLICY_CAPABILITIES } from '../common/capabilities/locale-policy.capabilities';
import { SAFEGUARDING_DOMAINS } from '../common/graph-locale-policy-policy-helper';
import { mockPrisma, TENANT } from './locale-policy-fixtures.spec-helper';
import { LOCALE_POLICY_OPERATIONS } from './locale-policy-operations.catalogue';
import { LocalePolicySafeguardingBoundaryGuard } from './locale-policy-safeguarding-boundary.guard';

/**
 * US-24.5 acceptance: BP-SAFEGUARDING-DOMAIN-BOUNDARY-AC-001. A learner with a
 * transport anomaly, a counselling note and a conduct entry: no combined label
 * or automatic external report exists, and each domain demands its own
 * authority.
 */
describe('US-24.5 specialist safeguarding never becomes automated punitive inference', () => {
  it('[BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 US-24.5] every safeguarding domain has its own read capability and no operation spans domains', () => {
    for (const domain of SAFEGUARDING_DOMAINS) {
      expect(LOCALE_POLICY_CAPABILITIES).toContain(
        `safeguarding.${domain}.read`,
      );
    }
    expect(
      LOCALE_POLICY_OPERATIONS.some((op) =>
        op.capability?.startsWith('safeguarding.'),
      ),
    ).toBe(false);
  });

  it('[BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 US-24.5] a handler combining transport, counselling and conduct is refused', async () => {
    const db = mockPrisma();
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue(['transport_location', 'counselling', 'conduct']),
    } as unknown as Reflector;
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({
        getRequest: () => ({ user: { tenant_id: TENANT } }),
      }),
    } as unknown as ExecutionContext;
    const guard = new LocalePolicySafeguardingBoundaryGuard(
      reflector,
      db as unknown as PrismaService,
    );
    const error = await guard.canActivate(context).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getResponse()).toEqual({
      code: 'LOCALE.SAFEGUARDING_CROSS_DOMAIN',
      message: 'Safeguarding domains cannot be combined.',
    });
  });

  it('[BP-SAFEGUARDING-DOMAIN-BOUNDARY-001 US-24.5] a handler declaring no domain is refused (fail closed)', async () => {
    const db = mockPrisma();
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => ({}) }),
    } as unknown as ExecutionContext;
    const guard = new LocalePolicySafeguardingBoundaryGuard(
      reflector,
      db as unknown as PrismaService,
    );
    await expect(guard.canActivate(context)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(db.audit_logs.create).not.toHaveBeenCalled();
  });
});
