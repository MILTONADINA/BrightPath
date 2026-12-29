import { liveOperatorReads } from '../auth/live-operator.spec-helper';
import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertPlatformAdminCaller,
  creditLockedInvoiceOrFail,
} from './credit-note-apply.helper';

describe('assertPlatformAdminCaller', () => {
  const prisma = {
    // INV-AUTHZ-350: platform-user holds a live operator grant.
    ...liveOperatorReads('platform-user'),
    user_roles: { findFirst: jest.fn(), findMany: jest.fn() },
  };

  beforeEach(() => jest.clearAllMocks());

  it('INV-TRUTH-004: finds a platform grant beyond a 100-role prefix', async () => {
    prisma.user_roles.findMany.mockResolvedValue(
      Array.from({ length: 100 }, () => ({ role: 'teacher' })),
    );
    prisma.user_roles.findFirst.mockResolvedValue({ id: 'late-platform' });

    await expect(
      assertPlatformAdminCaller(
        prisma as unknown as PrismaService,
        'platform-user',
      ),
    ).resolves.toBeUndefined();
    expect(prisma.user_roles.findFirst).toHaveBeenCalledWith({
      where: {
        user_id: 'platform-user',
        tenant_id: null,
        organization_id: null,
        role: {
          in: ['platform_admin', 'super_admin'],
          mode: 'insensitive',
        },
      },
      select: { id: true },
    });
  });

  it('preserves denial when no platform grant exists', async () => {
    prisma.user_roles.findFirst.mockResolvedValue(null);
    await expect(
      assertPlatformAdminCaller(
        prisma as unknown as PrismaService,
        'ordinary-user',
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});

describe('creditLockedInvoiceOrFail capability', () => {
  it('rejects a capability issued to another transaction before any write', async () => {
    const lockedTx = { invoices: { updateMany: jest.fn() } };
    const actionTx = { invoices: { updateMany: jest.fn() } };
    const capability = {
      tenantId: 'tenant-1',
      invoiceId: 'invoice-1',
      tx: lockedTx,
      actorScope: {
        tenantWide: false,
        organizationIds: ['school-a'],
      },
    };

    await expect(
      creditLockedInvoiceOrFail(
        actionTx as never,
        capability as never,
        '10.00',
      ),
    ).rejects.toThrow('does not belong to this transaction');
    expect(actionTx.invoices.updateMany).not.toHaveBeenCalled();
  });
});
