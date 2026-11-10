import { GradesReadController } from './grades-read.controller';
import { GradesReadsService } from './grades-reads.service';
import { GradesGradingService } from './grades-grading.service';
import {
  queryGradeCardAverages,
  querySubjectTermCells,
} from './grades-student-report.helper';
import { GradesStudentStatsService } from './grades-student-stats.service';
import { GradesAcademicReportsService } from './grades-academic-reports.service';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { GradesReportsService } from './grades-reports.service';
import { GradesStudentReportController } from './grades-student-report.controller';
import { GradesAcademicReportsController } from './grades-academic-reports.controller';
import { GradesAcademicStandingController } from './grades-academic-standing.controller';

const LEARNER_VISIBILITY = {
  assessments: { deleted_at: null },
  OR: [{ verified_at: { not: null } }, { assessments: { status: 'released' } }],
};

/** US-52.1 / FR-002: the list reads rows and count in one snapshot transaction. */
const snapshotClient = <T extends object>(client: T) => {
  const tx = {
    ...client,
    $queryRaw: jest.fn().mockResolvedValue([{ now: new Date(0) }]),
  };
  return {
    ...tx,
    $transaction: jest.fn(async (fn: (inner: unknown) => unknown) => fn(tx)),
  };
};

describe('learner grade visibility', () => {
  it('classifies grade reads from route-authorized roles only', () => {
    const grades = {
      findAll: jest.fn(),
      findByStudent: jest.fn(),
      calculateStudentAverage: jest.fn(),
    };
    const controller = new GradesReadController(grades as any);
    const req = {
      user: { tenant_id: 'tenant-1' },
      userRoles: ['parent', 'nurse'],
      authorizedRoles: ['parent'],
    } as any;

    expect(() => controller.findAll({} as any, req)).toThrow(
      'studentId is required for parent/student accounts',
    );

    controller.findAll({ studentId: 'student-1' } as any, req);
    const query = { termId: 'term-1' } as any;
    controller.findByStudent('student-1', query, req);
    controller.calculateAverage('student-1', 'subject-1', 'term-1', req);
    expect(grades.findAll).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({ learnerOnly: true }),
      { userId: undefined, roles: ['parent'] },
    );
    expect(grades.findByStudent).toHaveBeenCalledWith(
      'student-1',
      'tenant-1',
      'term-1',
      true,
      query,
      { userId: undefined, roles: ['parent'] },
    );
    expect(grades.calculateStudentAverage).toHaveBeenCalledWith(
      'student-1',
      'subject-1',
      'term-1',
      'tenant-1',
      true,
      { userId: undefined, roles: ['parent'] },
    );
  });

  it('threads learner-only visibility through all three learner read routes', () => {
    const grades = {
      findAll: jest.fn(),
      findByStudent: jest.fn(),
      calculateStudentAverage: jest.fn(),
    };
    const controller = new GradesReadController(grades as any);
    const req = {
      user: { tenant_id: 'tenant-1' },
      userRoles: ['student'],
    } as any;

    controller.findAll({ studentId: 'student-1' } as any, req);
    const query = { termId: 'term-1' } as any;
    controller.findByStudent('student-1', query, req);
    controller.calculateAverage('student-1', 'subject-1', 'term-1', req);

    expect(grades.findAll).toHaveBeenCalledWith(
      'tenant-1',
      expect.objectContaining({ studentId: 'student-1', learnerOnly: true }),
      { userId: undefined, roles: ['student'] },
    );
    expect(grades.findByStudent).toHaveBeenCalledWith(
      'student-1',
      'tenant-1',
      'term-1',
      true,
      query,
      { userId: undefined, roles: ['student'] },
    );
    expect(grades.calculateStudentAverage).toHaveBeenCalledWith(
      'student-1',
      'subject-1',
      'term-1',
      'tenant-1',
      true,
      { userId: undefined, roles: ['student'] },
    );
  });

  it('adds both valid publication paths to list and student queries', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const service = new GradesReadsService(
      snapshotClient({ grades: { findMany, count } }) as never,
    );

    await service.findAll('tenant-1', {
      studentId: 'student-1',
      learnerOnly: true,
    });
    expect(findMany.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);
    expect(count.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);

    await service.findByStudent('student-1', 'tenant-1', 'term-1', true);
    expect(findMany.mock.calls[1][0].where).toMatchObject(LEARNER_VISIBILITY);
  });

  it('preserves the staff draft-grade view', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const count = jest.fn().mockResolvedValue(0);
    const service = new GradesReadsService(
      snapshotClient({ grades: { findMany, count } }) as never,
    );

    await service.findByStudent('student-1', 'tenant-1');

    expect(findMany.mock.calls[0][0].where).toMatchObject({
      assessments: { deleted_at: null },
    });
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('OR');
  });

  it('gates the average query and rounds an exact Decimal tie half-up', async () => {
    const findMany = jest
      .fn()
      .mockResolvedValueOnce([
        {
          marks_obtained: '25.69',
          max_marks: 40,
          assessment_id: 'quiz',
        },
        {
          marks_obtained: '25.69',
          max_marks: 40,
          assessment_id: 'exam',
        },
      ])
      .mockResolvedValueOnce([
        { id: 'quiz', weight: '30.00' },
        { id: 'exam', weight: '70.00' },
      ]);
    const prisma = {
      grades: { findMany },
      assessments: { findMany },
    };
    const grading = new GradesGradingService(
      prisma as any,
      {
        loadGradeRanges: jest.fn().mockResolvedValue([]),
        calculateLetterGrade: jest.fn().mockReturnValue('D'),
      } as any,
      {} as any,
    );

    const result = await grading.calculateStudentAverage(
      'student-1',
      'subject-1',
      'term-1',
      'tenant-1',
      true,
    );

    expect(findMany.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);
    expect(result).toMatchObject({ average: 64.23, totalWeight: 100 });
  });

  it('calculates the weighted average after exhausting every grade page', async () => {
    const gradeRows = Array.from({ length: 501 }, (_, index) => ({
      id: `grade-${index}`,
      assessment_id: `assessment-${index}`,
      marks_obtained: index === 500 ? 0 : 100,
      max_marks: 100,
    }));
    const gradeFindMany = jest.fn(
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
          ? gradeRows.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(gradeRows.slice(start, start + take));
      },
    );
    const weights = gradeRows.map((row, index) => ({
      id: row.assessment_id,
      weight: index === 500 ? 500 : 1,
    }));
    const assessmentFindMany = jest.fn(({ take }: { take: number }) =>
      Promise.resolve(weights.slice(0, take)),
    );
    const grading = new GradesGradingService(
      {
        grades: { findMany: gradeFindMany },
        assessments: { findMany: assessmentFindMany },
      } as any,
      {
        loadGradeRanges: jest.fn().mockResolvedValue([]),
        calculateLetterGrade: jest.fn().mockReturnValue('E'),
      } as any,
      {} as any,
    );

    const result = await grading.calculateStudentAverage(
      'student-1',
      'subject-1',
      'term-1',
      'tenant-1',
    );

    // INV-TRUTH-004 regression: the heavily weighted 501st grade must count.
    expect(result).toMatchObject({ average: 50, totalWeight: 1000 });
    expect(gradeFindMany).toHaveBeenCalledTimes(2);
    expect(assessmentFindMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 501 }),
    );
  });

  it('gates raw-SQL student card and subject-performance aggregates', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    const prisma = { $queryRaw: queryRaw } as any;

    await queryGradeCardAverages(prisma, 'tenant-1', 'student-1', true);
    await querySubjectTermCells(prisma, 'tenant-1', 'student-1', true);
    await queryGradeCardAverages(prisma, 'tenant-1', 'student-1', false);
    await querySubjectTermCells(prisma, 'tenant-1', 'student-1', false);

    expect(queryRaw.mock.calls.length).toBeGreaterThan(0);
    for (const [query] of queryRaw.mock.calls) {
      const sql = (query as { strings: string[] }).strings.join(' ');
      expect(sql).toContain('a.deleted_at IS NULL');
    }
    for (const [query] of queryRaw.mock.calls.slice(0, 2)) {
      const sql = (query as { strings: string[] }).strings.join(' ');
      expect(sql).toContain('a.tenant_id = g.tenant_id');
      expect(sql).toContain('g.verified_at IS NOT NULL');
      expect(sql).toContain("a.status = 'released'");
    }
    // The `false` (staff) variants carry no learner-visibility filter.
    for (const [query] of queryRaw.mock.calls.slice(2)) {
      const sql = (query as { strings: string[] }).strings.join(' ');
      expect(sql).not.toContain('g.verified_at');
      expect(sql).not.toContain("a.status = 'released'");
    }
  });

  it('gates every student-stats aggregate and detail query', async () => {
    const count = jest.fn().mockResolvedValue(0);
    const aggregate = jest
      .fn()
      .mockResolvedValue({ _avg: { percentage: null } });
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new GradesStudentStatsService(
      {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
        },
        grades: { count, aggregate, findMany },
      } as any,
      {} as any,
    );

    await service.studentStats('user-1', 'student-1', undefined, true);

    for (const [query] of [...count.mock.calls, ...aggregate.mock.calls]) {
      expect(query.where).toMatchObject(LEARNER_VISIBILITY);
    }
    expect(findMany.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-1',
      student_id: 'student-1',
    });
  });

  it('gates recent assessment detail and academic-performance aggregates', async () => {
    const recentFindMany = jest.fn().mockResolvedValue([]);
    const tenantProfile = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    };
    const reports = new GradesAcademicReportsService({
      profiles: tenantProfile,
      grades: { findMany: recentFindMany },
    } as any);
    await reports.recentGradesWithAssessments('user-1', 'student-1', 5, true);
    expect(recentFindMany.mock.calls[0][0].where).toMatchObject(
      LEARNER_VISIBILITY,
    );

    const groupBy = jest.fn().mockResolvedValue([]);
    const standing = new GradesAcademicStandingService({
      profiles: tenantProfile,
      grades: { groupBy },
    } as any);
    await standing.performance('user-1', 'student-1', 'term-1', true);
    expect(groupBy.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);
  });

  it('gates official report-card grade rows', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const service = new GradesReportsService(
      {
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            student_enrollments: [],
          }),
        },
        terms: { findFirst: jest.fn().mockResolvedValue(null) },
        grades: { findMany },
      } as any,
      {
        loadGradeRanges: jest.fn().mockResolvedValue([]),
        calculateLetterGrade: jest.fn().mockReturnValue('N/A'),
      } as any,
    );

    await service.generateReportCard('student-1', 'term-1', 'tenant-1');

    expect(findMany.mock.calls[0][0].where).toMatchObject(LEARNER_VISIBILITY);
    expect(findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: 'tenant-1',
      student_id: 'student-1',
    });
  });

  it('threads learner-only mode through every mixed-role report controller', () => {
    const req = {
      user: { sub: 'user-1', tenant_id: 'tenant-1' },
      userRoles: ['parent', 'nurse'],
      authorizedRoles: ['parent'],
    } as any;
    const report = {
      gradeCard: jest.fn(),
      subjectPerformance: jest.fn(),
    };
    const stats = { studentStats: jest.fn() };
    const studentController = new GradesStudentReportController(
      report as any,
      stats as any,
    );
    studentController.studentStats('student-1', {} as any, req);
    studentController.studentGradeCard('student-1', req);
    studentController.studentSubjectPerformance('student-1', req);
    expect(stats.studentStats).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      undefined,
      true,
      { userId: 'user-1', roles: ['parent'] },
    );
    expect(report.gradeCard).toHaveBeenCalledWith('user-1', 'student-1', true, {
      userId: 'user-1',
      roles: ['parent'],
    });
    expect(report.subjectPerformance).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      true,
      { userId: 'user-1', roles: ['parent'] },
    );

    const recent = { recentGradesWithAssessments: jest.fn() };
    new GradesAcademicReportsController(recent as any).withAssessments(
      'student-1',
      {} as any,
      req,
    );
    expect(recent.recentGradesWithAssessments).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      5,
      true,
    );

    const standing = { performance: jest.fn() };
    new GradesAcademicStandingController(standing as any).performance(
      'student-1',
      {} as any,
      req,
    );
    expect(standing.performance).toHaveBeenCalledWith(
      'user-1',
      'student-1',
      undefined,
      true,
    );
  });

  it('preserves draft visibility when a staff role actually authorized the report route', () => {
    const req = {
      user: { sub: 'teacher-1', tenant_id: 'tenant-1' },
      userRoles: ['parent', 'teacher'],
      authorizedRoles: ['parent', 'teacher'],
    } as any;
    const report = {
      gradeCard: jest.fn(),
      subjectPerformance: jest.fn(),
    };
    const stats = { studentStats: jest.fn() };
    const controller = new GradesStudentReportController(
      report as any,
      stats as any,
    );

    controller.studentStats('student-1', {} as any, req);
    controller.studentGradeCard('student-1', req);
    controller.studentSubjectPerformance('student-1', req);

    expect(stats.studentStats).toHaveBeenCalledWith(
      'teacher-1',
      'student-1',
      undefined,
      false,
      { userId: 'teacher-1', roles: ['parent', 'teacher'] },
    );
    expect(report.gradeCard).toHaveBeenCalledWith(
      'teacher-1',
      'student-1',
      false,
      { userId: 'teacher-1', roles: ['parent', 'teacher'] },
    );
    expect(report.subjectPerformance).toHaveBeenCalledWith(
      'teacher-1',
      'student-1',
      false,
      { userId: 'teacher-1', roles: ['parent', 'teacher'] },
    );
  });

  it('preserves staff draft views on mixed-role report services', async () => {
    const queryRaw = jest.fn().mockResolvedValue([]);
    await queryGradeCardAverages(
      { $queryRaw: queryRaw } as any,
      'tenant-1',
      'student-1',
    );
    const sql = (
      queryRaw.mock.calls[0][0] as { strings: string[] }
    ).strings.join(' ');
    expect(sql).not.toContain('g.verified_at IS NOT NULL');

    const findMany = jest.fn().mockResolvedValue([]);
    const profiles = {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
    };
    await new GradesAcademicReportsService({
      profiles,
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      grades: { findMany },
    } as any).recentGradesWithAssessments('user-1', 'student-1');
    expect(findMany.mock.calls[0][0].where).not.toHaveProperty('OR');
  });
});
