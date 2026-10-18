import { PrismaService } from '../prisma/prisma.service';
import {
  resolveCallerRoles,
  resolvePaymentAuthorizedRoles,
} from './payments-roles.util';

describe('payments role resolution', () => {
  const prisma = { user_roles: { findMany: jest.fn() } };

  beforeEach(() => jest.clearAllMocks());

  it('INV-TRUTH-004: keeps a payment capability beyond 50 school bindings', async () => {
    prisma.user_roles.findMany.mockImplementation((args) =>
      Promise.resolve(
        args.distinct
          ? [{ role: 'parent' }, { role: 'admin' }]
          : Array.from({ length: 50 }, () => ({ role: 'parent' })),
      ),
    );

    await expect(
      resolvePaymentAuthorizedRoles(
        prisma as unknown as PrismaService,
        'user-A',
        'tenant-A',
      ),
    ).resolves.toEqual(['parent', 'admin']);
    expect(prisma.user_roles.findMany).toHaveBeenCalledWith({
      where: { user_id: 'user-A', tenant_id: 'tenant-A' },
      select: { role: true, organization_id: true },
      distinct: ['role', 'organization_id'],
    });
  });

  it('intersects explicit route roles with stored roles in the target school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'student', organization_id: 'school-A' },
      { role: 'admin', organization_id: 'school-B' },
    ]);
    await expect(
      resolvePaymentAuthorizedRoles(
        prisma as unknown as PrismaService,
        'user-A',
        'tenant-A',
        ['student', 'not-a-route-role'],
        'school-A',
      ),
    ).resolves.toEqual(['student']);
    expect(prisma.user_roles.findMany).toHaveBeenCalled();
  });

  it('returns the complete distinct stored role set', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'parent' },
      { role: 'finance' },
    ]);
    await expect(
      resolveCallerRoles(
        prisma as unknown as PrismaService,
        'user-A',
        'tenant-A',
      ),
    ).resolves.toEqual(['parent', 'finance']);
  });

  it('does not borrow a staff capability from another school', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-B' },
      { role: 'parent', organization_id: 'school-A' },
    ]);

    await expect(
      resolvePaymentAuthorizedRoles(
        prisma as unknown as PrismaService,
        'user-A',
        'tenant-A',
        undefined,
        'school-A',
      ),
    ).resolves.toEqual(['parent']);
  });
});
