import { Test, TestingModule } from '@nestjs/testing';
import { GradesStudentReportService } from './grades-student-report.service';
import { GradesCrudService } from './grades-crud.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('GradesStudentReportService', () => {
  let service: GradesStudentReportService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    grades: { findMany: jest.Mock; groupBy: jest.Mock };
    terms: { findMany: jest.Mock };
  };
  const crud = {
    loadGradeRanges: jest.fn().mockResolvedValue(null),
    calculateLetterGrade: jest.fn((p: number) => (p >= 50 ? 'C' : 'F')),
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      grades: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      terms: { findMany: jest.fn().mockResolvedValue([]) },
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
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        subject_id: 's1',
        percentage: 80,
        marks_obtained: 80,
        max_marks: 100,
        subjects: { name: 'Math' },
      },
      {
        subject_id: 's1',
        percentage: 60,
        marks_obtained: 60,
        max_marks: 100,
        subjects: { name: 'Math' },
      },
      {
        subject_id: 's2',
        percentage: 40,
        marks_obtained: 40,
        max_marks: 100,
        subjects: { name: 'English' },
      },
    ]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res.subjects).toEqual([
      { name: 'Math', score: 70, grade: 'C' },
      { name: 'English', score: 40, grade: 'F' },
    ]);
    expect(res.overallAverage).toBe(55); // (70 + 40) / 2
  });

  it('gradeCard falls back to marks when percentage is null', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        subject_id: 's1',
        percentage: null,
        marks_obtained: 45,
        max_marks: 90,
        subjects: { name: 'Bio' },
      },
    ]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res.subjects[0].score).toBe(50); // 45/90 * 100
  });

  it('gradeCard fails closed without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.gradeCard(U, 'stu-1')).toEqual({
      subjects: [],
      overallAverage: 0,
    });
  });

  it('subjectPerformance maps terms to slots + computes class position', async () => {
    prisma.terms.findMany.mockResolvedValueOnce([{ id: 't1' }, { id: 't2' }]);
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        subject_id: 's1',
        term_id: 't1',
        class_section_id: 'cs1',
        percentage: 80,
        marks_obtained: 80,
        max_marks: 100,
        subjects: { name: 'Math' },
      },
      {
        subject_id: 's1',
        term_id: 't2',
        class_section_id: 'cs1',
        percentage: 60,
        marks_obtained: 60,
        max_marks: 100,
        subjects: { name: 'Math' },
      },
    ]);
    // one classmate scores higher → position 2. R68-04: positions are now
    // resolved from ONE groupBy keyed by (subject_id, class_section_id,
    // student_id), so the peer rows must carry the subject + class-section.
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

  it('subjectPerformance returns [] with no grades / no tenant', async () => {
    expect(await service.subjectPerformance(U, 'stu-1')).toEqual([]);
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.subjectPerformance(U, 'stu-1')).toEqual([]);
  });

  it('gradeCard returns empty subjects + 0 average when no grades', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res).toEqual({ subjects: [], overallAverage: 0 });
  });

  it('gradeCard scores 0 when max_marks is 0 and percentage null, defaults subject name', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        subject_id: 's9',
        percentage: null,
        marks_obtained: 30,
        max_marks: 0,
        subjects: null,
      },
    ]);
    const res = await service.gradeCard(U, 'stu-1');
    expect(res.subjects[0]).toMatchObject({ name: 'Subject', score: 0 });
  });

  it('subjectPerformance leaves later-term slots null and ignores unmapped terms', async () => {
    // Only one term mapped to slot 0; the t-extra grade has no slot (ignored).
    prisma.terms.findMany.mockResolvedValueOnce([{ id: 't1' }]);
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        subject_id: 's1',
        term_id: 't1',
        class_section_id: 'cs1',
        percentage: 80,
        marks_obtained: 80,
        max_marks: 100,
        subjects: { name: 'Math' },
      },
      {
        subject_id: 's1',
        term_id: 't-unmapped',
        class_section_id: 'cs1',
        percentage: 50,
        marks_obtained: 50,
        max_marks: 100,
        subjects: { name: 'Math' },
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
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        subject_id: 's2',
        term_id: 't1',
        class_section_id: 'cs2',
        percentage: 70,
        marks_obtained: 70,
        max_marks: 100,
        subjects: null,
      },
    ]);
    prisma.grades.groupBy.mockResolvedValueOnce([]);
    const res = await service.subjectPerformance(U, 'stu-1');
    expect(res[0].subject).toBe('Subject');
  });
});
