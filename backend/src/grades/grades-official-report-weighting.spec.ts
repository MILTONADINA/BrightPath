import { Prisma } from '@prisma/client';
import { GradesReportsService } from './grades-reports.service';
import { GradesTranscriptService } from './grades-transcript.service';
import {
  aggregateTranscriptHistory,
  TranscriptTermEntry,
} from './grades-transcript-aggregation.helper';
import {
  freezeSourceRows,
  gpaContentAddress,
  type GpaSourceRow,
} from './gpa-projection.helper';
import { appendGpaProjectionVersion } from './gpa-projection-write.helper';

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
            organization_id: 'org-a',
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
    expect(crud.loadGradeRanges).toHaveBeenCalledWith('tenant-1', 'org-a');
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

/**
 * PRODUCT-D3 trace anchor, US-90.5 (BP-BLUEPRINT-0583-001). The official GPA
 * projection is content-addressed over the rule version, the scale and the frozen
 * course results: the same frozen inputs give the same sha256 address in any read
 * order. A source correction appends version n+1 that names version n as its
 * supersedes link, with the audit row in the same transaction; version n is kept
 * unchanged, and an unchanged recompute writes nothing.
 */
describe('official report weighting', () => {
  const TENANT = 'tenant-A';
  const STUDENT = 'student-1';
  const SCALE = [
    { letter: 'A', points: 4 },
    { letter: 'B', points: 3 },
    { letter: 'C', points: 2 },
  ];
  const RULE = {
    attempted_vs_earned: 'earned_credits',
    repeats: 'latest_attempt',
  };
  const row = (id: string, grade: string, credits: number): GpaSourceRow => ({
    id,
    grade,
    credits_earned: new Prisma.Decimal(credits),
    semester_id: 's1',
    courses: { credit_hours: credits },
  });
  const address = (rows: GpaSourceRow[]) =>
    gpaContentAddress({
      ruleVersionNo: 1,
      rule: RULE,
      scale: SCALE,
      source: freezeSourceRows(rows, SCALE).frozen,
    });

  function projectionStore() {
    const rows: Array<Record<string, any>> = [];
    const events: string[] = [];
    const tx = {
      gpa_projections: {
        findFirst: jest.fn(
          async () =>
            [...rows].sort((a, b) => b.version_no - a.version_no)[0] ?? null,
        ),
        create: jest.fn(async ({ data }: any) => {
          events.push('create');
          const created = { id: `proj-${rows.length + 1}`, ...data };
          rows.push(created);
          return created;
        }),
      },
    };
    const prisma = {
      $transaction: jest.fn(async (fn: (t: typeof tx) => unknown) => {
        events.push('begin');
        const result = await fn(tx);
        events.push('commit');
        return result;
      }),
    };
    const audit = {
      logAwait: jest.fn(async (_entry: unknown, opts: { tx?: unknown }) => {
        events.push(opts?.tx === tx ? 'audit-in-tx' : 'audit-outside-tx');
      }),
    };
    return { rows, events, prisma, audit };
  }
  const append = (
    store: ReturnType<typeof projectionStore>,
    contentAddress: string,
    intentId: string,
  ) =>
    appendGpaProjectionVersion(store.prisma as never, store.audit as never, {
      tenantId: TENANT,
      userId: 'registrar-1',
      studentId: STUDENT,
      intentId,
      ruleVersionNo: 1,
      address: contentAddress,
      sourceCount: 2,
      summary: { cumulativeGpa: 3.5, totalCredits: 6, totalGradePoints: 21 },
    });

  it('BP-BLUEPRINT-0583-AC-001 reproduces the same content-addressed projection and supersedes atomically on correction', async () => {
    const frozenRows = [row('b', 'B', 3), row('a', 'A', 3)];
    const first = address(frozenRows);
    expect(first).toMatch(/^sha256:[0-9a-f]{64}$/);
    // Replay in another order (another process) gives the identical address.
    expect(address([...frozenRows].reverse())).toBe(first);
    // A corrected source result changes the address.
    const corrected = address([row('b', 'C', 3), row('a', 'A', 3)]);
    expect(corrected).not.toBe(first);

    const store = projectionStore();
    const v1 = await append(store, first, 'intent-1');
    const v1Snapshot = JSON.stringify(v1);
    // Recomputing the same frozen inputs writes nothing and returns version 1.
    await expect(append(store, first, 'intent-2')).resolves.toBe(v1);
    expect(store.rows).toHaveLength(1);

    const v2 = await append(store, corrected, 'intent-3');
    expect(v2).toMatchObject({
      version_no: 2,
      supersedes: v1.id,
      content_address: corrected,
    });
    // Version 1 is retained unchanged; the link and its audit row commit together.
    expect(JSON.stringify(store.rows[0])).toBe(v1Snapshot);
    expect(store.events.slice(-4)).toEqual([
      'begin',
      'create',
      'audit-in-tx',
      'commit',
    ]);
    expect(store.events).not.toContain('audit-outside-tx');
  });
});
