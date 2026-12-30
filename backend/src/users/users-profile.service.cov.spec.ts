import { NotFoundException } from '@nestjs/common';
import { UsersProfileService } from './users-profile.service';

jest.mock('./users-consent-merge.helper', () => ({
  mergeProfileConsents: jest.fn(),
}));
jest.mock('./users-profile-roles-complete.helper', () => ({
  getAllTenantProfilesWithRoles: jest.fn().mockResolvedValue([]),
}));
jest.mock('./users-profile-role-page.helper', () => ({
  getProfilesWithRolesPage: jest
    .fn()
    .mockResolvedValue({ items: [], next_cursor: null }),
}));

import { mergeProfileConsents } from './users-consent-merge.helper';
import { getAllTenantProfilesWithRoles } from './users-profile-roles-complete.helper';
import { getProfilesWithRolesPage } from './users-profile-role-page.helper';

describe('UsersProfileService remaining methods', () => {
  const prisma = {
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ id: 'user-test-1' }),
      update: jest
        .fn()
        .mockResolvedValue({ id: 'user-test-1', onboarding_complete: true }),
    },
  };
  const service = new UsersProfileService(prisma as never);

  it('refuses a consent merge that updates nobody', async () => {
    (mergeProfileConsents as jest.Mock).mockResolvedValue(0);
    await expect(
      service.updateProfileConsents('user-test-1', ['nope'] as never),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mergeProfileConsents).toHaveBeenCalledWith(prisma, {
      userId: 'user-test-1',
      patch: {},
    });
  });

  it('marks onboarding complete and pages profiles inside the tenant', async () => {
    await expect(
      service.markOnboardingComplete('user-test-1'),
    ).resolves.toMatchObject({ onboarding_complete: true });
    expect(prisma.profiles.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 'user-test-1' },
        data: expect.objectContaining({ onboarding_complete: true }),
      }),
    );
    await service.getProfilesWithRoles('tenant-test-1', {
      tenantWide: true,
      organizationIds: [],
    });
    expect(getAllTenantProfilesWithRoles).toHaveBeenCalledWith(
      prisma,
      'tenant-test-1',
      { tenantWide: true, organizationIds: [] },
    );
    await service.getProfilesWithRolesPage('tenant-test-1', {
      limit: 10,
    } as never);
    expect(getProfilesWithRolesPage).toHaveBeenCalled();
  });
});
