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
    tenants: { findUnique: jest.fn() },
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
    // Default tenant timezone for the @db.Date day-boundary resolution.
    mockPrisma.tenants.findUnique.mockResolvedValue({ timezone: 'UTC' });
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

  it('counts an assessment due TODAY as upcoming (gte tenant-local start-of-day, not the current instant)', async () => {
    // Tenant in Africa/Nairobi (UTC+3): at 09:30 local the current INSTANT is
    // well past local midnight, so the old `{ gte: new Date() }` filter would
    // EXCLUDE an assessment due today. The fix compares against the @db.Date
    // day boundary (UTC midnight of the tenant-local calendar date), which a
    // today-dated row satisfies.
    mockPrisma.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
    mockResolver.resolveStaffId.mockResolvedValue('staff-1');
    mockResolver.getTeacherClassSubjects.mockResolvedValue([
      { class_section_id: 'cs-1', subject_id: 'su-1' },
    ]);
    mockPrisma.assessments.count.mockResolvedValue(0);
    mockPrisma.assignment_submissions.count.mockResolvedValue(0);
    mockPrisma.grades.aggregate.mockResolvedValue({
      _avg: { percentage: null },
    });

    await service.getAssessmentStats('user-1', 'tenant-1');

    // The upcoming-count is the SECOND assessments.count call.
    const upcomingWhere = mockPrisma.assessments.count.mock.calls[1][0].where;
    const gte: Date = upcomingWhere.due_date.gte;
    // A date-only boundary sits at UTC midnight — the raw `new Date()` instant
    // would carry a non-zero time-of-day (this test would then fail).
    expect(gte).toBeInstanceOf(Date);
    expect(gte.getUTCHours()).toBe(0);
    expect(gte.getUTCMinutes()).toBe(0);
    expect(gte.getUTCSeconds()).toBe(0);
    expect(gte.getUTCMilliseconds()).toBe(0);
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
