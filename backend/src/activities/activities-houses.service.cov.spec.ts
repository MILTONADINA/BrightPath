import { BadRequestException } from '@nestjs/common';
import { ActivitiesHousesService } from './activities-houses.service';
import { resolveHouseScope } from './activities-house-scope.helper';

jest.mock('./activities-house-scope.helper', () => ({
  resolveHouseScope: jest.fn(),
  assertHouseScope: jest.fn(),
  assertHouseStudentScope: jest.fn(),
}));

describe('activities houses school resolution', () => {
  it('requires an organization when the caller holds more than one school', async () => {
    (resolveHouseScope as jest.Mock).mockResolvedValue({
      tenantWide: false,
      organizationIds: ['org-1', 'org-2'],
    });
    const prisma = {
      organizations: { findMany: jest.fn() },
      academic_years: { findFirst: jest.fn() },
    };
    const service = new ActivitiesHousesService(prisma as never);
    await expect(
      service.findHouses('tenant-1', undefined, 'actor-1'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.organizations.findMany).not.toHaveBeenCalled();
  });

  it('uses the single school the caller holds', async () => {
    (resolveHouseScope as jest.Mock).mockResolvedValue({
      tenantWide: false,
      organizationIds: ['org-1'],
    });
    const prisma = {
      organizations: { findMany: jest.fn() },
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({ id: 'year-1' }),
      },
      houses: { findMany: jest.fn().mockResolvedValue([]) },
    };
    const service = new ActivitiesHousesService(prisma as never);
    await expect(
      service.findHouses('tenant-1', undefined, 'actor-1'),
    ).resolves.toEqual([]);
    expect(prisma.houses.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          organization_id: 'org-1',
          tenant_id: 'tenant-1',
        }),
      }),
    );
  });
});
