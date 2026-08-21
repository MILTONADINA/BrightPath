import { ForbiddenException } from '@nestjs/common';
import { chairCourses } from './university-chair-dashboard.helper';
import { deanDepartments, deanStats } from './university-dean-dashboard.helper';
import { resolveUniversityLeaderScope } from './university-leader-scope.helper';

describe('university leader ownership scope', () => {
  const prisma = {
    staff: { findFirst: jest.fn(), count: jest.fn() },
    faculties: { findMany: jest.fn() },
    academic_departments: { findMany: jest.fn(), count: jest.fn() },
    academic_programs: { count: jest.fn() },
    university_courses: { findMany: jest.fn(), count: jest.fn() },
    course_sections: { count: jest.fn() },
    students: { count: jest.fn() },
  } as any;

  beforeEach(() => jest.clearAllMocks());

  it('scopes a dean department list to the dean assigned faculty', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-dean-tagged' });
    prisma.faculties.findMany.mockResolvedValue([{ id: 'faculty-own-tagged' }]);
    prisma.academic_departments.findMany
      .mockResolvedValueOnce([{ id: 'department-own-tagged' }])
      .mockResolvedValueOnce([
        {
          id: 'department-own-tagged',
          name: 'Own faculty department',
          code: 'OWN',
          is_active: true,
        },
      ]);

    const departments = await deanDepartments(
      prisma,
      'tenant-tagged',
      'dean-user-tagged',
      ['dean'],
    );

    expect(departments).toHaveLength(1);
    expect(departments[0].id).toBe('department-own-tagged');
    expect(prisma.faculties.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-tagged',
        dean_id: 'staff-dean-tagged',
        is_active: true,
      },
      select: { id: true },
      take: 100,
    });
    expect(prisma.academic_departments.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-tagged',
          id: { in: ['department-own-tagged'] },
        },
      }),
    );
  });

  it('scopes every dean statistic to assigned departments', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-dean-tagged' });
    prisma.faculties.findMany.mockResolvedValue([
      { id: 'faculty-own-tagged', faculty_name: 'Faculty of Agriculture' },
    ]);
    prisma.academic_departments.findMany.mockResolvedValue([
      { id: 'department-own-tagged', name: 'Soil Science' },
    ]);
    prisma.academic_departments.count.mockResolvedValue(1);
    prisma.staff.count.mockResolvedValue(2);
    prisma.students.count.mockResolvedValue(3);
    prisma.university_courses.count.mockResolvedValue(4);
    prisma.academic_programs.count.mockResolvedValue(5);

    const stats = await deanStats(prisma, 'tenant-tagged', 'dean-user-tagged', [
      'dean',
    ]);

    expect(stats).toEqual({
      departments: 1,
      lecturers: 2,
      students: 3,
      courses: 4,
      programs: 5,
      scopeLabel: 'Faculty of Agriculture',
    });
    expect(prisma.academic_departments.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-tagged',
        id: { in: ['department-own-tagged'] },
      },
    });
    expect(prisma.university_courses.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-tagged',
        department_id: { in: ['department-own-tagged'] },
      },
    });
  });

  // R113/#14: the portal printed "Programs" as a literal 0 and captioned all five
  // figures with the hard-coded string "Faculty of Science & Technology". Both are
  // now measured/derived here, under the SAME leader scope as the other counts.
  it('counts active programs under the leader scope instead of the portal literal 0', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-dean-tagged' });
    prisma.faculties.findMany.mockResolvedValue([
      { id: 'faculty-own-tagged', faculty_name: 'Faculty of Agriculture' },
    ]);
    prisma.academic_departments.findMany.mockResolvedValue([
      { id: 'department-own-tagged', name: 'Soil Science' },
    ]);
    prisma.academic_departments.count.mockResolvedValue(1);
    prisma.staff.count.mockResolvedValue(2);
    prisma.students.count.mockResolvedValue(3);
    prisma.university_courses.count.mockResolvedValue(4);
    prisma.academic_programs.count.mockResolvedValue(7);

    const stats = await deanStats(prisma, 'tenant-tagged', 'dean-user-tagged', [
      'dean',
    ]);

    expect(stats.programs).toBe(7);
    expect(prisma.academic_programs.count).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-tagged',
        is_active: true,
        department_id: { in: ['department-own-tagged'] },
      },
    });
  });

  it('labels the dean figures with the faculty the scope actually resolved to', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-dean-tagged' });
    prisma.faculties.findMany.mockResolvedValue([
      { id: 'faculty-own-tagged', faculty_name: 'Faculty of Law' },
    ]);
    prisma.academic_departments.findMany.mockResolvedValue([
      { id: 'department-own-tagged', name: 'Public Law' },
    ]);
    prisma.academic_departments.count.mockResolvedValue(1);
    prisma.staff.count.mockResolvedValue(0);
    prisma.students.count.mockResolvedValue(0);
    prisma.university_courses.count.mockResolvedValue(0);
    prisma.academic_programs.count.mockResolvedValue(0);

    const stats = await deanStats(prisma, 'tenant-tagged', 'dean-user-tagged', [
      'dean',
    ]);

    expect(stats.scopeLabel).toBe('Faculty of Law');
    expect(stats.scopeLabel).not.toBe('Faculty of Science & Technology');
    expect(prisma.faculties.findMany).toHaveBeenLastCalledWith({
      where: { tenant_id: 'tenant-tagged', id: { in: ['faculty-own-tagged'] } },
      select: { faculty_name: true },
      take: 100,
    });
  });

  it('falls back to the department names when the leader is a chair, not a dean', async () => {
    prisma.academic_departments.findMany.mockResolvedValue([
      { id: 'chair-department-tagged', name: 'Department of Botany' },
    ]);
    prisma.academic_departments.count.mockResolvedValue(1);
    prisma.staff.count.mockResolvedValue(0);
    prisma.students.count.mockResolvedValue(0);
    prisma.university_courses.count.mockResolvedValue(0);
    prisma.academic_programs.count.mockResolvedValue(0);

    const stats = await deanStats(
      prisma,
      'tenant-tagged',
      'chair-user-tagged',
      ['department_chair'],
    );

    expect(stats.scopeLabel).toBe('Department of Botany');
    expect(prisma.faculties.findMany).not.toHaveBeenCalled();
  });

  it('returns a null scope label for tenant-wide readers rather than naming a faculty', async () => {
    prisma.academic_departments.count.mockResolvedValue(9);
    prisma.staff.count.mockResolvedValue(9);
    prisma.students.count.mockResolvedValue(9);
    prisma.university_courses.count.mockResolvedValue(9);
    prisma.academic_programs.count.mockResolvedValue(9);

    const stats = await deanStats(
      prisma,
      'tenant-tagged',
      'admin-user-tagged',
      ['admin'],
    );

    expect(stats.scopeLabel).toBeNull();
    expect(prisma.academic_programs.count).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-tagged', is_active: true },
    });
  });

  it('scopes chair courses to the chair assigned department', async () => {
    prisma.academic_departments.findMany.mockResolvedValue([
      { id: 'chair-department-tagged' },
    ]);
    prisma.university_courses.findMany.mockResolvedValue([
      { id: 'own-course-tagged' },
    ]);

    const courses = await chairCourses(
      prisma,
      'tenant-tagged',
      'chair-user-tagged',
      ['department_chair'],
    );

    expect(courses).toHaveLength(1);
    expect(courses[0].id).toBe('own-course-tagged');
    expect(prisma.academic_departments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-tagged',
          OR: [
            { chair_id: 'chair-user-tagged' },
            { deputy_chair_id: 'chair-user-tagged' },
          ],
        }),
      }),
    );
    expect(prisma.university_courses.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          tenant_id: 'tenant-tagged',
          department_id: { in: ['chair-department-tagged'] },
        },
      }),
    );
  });

  it('scopes a program coordinator to departments containing their programs', async () => {
    prisma.academic_departments.findMany.mockResolvedValue([
      { id: 'coordinated-department-tagged' },
    ]);

    const scope = await resolveUniversityLeaderScope(
      prisma,
      'tenant-tagged',
      'coordinator-user-tagged',
      ['program_coordinator'],
    );

    expect(scope.departmentIds).toEqual(['coordinated-department-tagged']);
    expect(prisma.academic_departments.findMany).toHaveBeenCalledWith({
      where: {
        tenant_id: 'tenant-tagged',
        is_active: true,
        OR: [
          {
            academic_programs: {
              some: {
                tenant_id: 'tenant-tagged',
                coordinator_id: 'coordinator-user-tagged',
                is_active: true,
              },
            },
          },
        ],
      },
      select: { id: true },
      take: 100,
    });
  });

  it('preserves tenant-wide ADMIN reads without requiring an assignment', async () => {
    prisma.academic_departments.findMany.mockResolvedValue([
      { id: 'admin-visible-tagged' },
    ]);

    const departments = await deanDepartments(
      prisma,
      'tenant-tagged',
      'admin-user-tagged',
      ['admin'],
    );

    expect(departments).toHaveLength(1);
    expect(departments[0].id).toBe('admin-visible-tagged');
    expect(prisma.staff.findFirst).not.toHaveBeenCalled();
    expect(prisma.academic_departments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: 'tenant-tagged' } }),
    );
  });

  it('rejects a leader with no canonical assignment', async () => {
    prisma.academic_departments.findMany.mockResolvedValue([]);

    await expect(
      resolveUniversityLeaderScope(
        prisma,
        'tenant-tagged',
        'unassigned-chair-tagged',
        ['department_chair'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });
});
