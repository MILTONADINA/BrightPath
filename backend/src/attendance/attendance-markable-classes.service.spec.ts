import { AttendanceMarkableClassesService } from './attendance-markable-classes.service';

jest.mock('../teacher/teacher-effective-assignment.helper', () => ({
  loadEffectiveTeachingAssignments: jest
    .fn()
    .mockResolvedValue([{ parentClassId: 'class-subject' }]),
}));

const grant = (organizationId: string, role: string) =>
  ({ organizationId, role }) as never;

describe('AttendanceMarkableClassesService', () => {
  const prisma = {
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
    },
    classes: { findMany: jest.fn() },
    staff: { findFirst: jest.fn() },
    class_sections: { findMany: jest.fn() },
    user_roles: { findMany: jest.fn() },
  };
  const service = new AttendanceMarkableClassesService(prisma as never);

  const root = process.env.ENCRYPTION_KEY;
  beforeAll(() => {
    process.env.ENCRYPTION_KEY = 'markable-service-spec-root-0123456789abcdef';
  });
  afterAll(() => {
    if (root === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = root;
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
    prisma.staff.findFirst.mockResolvedValue({
      id: 'staff-a',
      organization_id: 'school-a',
    });
    prisma.class_sections.findMany.mockResolvedValue([
      { class_id: 'class-section' },
    ]);
    prisma.classes.findMany.mockResolvedValue([{ id: 'class-a' }]);
  });

  it('asks for the assigned classes of a teacher school and every class of a school held whole, in one query', async () => {
    await service.findPage(
      'teacher-a',
      'tenant-a',
      [grant('school-a', 'teacher'), grant('school-c', 'school_administrator')],
      100,
    );

    expect(prisma.classes.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.classes.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-a',
        OR: [
          { organization_id: { in: ['school-c'] } },
          {
            organization_id: { in: ['school-a'] },
            OR: [
              {
                organization_id: 'school-a',
                OR: [
                  { class_teacher_id: 'staff-a' },
                  { id: { in: ['class-section'] } },
                ],
              },
              { id: { in: ['class-subject'] } },
            ],
          },
        ],
        academic_years: { tenant_id: 'tenant-a', is_current: true },
      },
      select: { id: true, name: true, code: true, capacity: true },
      orderBy: { id: 'asc' },
      take: 101,
    });
    // FR-039: a role label row is neither read nor required.
    expect(prisma.user_roles.findMany).not.toHaveBeenCalled();
  });

  it('starts after the key of its own cursor and never offsets', async () => {
    const grants = [grant('school-a', 'teacher')];
    prisma.classes.findMany.mockResolvedValue([
      { id: 'class-1' },
      { id: 'class-2' },
      { id: 'class-3' },
    ]);
    const first = await service.findPage('teacher-a', 'tenant-a', grants, 2);
    await service.findPage(
      'teacher-a',
      'tenant-a',
      grants,
      2,
      first.meta.nextCursor ?? undefined,
    );
    expect(prisma.classes.findMany.mock.calls[1][0]).toMatchObject({
      take: 3,
      where: { id: { gt: 'class-2' } },
    });
    expect(prisma.classes.findMany.mock.calls[1][0].skip).toBeUndefined();
  });
});
