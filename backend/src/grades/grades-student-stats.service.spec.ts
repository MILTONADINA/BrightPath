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
    grades: { findMany: jest.Mock };
  };
  const crud = {
    loadGradeRanges: jest.fn().mockResolvedValue(null),
    calculateLetterGrade: jest.fn((p: number) => (p >= 50 ? 'C' : 'F')),
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      grades: { findMany: jest.fn().mockResolvedValue([]) },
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
    prisma.grades.findMany.mockResolvedValueOnce([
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
    expect(res.averagePercentage).toBe(60); // (80 + 40) / 2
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
    // findMany is ordered desc; first half (recent) high, second half low.
    prisma.grades.findMany.mockResolvedValueOnce([
      grade({ percentage: 90, marks_obtained: 90 }),
      grade({ percentage: 50, marks_obtained: 50 }),
    ]);
    const res = await service.studentStats(U, 'stu-1');
    expect(res.trend).toBe('improving');
    expect(res.trendPercentage).toBeGreaterThan(0);
  });

  it('flags a declining trend when recent grades trail older ones', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([
      grade({ percentage: 40, marks_obtained: 40 }),
      grade({ percentage: 90, marks_obtained: 90 }),
    ]);
    const res = await service.studentStats(U, 'stu-1');
    expect(res.trend).toBe('declining');
  });

  it('passes the term filter through to the query and tolerates null relations', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([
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
    expect(prisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ term_id: 'term-9' }),
      }),
    );
    // percentage null → 30/60*100 = 50; falls back to crud grade + subject id.
    expect(res.averagePercentage).toBe(50);
    expect(res.subjectStats[0]).toMatchObject({ name: 'Subject', code: '' });
    expect(res.recentAssessments[0]).toMatchObject({ id: 's1', grade: 'C' });
  });
});
