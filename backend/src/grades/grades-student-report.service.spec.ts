import { Test, TestingModule } from '@nestjs/testing';
import { GradesStudentReportService } from './grades-student-report.service';
import { GradesCrudService } from './grades-crud.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

// Join the literal SQL fragments of the Prisma.sql passed to $queryRaw so tests
// can lock the aggregate shape (AVG/SUM/GROUP BY, and crucially NO row cap).
const sqlOf = (mock: jest.Mock, i = 0) =>
  (mock.mock.calls[i][0] as { strings: string[] }).strings.join(' ');

describe('GradesStudentReportService', () => {
  let service: GradesStudentReportService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    grades: { findMany: jest.Mock; groupBy: jest.Mock };
    terms: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
  };
  const crud = {
    loadGradeRanges: jest.fn().mockResolvedValue(null),
    calculateLetterGrade: jest.fn((p: number) => (p >= 50 ? 'C' : 'F')),
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      grades: {
        // findMany must never be used on the aggregate path — it carried the
        // biased take:1000 cap. Kept only so tests can assert it is not called.
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      terms: { findMany: jest.fn().mockResolvedValue([]) },
      $queryRaw: jest.fn().mockResolvedValue([]),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesStudentReportService,
        { provide: PrismaService, useValue: prisma },
        { provide: GradesCrudService, useValue: crud },
      ],
    }).compile();
    service = module.get(GradesStudentReportService);
  });

  afterEach(() => jest.clearAllMocks());

  it('gradeCard averages percentages per subject + overall', async () => {
    // One DB-side AVG row per subject (computed over the FULL grade set).
    prisma.$queryRaw.mockResolvedValueOnce([
      { subject_id: 's1', name: 'Math', avg_pct: 70 },
      { subject_id: 's2', name: 'English', avg_pct: 40 },
    ]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res.subjects).toEqual([
      { name: 'Math', score: 70, grade: 'C' },
      { name: 'English', score: 40, grade: 'F' },
    ]);
    expect(res.overallAverage).toBe(55); // (70 + 40) / 2
  });

  it('gradeCard aggregates DB-side over the FULL set with no row cap', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { subject_id: 's1', name: 'Math', avg_pct: 73.5 },
    ]);
    const res = await service.gradeCard(U, 'stu-1');
    // The DB average is used verbatim (rounded) — never a JS re-average of a
    // capped page, which is what take:1000 produced.
    expect(res.subjects[0].score).toBe(73.5);
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
    const sql = sqlOf(prisma.$queryRaw);
    expect(sql).toMatch(/AVG\(/);
    expect(sql).toMatch(/GROUP BY/i);
    expect(sql).not.toMatch(/LIMIT/i);
    // pct marks-fallback preserved DB-side (percentage NULL / max_marks 0).
    expect(sql).toMatch(/COALESCE\(g\.percentage/);
    expect(sql).toMatch(/max_marks > 0/);
  });

  it('gradeCard fails closed without a tenant (no query issued)', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.gradeCard(U, 'stu-1')).toEqual({
      subjects: [],
      overallAverage: 0,
    });
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('gradeCard returns empty subjects + 0 average when no grades', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res).toEqual({ subjects: [], overallAverage: 0 });
  });

  it('gradeCard defaults a null subject name to "Subject"', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([
      { subject_id: 's9', name: null, avg_pct: 0 },
    ]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res.subjects[0]).toMatchObject({ name: 'Subject', score: 0 });
  });

  it('subjectPerformance maps terms to slots + computes class position', async () => {
    prisma.terms.findMany.mockResolvedValueOnce([{ id: 't1' }, { id: 't2' }]);
    // Per-(subject, term, section) sum+count rows from the DB-side aggregate.
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        subject_id: 's1',
        term_id: 't1',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 80,
        n: 1,
      },
      {
        subject_id: 's1',
        term_id: 't2',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 60,
        n: 1,
      },
    ]);
    // one classmate scores higher → position 2. R68-04: positions are resolved
    // from ONE groupBy keyed by (subject_id, class_section_id, student_id), so
    // the peer rows must carry the subject + class-section.
    prisma.grades.groupBy.mockResolvedValueOnce([
      {
        subject_id: 's1',
        class_section_id: 'cs1',
        student_id: 'stu-1',
        _avg: { percentage: 70 },
      },
      {
        subject_id: 's1',
        class_section_id: 'cs1',
        student_id: 'other',
        _avg: { percentage: 90 },
      },
    ]);
    const res = await service.subjectPerformance(U, 'stu-1');
    expect(res).toHaveLength(1);
    expect(res[0]).toMatchObject({
      subject: 'Math',
      term1: 80,
      term2: 60,
      term3: null,
      average: 70,
      position: 2,
    });
  });

  it('subjectPerformance averages the FULL term/subject set DB-side (no row cap)', async () => {
    prisma.terms.findMany.mockResolvedValueOnce([
      { id: 't1' },
      { id: 't2' },
      { id: 't3' },
    ]);
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        subject_id: 's1',
        term_id: 't1',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 170,
        n: 2,
      },
      {
        subject_id: 's1',
        term_id: 't2',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 60,
        n: 1,
      },
    ]);
    prisma.grades.groupBy.mockResolvedValueOnce([]);
    const res = await service.subjectPerformance(U, 'stu-1');
    // term1 averages BOTH rows of the term (170/2 = 85), not a sampled row.
    expect(res[0].term1).toBe(85);
    expect(res[0].term2).toBe(60);
    // overall is row-weighted across all 3 rows: 230/3 = 76.67.
    expect(res[0].average).toBe(76.67);
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
    const sql = sqlOf(prisma.$queryRaw);
    expect(sql).toMatch(/SUM\(/);
    expect(sql).toMatch(/COUNT\(\*\)/);
    expect(sql).toMatch(/GROUP BY g\.subject_id, g\.term_id/);
    expect(sql).not.toMatch(/LIMIT/i);
  });

  it('subjectPerformance returns [] with no grades / no tenant', async () => {
    expect(await service.subjectPerformance(U, 'stu-1')).toEqual([]);
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.subjectPerformance(U, 'stu-1')).toEqual([]);
  });

  it('subjectPerformance leaves later-term slots null and ignores unmapped terms', async () => {
    // Only one term mapped to slot 0; the t-unmapped cell has no slot (its rows
    // still feed the subject overall, matching the prior avg(all) semantics).
    prisma.terms.findMany.mockResolvedValueOnce([{ id: 't1' }]);
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        subject_id: 's1',
        term_id: 't1',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 80,
        n: 1,
      },
      {
        subject_id: 's1',
        term_id: 't-unmapped',
        class_section_id: 'cs1',
        name: 'Math',
        sum_pct: 50,
        n: 1,
      },
    ]);
    // groupBy with a null _avg.percentage exercises the ?? 0 fallback.
    prisma.grades.groupBy.mockResolvedValueOnce([
      { student_id: 'stu-1', _avg: { percentage: null } },
    ]);
    const res = await service.subjectPerformance(U, 'stu-1');
    expect(res[0]).toMatchObject({
      subject: 'Math',
      term1: 80,
      term2: null,
      term3: null,
      position: 1,
    });
  });

  it('subjectPerformance defaults a null subject name to "Subject"', async () => {
    prisma.terms.findMany.mockResolvedValueOnce([{ id: 't1' }]);
    prisma.$queryRaw.mockResolvedValueOnce([
      {
        subject_id: 's2',
        term_id: 't1',
        class_section_id: 'cs2',
        name: null,
        sum_pct: 70,
        n: 1,
      },
    ]);
    prisma.grades.groupBy.mockResolvedValueOnce([]);
    const res = await service.subjectPerformance(U, 'stu-1');
    expect(res[0].subject).toBe('Subject');
  });
});
