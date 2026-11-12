import { Test, TestingModule } from '@nestjs/testing';
import { Prisma } from '@prisma/client';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

// Test fixture only (never a runtime default): the tenant scale these GPA cases assume.
const TEST_SCALE_FIXTURE = [
  { letter: 'A+', points: 4 },
  { letter: 'A', points: 4 },
  { letter: 'A-', points: 3.7 },
  { letter: 'B+', points: 3.3 },
  { letter: 'B', points: 3 },
  { letter: 'B-', points: 2.7 },
  { letter: 'C+', points: 2.3 },
  { letter: 'C', points: 2 },
  { letter: 'C-', points: 1.7 },
  { letter: 'D+', points: 1.3 },
  { letter: 'D', points: 1 },
  { letter: 'D-', points: 0.7 },
  { letter: 'E', points: 0 },
  { letter: 'F', points: 0 },
];

describe('GradesAcademicStandingService', () => {
  let service: GradesAcademicStandingService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    students: { findMany: jest.Mock };
    student_program_enrollments: { findMany: jest.Mock };
    student_course_enrollments: { findMany: jest.Mock };
    grades: { findMany: jest.Mock; groupBy: jest.Mock; aggregate: jest.Mock };
    grading_systems: { findFirst: jest.Mock };
    user_roles: { findMany: jest.Mock };
    academic_standing_decisions: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: {
        findMany: jest.fn().mockResolvedValue([{ id: 'student-row-1' }]),
      },
      student_program_enrollments: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      grades: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
        aggregate: jest.fn().mockResolvedValue({ _avg: { percentage: 0 } }),
      },
      grading_systems: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ grade_ranges: TEST_SCALE_FIXTURE }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      // FR-023: standing comes from the latest decision; none recorded by default.
      academic_standing_decisions: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesAcademicStandingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradesAcademicStandingService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- gpaRecords / currentGpa -----------------------------------------
  it('myGpaRecords resolves the authenticated profile to its live student row', async () => {
    await service.myGpaRecords(U);

    expect(prisma.students.findMany).toHaveBeenCalledWith({
      where: { tenant_id: T, profile_id: U, deleted_at: null },
      select: { id: true },
      take: 2,
    });
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'student-row-1' },
      }),
    );
  });

  it('FR-023 reports no_decision standing when no decision is recorded, whatever the GPA', async () => {
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'spe1', cumulative_gpa: 3.9, total_credits_earned: 90 },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(res[0].academic_standing).toBe('no_decision');
  });

  it('FR-023 standing is the latest decision, never a band derived from the cached GPA', async () => {
    prisma.academic_standing_decisions.findFirst.mockResolvedValueOnce({
      standing_code: 'probation',
    });
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'spe1', cumulative_gpa: 3.9, total_credits_earned: 90 },
      { id: 'spe2', cumulative_gpa: 0.5, total_credits_earned: 10 },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(prisma.academic_standing_decisions.findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'stu-1' },
        orderBy: { decision_no: 'desc' },
      }),
    );
    expect(res.map((r) => r.academic_standing)).toEqual([
      'probation',
      'probation',
    ]);
  });

  it('gpaRecords returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.gpaRecords(U, 'stu-1')).toEqual([]);
  });

  it('gpaRecords maps program GPA rows and carries the recorded standing', async () => {
    prisma.academic_standing_decisions.findFirst.mockResolvedValueOnce({
      standing_code: 'good_standing',
    });
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'spe1', cumulative_gpa: 3.9, total_credits_earned: 90 },
      { id: 'spe2', cumulative_gpa: null, total_credits_earned: null },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'stu-1' },
      }),
    );
    expect(res[0]).toEqual({
      id: 'spe1',
      gpa_type: 'cumulative',
      gpa: 3.9,
      credits: 90,
      credits_earned: 90,
      academic_standing: 'good_standing',
    });
    expect(res[1]).toMatchObject({
      gpa: 0,
      credits: 0,
      academic_standing: 'good_standing',
    });
  });

  it('currentGpa scopes to active program enrollments', async () => {
    await service.currentGpa(U, 'stu-1');
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'stu-1', status: 'active' },
      }),
    );
  });

  it('FR-023 mid-range and low GPAs under one decision share that decision standing', async () => {
    prisma.academic_standing_decisions.findFirst.mockResolvedValueOnce({
      standing_code: 'reduced_load',
    });
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'a', cumulative_gpa: 3.6, total_credits_earned: 10 },
      { id: 'b', cumulative_gpa: 2.5, total_credits_earned: 10 },
      { id: 'c', cumulative_gpa: 1.5, total_credits_earned: 10 },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(res.map((r) => r.academic_standing)).toEqual([
      'reduced_load',
      'reduced_load',
      'reduced_load',
    ]);
  });

  it('gpaRecords returns every program enrollment beyond the old 1000-row cap', async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => ({
      id: `program-enrollment-${index}`,
      cumulative_gpa: 3,
      total_credits_earned: 10,
    }));
    prisma.student_program_enrollments.findMany.mockImplementation(
      ({
        cursor,
        skip = 0,
        take,
      }: {
        cursor?: { id: string };
        skip?: number;
        take: number;
      }) => {
        const cursorIndex = cursor
          ? rows.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(rows.slice(start, start + take));
      },
    );

    const result = await service.gpaRecords(U, 'stu-1');

    // INV-TRUTH-004 regression: "all" records must include the 1001st row.
    expect(result).toHaveLength(1001);
    expect(result[1000].id).toBe('program-enrollment-1000');
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledTimes(
      3,
    );
  });

  // ---- calculateGpa ----------------------------------------------------
  it('calculateGpa returns a zero result without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.calculateGpa(U, 'stu-1', {})).toEqual({
      student_id: 'stu-1',
      cumulative_gpa: 0,
      total_credits: 0,
      total_grade_points: 0,
    });
  });

  it('calculateGpa weights points by credits, skips ungradeable + zero-credit rows', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'A',
        credits_earned: 3,
        semester_id: 'sem-1',
        courses: { credit_hours: 3 },
      },
      {
        grade: 'B',
        credits_earned: null,
        semester_id: 'sem-2',
        courses: { credit_hours: 4 },
      },
      {
        grade: 'W',
        credits_earned: 2,
        semester_id: 'sem-1',
        courses: { credit_hours: 2 },
      },
      {
        grade: 'C',
        credits_earned: 0,
        semester_id: 'sem-1',
        courses: { credit_hours: 0 },
      },
    ]);
    const res = await service.calculateGpa(U, 'stu-1', { termId: 'sem-1' });
    // (4*3 + 3*4) / (3+4) = 24/7 = 3.43
    expect(res).toEqual({
      student_id: 'stu-1',
      cumulative_gpa: 3.43,
      total_credits: 7,
      total_grade_points: 24,
      term_gpa: 4, // only the A (sem-1, 3 credits) counts
    });
  });

  it('calculateGpa omits term_gpa when no termId is given', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'A',
        credits_earned: 2,
        semester_id: 's',
        courses: { credit_hours: 2 },
      },
    ]);
    const res = await service.calculateGpa(U, 'stu-1', {});
    expect(res).not.toHaveProperty('term_gpa');
    expect(res.cumulative_gpa).toBe(4);
  });

  it('calculateGpa rounds an exact Decimal midpoint half-up', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'A',
        credits_earned: new Prisma.Decimal('1.1'),
        semester_id: 'sem-1',
        courses: { credit_hours: 1 },
      },
      {
        grade: 'A-',
        credits_earned: new Prisma.Decimal('0.1'),
        semester_id: 'sem-1',
        courses: { credit_hours: 1 },
      },
    ]);

    const res = await service.calculateGpa(U, 'stu-1', { termId: 'sem-1' });

    // (4.0×1.1 + 3.7×0.1) / 1.2 = 3.975 exactly → half-up 3.98.
    expect(res).toMatchObject({
      cumulative_gpa: 3.98,
      term_gpa: 3.98,
      total_credits: 1.2,
      total_grade_points: 4.77,
    });
  });

  it('calculateGpa yields zeros when nothing is gradeable', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'W',
        credits_earned: 3,
        semester_id: 'x',
        courses: { credit_hours: 3 },
      },
    ]);
    const res = await service.calculateGpa(U, 'stu-1', { termId: 'x' });
    expect(res).toMatchObject({
      cumulative_gpa: 0,
      total_credits: 0,
      term_gpa: 0,
    });
  });

  it('calculateGpa includes course enrollments beyond the former 1000-row cap', async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => ({
      id: `enrollment-${index}`,
      grade: index === 1000 ? 'F' : 'A',
      credits_earned: index === 1000 ? 999 : 1,
      semester_id: 'sem-1',
      courses: { credit_hours: 1 },
    }));
    prisma.student_course_enrollments.findMany.mockImplementation(
      ({
        cursor,
        skip = 0,
        take,
      }: {
        cursor?: { id: string };
        skip?: number;
        take: number;
      }) => {
        const cursorIndex = cursor
          ? rows.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(rows.slice(start, start + take));
      },
    );

    const result = await service.calculateGpa(U, 'stu-1', {});

    // INV-TRUTH-004 regression: the final 999-credit F materially changes GPA.
    expect(result).toMatchObject({
      cumulative_gpa: 2,
      total_credits: 1999,
      total_grade_points: 4000,
    });
    expect(prisma.student_course_enrollments.findMany).toHaveBeenCalledTimes(3);
  });

  // ---- performance -----------------------------------------------------
  it('performance returns the empty summary without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.performance(U, 'stu-1')).toEqual({
      average: 0,
      averageGrade: '-',
      totalSubjects: 0,
      passedSubjects: 0,
    });
  });

  it('performance returns the empty summary when there are no grades', async () => {
    expect(await service.performance(U, 'stu-1')).toMatchObject({ average: 0 });
  });

  // Route the three groupBy calls (subject / class_section / student peers) by
  // their `by` key so tests stay order-independent.
  const routeGroupBy =
    (subjects: unknown[], sections: unknown[], peers: unknown[]) =>
    ({ by }: { by: string[] }) => {
      if (by[0] === 'subject_id') return Promise.resolve(subjects);
      if (by[0] === 'class_section_id') return Promise.resolve(sections);
      return Promise.resolve(peers); // student_id (peer cohort)
    };

  it('performance computes average, pass count, class average and rank', async () => {
    // Percentage-letter assertions use the no-scale percentage path, not GPA points.
    prisma.grading_systems.findFirst.mockResolvedValue(null);
    // Per-subject averages come DB-side from groupBy(_avg), not JS reduction.
    prisma.grades.groupBy.mockImplementation(
      routeGroupBy(
        [
          { subject_id: 's1', _avg: { percentage: 70 } },
          { subject_id: 's2', _avg: { percentage: 40 } },
        ],
        [{ class_section_id: 'cs1' }],
        [
          { student_id: 'stu-1', _avg: { percentage: 60 } },
          { student_id: 'other', _avg: { percentage: 90 } },
        ],
      ),
    );
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 60 } });
    const res = await service.performance(U, 'stu-1');
    expect(res).toEqual({
      average: 60,
      averageGrade: 'D',
      totalSubjects: 2,
      passedSubjects: 1, // s1 (70) passes, s2 (40) fails
      rank: 2,
      classAverage: 75,
    });
    // Overall average + distinct counts are computed over the full set, never
    // from a capped page of raw rows.
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('performance handles a term filter and no peers', async () => {
    // Percentage-letter assertions use the no-scale percentage path, not GPA points.
    prisma.grading_systems.findFirst.mockResolvedValue(null);
    prisma.grades.groupBy.mockImplementation(
      routeGroupBy(
        [{ subject_id: 's1', _avg: { percentage: 50 } }],
        [{ class_section_id: 'cs1' }],
        [], // no peers
      ),
    );
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 50 } });
    const res = await service.performance(U, 'stu-1', 'term-9');
    // The term filter reaches BOTH the aggregate and the groupBy where clause.
    expect(prisma.grades.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ term_id: 'term-9' }),
      }),
    );
    expect(prisma.grades.groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        by: ['subject_id'],
        where: expect.objectContaining({ term_id: 'term-9' }),
      }),
    );
    expect(res).toMatchObject({
      average: 50,
      averageGrade: 'E',
      passedSubjects: 1, // 50 >= PASS_MARK
      rank: 1,
      classAverage: undefined,
    });
  });

  it('performance aggregates the FULL set DB-side — exact distinct counts, no take cap', async () => {
    // 1200 distinct subjects would be truncated by any take:1000 page; the
    // DB-side groupBy must count every one of them.
    const subjectGroups = Array.from({ length: 1200 }, (_, i) => ({
      subject_id: `s${i}`,
      _avg: { percentage: i < 600 ? 80 : 20 }, // first 600 pass, rest fail
    }));
    prisma.grades.groupBy.mockImplementation(
      routeGroupBy(subjectGroups, [{ class_section_id: 'cs1' }], []),
    );
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 55 } });
    const res = await service.performance(U, 'stu-1');
    expect(res.totalSubjects).toBe(1200);
    expect(res.passedSubjects).toBe(600);
    expect(res.average).toBe(55);
    // No capped row scan, and neither the aggregate nor any groupBy carries a
    // `take` cap — the whole point of the fix.
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
    expect(prisma.grades.aggregate).toHaveBeenCalledWith(
      expect.not.objectContaining({ take: expect.anything() }),
    );
    for (const call of prisma.grades.groupBy.mock.calls) {
      expect(call[0]).toEqual(
        expect.not.objectContaining({ take: expect.anything() }),
      );
    }
  });
});
