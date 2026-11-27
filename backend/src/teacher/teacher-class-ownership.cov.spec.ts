import { ForbiddenException } from '@nestjs/common';
import { scopeCoversOrganization } from '../common/organization-scope.helper';
import {
  loadTeacherAudienceSectionIds,
  resolveTeachingTarget,
  teacherScopeForCapabilities,
} from './teacher-effective-assignment.helper';
import {
  assertCallerOwnsClass,
  filterClassIdsToCallerOwned,
} from './teacher-class-ownership';

jest.mock('../common/organization-scope.helper', () => ({
  scopeCoversOrganization: jest.fn(),
}));
jest.mock('./teacher-effective-assignment.helper', () => ({
  resolveTeachingTarget: jest.fn(),
  teacherScopeForCapabilities: jest.fn(),
  loadTeacherAudienceSectionIds: jest.fn(),
  classSectionScopeWhere: jest.fn(() => ({
    organization_id: { in: ['org-1'] },
  })),
}));

const prisma = {
  class_sections: { findMany: jest.fn() },
} as never;
const caller = { userId: 'user-1', roles: ['teacher'] } as never;

describe('teacher class ownership gaps', () => {
  beforeEach(() => jest.clearAllMocks());

  it('refuses a teacher whose scope does not cover the class school', async () => {
    (resolveTeachingTarget as jest.Mock).mockResolvedValue({
      organizationId: 'org-9',
      classSectionId: 'sec-1',
    });
    (teacherScopeForCapabilities as jest.Mock).mockResolvedValue({
      tenantWide: false,
      organizationIds: ['org-1'],
    });
    (scopeCoversOrganization as jest.Mock).mockReturnValue(false);
    await expect(
      assertCallerOwnsClass(prisma, 'class-1', 'tenant-1', caller),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('returns every id when there is no caller', async () => {
    await expect(
      filterClassIdsToCallerOwned(prisma, ['c1', 'c2'], 'tenant-1'),
    ).resolves.toEqual(['c1', 'c2']);
  });

  it('keeps leadership sections and sections the teacher audience includes', async () => {
    (teacherScopeForCapabilities as jest.Mock)
      .mockResolvedValueOnce({ tenantWide: false, organizationIds: ['org-1'] })
      .mockResolvedValueOnce({ tenantWide: false, organizationIds: ['org-1'] });
    (
      prisma as { class_sections: { findMany: jest.Mock } }
    ).class_sections.findMany.mockResolvedValue([{ id: 'c1' }]);
    (loadTeacherAudienceSectionIds as jest.Mock).mockResolvedValue(['c2']);
    await expect(
      filterClassIdsToCallerOwned(
        prisma,
        ['c1', 'c2', 'c3'],
        'tenant-1',
        caller,
      ),
    ).resolves.toEqual(['c1', 'c2']);
    expect(
      (prisma as { class_sections: { findMany: jest.Mock } }).class_sections
        .findMany,
    ).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          id: { in: ['c1', 'c2', 'c3'] },
        }),
      }),
    );
  });
});
