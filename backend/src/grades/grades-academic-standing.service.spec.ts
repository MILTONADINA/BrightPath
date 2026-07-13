import { Test, TestingModule } from '@nestjs/testing';
import { GradesAcademicStandingService } from './grades-academic-standing.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('GradesAcademicStandingService', () => {
  let service: GradesAcademicStandingService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    student_program_enrollments: { findMany: jest.Mock };
    student_course_enrollments: { findMany: jest.Mock };
    grades: { findMany: jest.Mock; groupBy: jest.Mock };
    grading_systems: { findFirst: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      student_program_enrollments: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      student_course_enrollments: { findMany: jest.fn().mockResolvedValue([]) },
      grades: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([]),
      },
      grading_systems: { findFirst: jest.fn().mockResolvedValue(null) },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesAcademicStandingService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradesAcademicStandingService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- gpaRecords / currentGpa -----------------------------------------
  it('gpaRecords returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.gpaRecords(U, 'stu-1')).toEqual([]);
  });

  it('gpaRecords maps program GPA rows and derives standing', async () => {
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'spe1', cumulative_gpa: 3.9, total_credits_earned: 90 },
      { id: 'spe2', cumulative_gpa: null, total_credits_earned: null },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'stu-1' },
      }),
    );
    expect(res[0]).toEqual({
      id: 'spe1',
      gpa_type: 'cumulative',
      gpa: 3.9,
      credits: 90,
      credits_earned: 90,
      academic_standing: 'president_list',
    });
    expect(res[1]).toMatchObject({
      gpa: 0,
      credits: 0,
      academic_standing: 'suspension',
    });
  });

  it('currentGpa scopes to active program enrollments', async () => {
    await service.currentGpa(U, 'stu-1');
    expect(prisma.student_program_enrollments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { tenant_id: T, student_id: 'stu-1', status: 'active' },
      }),
    );
  });

  it('gpaRecords maps mid-range GPAs to good/dean standing', async () => {
    prisma.student_program_enrollments.findMany.mockResolvedValueOnce([
      { id: 'a', cumulative_gpa: 3.6, total_credits_earned: 10 },
      { id: 'b', cumulative_gpa: 2.5, total_credits_earned: 10 },
      { id: 'c', cumulative_gpa: 1.5, total_credits_earned: 10 },
    ]);
    const res = await service.gpaRecords(U, 'stu-1');
    expect(res.map((r) => r.academic_standing)).toEqual([
      'dean_list',
      'good',
      'probation',
    ]);
  });

  // ---- calculateGpa ----------------------------------------------------
  it('calculateGpa returns a zero result without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.calculateGpa(U, 'stu-1', {})).toEqual({
      student_id: 'stu-1',
      cumulative_gpa: 0,
      total_credits: 0,
      total_grade_points: 0,
    });
  });

  it('calculateGpa weights points by credits, skips ungradeable + zero-credit rows', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'A',
        credits_earned: 3,
        semester_id: 'sem-1',
        courses: { credit_hours: 3 },
      },
      {
        grade: 'B',
        credits_earned: null,
        semester_id: 'sem-2',
        courses: { credit_hours: 4 },
      },
      {
        grade: 'W',
        credits_earned: 2,
        semester_id: 'sem-1',
        courses: { credit_hours: 2 },
      },
      {
        grade: 'C',
        credits_earned: 0,
        semester_id: 'sem-1',
        courses: { credit_hours: 0 },
      },
    ]);
    const res = await service.calculateGpa(U, 'stu-1', { termId: 'sem-1' });
    // (4*3 + 3*4) / (3+4) = 24/7 = 3.43
    expect(res).toEqual({
      student_id: 'stu-1',
      cumulative_gpa: 3.43,
      total_credits: 7,
      total_grade_points: 24,
      term_gpa: 4, // only the A (sem-1, 3 credits) counts
    });
  });

  it('calculateGpa omits term_gpa when no termId is given', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'A',
        credits_earned: 2,
        semester_id: 's',
        courses: { credit_hours: 2 },
      },
    ]);
    const res = await service.calculateGpa(U, 'stu-1', {});
    expect(res).not.toHaveProperty('term_gpa');
    expect(res.cumulative_gpa).toBe(4);
  });

  it('calculateGpa yields zeros when nothing is gradeable', async () => {
    prisma.student_course_enrollments.findMany.mockResolvedValueOnce([
      {
        grade: 'W',
        credits_earned: 3,
        semester_id: 'x',
        courses: { credit_hours: 3 },
      },
    ]);
    const res = await service.calculateGpa(U, 'stu-1', { termId: 'x' });
    expect(res).toMatchObject({
      cumulative_gpa: 0,
      total_credits: 0,
      term_gpa: 0,
    });
  });

  // ---- performance -----------------------------------------------------
  it('performance returns the empty summary without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.performance(U, 'stu-1')).toEqual({
      average: 0,
      averageGrade: '-',
      totalSubjects: 0,
      passedSubjects: 0,
    });
  });

  it('performance returns the empty summary when there are no grades', async () => {
    expect(await service.performance(U, 'stu-1')).toMatchObject({ average: 0 });
  });

  it('performance computes average, pass count, class average and rank', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        subject_id: 's1',
        class_section_id: 'cs1',
        percentage: 80,
        marks_obtained: 80,
        max_marks: 100,
      },
      {
        subject_id: 's1',
        class_section_id: 'cs1',
        percentage: 60,
        marks_obtained: 60,
        max_marks: 100,
      },
      {
        subject_id: 's2',
        class_section_id: 'cs1',
        percentage: 40,
        marks_obtained: 40,
        max_marks: 100,
      },
    ]);
    prisma.grades.groupBy.mockResolvedValueOnce([
      { student_id: 'stu-1', _avg: { percentage: 60 } },
      { student_id: 'other', _avg: { percentage: 90 } },
    ]);
    const res = await service.performance(U, 'stu-1');
    expect(res).toEqual({
      average: 60,
      averageGrade: 'D',
      totalSubjects: 2,
      passedSubjects: 1,
      rank: 2,
      classAverage: 75,
    });
  });

  it('performance falls back to marks when percentage is null and handles no peers', async () => {
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        subject_id: 's1',
        class_section_id: 'cs1',
        percentage: null,
        marks_obtained: 45,
        max_marks: 90,
      },
    ]);
    prisma.grades.groupBy.mockResolvedValueOnce([]);
    const res = await service.performance(U, 'stu-1', 'term-9');
    expect(prisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({ term_id: 'term-9' }),
      }),
    );
    expect(res).toMatchObject({
      average: 50, // 45/90*100
      averageGrade: 'E',
      passedSubjects: 1,
      rank: 1,
      classAverage: undefined,
    });
  });
});
