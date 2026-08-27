import { ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { getActorScopedInvoiceStats } from './invoice-stats-scope.helper';

describe('getActorScopedInvoiceStats', () => {
  function prisma(roleOrganization = 'school-a') {
    return {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'school-a' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'finance', organization_id: roleOrganization },
          ]),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ currency: 'KES' }) },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          total_invoiced: '0.00',
          total_collected: '0.00',
          total_invoices: 0,
          paid_count: 0,
          pending_count: 0,
          overdue_count: 0,
        },
      ]),
    } as unknown as PrismaService;
  }

  it('authorizes the requested organization against the same actor role row', async () => {
    const db = prisma();
    await getActorScopedInvoiceStats(db, 'finance-user', {
      organizationId: 'school-a',
    });
    expect(db.organizations.findFirst).toHaveBeenCalledWith({
      where: { id: 'school-a', tenant_id: 'tenant-1' },
      select: { id: true },
    });
    expect(db.user_roles.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { user_id: 'finance-user', tenant_id: 'tenant-1' },
      }),
    );
  });

  it('refuses a sibling school that the actor role does not cover', async () => {
    await expect(
      getActorScopedInvoiceStats(prisma('school-b'), 'finance-user', {
        organizationId: 'school-a',
      }),
    ).rejects.toThrow(ForbiddenException);
  });

  it.each([
    [{ startDate: '2026-02-31' }, 'valid calendar day'],
    [{ startDate: '2026-04-01', endDate: '2026-03-31' }, 'must not be after'],
  ])('rejects an invalid report window %#', async (scope, message) => {
    await expect(
      getActorScopedInvoiceStats(prisma(), 'finance-user', scope),
    ).rejects.toThrow(message);
  });
});
