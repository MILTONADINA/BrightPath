import { BadRequestException } from '@nestjs/common';
import { PrincipalHodService } from './principal-hod.service';
import { assignPrincipalHod } from './principal-hod-assignment.helper';
import { loadOrphanedHods } from './principal-hod-orphans.helper';

jest.mock('./principal-hod-assignment.helper', () => ({
  assignPrincipalHod: jest.fn(),
}));
jest.mock('./principal-hod-orphans.helper', () => ({
  loadOrphanedHods: jest.fn(),
}));

describe('PrincipalHodService', () => {
  const prisma = {
    tenants: { findUnique: jest.fn() },
  };
  const service = new PrincipalHodService(prisma as never);
  const assign = jest.mocked(assignPrincipalHod);
  const loadOrphans = jest.mocked(loadOrphanedHods);
  const actorScope = {
    tenantWide: false,
    organizationIds: ['school-W012'],
  };

  beforeEach(() => jest.clearAllMocks());

  it('rejects assignment without tenant context', async () => {
    await expect(
      service.assignHod('', 'dept-W012', 'hod-W012', 'actor-W012', actorScope),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(assign).not.toHaveBeenCalled();
  });

  it('rejects assignment without an auditable actor', async () => {
    await expect(
      service.assignHod('tenant-W012', 'dept-W012', 'hod-W012', '', actorScope),
    ).rejects.toThrow('Actor context required');
    expect(assign).not.toHaveBeenCalled();
  });

  it('delegates the tenant-local date, actor, and reason to the atomic write', async () => {
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'Africa/Nairobi' });
    assign.mockResolvedValue({ id: 'assignment-W012' } as never);
    jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));

    await expect(
      service.assignHod(
        'tenant-W012',
        'dept-W012',
        'hod-W012',
        'actor-W012',
        actorScope,
        'succession-W012',
      ),
    ).resolves.toEqual({ id: 'assignment-W012' });
    expect(assign).toHaveBeenCalledWith(prisma, {
      tenantId: 'tenant-W012',
      departmentId: 'dept-W012',
      userId: 'hod-W012',
      actorUserId: 'actor-W012',
      actorScope,
      reason: 'succession-W012',
      localDate: '2026-06-16',
    });
    jest.useRealTimers();
  });

  it('returns an explicitly complete orphan page from the anti-join helper', async () => {
    const page = {
      items: [],
      total: 0,
      hasMore: false,
      nextCursor: null,
    };
    loadOrphans.mockResolvedValue(page);

    await expect(
      service.orphanedHods(
        'tenant-W012',
        { tenantWide: false, organizationIds: ['school-W012'] },
        { limit: 75 },
      ),
    ).resolves.toEqual(page);
    expect(loadOrphans).toHaveBeenCalledWith(
      prisma,
      'tenant-W012',
      { tenantWide: false, organizationIds: ['school-W012'] },
      { limit: 75 },
    );
  });
});
