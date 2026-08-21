import { PrismaService } from '../prisma/prisma.service';
import { announcementDepartmentScope } from './announcement-department-scope.helper';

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

  it('preserves department scope for a non-school-wide role', async () => {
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
});
