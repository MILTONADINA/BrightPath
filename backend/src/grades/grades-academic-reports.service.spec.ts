import { Test, TestingModule } from '@nestjs/testing';
import { GradesAcademicReportsService } from './grades-academic-reports.service';
import { PrismaService } from '../prisma/prisma.service';

const U = 'user-1';
const T = 'tenant-1';

describe('GradesAcademicReportsService', () => {
  let service: GradesAcademicReportsService;
  let prisma: {
    profiles: { findUnique: jest.Mock };
    assessments: { findMany: jest.Mock };
    grades: { groupBy: jest.Mock; findMany: jest.Mock };
    programs: { findFirst: jest.Mock; findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      profiles: { findUnique: jest.fn().mockResolvedValue({ tenant_id: T }) },
      assessments: { findMany: jest.fn().mockResolvedValue([]) },
      grades: {
        groupBy: jest.fn().mockResolvedValue([]),
        findMany: jest.fn().mockResolvedValue([]),
      },
      programs: {
        findFirst: jest.fn().mockResolvedValue(null),
        findMany: jest.fn().mockResolvedValue([]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesAcademicReportsService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get(GradesAcademicReportsService);
  });

  afterEach(() => jest.clearAllMocks());

  // ---- assessmentCoverage ----------------------------------------------
  it('assessmentCoverage returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.assessmentCoverage(U)).toEqual([]);
  });

  it('assessmentCoverage returns [] when no assessments exist', async () => {
    expect(await service.assessmentCoverage(U)).toEqual([]);
  });

  it('assessmentCoverage aggregates per subject, computes coverage, filters by class', async () => {
    prisma.assessments.findMany.mockResolvedValueOnce([
      { id: 'a1', subject_id: 's1', subjects: { name: 'Math' } },
      { id: 'a2', subject_id: 's1', subjects: { name: 'Math' } },
      { id: 'a3', subject_id: 's2', subjects: null },
      { id: 'a4', subject_id: null, subjects: null }, // defensive skip branch
    ]);
    prisma.grades.groupBy.mockResolvedValueOnce([{ assessment_id: 'a1' }]);
    const res = await service.assessmentCoverage(U, 'class-1');
    expect(prisma.assessments.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: T,
          class_section_id: 'class-1',
        }),
      }),
    );
    expect(res).toEqual([
      {
        subject_id: 's1',
        subject_name: 'Math',
        total_assessments: 2,
        graded_count: 1,
        coverage_rate: 50,
      },
      {
        subject_id: 's2',
        subject_name: 'Subject',
        total_assessments: 1,
        graded_count: 0,
        coverage_rate: 0,
      },
    ]);
  });

  // ---- programRequirements ---------------------------------------------
  it('programRequirements returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.programRequirements(U)).toEqual([]);
  });

  it('programRequirements splits core/elective and maps fields', async () => {
    prisma.programs.findMany.mockResolvedValueOnce([
      {
        id: 'p1',
        program_name: 'BSc CS',
        program_type: 'undergraduate',
        credit_hours_required: 120,
        program_courses: [
          { is_core: true, courses: { course_code: 'CS101' } },
          { is_core: false, courses: { course_code: 'CS200' } },
        ],
      },
      {
        id: 'p2',
        program_name: 'Cert',
        program_type: null,
        credit_hours_required: null,
        program_courses: [],
      },
    ]);
    const res = await service.programRequirements(U);
    expect(prisma.programs.findFirst).not.toHaveBeenCalled();
    expect(res[0]).toEqual({
      id: 'p1',
      program_id: 'p1',
      program_name: 'BSc CS',
      category: 'undergraduate',
      min_credits: 120,
      required_courses: ['CS101'],
      elective_courses: ['CS200'],
    });
    expect(res[1]).toMatchObject({ category: 'General', min_credits: 0 });
  });

  it('programRequirements applies programId filter only when it is a real program', async () => {
    prisma.programs.findFirst.mockResolvedValueOnce({ id: 'p1' });
    await service.programRequirements(U, 'p1');
    expect(prisma.programs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: T, id: 'p1' } }),
    );
  });

  it('programRequirements ignores a programId that is not a tenant program', async () => {
    prisma.programs.findFirst.mockResolvedValueOnce(null);
    await service.programRequirements(U, 'bogus');
    expect(prisma.programs.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { tenant_id: T } }),
    );
  });

  // ---- recentGradesWithAssessments -------------------------------------
  it('recentGradesWithAssessments returns [] without a tenant', async () => {
    prisma.profiles.findUnique.mockResolvedValueOnce(null);
    expect(await service.recentGradesWithAssessments(U, 'stu-1')).toEqual([]);
  });

  it('recentGradesWithAssessments maps score, grade, subject and assessment', async () => {
    const date = new Date('2026-01-02T00:00:00.000Z');
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        id: 'g1',
        marks_obtained: 88,
        letter_grade: 'A',
        subjects: { id: 's1', name: 'Math', code: 'MATH' },
        assessments: {
          id: 'a1',
          name: 'Mid',
          max_marks: 100,
          date,
          due_date: null,
        },
      },
      {
        id: 'g2',
        marks_obtained: 40,
        letter_grade: null,
        subjects: null,
        assessments: null,
      },
    ]);
    const res = await service.recentGradesWithAssessments(U, 'stu-1', 2);
    expect(res[0]).toEqual({
      id: 'g1',
      score: 88,
      grade: 'A',
      subjects: { id: 's1', name: 'Math', code: 'MATH' },
      assessments: {
        id: 'a1',
        name: 'Mid',
        total_marks: 100,
        date: date.toISOString(),
      },
    });
    expect(res[1]).toEqual({
      id: 'g2',
      score: 40,
      grade: undefined,
      subjects: { id: '', name: 'Subject', code: undefined },
      assessments: null,
    });
  });

  it('recentGradesWithAssessments clamps the limit into 1..100', async () => {
    await service.recentGradesWithAssessments(U, 'stu-1', 500);
    expect(prisma.grades.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ take: 100 }),
    );
  });

  it('recentGradesWithAssessments falls back to due_date when date is null', async () => {
    const due = new Date('2026-03-04T00:00:00.000Z');
    prisma.grades.findMany.mockResolvedValueOnce([
      {
        id: 'g3',
        marks_obtained: 70,
        letter_grade: 'B',
        subjects: { id: 's2', name: 'Bio', code: null },
        assessments: {
          id: 'a2',
          name: 'Final',
          max_marks: 50,
          date: null,
          due_date: due,
        },
      },
    ]);
    const res = await service.recentGradesWithAssessments(U, 'stu-1');
    expect(res[0].assessments?.date).toBe(due.toISOString());
    expect(res[0].subjects.code).toBeUndefined();
  });
});
