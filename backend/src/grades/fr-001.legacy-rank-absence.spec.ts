/**
 * FR-001 / US-01.1 (BP-BLUEPRINT-0183-001, BP-BLUEPRINT-0183-AC-001): the
 * legacy grade read paths MUST NOT produce rank or class position. Ranking has
 * no separate accepted operation, so it is denied by default: neither the
 * per-term performance summary nor the per-subject report carries a rank or
 * position key, whatever the peer cohort looks like, and the per-subject
 * report no longer even queries the peer cohort.
 */
import { findForbiddenGradeKeys } from '../academic-publication/grade-version-view.helper';
import { subjectPerformance } from './grades-academic-performance.helper';
import { GradesStudentReportService } from './grades-student-report.service';
import type { GradesCrudService } from './grades-crud.service';
import type { PrismaService } from '../prisma/prisma.service';

jest.mock('./grades-current-student.helper', () => ({
  resolveProfileTenantId: jest.fn().mockResolvedValue('tenant-1'),
}));
jest.mock('./grades-read-authorization.helper', () => ({
  gradeStaffSchoolWhere: jest
    .fn()
    .mockResolvedValue({ students: { school_id: { in: ['school-1'] } } }),
  assertStudentGradeAccess: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./grades-scale.helper', () => ({
  loadGradeRanges: jest.fn().mockResolvedValue(null),
  learnerOrganizationId: jest.fn().mockResolvedValue(null),
  calculateLetterGrade: jest.fn((p: number) => (p >= 50 ? 'C' : 'F')),
}));

const U = 'user-1';
const STUDENT = 'stu-1';

/** A cohort where the learner is clearly not first — a rank would be 2. */
function performancePrisma() {
  const groupBy = jest.fn(({ by }: { by: string[] }) => {
    if (by[0] === 'subject_id') {
      return Promise.resolve([
        { subject_id: 's1', _avg: { percentage: 70 } },
        { subject_id: 's2', _avg: { percentage: 40 } },
      ]);
    }
    if (by[0] === 'class_section_id') {
      return Promise.resolve([{ class_section_id: 'cs1' }]);
    }
    return Promise.resolve([
      { student_id: STUDENT, _avg: { percentage: 55 } },
      { student_id: 'peer', _avg: { percentage: 95 } },
    ]);
  });
  return {
    grades: {
      groupBy,
      aggregate: jest.fn().mockResolvedValue({ _avg: { percentage: 55 } }),
      findMany: jest.fn().mockResolvedValue([]),
    },
    // ADR-006: the pass mark is read for the learner's own school.
    students: {
      findFirst: jest.fn().mockResolvedValue({ organization_id: 'school-1' }),
    },
    // The school pass mark (50% of a 0..100 scale): passedSubjects is judged against it.
    grading_systems: {
      findMany: jest
        .fn()
        .mockResolvedValue([
          { passing_score: 50, min_score: 0, max_score: 100 },
        ]),
    },
  };
}

describe('FR-001 legacy grade outputs carry no rank or class position', () => {
  afterEach(() => jest.clearAllMocks());

  it('BP-BLUEPRINT-0183-001 FR-001: per-term performance summary has no rank key even with a ranked cohort', async () => {
    const prisma = performancePrisma();
    const res = await subjectPerformance(
      prisma as unknown as PrismaService,
      U,
      STUDENT,
    );
    expect(findForbiddenGradeKeys(res)).toEqual([]);
    expect(res).not.toHaveProperty('rank');
    expect(res).not.toHaveProperty('position');
    // The non-ranking facts are unchanged.
    expect(res).toMatchObject({
      average: 55,
      totalSubjects: 2,
      passedSubjects: 1,
    });
  });

  it('BP-BLUEPRINT-0183-001 FR-001: learner-only performance read is equally rank-free', async () => {
    const prisma = performancePrisma();
    const res = await subjectPerformance(
      prisma as unknown as PrismaService,
      U,
      STUDENT,
      'term-1',
      true,
    );
    expect(findForbiddenGradeKeys(res)).toEqual([]);
  });

  it('BP-BLUEPRINT-0183-001 FR-001: per-subject report rows carry no position and never query the peer cohort', async () => {
    const prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      },
      terms: { findMany: jest.fn().mockResolvedValue([{ id: 't1' }]) },
      grades: { groupBy: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([
        {
          subject_id: 's1',
          term_id: 't1',
          class_section_id: 'cs1',
          name: 'Mathematics',
          sum_pct: 140,
          n: 2,
        },
      ]),
    };
    const crud = {
      loadGradeRanges: jest.fn().mockResolvedValue(null),
      calculateLetterGrade: jest.fn(() => 'C'),
    };
    const service = new GradesStudentReportService(
      prisma as unknown as PrismaService,
      crud as unknown as GradesCrudService,
    );
    const rows = await service.subjectPerformance(U, STUDENT);
    expect(rows).toHaveLength(1);
    expect(findForbiddenGradeKeys(rows)).toEqual([]);
    expect(rows[0]).toEqual({
      subject: 'Mathematics',
      term1: 70,
      term2: null,
      term3: null,
      average: 70,
      grade: 'C',
    });
    // No classmate averages are read: a rank cannot be derived here.
    expect(prisma.grades.groupBy).not.toHaveBeenCalled();
  });

  it('BP-BLUEPRINT-0183-001 FR-001: the forbidden-key detector would catch a reintroduced rank', () => {
    // Guards the guard: a regression that re-adds rank/position is visible.
    expect(
      findForbiddenGradeKeys([{ subject: 'Mathematics', position: 2 }]),
    ).toEqual(['position']);
    expect(findForbiddenGradeKeys({ average: 50, rank: 1 })).toEqual(['rank']);
  });
});
