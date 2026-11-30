import { subjectPerformance } from './grades-academic-performance.helper';
import { GradesTranscriptService } from './grades-transcript.service';
import { AssessmentWeightsIncompleteException } from './grades-average.helper';

// INV-VERIFY-013 sweep of assessments-11 / grades-3 into the grades module:
// a subject "pass" is judged against the school pass mark (grading_systems
// default+active passing_score), never a private 50; a transcript weight that
// is null is not a silent 1 when other assessments are weighted.
jest.mock('./grades-current-student.helper', () => ({
  resolveProfileTenantId: jest.fn().mockResolvedValue('tenant-1'),
}));
jest.mock('./grades-read-authorization.helper', () => ({
  gradeStaffSchoolWhere: jest.fn().mockResolvedValue({}),
  assertStudentGradeAccess: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('./grades-scale.helper', () => ({
  loadGradeRanges: jest.fn().mockResolvedValue(null),
  learnerOrganizationId: jest.fn().mockResolvedValue(null),
  calculateLetterGrade: jest.fn().mockReturnValue('C'),
}));

const system = (passing: number | null) => [
  { passing_score: passing, min_score: 0, max_score: 100 },
];

/** The learner lookup and pass-mark read of the most recent performancePrisma(). */
let lastMocks: { findFirst: jest.Mock; findMany: jest.Mock };

function performancePrisma(
  averages: number[],
  systems: unknown[],
  learner: { organization_id: string } | null = { organization_id: 'org-a' },
) {
  lastMocks = {
    findFirst: jest.fn().mockResolvedValue(learner),
    findMany: jest.fn().mockResolvedValue(systems),
  };
  const groupBy = jest.fn(({ by }: { by: string[] }) => {
    if (by[0] === 'subject_id') {
      return Promise.resolve(
        averages.map((a, i) => ({
          subject_id: `s${i}`,
          _avg: { percentage: a },
        })),
      );
    }
    return Promise.resolve([]);
  });
  return {
    grades: {
      groupBy,
      aggregate: jest.fn().mockResolvedValue({ _avg: { percentage: 55 } }),
    },
    students: { findFirst: lastMocks.findFirst },
    grading_systems: { findMany: lastMocks.findMany },
  } as never;
}

describe('grades sweep: subjectPerformance pass mark', () => {
  it('judges each subject average against the school pass mark, not 50', async () => {
    const res = await subjectPerformance(
      performancePrisma([55, 65], system(60)),
      'user-1',
      'stu-1',
    );
    expect(res).toMatchObject({
      totalSubjects: 2,
      passedSubjects: 1,
      passMarkConfigured: true,
    });
  });

  it('reports no passed-subject count when no school pass mark is configured', async () => {
    const res = await subjectPerformance(
      performancePrisma([55, 65], []),
      'user-1',
      'stu-1',
    );
    expect(res).toMatchObject({
      totalSubjects: 2,
      passedSubjects: null,
      passMarkConfigured: false,
    });
  });

  it('reports not configured for a null passing_score', async () => {
    const res = await subjectPerformance(
      performancePrisma([55, 65], system(null)),
      'user-1',
      'stu-1',
    );
    expect(res).toMatchObject({ passedSubjects: null });
  });

  it('ADR-006 reads only the learner school or a tenant-wide pass mark, never a sibling school', async () => {
    await subjectPerformance(
      performancePrisma([55, 65], system(60)),
      'user-1',
      'stu-1',
    );
    expect(lastMocks.findFirst).toHaveBeenCalledWith({
      where: { id: 'stu-1', tenant_id: 'tenant-1' },
      select: { organization_id: true },
    });
    expect(lastMocks.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          OR: [{ organization_id: null }, { organization_id: 'org-a' }],
        }),
      }),
    );
  });

  it('ADR-006 a learner not found in the tenant gets no pass count and no tenant-wide pass-mark read', async () => {
    const res = await subjectPerformance(
      performancePrisma([55, 65], system(60), null),
      'user-1',
      'stu-1',
    );
    expect(res).toMatchObject({
      passedSubjects: null,
      passMarkConfigured: false,
    });
    expect(lastMocks.findMany).not.toHaveBeenCalled();
  });
});

describe('grades sweep: transcript weights', () => {
  const row = (over: Record<string, unknown>) => ({
    term_id: 'term-1',
    subject_id: 'sub-1',
    subject_name: 'Maths',
    subject_code: 'MTH',
    total_points: 1.5,
    total_max: 2,
    weighted_count: 0,
    unweighted: [],
    ...over,
  });

  function service(rows: unknown[]) {
    const prisma = {
      students: { findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }) },
      $queryRaw: jest.fn().mockResolvedValue(rows),
      terms: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'term-1',
            name: 'Term 1',
            start_date: new Date('2026-01-01'),
          },
        ]),
      },
    };
    const crud = {
      loadGradeRanges: jest.fn().mockResolvedValue([]),
      calculateLetterGrade: jest.fn().mockReturnValue('B'),
    };
    return new GradesTranscriptService(prisma as never, crud as never);
  }

  it('refuses a subject where some assessments are weighted and some are not, naming them', async () => {
    const svc = service([
      row({
        weighted_count: 1,
        unweighted: [{ assessment_id: 'a-2', name: 'Quiz 2' }],
      }),
    ]);
    const attempt = svc.generateTranscript('student-1', 'tenant-1');
    await expect(attempt).rejects.toBeInstanceOf(
      AssessmentWeightsIncompleteException,
    );
    await expect(attempt).rejects.toMatchObject({
      response: {
        code: 'GRADE.ASSESSMENT.WEIGHTS_INCOMPLETE',
        assessments_without_weight: [{ assessment_id: 'a-2', name: 'Quiz 2' }],
      },
    });
  });

  it('all-null weights weigh equally and the transcript is produced', async () => {
    const svc = service([
      row({
        weighted_count: 0,
        unweighted: [{ assessment_id: 'a-1', name: 'Q1' }],
      }),
    ]);
    await expect(
      svc.generateTranscript('student-1', 'tenant-1'),
    ).resolves.toMatchObject({
      history: [expect.objectContaining({ termName: 'Term 1' })],
    });
  });

  it('fully weighted subjects are unchanged', async () => {
    const svc = service([row({ weighted_count: 2, unweighted: null })]);
    await expect(
      svc.generateTranscript('student-1', 'tenant-1'),
    ).resolves.toBeDefined();
  });
});
