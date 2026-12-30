import { AcademicYearsService } from './academic-years.service';
import { SubjectOptionGroupsService } from './subject-option-groups.service';
import { listProgramsPage } from './programs-list-page.helper';
import { listStudentCourseEnrollmentsPage } from './student-course-enrollments-page.helper';

// academic-12/13/14/15: a list over more rows than one page must say so
// (meta.hasMore + nextCursor) rather than silently truncating at the cap.
// The fake honours `take`, so a query that asks for only `limit` rows is seen
// as having no further page.
function pagedModel(rows: Array<{ id: string }>) {
  return {
    findMany: jest.fn(async (args: { take: number }) =>
      rows.slice(0, args.take),
    ),
    count: jest.fn(async () => rows.length),
  };
}

function rowsOf(n: number): Array<{ id: string }> {
  return Array.from({ length: n }, (_, i) => ({ id: `row-${i}` }));
}

describe('academic list completeness signal (academic-12..15)', () => {
  it('academic-12: academic years over one page report hasMore with a cursor', async () => {
    const years = pagedModel(rowsOf(101));
    const prisma = {
      profiles: { findUnique: async () => ({ tenant_id: 'tenant-1' }) },
      academic_years: years,
    };
    const service = new AcademicYearsService(prisma);

    const page = await service.findAll('user-1');

    expect(page.data).toHaveLength(100);
    expect(page.meta.hasMore).toBe(true);
    expect(page.meta.nextCursor).toEqual(expect.any(String));
  });

  it('academic-12: exactly one page of years reports no further page (positive control)', async () => {
    const prisma = {
      profiles: { findUnique: async () => ({ tenant_id: 'tenant-1' }) },
      academic_years: pagedModel(rowsOf(100)),
    };
    const page = await new AcademicYearsService(prisma).findAll('user-1');
    expect(page.data).toHaveLength(100);
    expect(page.meta.hasMore).toBe(false);
  });

  it('academic-13: programs over one page report hasMore with a cursor', async () => {
    const page = await listProgramsPage(
      { programs: pagedModel(rowsOf(101)) },
      { tenant_id: 'tenant-1' },
      {},
    );
    expect(page.data).toHaveLength(100);
    expect(page.meta.hasMore).toBe(true);
    expect(page.meta.nextCursor).toEqual(expect.any(String));
  });

  it('academic-14: option groups over one page report hasMore with a cursor', async () => {
    const prisma = {
      profiles: { findUnique: async () => ({ tenant_id: 'tenant-1' }) },
      subject_option_groups: pagedModel(rowsOf(101)),
    };
    const page = await new SubjectOptionGroupsService(prisma).list('user-1');
    expect(page.data).toHaveLength(100);
    expect(page.meta.hasMore).toBe(true);
    expect(page.meta.nextCursor).toEqual(expect.any(String));
  });

  it('academic-15: course enrollments over one page report hasMore with a cursor', async () => {
    const page = await listStudentCourseEnrollmentsPage(
      { student_course_enrollments: pagedModel(rowsOf(101)) },
      'tenant-1',
      'student-1',
      {},
    );
    expect(page.data).toHaveLength(100);
    expect(page.meta.hasMore).toBe(true);
    expect(page.meta.nextCursor).toEqual(expect.any(String));
  });
});
