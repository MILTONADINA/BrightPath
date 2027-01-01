import { ForbiddenException } from '@nestjs/common';
import { chairCourses } from './university-chair-dashboard.helper';
import { deanDepartments, deanStats } from './university-dean-dashboard.helper';
import { resolveUniversityLeaderScope } from './university-leader-scope.helper';

function pageById<Row extends { id: string }>(
  rows: Row[],
  args: {
    cursor?: { id: string };
    skip?: number;
    where: { id?: { gt?: string } };
    take: number;
  },
): Row[] {
  if (args.cursor) {
    const start = rows.findIndex((row) => row.id === args.cursor!.id);
    return rows.slice(
      start + (args.skip ?? 0),
      start + (args.skip ?? 0) + args.take,
    );
  }
  const after = args.where.id?.gt;
  const start = after ? rows.findIndex((row) => row.id === after) + 1 : 0;
  return rows.slice(start, start + args.take);
}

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
      select: { id: true, created_at: true },
      orderBy: { id: 'asc' },
      take: 101,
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
        retired_at: null,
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
      take: 1,
    });
  });

  it('INV-TRUTH-004: labels every faculty in a scope larger than 100', async () => {
    const faculties = Array.from({ length: 101 }, (_, index) => ({
      id: `faculty-${String(index).padStart(3, '0')}`,
      faculty_name: `Faculty ${index}`,
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    }));
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-dean-tagged' });
    prisma.faculties.findMany.mockImplementation((args: any) => {
      if ('created_at' in args.select) {
        return Promise.resolve(pageById(faculties, args));
      }
      return Promise.resolve(faculties.slice(0, args.take));
    });
    prisma.academic_departments.findMany.mockResolvedValue([
      { id: 'department-own-tagged', name: 'Own department' },
    ]);
    prisma.academic_departments.count.mockResolvedValue(1);
    prisma.staff.count.mockResolvedValue(0);
    prisma.students.count.mockResolvedValue(0);
    prisma.university_courses.count.mockResolvedValue(0);
    prisma.academic_programs.count.mockResolvedValue(0);

    const stats = await deanStats(prisma, 'tenant-tagged', 'dean-user-tagged', [
      'dean',
    ]);

    expect(stats.scopeLabel).toContain('Faculty 100');
    expect(prisma.faculties.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 101 }),
    );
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

  it('INV-TRUTH-004: labels every department in a scope larger than 100', async () => {
    const departments = Array.from({ length: 101 }, (_, index) => ({
      id: `department-${String(index).padStart(3, '0')}`,
      name: `Department ${index}`,
      created_at: new Date('2026-01-01T00:00:00.000Z'),
    }));
    prisma.academic_departments.findMany.mockImplementation((args: any) => {
      if ('created_at' in args.select) {
        return Promise.resolve(pageById(departments, args));
      }
      return Promise.resolve(departments.slice(0, args.take));
    });
    prisma.academic_departments.count.mockResolvedValue(101);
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

    expect(stats.scopeLabel).toContain('Department 100');
    expect(prisma.academic_departments.findMany).toHaveBeenLastCalledWith(
      expect.objectContaining({ take: 101 }),
    );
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
          retired_at: null,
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
      select: { id: true, created_at: true },
      orderBy: { id: 'asc' },
      take: 101,
    });
  });

  it('scopes an associate dean through faculty and deputy-chair assignments', async () => {
    prisma.staff.findFirst.mockResolvedValue({ id: 'associate-staff-tagged' });
    prisma.faculties.findMany.mockResolvedValue([
      {
        id: 'associate-faculty-tagged',
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);
    prisma.academic_departments.findMany.mockResolvedValue([
      {
        id: 'associate-department-tagged',
        created_at: new Date('2026-01-01T00:00:00.000Z'),
      },
    ]);

    const scope = await resolveUniversityLeaderScope(
      prisma,
      'tenant-tagged',
      'associate-user-tagged',
      ['associate_dean'],
    );

    expect(scope).toEqual({
      tenantWide: false,
      facultyIds: ['associate-faculty-tagged'],
      departmentIds: ['associate-department-tagged'],
    });
    expect(prisma.academic_departments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-tagged',
          OR: [
            { faculty_id: { in: ['associate-faculty-tagged'] } },
            { deputy_chair_id: 'associate-user-tagged' },
          ],
        }),
      }),
    );
  });

  it('rejects an associate dean with no faculty or department assignment', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);
    prisma.academic_departments.findMany.mockResolvedValue([]);

    await expect(
      resolveUniversityLeaderScope(
        prisma,
        'tenant-tagged',
        'unassigned-associate-tagged',
        ['associate_dean'],
      ),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('INV-TRUTH-004: includes a faculty beyond the former 100-row cap', async () => {
    const faculties = Array.from({ length: 101 }, (_, index) => ({
      id: `faculty-${String(index).padStart(3, '0')}`,
    }));
    prisma.staff.findFirst.mockResolvedValue({ id: 'staff-dean-tagged' });
    prisma.faculties.findMany.mockImplementation((args: any) =>
      Promise.resolve(pageById(faculties, args)),
    );
    prisma.academic_departments.findMany.mockImplementation((args: any) => {
      const facultyIds = args.where.OR?.[0]?.faculty_id?.in ?? [];
      return Promise.resolve(
        facultyIds.includes('faculty-100') ? [{ id: 'department-late' }] : [],
      );
    });

    const scope = await resolveUniversityLeaderScope(
      prisma,
      'tenant-tagged',
      'dean-user-tagged',
      ['dean'],
    );

    expect(scope.facultyIds).toHaveLength(101);
    expect(scope.departmentIds).toContain('department-late');
    expect(prisma.faculties.findMany).toHaveBeenCalledTimes(2);
  });

  it('INV-TRUTH-004: includes a led department beyond 100 rows', async () => {
    const departments = Array.from({ length: 101 }, (_, index) => ({
      id: `department-${String(index).padStart(3, '0')}`,
    }));
    prisma.academic_departments.findMany.mockImplementation((args: any) =>
      Promise.resolve(pageById(departments, args)),
    );

    const scope = await resolveUniversityLeaderScope(
      prisma,
      'tenant-tagged',
      'chair-user-tagged',
      ['department_chair'],
    );

    expect(scope.departmentIds).toHaveLength(101);
    expect(scope.departmentIds).toContain('department-100');
    expect(prisma.academic_departments.findMany).toHaveBeenCalledTimes(2);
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
