import { Test, TestingModule } from '@nestjs/testing';
import { GradesTeacherStatsService } from './grades-teacher-stats.service';
import { GradesTeacherResolverService } from './grades-teacher-resolver.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GradesTeacherStatsService', () => {
  let service: GradesTeacherStatsService;

  const mockPrisma = {
    assessments: { count: jest.fn() },
    assignment_submissions: { count: jest.fn() },
    grades: { aggregate: jest.fn() },
  };
  const mockResolver = {
    resolveStaffId: jest.fn(),
    getTeacherClassSubjects: jest.fn(),
  };

  const EMPTY = {
    ungradedSubmissions: 0,
    upcomingAssessments: 0,
    totalAssessments: 0,
    averageClassScore: null,
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesTeacherStatsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: GradesTeacherResolverService, useValue: mockResolver },
      ],
    }).compile();

    service = module.get<GradesTeacherStatsService>(GradesTeacherStatsService);
    jest.clearAllMocks();
  });

  it('is defined', () => {
    expect(service).toBeDefined();
  });

  it('returns empty when tenant missing', async () => {
    expect(await service.getAssessmentStats('t', '')).toEqual(EMPTY);
    expect(mockResolver.resolveStaffId).not.toHaveBeenCalled();
  });

  it('returns empty when staff not resolved', async () => {
    mockResolver.resolveStaffId.mockResolvedValue(null);
    expect(await service.getAssessmentStats('t', 'tenant-1')).toEqual(EMPTY);
  });

  it('returns empty when teacher has no timetabled pairs', async () => {
    mockResolver.resolveStaffId.mockResolvedValue('staff-1');
    mockResolver.getTeacherClassSubjects.mockResolvedValue([]);
    expect(await service.getAssessmentStats('t', 'tenant-1')).toEqual(EMPTY);
  });

  it('aggregates assessment stats with a numeric average', async () => {
    mockResolver.resolveStaffId.mockResolvedValue('staff-1');
    mockResolver.getTeacherClassSubjects.mockResolvedValue([
      { class_section_id: 'cs-1', subject_id: 'su-1' },
      { class_section_id: 'cs-1', subject_id: 'su-2' },
    ]);
    mockPrisma.assessments.count
      .mockResolvedValueOnce(8) // total
      .mockResolvedValueOnce(3); // upcoming
    mockPrisma.assignment_submissions.count.mockResolvedValue(5);
    mockPrisma.grades.aggregate.mockResolvedValue({
      _avg: { percentage: 72.345 },
    });

    const result = await service.getAssessmentStats('user-1', 'tenant-1');

    expect(result).toEqual({
      ungradedSubmissions: 5,
      upcomingAssessments: 3,
      totalAssessments: 8,
      averageClassScore: 72.35,
    });
  });

  it('scopes queries to the EXACT (class,subject) pairs, not the cross-product', async () => {
    mockResolver.resolveStaffId.mockResolvedValue('staff-1');
    mockResolver.getTeacherClassSubjects.mockResolvedValue([
      { class_section_id: 'A', subject_id: 'Math' },
      { class_section_id: 'B', subject_id: 'English' },
    ]);
    mockPrisma.assessments.count.mockResolvedValue(0);
    mockPrisma.assignment_submissions.count.mockResolvedValue(0);
    mockPrisma.grades.aggregate.mockResolvedValue({
      _avg: { percentage: null },
    });

    await service.getAssessmentStats('user-1', 'tenant-1');

    // The queries must OR the real pairs — an IN×IN cross-product would also
    // match (A,English)/(B,Math), assessments/grades taught by OTHER teachers.
    const pairOr = [
      { class_section_id: 'A', subject_id: 'Math' },
      { class_section_id: 'B', subject_id: 'English' },
    ];
    expect(mockPrisma.assessments.count).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', OR: pairOr },
    });
    const aggWhere = mockPrisma.grades.aggregate.mock.calls[0][0].where;
    expect(aggWhere.OR).toEqual(pairOr);
    expect(aggWhere.subject_id).toBeUndefined();
  });

  it('returns null average when no grades exist', async () => {
    mockResolver.resolveStaffId.mockResolvedValue('staff-1');
    mockResolver.getTeacherClassSubjects.mockResolvedValue([
      { class_section_id: 'cs-1', subject_id: 'su-1' },
    ]);
    mockPrisma.assessments.count.mockResolvedValue(0);
    mockPrisma.assignment_submissions.count.mockResolvedValue(0);
    mockPrisma.grades.aggregate.mockResolvedValue({
      _avg: { percentage: null },
    });

    const result = await service.getAssessmentStats('user-1', 'tenant-1');
    expect(result.averageClassScore).toBeNull();
  });
});
