import { UnprocessableEntityException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { calculateWeightedAverage } from './grades-average.helper';
import { calculateStudentGradeAverage } from './grades-student-average.helper';
import { GradesReportsService } from './grades-reports.service';

// grades-3 (CTO decision 2026-11-29): a null assessment weight is never a
// silent 1. When EVERY assessment in the computation has a null weight they
// weigh equally; when some have a weight and some do not, the computation is
// refused with a typed result naming the assessments that lack one.
// INV-TRUTH-040 (no fabricated value for an unknown fact in an official record).
const gradeRanges = [{ letter: 'A', minScore: 0, maxScore: 100 }];

function crud() {
  return {
    loadGradeRanges: jest.fn().mockResolvedValue(gradeRanges),
    calculateLetterGrade: jest.fn().mockReturnValue('A'),
  };
}

const grade = (assessmentId: string, marks: number, max: number) => ({
  assessment_id: assessmentId,
  marks_obtained: marks,
  max_marks: max,
});

async function caught(fn: () => unknown): Promise<unknown> {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  return undefined;
}

function incompleteBody(error: unknown): Record<string, unknown> {
  expect(error).toBeInstanceOf(UnprocessableEntityException);
  return (error as UnprocessableEntityException).getResponse() as Record<
    string,
    unknown
  >;
}

describe('calculateWeightedAverage with null weights', () => {
  it('weighs every assessment equally when ALL weights are null', () => {
    const weights = new Map<string, null>([
      ['a', null],
      ['b', null],
    ]);
    const result = calculateWeightedAverage(
      [grade('a', 50, 100), grade('b', 100, 100)],
      weights,
    );
    expect(result.average).toBe(75);
    expect(result.totalWeight).toBe(2);
  });

  it('refuses a mix and names the assessments lacking a weight', () => {
    const weights = new Map<string, string | null>([
      ['quiz', '30'],
      ['project', null],
      ['oral', null],
    ]);
    const error = caught(() =>
      calculateWeightedAverage(
        [grade('quiz', 10, 10), grade('project', 5, 10), grade('oral', 1, 2)],
        weights,
        new Map([['project', 'Project']]),
      ),
    );
    return error.then((e) => {
      const body = incompleteBody(e);
      expect(body.code).toBe('GRADE.ASSESSMENT.WEIGHTS_INCOMPLETE');
      expect(body.assessments_without_weight).toEqual([
        { assessment_id: 'project', name: 'Project' },
        { assessment_id: 'oral', name: null },
      ]);
    });
  });

  it('refuses a grade whose assessment is absent from the weight map when others are weighted', async () => {
    const e = await caught(() =>
      calculateWeightedAverage(
        [grade('quiz', 10, 10), grade('ghost', 5, 10)],
        new Map([['quiz', '30']]),
      ),
    );
    expect(incompleteBody(e).assessments_without_weight).toEqual([
      { assessment_id: 'ghost', name: null },
    ]);
  });

  it('control: fully weighted assessments are unchanged (100%@30 + 50%@70 = 65)', () => {
    const result = calculateWeightedAverage(
      [grade('quiz', 10, 10), grade('final', 50, 100)],
      new Map([
        ['quiz', '30'],
        ['final', '70'],
      ]),
    );
    expect(result.average).toBe(65);
  });
});

describe('generateReportCard with null weights', () => {
  const row = (
    id: string,
    name: string,
    weight: string | null,
    marks: number,
  ) => ({
    assessment_id: id,
    subject_id: 'math',
    marks_obtained: new Prisma.Decimal(marks),
    max_marks: 100,
    subjects: { id: 'math', name: 'Mathematics', code: 'MAT' },
    assessments: {
      id,
      name,
      type: 'exam',
      max_marks: 100,
      weight: weight === null ? null : new Prisma.Decimal(weight),
    },
  });
  function service(rows: unknown[]) {
    return new GradesReportsService(
      {
        students: {
          findFirst: jest
            .fn()
            .mockResolvedValue({ id: 's1', student_enrollments: [] }),
        },
        terms: { findFirst: jest.fn().mockResolvedValue({ id: 't1' }) },
        grades: { findMany: jest.fn().mockResolvedValue(rows) },
      } as never,
      crud() as never,
    );
  }

  it('weighs equally when no assessment has a weight', async () => {
    const result = await service([
      row('a', 'Test A', null, 50),
      row('b', 'Test B', null, 100),
    ]).generateReportCard('s1', 't1', 'tenant-1');
    expect(result.subjects[0].percentage).toBe(75);
  });

  it('refuses the report when only some assessments have a weight', async () => {
    const e = await caught(() =>
      service([
        row('a', 'Test A', '40', 50),
        row('b', 'Test B', null, 100),
      ]).generateReportCard('s1', 't1', 'tenant-1'),
    );
    expect(incompleteBody(e).assessments_without_weight).toEqual([
      { assessment_id: 'b', name: 'Test B' },
    ]);
  });
});

describe('calculateStudentGradeAverage with null weights', () => {
  function prisma(weights: Array<string | null>) {
    return {
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'student-1', organization_id: 'org-a' }),
      },
      grades: {
        findMany: jest
          .fn()
          .mockResolvedValueOnce(
            weights.map((_w, i) => grade(`a${i}`, 50 + i * 50, 100)),
          )
          .mockResolvedValue([]),
      },
      assessments: {
        findMany: jest.fn().mockResolvedValue(
          weights.map((w, i) => ({
            id: `a${i}`,
            weight: w === null ? null : new Prisma.Decimal(w),
          })),
        ),
      },
    };
  }
  const input = {
    studentId: 's1',
    subjectId: 'sub',
    termId: 't1',
    tenantId: 'tenant-1',
    learnerOnly: false,
  };

  it('weighs equally when all weights are null', async () => {
    const result = await calculateStudentGradeAverage(
      prisma([null, null]) as never,
      crud() as never,
      input,
    );
    expect(result.average).toBe(75);
  });

  it('refuses a mix of weighted and unweighted assessments', async () => {
    const e = await caught(() =>
      calculateStudentGradeAverage(
        prisma(['30', null]) as never,
        crud() as never,
        input,
      ),
    );
    expect(incompleteBody(e).assessments_without_weight).toEqual([
      { assessment_id: 'a1', name: null },
    ]);
  });
});
