import { Test, TestingModule } from '@nestjs/testing';
import { GradesStudentStatsService } from './grades-student-stats.service';
import { GradesCrudService } from './grades-crud.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

const grade = (over: Record<string, unknown> = {}) => ({
  subject_id: 's1',
  percentage: 80,
  marks_obtained: 80,
  max_marks: 100,
  letter_grade: 'B',
  entered_at: new Date('2026-01-10T00:00:00.000Z'),
  subjects: { name: 'Math', code: 'MTH' },
  assessments: {
    id: 'a1',
    name: 'Test 1',
    due_date: new Date('2026-01-09T00:00:00.000Z'),
    courses: { course_name: 'Mathematics' },
  },
  ...over,
});

describe('GradesStudentStatsService', () => {
  let service: GradesStudentStatsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    grades: { findMany: jest.Mock; count: jest.Mock; aggregate: jest.Mock };
  };
  const crud = {
    loadGradeRanges: jest.fn().mockResolvedValue(null),
    calculateLetterGrade: jest.fn((p: number) => (p >= 50 ? 'C' : 'F')),
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'student-1', organization_id: 'org-a' }),
      },
      grades: {
        findMany: jest.fn().mockResolvedValue([]),
        // Full-set aggregates: total count, pass count, average.
        count: jest.fn().mockResolvedValue(0),
        aggregate: jest.fn().mockResolvedValue({ _avg: { percentage: null } }),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesStudentStatsService,
        { provide: PrismaService, useValue: prisma },
        { provide: GradesCrudService, useValue: crud },
      ],
    }).compile();
    service = module.get(GradesStudentStatsService);
  });

  afterEach(() => jest.clearAllMocks());

  const mockGradeReads = (rows: Array<ReturnType<typeof grade>>) => {
    const identified = rows.map((row, index) => ({
      id: `grade-${index}`,
      ...row,
    }));
    prisma.grades.findMany.mockImplementation(
      ({
        orderBy,
        cursor,
        skip = 0,
        take,
      }: {
        orderBy?: { entered_at?: string };
        cursor?: { id: string };
        skip?: number;
        take: number;
      }) => {
        if (orderBy?.entered_at) {
          return Promise.resolve(identified.slice(0, take));
        }
        const cursorIndex = cursor
          ? identified.findIndex((row) => row.id === cursor.id)
          : 0;
        const start = cursor ? cursorIndex + skip : 0;
        return Promise.resolve(identified.slice(start, start + take));
      },
    );
  };

  it('fails closed (empty result) without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    const res = await service.studentStats(U, 'stu-1');
    expect(res).toEqual({
      averagePercentage: 0,
      passRate: 0,
      totalAssessments: 0,
      trend: 'stable',
      trendPercentage: 0,
      subjectStats: [],
      recentAssessments: [],
    });
    expect(prisma.grades.findMany).not.toHaveBeenCalled();
  });

  it('returns the empty result when the student has no grades', async () => {
    const res = await service.studentStats(U, 'stu-1');
    expect(res.totalAssessments).toBe(0);
    expect(res.subjectStats).toEqual([]);
  });

  it('aggregates average, pass rate, subjects and recent assessments', async () => {
    // Totals/avg/passRate come from the uncapped count()/aggregate() calls;
    // subjects come from a complete paged read; recent list keeps its window.
    prisma.grades.count.mockImplementation(
      ({ where }: { where: { percentage?: { gte?: number } } }) =>
        Promise.resolve(where.percentage?.gte === 50 ? 1 : 2),
    );
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 60 } });
    mockGradeReads([
      grade({ percentage: 80, marks_obtained: 80 }),
      grade({
        subject_id: 's2',
        percentage: 40,
        marks_obtained: 40,
        subjects: { name: 'English', code: 'ENG' },
      }),
    ]);
    const res = await service.studentStats(U, 'stu-1');
    expect(res.totalAssessments).toBe(2);
    expect(res.averagePercentage).toBe(60); // _avg over the full set
    expect(res.passRate).toBe(50); // 1 of 2 >= 50
    expect(res.subjectStats).toEqual([
      { code: 'MTH', name: 'Math', average: 80, grade: 'C', count: 1 },
      { code: 'ENG', name: 'English', average: 40, grade: 'F', count: 1 },
    ]);
    expect(res.recentAssessments[0]).toMatchObject({
      id: 'a1',
      name: 'Test 1',
      courseName: 'Mathematics',
      score: 80,
      totalMarks: 100,
      grade: 'B',
    });
  });

  it('flags an improving trend when recent grades beat older ones', async () => {
    // Trend is derived from the ordered window rows; findMany is desc so the
    // first half (recent) is high, the second half low.
    prisma.grades.count.mockResolvedValue(2);
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 70 } });
    mockGradeReads([
      grade({ percentage: 90, marks_obtained: 90 }),
      grade({ percentage: 50, marks_obtained: 50 }),
    ]);
    const res = await service.studentStats(U, 'stu-1');
    expect(res.trend).toBe('improving');
    expect(res.trendPercentage).toBeGreaterThan(0);
  });

  it('flags a declining trend when recent grades trail older ones', async () => {
    prisma.grades.count.mockResolvedValue(2);
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 65 } });
    mockGradeReads([
      grade({ percentage: 40, marks_obtained: 40 }),
      grade({ percentage: 90, marks_obtained: 90 }),
    ]);
    const res = await service.studentStats(U, 'stu-1');
    expect(res.trend).toBe('declining');
  });

  it('passes the term filter through to every query and tolerates null relations', async () => {
    prisma.grades.count.mockResolvedValue(1);
    prisma.grades.aggregate.mockResolvedValueOnce({ _avg: { percentage: 50 } });
    mockGradeReads([
      grade({
        percentage: null,
        marks_obtained: 30,
        max_marks: 60,
        letter_grade: null,
        subjects: null,
        assessments: null,
      }),
    ]);
    const res = await service.studentStats(U, 'stu-1', 'term-9');
    // term_id must scope the aggregate path AND the window, not just findMany.
    expect(prisma.grades.count).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ term_id: 'term-9' }),
      }),
    );
    expect(prisma.grades.aggregate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ term_id: 'term-9' }),
        _avg: { percentage: true },
      }),
    );
    expect(prisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ term_id: 'term-9' }),
      }),
    );
    // _avg drives averagePercentage; subject/recent still fall back per-row.
    expect(res.averagePercentage).toBe(50);
    expect(res.subjectStats[0]).toMatchObject({ name: 'Subject', code: '' });
    expect(res.recentAssessments[0]).toMatchObject({ id: 's1', grade: 'C' });
  });

  it('reports FULL-SET totals from count/aggregate, never the capped page (locking test)', async () => {
    // Simulate a student whose history far exceeds the bounded window: the
    // findMany page returns only 2 rows, but the uncapped count()/aggregate()
    // report the true 5000-row totals. Regression guard for the
    // sample-then-aggregate bug — totals must NOT be rows.length.
    prisma.grades.count.mockImplementation(
      ({ where }: { where: { percentage?: { gte?: number } } }) =>
        Promise.resolve(where.percentage?.gte === 50 ? 3800 : 5000),
    );
    prisma.grades.aggregate.mockResolvedValueOnce({
      _avg: { percentage: 72.5 },
    });
    mockGradeReads([
      grade({ percentage: 80, marks_obtained: 80 }),
      grade({ percentage: 40, marks_obtained: 40 }),
    ]);
    const res = await service.studentStats(U, 'stu-1');
    expect(res.totalAssessments).toBe(5000); // count(), not rows.length (=2)
    expect(res.averagePercentage).toBe(72.5); // _avg over the full set
    expect(res.passRate).toBe(76); // 3800 / 5000 * 100

    // The aggregate path carries NO row cap.
    const aggArg = prisma.grades.aggregate.mock.calls[0][0];
    expect(aggArg).not.toHaveProperty('take');
    expect(aggArg._avg).toEqual({ percentage: true });
    prisma.grades.count.mock.calls.forEach(([arg]) =>
      expect(arg).not.toHaveProperty('take'),
    );
  });

  it('builds per-subject statistics from every page, not the recent 1000 rows', async () => {
    const rows = Array.from({ length: 1001 }, (_, index) =>
      grade(
        index === 1000
          ? {
              subject_id: 'science',
              percentage: 20,
              marks_obtained: 20,
              subjects: { name: 'Science', code: 'SCI' },
            }
          : { percentage: 80, marks_obtained: 80 },
      ),
    );
    prisma.grades.count.mockImplementation(
      ({ where }: { where: { percentage?: { gte?: number } } }) =>
        Promise.resolve(where.percentage?.gte === 50 ? 1000 : 1001),
    );
    prisma.grades.aggregate.mockResolvedValueOnce({
      _avg: { percentage: 79.94 },
    });
    mockGradeReads(rows);

    const result = await service.studentStats(U, 'stu-1');

    // INV-TRUTH-004 regression: the 1001st row creates a real second subject.
    expect(result.subjectStats).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ code: 'SCI', count: 1, average: 20 }),
      ]),
    );
    expect(result.subjectStats).toHaveLength(2);
    expect(prisma.grades.findMany).toHaveBeenCalledTimes(4);
  });
});
