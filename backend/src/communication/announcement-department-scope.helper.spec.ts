import { PrismaService } from '../prisma/prisma.service';
import { announcementDepartmentScope } from './announcement-department-scope.helper';

/**
 * PENDING-MIGRATION-COVERAGE: announcement_department_recipients @ 20260817021000_w008_hod_authority_and_scoping.sql
 * INV-CONTRACT-008 / INV-VERIFY-023: this coverage models the desired W008
 * audience contract; it is not evidence the recipient table is deployed.
 */
describe('announcementDepartmentScope', () => {
  const prisma = {
    user_roles: { findMany: jest.fn() },
  };

  beforeEach(() => jest.clearAllMocks());

  it('keeps an unidentified viewer on school-wide announcements only', async () => {
    await expect(
      announcementDepartmentScope(
        prisma as unknown as PrismaService,
        'tenant-1',
        undefined,
      ),
    ).resolves.toEqual({ department_id: null });
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('preserves department scope for a non-school-wide role [PENDING MIGRATION — NOT DEPLOYED: announcement_department_recipients]', async () => {
    prisma.user_roles.findMany.mockResolvedValue([{ role: 'teacher' }]);

    const result = await announcementDepartmentScope(
      prisma as unknown as PrismaService,
      'tenant-1',
      'teacher-1',
    );

    expect(result).toEqual({
      OR: [
        { department_id: null },
        {
          announcement_department_recipients: {
            some: { tenant_id: 'tenant-1', user_id: 'teacher-1' },
          },
        },
      ],
    });
  });

  it('INV-TRUTH-004: honors a school-wide role beyond the old role cap', async () => {
    const roles = [
      ...Array.from({ length: 100 }, () => ({ role: 'teacher' })),
      { role: 'principal' },
    ];
    prisma.user_roles.findMany.mockImplementation(async (args) =>
      args.take ? roles.slice(0, args.take) : roles,
    );

    await expect(
      announcementDepartmentScope(
        prisma as unknown as PrismaService,
        'tenant-1',
        'principal-1',
      ),
    ).resolves.toEqual({});
  });

  it('does not turn a school-scoped admin row into tenant-wide announcement access', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
    ]);

    await expect(
      announcementDepartmentScope(
        prisma as unknown as PrismaService,
        'tenant-1',
        'admin-1',
      ),
    ).resolves.toEqual({
      OR: [
        { department_id: null },
        { departments: { organization_id: { in: ['school-a'] } } },
        {
          announcement_department_recipients: {
            some: { tenant_id: 'tenant-1', user_id: 'admin-1' },
          },
        },
      ],
    });
  });
});
