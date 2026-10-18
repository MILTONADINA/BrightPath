import { Prisma } from '@prisma/client';
import { GradesReportsService } from './grades-reports.service';
import { GradesTranscriptService } from './grades-transcript.service';
import {
  aggregateTranscriptHistory,
  TranscriptTermEntry,
} from './grades-transcript-aggregation.helper';

const gradeRanges = [
  { letter: 'B', minScore: 60, maxScore: 69 },
  { letter: 'F', minScore: 0, maxScore: 59 },
];

function gradingCrud() {
  return {
    loadGradeRanges: jest.fn().mockResolvedValue(gradeRanges),
    calculateLetterGrade: jest.fn((percentage: number) =>
      percentage >= 60 ? 'B' : 'F',
    ),
  };
}

describe('official grade output assessment weighting', () => {
  it('uses assessment weights for report-card subject percentage and grade', async () => {
    const findMany = jest.fn().mockResolvedValue([
      {
        assessment_id: 'quiz',
        subject_id: 'math',
        marks_obtained: new Prisma.Decimal('10'),
        max_marks: 10,
        subjects: { id: 'math', name: 'Mathematics', code: 'MAT' },
        assessments: {
          id: 'quiz',
          name: 'Quiz',
          type: 'quiz',
          max_marks: 10,
          weight: new Prisma.Decimal('30'),
        },
      },
      {
        assessment_id: 'final',
        subject_id: 'math',
        marks_obtained: new Prisma.Decimal('50'),
        max_marks: 100,
        subjects: { id: 'math', name: 'Mathematics', code: 'MAT' },
        assessments: {
          id: 'final',
          name: 'Final',
          type: 'exam',
          max_marks: 100,
          weight: new Prisma.Decimal('70'),
        },
      },
    ]);
    const crud = gradingCrud();
    const service = new GradesReportsService(
      {
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            student_enrollments: [],
          }),
        },
        terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
        grades: { findMany },
      } as any,
      crud as any,
    );

    const result = await service.generateReportCard(
      'student-1',
      'term-1',
      'tenant-1',
    );

    // 100%@30 + 50%@70 = 65%; SUM(marks)/SUM(max) incorrectly gave 54.55%.
    expect(result.subjects[0].percentage).toBe(65);
    expect(result.subjects[0].grade).toBe('B');
    expect(result.summary.average).toBe(65);
    expect(result.subjects[0]).not.toHaveProperty('weightedGrades');
    expect(result.subjects[0]).not.toHaveProperty('assessmentWeights');
    expect(crud.calculateLetterGrade).toHaveBeenCalledWith(65, gradeRanges);
    expect(findMany.mock.calls[0][0].include.assessments.select.weight).toBe(
      true,
    );
  });

  it('includes subjects whose grades fall beyond the former 1000-row cap', async () => {
    const rows = Array.from({ length: 1001 }, (_, index) => {
      const isLast = index === 1000;
      const subjectId = isLast ? 'science' : 'math';
      return {
        id: `grade-${index}`,
        assessment_id: `assessment-${index}`,
        subject_id: subjectId,
        marks_obtained: new Prisma.Decimal(100),
        max_marks: 100,
        subjects: {
          id: subjectId,
          name: isLast ? 'Science' : 'Mathematics',
          code: isLast ? 'SCI' : 'MAT',
        },
        assessments: {
          id: `assessment-${index}`,
          name: `Assessment ${index}`,
          type: 'exam',
          max_marks: 100,
          weight: new Prisma.Decimal(1),
        },
      };
    });
    const findMany = jest.fn(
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
    const service = new GradesReportsService(
      {
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            student_enrollments: [],
          }),
        },
        terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
        grades: { findMany },
      } as any,
      gradingCrud() as any,
    );

    const result = await service.generateReportCard(
      'student-1',
      'term-1',
      'tenant-1',
    );

    // INV-TRUTH-004 regression: a complete report cannot lose the last subject.
    expect(result.summary.subjectsCount).toBe(2);
    expect(result.subjects).toEqual(
      expect.arrayContaining([expect.objectContaining({ code: 'SCI' })]),
    );
    expect(findMany).toHaveBeenCalledTimes(3);
  });

  it('rounds the exact report-card overall midpoint half-up', async () => {
    const service = new GradesReportsService(
      {
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            student_enrollments: [],
          }),
        },
        terms: { findFirst: jest.fn().mockResolvedValue({ id: 'term-1' }) },
        grades: {
          findMany: jest.fn().mockResolvedValue([
            {
              assessment_id: 'math-test',
              subject_id: 'math',
              marks_obtained: new Prisma.Decimal('64.22'),
              max_marks: 100,
              subjects: { id: 'math', name: 'Mathematics', code: 'MAT' },
              assessments: {
                id: 'math-test',
                name: 'Test',
                type: 'exam',
                max_marks: 100,
                weight: new Prisma.Decimal(1),
              },
            },
            {
              assessment_id: 'eng-test',
              subject_id: 'english',
              marks_obtained: new Prisma.Decimal('64.23'),
              max_marks: 100,
              subjects: { id: 'english', name: 'English', code: 'ENG' },
              assessments: {
                id: 'eng-test',
                name: 'Test',
                type: 'exam',
                max_marks: 100,
                weight: new Prisma.Decimal(1),
              },
            },
          ]),
        },
      } as any,
      gradingCrud() as any,
    );

    const result = await service.generateReportCard(
      'student-1',
      'term-1',
      'tenant-1',
    );

    expect(result.summary.average).toBe(64.23);
  });

  it('weights only released transcript rows and keeps tenant grading ranges', async () => {
    const queryRaw = jest.fn().mockResolvedValue([
      {
        term_id: 'term-1',
        subject_id: 'math',
        subject_name: 'Mathematics',
        subject_code: 'MAT',
        // SQL weighted-fraction sum: 1.0*30 + 0.5*70 = 65; weight sum = 100.
        total_points: new Prisma.Decimal('65'),
        total_max: new Prisma.Decimal('100'),
      },
    ]);
    const crud = gradingCrud();
    const service = new GradesTranscriptService(
      {
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            student_enrollments: [],
          }),
        },
        $queryRaw: queryRaw,
        terms: {
          findMany: jest.fn().mockResolvedValue([
            {
              id: 'term-1',
              name: 'Term 1',
              start_date: new Date('2026-01-01'),
            },
          ]),
        },
      } as any,
      crud as any,
    );

    const result = await service.generateTranscript('student-1', 'tenant-1');

    expect(result.history[0].subjects[0]).toMatchObject({
      percentage: 65,
      grade: 'B',
    });
    expect(result.history[0].termAverage).toBe(65);
    expect(result.cumulativeAverage).toBe(65);
    expect(crud.loadGradeRanges).toHaveBeenCalledWith('tenant-1');
    expect(crud.calculateLetterGrade).toHaveBeenCalledWith(65, gradeRanges);

    const sql = (
      queryRaw.mock.calls[0][0] as { strings: string[] }
    ).strings.join(' ');
    expect(sql).toContain('JOIN assessments a');
    expect(sql).toContain('a.tenant_id = g.tenant_id');
    expect(sql).toContain('COALESCE(a.weight, 1)');
    expect(sql).toContain('g.verified_at IS NOT NULL');
    expect(sql).toContain("a.status = 'released'");
    expect(sql).toContain('g.deleted_at IS NULL');
    expect(sql).not.toContain('JOIN students');
    expect(sql).not.toContain('SUM(g.marks_obtained)');
  });

  it('rounds an exact transcript Decimal midpoint half-up', async () => {
    const service = new GradesTranscriptService(
      {
        students: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'student-1',
            student_enrollments: [],
          }),
        },
        $queryRaw: jest.fn().mockResolvedValue([
          {
            term_id: 'term-1',
            subject_id: 'math',
            subject_name: 'Mathematics',
            subject_code: 'MAT',
            total_points: new Prisma.Decimal('64.225'),
            total_max: new Prisma.Decimal('100'),
          },
        ]),
        terms: {
          findMany: jest
            .fn()
            .mockResolvedValue([
              { id: 'term-1', name: 'Term 1', start_date: null },
            ]),
        },
      } as any,
      gradingCrud() as any,
    );

    const result = await service.generateTranscript('student-1', 'tenant-1');

    expect(result.history[0].subjects[0].percentage).toBe(64.23);
  });

  it('rounds the exact transcript term-average midpoint half-up', () => {
    const transcript = new Map<string, TranscriptTermEntry>([
      [
        'term-1',
        {
          termName: 'Term 1',
          startDate: null,
          subjects: new Map([
            [
              'math',
              {
                name: 'Mathematics',
                code: 'MAT',
                totalPoints: new Prisma.Decimal('64.22'),
                totalMax: new Prisma.Decimal(100),
              },
            ],
            [
              'english',
              {
                name: 'English',
                code: 'ENG',
                totalPoints: new Prisma.Decimal('64.23'),
                totalMax: new Prisma.Decimal(100),
              },
            ],
          ]),
        },
      ],
    ]);

    const result = aggregateTranscriptHistory(transcript, () => 'B');

    expect(result.history[0].termAverage).toBe(64.23);
  });

  it('rounds the exact transcript cumulative midpoint half-up', () => {
    const makeTerm = (
      name: string,
      percentage: string,
    ): TranscriptTermEntry => ({
      termName: name,
      startDate: null,
      subjects: new Map([
        [
          'math',
          {
            name: 'Mathematics',
            code: 'MAT',
            totalPoints: new Prisma.Decimal(percentage),
            totalMax: new Prisma.Decimal(100),
          },
        ],
      ]),
    });
    const transcript = new Map<string, TranscriptTermEntry>([
      ['term-1', makeTerm('Term 1', '64.22')],
      ['term-2', makeTerm('Term 2', '64.23')],
    ]);

    const result = aggregateTranscriptHistory(transcript, () => 'B');

    expect(result.cumulativeAverage).toBe(64.23);
  });
});
