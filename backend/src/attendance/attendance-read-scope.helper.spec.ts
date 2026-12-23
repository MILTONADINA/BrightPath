import {
  assertAttendanceClassReadable,
  attendanceClassReadWhere,
} from './attendance-read-scope.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

describe('attendance read scope', () => {
  const prisma = {
    user_roles: { findMany: jest.fn() },
    staff: { findFirst: jest.fn() },
    classes: { findFirst: jest.fn() },
  } as any;
  staffedAt(prisma, 'school-a', 'school-b');

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-1' });
  });

  it('keeps each read capability paired with the school on the same role row', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'principal', organization_id: 'school-a' },
      { role: 'teacher', organization_id: 'school-b' },
    ]);

    const where = await attendanceClassReadWhere(prisma, 'tenant-1', 'user-1', [
      'principal',
      'teacher',
    ]);

    expect(where).toEqual({
      tenant_id: 'tenant-1',
      OR: [
        { organization_id: 'school-a' },
        {
          organization_id: 'school-b',
          OR: [
            { class_teacher_id: 'staff-1' },
            {
              class_sections: {
                some: {
                  tenant_id: 'tenant-1',
                  OR: [
                    { class_teacher_id: 'staff-1' },
                    {
                      class_subjects: {
                        some: {
                          tenant_id: 'tenant-1',
                          teacher_id: 'user-1',
                          AND: [
                            {
                              class_sections: {
                                OR: [
                                  {
                                    classes: {
                                      organization_id: {
                                        in: ['school-a', 'school-b'],
                                      },
                                    },
                                  },
                                  {
                                    programs: {
                                      organization_id: {
                                        in: ['school-a', 'school-b'],
                                      },
                                    },
                                  },
                                ],
                              },
                            },
                          ],
                        },
                      },
                    },
                  ],
                },
              },
            },
          ],
        },
      ],
    });
  });

  it('pins a direct class read to the paired organization/relationship predicate', async () => {
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'deputy_principal', organization_id: 'school-a' },
    ]);
    prisma.classes.findFirst.mockResolvedValue({ id: 'class-a' });

    await expect(
      assertAttendanceClassReadable(prisma, 'tenant-1', 'deputy-1', 'class-a', [
        'deputy_principal',
      ]),
    ).resolves.toBeUndefined();

    expect(prisma.classes.findFirst).toHaveBeenCalledWith({
      where: {
        id: 'class-a',
        tenant_id: 'tenant-1',
        OR: [{ organization_id: 'school-a' }],
      },
      select: { id: true },
    });
  });
});
