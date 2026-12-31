import { serviceDriver } from './lms-quiz-acceptance.spec-helper';
import { ac0645, ac0646 } from './lms-quiz-acceptance-scenarios.spec-helper';
import {
  BadRequestException,
  ForbiddenException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  assertAssessmentReadable,
  findReadableAssessments,
  findReadableGrades,
  getReadableStatistics,
} from './assessment-read.helper';
import { staffedAt } from '../teacher/teaching-assignee.spec-helper';

/**
 * Read-scope contract for assessments. Prisma runs as service_role and BYPASSES
 * RLS, so the explicit `tenant_id` these helpers put in every WHERE is the ONLY
 * isolation on this path — every test below asserts it survives, and that an
 * unauthorized caller collapses to a deny-all predicate rather than to a
 * tenant-wide read.
 *
 * Mocking style mirrors assessment-read.w011.spec.ts in this directory.
 */
const assessmentRow = (id: string) => ({
  id,
  class_section_id: 'class-science',
  subject_id: 'subject-science',
  created_at: new Date('2026-01-02T00:00:00Z'),
  due_date: new Date('2026-08-01T00:00:00Z'),
});

function prismaMock() {
  return staffedAt(
    {
      assessments: {
        findFirst: jest.fn(),
        findMany: jest.fn(),
        count: jest.fn(),
      },
      user_roles: {
        findMany: jest.fn().mockResolvedValue([
          { role: 'admin', organization_id: null },
          { role: 'teacher', organization_id: null },
          { role: 'class_teacher', organization_id: null },
          { role: 'hod', organization_id: null },
          { role: 'hod_tvet', organization_id: null },
          { role: 'exam_officer', organization_id: null },
        ]),
      },
      classes: {
        findFirst: jest.fn().mockResolvedValue({
          organization_id: 'school-a',
        }),
      },
      grades: { findMany: jest.fn(), count: jest.fn() },
      class_subjects: { findMany: jest.fn(), findFirst: jest.fn() },
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
      },
      hod_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff: { findFirst: jest.fn().mockResolvedValue(null) },
      subjects: { findFirst: jest.fn().mockResolvedValue(null) },
      departments: { findMany: jest.fn().mockResolvedValue([]) },
      trade_departments: { findMany: jest.fn().mockResolvedValue([]) },
      staff_subject_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      staff_departments: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn(),
    },
    'school-a',
    'school-b',
  ) as any;
}

const ADMIN = { userId: 'admin-1', roles: ['admin'] };

describe('assessment-read.helper — bounded limit', () => {
  it.each<[string, number]>([
    ['zero', 0],
    ['above the 100 cap', 101],
    ['a fractional page size', 1.5],
  ])('rejects %s before running any query', async (_label, limit) => {
    const prisma = prismaMock();

    await expect(
      findReadableAssessments(prisma, 'tenant-1', { limit }, ADMIN),
    ).rejects.toThrow(
      new BadRequestException('limit must be an integer from 1 to 100'),
    );
    // The guard runs before scope resolution, so an abusive page size never
    // reaches the database at all.
    expect(prisma.assessments.count).not.toHaveBeenCalled();
    expect(prisma.assessments.findMany).not.toHaveBeenCalled();
  });

  it('rejects an out-of-range grade page size without reading any grade row', async () => {
    const prisma = prismaMock();
    prisma.assessments.findFirst.mockResolvedValue(assessmentRow('a1'));

    await expect(
      findReadableGrades(prisma, 'a1', 'tenant-1', ADMIN, 500),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(prisma.grades.count).not.toHaveBeenCalled();
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('defaults to a 100-row page when no limit is supplied', async () => {
    const prisma = prismaMock();
    prisma.assessments.count.mockResolvedValue(2);
    prisma.assessments.findMany.mockResolvedValue([
      assessmentRow('a1'),
      assessmentRow('a2'),
    ]);

    const page = await findReadableAssessments(prisma, 'tenant-1', {}, ADMIN);

    expect(page.meta).toMatchObject({
      total: 2,
      limit: 100,
      hasMore: false,
      nextCursor: null,
    });
    // take is limit + 1 so the helper can detect a further page.
    expect(prisma.assessments.findMany.mock.calls[0][0].take).toBe(101);
  });
});

describe('assessment-read.helper — caller identity', () => {
  it('refuses a list request with no caller identity and issues no query', async () => {
    const prisma = prismaMock();

    await expect(
      findReadableAssessments(prisma, 'tenant-1', {}, { userId: '' }),
    ).rejects.toThrow(new ForbiddenException('Missing caller identity'));
    expect(prisma.assessments.count).not.toHaveBeenCalled();
    expect(prisma.assessments.findMany).not.toHaveBeenCalled();
  });

  it('refuses a single-assessment read with no caller identity before evaluating ownership', async () => {
    const prisma = prismaMock();
    prisma.assessments.findFirst.mockResolvedValue(assessmentRow('a1'));

    await expect(
      assertAssessmentReadable(prisma, 'a1', 'tenant-1', { userId: '' }),
    ).rejects.toThrow(new ForbiddenException('Missing caller identity'));
    // The ownership check never runs, so an identity-less request cannot be
    // accidentally authorized by a teaching assignment lookup.
    expect(prisma.class_subjects.findFirst).not.toHaveBeenCalled();
  });

  it('scopes the existence check to the caller tenant', async () => {
    const prisma = prismaMock();
    prisma.assessments.findFirst.mockResolvedValue(assessmentRow('a1'));

    await assertAssessmentReadable(prisma, 'a1', 'tenant-1', ADMIN);

    expect(prisma.assessments.findFirst).toHaveBeenCalledWith({
      where: { id: 'a1', tenant_id: 'tenant-1' },
      select: { id: true, class_section_id: true, subject_id: true },
    });
  });
});

describe('assessment-read.helper — same-row school capability', () => {
  it('does not let ADMIN@A turn TEACHER@B into full-school privileged access', async () => {
    const prisma = prismaMock();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'teacher', organization_id: 'school-b' },
    ]);
    prisma.class_subjects.findMany.mockResolvedValue([
      {
        class_section_id: 'section-taught-b',
        subject_id: 'subject-taught-b',
        class_sections: {
          classes: { organization_id: 'school-a' },
          id: 'section-taught-b',
          class_id: 'class-taught-b',
        },
      },
    ]);
    prisma.assessments.count.mockResolvedValue(0);
    prisma.assessments.findMany.mockResolvedValue([]);

    await findReadableAssessments(
      prisma,
      'tenant-1',
      {},
      {
        userId: 'multi-role-user',
        roles: ['admin', 'teacher'],
      },
    );

    expect(prisma.assessments.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-1',
      OR: [
        {
          AND: [
            {
              classes: {
                is: { organization_id: { in: ['school-a'] } },
              },
            },
          ],
        },
        {
          AND: [
            {
              classes: {
                is: { organization_id: { in: ['school-b'] } },
              },
            },
          ],
          class_section_id: 'class-taught-b',
          subject_id: 'subject-taught-b',
        },
      ],
    });
  });
});

describe('assessment-read.helper — tenant-wide roles', () => {
  it.each(['admin', 'exam_officer'])(
    'gives %s the whole tenant and nothing beyond it',
    async (role) => {
      const prisma = prismaMock();
      prisma.assessments.count.mockResolvedValue(1);
      prisma.assessments.findMany.mockResolvedValue([assessmentRow('a1')]);

      await findReadableAssessments(
        prisma,
        'tenant-1',
        { limit: 10 },
        { userId: 'staff-1', roles: [role] },
      );

      const where = prisma.assessments.findMany.mock.calls[0][0].where;
      // Exactly the tenant predicate — no OR narrowing, and critically no
      // missing tenant_id (which would read every tenant's assessments).
      expect(where).toEqual({ tenant_id: 'tenant-1' });
      expect(prisma.assessments.count).toHaveBeenCalledWith({ where });
    },
  );

  it('keeps an admin grant paired with its own school role row', async () => {
    const prisma = prismaMock();
    prisma.user_roles.findMany.mockResolvedValue([
      { role: 'admin', organization_id: 'school-a' },
      { role: 'student', organization_id: 'school-b' },
    ]);
    prisma.assessments.count.mockResolvedValue(0);
    prisma.assessments.findMany.mockResolvedValue([]);

    await findReadableAssessments(prisma, 'tenant-1', {}, ADMIN);

    expect(prisma.assessments.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-1',
      OR: [
        {
          AND: [
            {
              classes: {
                is: { organization_id: { in: ['school-a'] } },
              },
            },
          ],
        },
      ],
    });
  });

  it('layers every optional filter on top of the tenant predicate', async () => {
    const prisma = prismaMock();
    prisma.assessments.count.mockResolvedValue(0);
    prisma.assessments.findMany.mockResolvedValue([]);

    await findReadableAssessments(
      prisma,
      'tenant-1',
      {
        classId: 'class-9',
        termId: 'term-2',
        subjectId: 'subject-maths',
        status: 'published',
        type: 'exam',
        limit: 25,
      },
      ADMIN,
    );

    expect(prisma.assessments.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: 'tenant-1',
      class_section_id: 'class-9',
      term_id: 'term-2',
      subject_id: 'subject-maths',
      status: 'published',
      type: 'exam',
    });
  });

  it('returns a genuine empty page without inventing rows', async () => {
    const prisma = prismaMock();
    prisma.assessments.count.mockResolvedValue(0);
    prisma.assessments.findMany.mockResolvedValue([]);

    const page = await findReadableAssessments(
      prisma,
      'tenant-1',
      { limit: 5 },
      ADMIN,
    );

    expect(page).toEqual({
      pagination: 'LIVE_KEYSET',
      success: true,
      data: [],
      meta: { total: 0, limit: 5, hasMore: false, nextCursor: null },
    });
  });
});

describe('assessment-read.helper — unprivileged callers fail closed', () => {
  it('collapses a caller with no roles at all to a deny-all predicate', async () => {
    const prisma = prismaMock();
    prisma.assessments.count.mockResolvedValue(0);
    prisma.assessments.findMany.mockResolvedValue([]);

    const page = await findReadableAssessments(
      prisma,
      'tenant-1',
      { limit: 10 },
      { userId: 'random-user' },
    );

    const where = prisma.assessments.findMany.mock.calls[0][0].where;
    // An impossible id set, NOT an absent OR — dropping the predicate would
    // hand the whole tenant to a caller with no assignment of any kind.
    expect(where).toEqual({
      tenant_id: 'tenant-1',
      OR: [{ id: { in: [] } }],
    });
    expect(page.data).toEqual([]);
    // No teaching-assignment lookup is attempted for a role-less caller.
    expect(prisma.class_subjects.findMany).not.toHaveBeenCalled();
  });
});

describe('assessment-read.helper — HOD department binding', () => {
  /** subject -> department wiring used by hod-department-guard. */
  function wireSubjectDepartments(
    prisma: any,
    subjectToStaff: Record<string, string>,
    staffToDept: Record<string, string>,
  ) {
    prisma.subjects.findFirst.mockImplementation((args: any) => {
      const staffId = subjectToStaff[args.where.id as string];
      const departmentId = staffId ? staffToDept[staffId] : undefined;
      return Promise.resolve(
        departmentId ? { department_id: departmentId } : null,
      );
    });
    prisma.staff_subject_assignments.findMany.mockImplementation(
      (args: any) => {
        const staffId = subjectToStaff[args.where.subject_id as string];
        return Promise.resolve(staffId ? [{ staff_id: staffId }] : []);
      },
    );
    prisma.staff_departments.findMany.mockImplementation((args: any) => {
      const ids: string[] = args.where.staff_id.in;
      return Promise.resolve(
        ids
          .map((id) => staffToDept[id])
          .filter(Boolean)
          .map((department_id) => ({ department_id })),
      );
    });
  }

  it('narrows a HOD to the subjects of the department they actually head', async () => {
    const prisma = prismaMock();
    prisma.assessments.findMany
      // Pass 1: the distinct subject inventory used to build the predicate.
      .mockResolvedValueOnce([
        { subject_id: 'subject-science' },
        { subject_id: 'subject-history' },
      ])
      // Pass 2: the actual page.
      .mockResolvedValueOnce([assessmentRow('a1')]);
    prisma.assessments.count.mockResolvedValue(1);
    prisma.hod_assignments.findMany.mockResolvedValue([
      { department_id: 'dept-science' },
    ]);
    wireSubjectDepartments(
      prisma,
      {
        'subject-science': 'staff-science',
        'subject-history': 'staff-history',
      },
      { 'staff-science': 'dept-science', 'staff-history': 'dept-history' },
    );

    await findReadableAssessments(
      prisma,
      'tenant-1',
      { limit: 10 },
      { userId: 'science-hod', roles: ['hod'] },
    );

    // The subject inventory itself must be tenant-scoped.
    expect(prisma.assessments.findMany.mock.calls[0][0]).toMatchObject({
      where: { tenant_id: 'tenant-1' },
      distinct: ['subject_id'],
    });
    // History is outside the headship, so it never enters the predicate.
    expect(prisma.assessments.findMany.mock.calls[1][0].where).toEqual({
      tenant_id: 'tenant-1',
      OR: [{ subject_id: 'subject-science' }],
    });
  });

  it('denies a HOD with no active headship instead of widening to the tenant', async () => {
    const prisma = prismaMock();
    prisma.assessments.findMany
      .mockResolvedValueOnce([{ subject_id: 'subject-science' }])
      .mockResolvedValueOnce([]);
    prisma.assessments.count.mockResolvedValue(0);
    // No hod_assignments, no headed departments, no trade departments.

    const page = await findReadableAssessments(
      prisma,
      'tenant-1',
      { limit: 10 },
      { userId: 'ghost-hod', roles: ['hod_tvet'] },
    );

    expect(prisma.assessments.findMany.mock.calls[1][0].where).toEqual({
      tenant_id: 'tenant-1',
      OR: [{ id: { in: [] } }],
    });
    expect(page.data).toEqual([]);
  });

  it('propagates a non-authorization failure rather than reporting an empty list', async () => {
    const prisma = prismaMock();
    prisma.assessments.findMany.mockResolvedValueOnce([
      { subject_id: 'subject-science' },
    ]);
    // A transient database fault while resolving headship is NOT a "you may
    // read nothing" answer; swallowing it would render an empty assessment
    // list that is indistinguishable from a genuinely empty term.
    prisma.hod_assignments.findMany.mockRejectedValue(
      new Error('headship lookup unavailable'),
    );

    await expect(
      findReadableAssessments(
        prisma,
        'tenant-1',
        { limit: 10 },
        { userId: 'science-hod', roles: ['hod'] },
      ),
    ).rejects.toThrow('headship lookup unavailable');
    expect(prisma.assessments.count).not.toHaveBeenCalled();
  });
});

describe('assessment-read.helper — grade roster scoping', () => {
  it('scopes the grade roster to the tenant, the assessment and live rows', async () => {
    const prisma = prismaMock();
    prisma.assessments.findFirst.mockResolvedValue(assessmentRow('a1'));
    prisma.grades.count.mockResolvedValue(1);
    prisma.grades.findMany.mockResolvedValue([
      { id: 'grade-1', created_at: new Date('2026-01-01T00:00:00Z') },
    ]);

    const page = await findReadableGrades(prisma, 'a1', 'tenant-1', ADMIN, 10);

    expect(prisma.grades.findMany.mock.calls[0][0].where).toEqual({
      deleted_at: null,
      assessment_id: 'a1',
      tenant_id: 'tenant-1',
    });
    expect(page.meta).toMatchObject({ total: 1, hasMore: false });
  });
});

describe('assessment-read.helper — statistics', () => {
  it('coerces NULL aggregates to zeroes instead of NaN', async () => {
    const prisma = prismaMock();
    prisma.assessments.findFirst.mockResolvedValue(assessmentRow('a1'));
    // Postgres returns NULL for AVG/MAX/MIN when no row satisfies the filter
    // even though COUNT(*) is non-zero (e.g. every mark is NULL). NaN here
    // serialises to null and blanks the portal statistics card.
    prisma.$queryRaw.mockResolvedValue([
      {
        count: 4n,
        average: null,
        highest: null,
        lowest: null,
        passed: null,
        passing_marks: 50,
      },
    ]);

    const stats = await getReadableStatistics(prisma, 'a1', 'tenant-1', ADMIN);

    expect(stats).toEqual({
      count: 4,
      passed: 0,
      failed: 4,
      average: 0,
      passRate: 0,
      failRate: 100,
      highest: 0,
      lowest: 0,
      passThreshold: 50,
      passThresholdConfigured: true,
    });
  });

  it('rounds the average to two decimals and keeps pass/fail complementary', async () => {
    const prisma = prismaMock();
    prisma.$queryRaw.mockResolvedValue([
      {
        count: 3n,
        average: 72.4567,
        highest: 91,
        lowest: 40,
        passed: 2n,
        passing_marks: 50,
      },
    ]);

    // No caller: internal use that has already authorized the read.
    const stats = await getReadableStatistics(prisma, 'a1', 'tenant-1');

    expect(prisma.assessments.findFirst).not.toHaveBeenCalled();
    expect(stats.average).toBe(72.46);
    expect(stats.passRate).toBe(67);
    expect(stats.failRate).toBe(33);
    expect((stats.passRate ?? NaN) + (stats.failRate ?? NaN)).toBe(100);
  });
});

describe('teaching-role read scope — the ONLY tenant isolation on this path', () => {
  // Prisma runs as service_role and bypasses RLS, so the explicit tenant_id in
  // this lookup is the whole isolation. Before this test, deleting
  // `tenant_id: tenantId` from assessment-read.helper.ts:68 left the entire
  // suite green — a teacher's read scope would have been assembled from OTHER
  // tenants' teaching assignments.
  it('scopes the teaching-assignment lookup to the caller tenant AND caller', async () => {
    const prisma = prismaMock();
    prisma.class_subjects.findMany.mockResolvedValue([
      {
        subject_id: 'subject-science',
        class_sections: {
          classes: { organization_id: 'school-a' },
          class_id: 'class-science',
        },
      },
    ]);
    prisma.assessments.count.mockResolvedValue(0);
    prisma.assessments.findMany.mockResolvedValue([]);

    await findReadableAssessments(
      prisma as never,
      'tenant-alpha',
      {},
      { userId: 'teacher-1', roles: ['teacher'] },
    );

    expect(prisma.class_subjects.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        // The shared effective-relationship lookup (INV-AUTHZ-021, FR-002) also
        // carries the caller's school predicate and the effective_to window; the
        // tenant and teacher keys stay exact.
        where: {
          tenant_id: 'tenant-alpha',
          teacher_id: 'teacher-1',
          class_sections: expect.anything(),
          OR: [
            { effective_to: null },
            { effective_to: { gte: expect.any(Date) } },
          ],
        },
      }),
    );
  });

  it('never widens to a tenant-only predicate for a teaching caller', async () => {
    // A teacher must be narrowed to their own assignments; collapsing to
    // { tenant_id } would expose every class in the school.
    const prisma = prismaMock();
    prisma.class_subjects.findMany.mockResolvedValue([
      {
        subject_id: 'subject-science',
        class_sections: {
          classes: { organization_id: 'school-a' },
          class_id: 'class-science',
        },
      },
    ]);
    prisma.assessments.count.mockResolvedValue(0);
    prisma.assessments.findMany.mockResolvedValue([]);

    await findReadableAssessments(
      prisma as never,
      'tenant-alpha',
      {},
      { userId: 'teacher-1', roles: ['teacher'] },
    );

    const where = prisma.assessments.findMany.mock.calls[0][0].where;
    expect(where.tenant_id).toBe('tenant-alpha');
    expect(Object.keys(where).length).toBeGreaterThan(1);
  });
});

describe('assessment statistics exact counts', () => {
  it.each([
    ['zero', 0, 0, 0, 0, 0],
    ['all-pass', 7, 7, 0, 100, 0],
    ['mixed', 203, 101, 102, 50, 50],
    ['all-fail', 7, 0, 7, 0, 100],
  ] as const)(
    'returns exact passed/failed integers for %s without reversing rounded rates',
    async (_label, count, passed, failed, passRate, failRate) => {
      const prisma = prismaMock();
      prisma.$queryRaw.mockResolvedValue([
        {
          count: BigInt(count),
          passed: BigInt(passed),
          passing_marks: 50,
          average: 50,
          highest: 100,
          lowest: 0,
        },
      ]);
      const result = await getReadableStatistics(prisma, 'a1', 'tenant-1');
      expect(result).toMatchObject({
        count,
        passed,
        failed,
        passRate,
        failRate,
      });
      expect((result.passed ?? NaN) + (result.failed ?? NaN)).toBe(count);
      expect(Number.isInteger(result.passed ?? NaN)).toBe(true);
      expect(Number.isInteger(result.failed ?? NaN)).toBe(true);
    },
  );
});

describe('assessment statistics safe integer projection', () => {
  it.each(['count', 'passed'] as const)(
    'rejects unsafe %s instead of rounding it',
    async (field) => {
      const prisma = prismaMock();
      prisma.$queryRaw.mockResolvedValue([
        {
          count: 7n,
          passed: 3n,
          passing_marks: 50,
          average: 50,
          highest: 100,
          lowest: 0,
          [field]: BigInt(Number.MAX_SAFE_INTEGER) + 1n,
        },
      ]);
      await expect(
        getReadableStatistics(prisma, 'a1', 'tenant-1'),
      ).rejects.toThrow('safe response range');
    },
  );
});

describe('assessment-read.helper — soft-delete schema not applied', () => {
  it('fails the assessments list closed with a 503 naming the migration', async () => {
    const prisma = prismaMock();
    prisma.assessments.count.mockResolvedValue(1);
    prisma.assessments.findMany.mockRejectedValue(
      Object.assign(new Error('column "deleted_at" does not exist'), {
        code: 'P2022',
      }),
    );

    const result = findReadableAssessments(prisma, 'tenant-1', {}, ADMIN);

    await expect(result).rejects.toBeInstanceOf(ServiceUnavailableException);
    await expect(result).rejects.toThrow(
      '20261018020000_assessment_soft_delete.sql',
    );
  });

  it('does not launder an unrelated database fault into a 503', async () => {
    const prisma = prismaMock();
    prisma.assessments.count.mockRejectedValue(new Error('connection reset'));
    prisma.assessments.findMany.mockResolvedValue([]);

    await expect(
      findReadableAssessments(prisma, 'tenant-1', {}, ADMIN),
    ).rejects.toThrow('connection reset');
  });
});

/**
 * BPB-LMS-QUIZ-MODEL D3 server primitives (features/feature-71-lms-quiz-model.md, Test
 * Coverage Map): each case drives the real lms-quiz services on mocked Prisma
 * and asserts every sentence of its Gherkin scenario.
 */
describe('BPB-LMS-QUIZ-MODEL D3 server primitives', () => {
  it('BP-BLUEPRINT-0645-AC-001: Inspect every learner API, source map, cache and offline package with answer-key canaries', () =>
    ac0645(serviceDriver));
  it('BP-BLUEPRINT-0646-AC-001: Submit a quiz while explanations are unpublished', () =>
    ac0646(serviceDriver));
});
