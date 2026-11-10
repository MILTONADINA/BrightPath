import { ForbiddenException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { listCoursesPage } from './courses-page.helper';

/**
 * US-52.1 / FR-001 / FR-002 behaviour: a list and its total must be computed
 * over the rows the caller may see, and the page figure must be labelled as a
 * page figure. The fake store below evaluates the Prisma `where` clauses the
 * helper sends (tenant, program-course link with school scope, search,
 * skip/take), so inaccessible rows are excluded by the query itself rather
 * than by a post-fetch filter in the test.
 */

type ProgramCourseRow = {
  tenant_id: string;
  program_id: string;
  programs: { id: string; organization_id: string; program_name: string };
};
type CourseRow = {
  id: string;
  tenant_id: string;
  course_code: string;
  course_name: string;
  program_courses: ProgramCourseRow[];
};

const program = (id: string, organizationId: string) => ({
  id,
  organization_id: organizationId,
  program_name: `P-${id}`,
});

const link = (programId: string, organizationId: string): ProgramCourseRow => ({
  tenant_id: 'tenant-1',
  program_id: programId,
  programs: program(programId, organizationId),
});

// Two sibling schools (org-1, org-2) in one tenant, plus a course in another
// tenant that must never appear.
const COURSES: CourseRow[] = [
  {
    id: 'c-A',
    tenant_id: 'tenant-1',
    course_code: 'A101',
    course_name: 'Alpha',
    program_courses: [link('p1', 'org-1')],
  },
  {
    id: 'c-B',
    tenant_id: 'tenant-1',
    course_code: 'B101',
    course_name: 'Bravo',
    program_courses: [link('p2', 'org-2')],
  },
  {
    id: 'c-C',
    tenant_id: 'tenant-1',
    course_code: 'C101',
    course_name: 'Charlie',
    program_courses: [link('p2', 'org-2'), link('p1', 'org-1')],
  },
  {
    id: 'c-D',
    tenant_id: 'tenant-1',
    course_code: 'D101',
    course_name: 'Delta',
    program_courses: [],
  },
  {
    id: 'c-E',
    tenant_id: 'tenant-1',
    course_code: 'E101',
    course_name: 'Echo',
    program_courses: [link('p2', 'org-2')],
  },
  {
    id: 'c-X',
    tenant_id: 'tenant-2',
    course_code: 'X101',
    course_name: 'Other tenant',
    program_courses: [link('p1', 'org-1')],
  },
];

type Where = Record<string, any>;

function matchProgramCourse(pc: ProgramCourseRow, cond: Where): boolean {
  if (cond.tenant_id !== undefined && pc.tenant_id !== cond.tenant_id)
    return false;
  if (cond.program_id !== undefined && pc.program_id !== cond.program_id)
    return false;
  const orgIn = cond.programs?.organization_id?.in;
  if (orgIn !== undefined && !orgIn.includes(pc.programs.organization_id))
    return false;
  return true;
}

function matchCourse(course: CourseRow, where: Where): boolean {
  if (where.tenant_id !== undefined && course.tenant_id !== where.tenant_id)
    return false;
  if (where.OR) {
    const needle = String(where.OR[0].course_code.contains).toLowerCase();
    const hit =
      course.course_code.toLowerCase().includes(needle) ||
      course.course_name.toLowerCase().includes(needle);
    if (!hit) return false;
  }
  if (where.program_courses?.some) {
    const linked = course.program_courses.some((pc) =>
      matchProgramCourse(pc, where.program_courses.some),
    );
    if (!linked) return false;
  }
  return true;
}

function buildFakePrisma(
  actorRoles: Array<{ role: string; organization_id: string | null }>,
): any {
  const courses = {
    findMany: jest.fn(async (args: any) => {
      const sorted = COURSES.filter((c) => matchCourse(c, args.where)).sort(
        (a, b) => a.course_code.localeCompare(b.course_code),
      );
      const page = sorted.slice(args.skip, args.skip + args.take);
      const include = args.include.program_courses;
      return page.map((c) => ({
        ...c,
        program_courses: c.program_courses.filter((pc) =>
          include.where ? matchProgramCourse(pc, include.where) : true,
        ),
      }));
    }),
    count: jest.fn(
      async (args: any) =>
        COURSES.filter((c) => matchCourse(c, args.where)).length,
    ),
  };
  const fake: any = {
    courses,
    $queryRaw: jest.fn(async () => [
      { now: new Date('2026-11-10T07:00:00.000Z') },
    ]),
    $transaction: jest.fn(async (fn: any, options: any) => {
      fake.transactionOptions.push(options);
      return fn(fake);
    }),
    transactionOptions: [] as any[],
    profiles: { findUnique: jest.fn(async () => ({ tenant_id: 'tenant-1' })) },
    user_roles: { findMany: jest.fn(async () => actorRoles) },
    programs: {
      findFirst: jest.fn(async ({ where }: any) =>
        where.id === 'p-other'
          ? program('p-other', 'org-9')
          : program(where.id, 'org-1'),
      ),
    },
  };
  return fake;
}

describe('US-52.1 counts and totals are scoped and honestly labelled', () => {
  it('excludes inaccessible rows from items, total and page_count (mixed-authority cohort)', async () => {
    const prisma = buildFakePrisma([
      { role: 'teacher', organization_id: 'org-1' },
    ]);

    const result = await listCoursesPage(prisma, 'user-1', {});

    expect(result.data.map((c) => c.id)).toEqual(['c-A', 'c-C']);
    expect(result.meta).toMatchObject({
      total: 2,
      cohort_total: 2,
      page_count: 2,
      completeness: 'SNAPSHOT',
      hasMore: false,
    });
    expect(typeof result.meta.as_of).toBe('string');
    expect(Number.isNaN(Date.parse(result.meta.as_of))).toBe(false);
  });

  it('pages over the visible rows only, so page boundaries never reveal hidden rows', async () => {
    const prisma = buildFakePrisma([
      { role: 'teacher', organization_id: 'org-1' },
    ]);

    const first = await listCoursesPage(prisma, 'user-1', {
      page: 1,
      limit: 1,
    });
    const second = await listCoursesPage(prisma, 'user-1', {
      page: 2,
      limit: 1,
    });

    expect(first.data.map((c) => c.id)).toEqual(['c-A']);
    expect(second.data.map((c) => c.id)).toEqual(['c-C']);
    expect(first.meta).toMatchObject({
      total: 2,
      page_count: 1,
      hasMore: true,
    });
    expect(second.meta).toMatchObject({
      total: 2,
      page_count: 1,
      hasMore: false,
    });
  });

  it('a school-scoped search counts only matching visible rows', async () => {
    const prisma = buildFakePrisma([
      { role: 'teacher', organization_id: 'org-1' },
    ]);

    // 'e101' matches c-E, which is only in org-2: it must not be counted.
    const result = await listCoursesPage(prisma, 'user-1', { search: 'e101' });

    expect(result.data).toEqual([]);
    expect(result.meta).toMatchObject({ total: 0, page_count: 0 });
  });

  it('a tenant-wide actor still sees every tenant course, including unlinked ones', async () => {
    const prisma = buildFakePrisma([{ role: 'admin', organization_id: null }]);

    const result = await listCoursesPage(prisma, 'user-1', {});

    expect(result.data.map((c) => c.id)).toEqual([
      'c-A',
      'c-B',
      'c-C',
      'c-D',
      'c-E',
    ]);
    expect(result.meta).toMatchObject({ total: 5, page_count: 5 });
  });

  it('denies a programId filter for a program in a school the caller does not cover', async () => {
    const prisma = buildFakePrisma([
      { role: 'teacher', organization_id: 'org-1' },
    ]);

    await expect(
      listCoursesPage(prisma, 'user-1', { programId: 'p-other' }),
    ).rejects.toThrow(ForbiddenException);
  });

  it('FR-002 reads rows and cohort_total in one REPEATABLE READ transaction and stamps the database snapshot time', async () => {
    const prisma = buildFakePrisma([
      { role: 'teacher', organization_id: 'org-1' },
    ]);

    const result = await listCoursesPage(prisma, 'user-1', {});

    expect(prisma.transactionOptions).toEqual([
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    ]);
    expect(result.meta.as_of).toBe('2026-11-10T07:00:00.000Z');
    expect(result.meta.cohort_total).toBe(result.meta.total);
  });

  it('FR-002 scope_digest identifies the exact scope and filters a total was computed over', async () => {
    const teacher = buildFakePrisma([
      { role: 'teacher', organization_id: 'org-1' },
    ]);
    const admin = buildFakePrisma([{ role: 'admin', organization_id: null }]);

    const a = await listCoursesPage(teacher, 'user-1', {});
    const b = await listCoursesPage(teacher, 'user-1', {});
    const c = await listCoursesPage(admin, 'user-1', {});
    const d = await listCoursesPage(teacher, 'user-1', { search: 'A101' });

    expect(a.meta.scope_digest).toMatch(/^[a-f0-9]{64}$/);
    expect(a.meta.scope_digest).toBe(b.meta.scope_digest);
    expect(a.meta.scope_digest).not.toBe(c.meta.scope_digest);
    expect(a.meta.scope_digest).not.toBe(d.meta.scope_digest);
  });
});
