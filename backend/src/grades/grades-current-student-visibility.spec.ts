import { PrismaService } from '../prisma/prisma.service';
import { aggregateAssessmentStatistics } from './assessment-stats.util';
import { GradesAssessmentReadsService } from './grades-assessment-reads.service';
import { GradesAssessmentsListService } from './grades-assessments-list.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { currentAssessmentGradeWhere } from './grades-learner-visibility.helper';
import { GradesReadsService } from './grades-reads.service';
import { GradesTeacherPerformanceService } from './grades-teacher-performance.service';
import { GradesTeacherStatsService } from './grades-teacher-stats.service';
import { GradesStudentReportService } from './grades-student-report.service';
import { GradesAcademicStandingService } from './grades-academic-standing.service';

const ACTIVE_STUDENT = { students: { deleted_at: null } };

describe('current gradebook student visibility', () => {
  it('excludes withdrawn students from assessment rosters, scores and stats', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const aggregate = jest.fn().mockResolvedValue({
      _count: 0,
      _avg: { marks_obtained: null },
      _max: { marks_obtained: null },
      _min: { marks_obtained: null },
    });
    const count = jest.fn().mockResolvedValue(0);
    const prisma = { grades: { findMany, aggregate, count } } as any;

    await new GradesReadsService(prisma).getGradeStatistics(
      'tenant-1',
      'class-1',
      'subject-1',
      'assessment-1',
    );
    const assessments = new GradesAssessmentsService(
      prisma,
      {} as any,
      {} as any,
    );
    await assessments.getAssessmentGrades('assessment-1', 'tenant-1');
    await assessments.getAssessmentScores('assessment-1', 'tenant-1');
    await aggregateAssessmentStatistics(
      prisma,
      'assessment-1',
      'tenant-1',
      jest.fn(),
    );

    for (const [query] of findMany.mock.calls) {
      expect(query.where).toMatchObject(ACTIVE_STUDENT);
    }
    expect(aggregate.mock.calls[0][0].where).toMatchObject(ACTIVE_STUDENT);
  });

  it('excludes soft-deleted assessments from single-assessment grade reads', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const aggregate = jest.fn().mockResolvedValue({
      _count: 0,
      _avg: { marks_obtained: null },
      _max: { marks_obtained: null },
      _min: { marks_obtained: null },
    });
    const prisma: PrismaService = Object.assign(
      Object.create(PrismaService.prototype),
      { grades: { findMany, aggregate } },
    );
    const LIVE = { assessments: { deleted_at: null } };

    await new GradesReadsService(prisma).getGradeStatistics(
      'tenant-1',
      'class-1',
      'subject-1',
      'assessment-1',
    );
    expect(findMany.mock.calls[0][0].where).toMatchObject(LIVE);

    await aggregateAssessmentStatistics(
      prisma,
      'assessment-1',
      'tenant-1',
      jest.fn(),
    );
    expect(aggregate.mock.calls[0][0].where).toMatchObject(LIVE);

    expect(
      currentAssessmentGradeWhere('assessment-1', 'tenant-1'),
    ).toMatchObject(LIVE);
  });

  it('excludes withdrawn students from batched grade-entry counts', async () => {
    const findMany = jest.fn().mockResolvedValue([]);
    const groupBy = jest.fn().mockResolvedValue([]);
    const reads = new GradesAssessmentReadsService({
      grades: { findMany, groupBy },
    } as any);

    await reads.gradesByAssessments('tenant-1', ['assessment-1']);
    await reads.gradeCountsByAssessment('tenant-1', 'class-1', 'subject-1');

    const listGroupBy = jest.fn().mockResolvedValue([]);
    const list = new GradesAssessmentsListService({
      assessments: {
        findMany: jest.fn().mockResolvedValue([{ id: 'assessment-1' }]),
      },
      grades: { groupBy: listGroupBy },
    } as any);
    await list.gradeStatsByTerm('tenant-1', 'term-1');

    expect(findMany.mock.calls[0][0].where).toMatchObject(ACTIVE_STUDENT);
    expect(groupBy.mock.calls[0][0].where).toMatchObject(ACTIVE_STUDENT);
    expect(listGroupBy.mock.calls[0][0].where).toMatchObject(ACTIVE_STUDENT);
  });

  it('excludes withdrawn students from current teacher analytics', async () => {
    const pairs = [
      {
        class_section_id: 'class-1',
        subject_id: 'subject-1',
        class_sections: { name: 'Class 1' },
        subjects: { name: 'Math' },
      },
    ];
    const resolver = {
      resolveStaffId: jest.fn().mockResolvedValue('staff-1'),
      getTeacherClassSubjects: jest.fn().mockResolvedValue(pairs),
    };
    const aggregate = jest
      .fn()
      .mockResolvedValue({ _avg: { percentage: null } });
    const stats = new GradesTeacherStatsService(
      {
        tenants: {
          findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }),
        },
        assessments: { count: jest.fn().mockResolvedValue(0) },
        assignment_submissions: { count: jest.fn().mockResolvedValue(0) },
        grades: { aggregate },
      } as any,
      resolver as any,
    );
    await stats.getAssessmentStats('user-1', 'tenant-1');
    expect(aggregate.mock.calls[0][0].where).toMatchObject(ACTIVE_STUDENT);

    const groupBy = jest.fn().mockResolvedValue([]);
    const performance = new GradesTeacherPerformanceService(
      {
        grades: { groupBy },
        student_enrollments: { groupBy: jest.fn().mockResolvedValue([]) },
      } as any,
      resolver as any,
    );
    await performance.getClassPerformance('user-1', 'tenant-1');
    for (const [query] of groupBy.mock.calls) {
      expect(query.where).toMatchObject(ACTIVE_STUDENT);
    }
  });

  it('excludes withdrawn students only from current peer-rank cohorts', async () => {
    const reportPeerGroupBy = jest.fn().mockResolvedValue([]);
    const report = new GradesStudentReportService(
      {
        profiles: {
          findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
        },
        $queryRaw: jest.fn().mockResolvedValue([
          {
            subject_id: 'subject-1',
            term_id: 'term-1',
            class_section_id: 'class-1',
            name: 'Math',
            sum_pct: 80,
            n: 1,
          },
        ]),
        terms: { findMany: jest.fn().mockResolvedValue([{ id: 'term-1' }]) },
        grades: { groupBy: reportPeerGroupBy },
        students: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 'student-1', organization_id: 'org-1' }),
        },
      } as any,
      {
        loadGradeRanges: jest.fn().mockResolvedValue([]),
        calculateLetterGrade: jest.fn().mockReturnValue('B'),
      } as any,
    );
    // FR-001 / US-01.1 (feature 01): subject performance no longer computes a
    // class position, so it runs no peer-cohort query at all and returns no
    // position field. The peer cohort survives only as the standing read's
    // class average, asserted below.
    const rows = await report.subjectPerformance('user-1', 'student-1');
    expect(reportPeerGroupBy).not.toHaveBeenCalled();
    expect(rows).toHaveLength(1);
    expect(Object.keys(rows[0]).sort()).toEqual(
      ['average', 'grade', 'subject', 'term1', 'term2', 'term3'].sort(),
    );

    const standingGroupBy = jest.fn().mockImplementation(({ by }) => {
      if (by[0] === 'subject_id')
        return [{ subject_id: 'subject-1', _avg: { percentage: 80 } }];
      if (by[0] === 'class_section_id')
        return [{ class_section_id: 'class-1' }];
      return [];
    });
    const standing = new GradesAcademicStandingService({
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'teacher', organization_id: null }]),
      },
      grades: {
        groupBy: standingGroupBy,
        aggregate: jest.fn().mockResolvedValue({ _avg: { percentage: 80 } }),
      },
      students: {
        findFirst: jest.fn().mockResolvedValue({ organization_id: 'org-1' }),
      },
      grading_systems: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
    } as any);
    await standing.performance('user-1', 'student-1');
    const peerQuery = standingGroupBy.mock.calls.find(
      ([query]) => query.by[0] === 'student_id',
    )?.[0];
    expect(peerQuery.where).toMatchObject(ACTIVE_STUDENT);
  });
});
