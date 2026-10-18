import { ForbiddenException, NotFoundException } from '@nestjs/common';
import {
  addContributionIdempotently,
  assertAlumniEventOrganizerInTenant,
} from './alumni-events-tenant-guard';

describe('alumni event tenant guard remaining paths', () => {
  const prisma: any = {
    public_users: { findFirst: jest.fn() },
    alumni: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  const tenantWide = { tenantWide: true, organizationIds: [] };
  const schoolA = { tenantWide: false, organizationIds: ['school-a'] };

  beforeEach(() => jest.clearAllMocks());

  it('normalizes a Prisma set operation before checking a tenant-wide organizer', async () => {
    prisma.public_users.findFirst.mockResolvedValue({ id: 'organizer-a' });

    await expect(
      assertAlumniEventOrganizerInTenant(
        prisma,
        'tenant-a',
        { set: 'organizer-a' } as any,
        tenantWide,
      ),
    ).resolves.toBeUndefined();
    expect(prisma.public_users.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'organizer-a',
        tenant_id: 'tenant-a',
        deleted_at: null,
      },
      select: { id: true },
    });
  });

  it('requires an organizer for a school-scoped event', async () => {
    await expect(
      assertAlumniEventOrganizerInTenant(
        prisma,
        'tenant-a',
        { set: null } as any,
        schoolA,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.public_users.findFirst).not.toHaveBeenCalled();
  });

  it('accepts an organizer whose staff row belongs to the scoped school', async () => {
    prisma.public_users.findFirst.mockResolvedValue({
      id: 'organizer-a',
      staff: { organization_id: 'school-a' },
    });

    await expect(
      assertAlumniEventOrganizerInTenant(
        prisma,
        'tenant-a',
        'organizer-a',
        schoolA,
      ),
    ).resolves.toBeUndefined();
    expect(prisma.public_users.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'organizer-a',
        tenant_id: 'tenant-a',
        deleted_at: null,
      },
      select: { id: true, staff: { select: { organization_id: true } } },
    });
  });

  it('rejects a school organizer with no staff organization', async () => {
    prisma.public_users.findFirst.mockResolvedValue({ id: 'organizer-a' });

    await expect(
      assertAlumniEventOrganizerInTenant(
        prisma,
        'tenant-a',
        'organizer-a',
        schoolA,
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('rejects a contribution before transacting when its alumnus is absent', async () => {
    prisma.alumni.findFirst.mockResolvedValue(null);

    await expect(
      addContributionIdempotently(prisma, {
        tenant_id: 'tenant-a',
        alumni_id: 'alumni-a',
        contribution_type: 'donation',
        description: 'books',
      } as any),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
