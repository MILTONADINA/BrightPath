import { Test, TestingModule } from '@nestjs/testing';
import { GradesAssessmentDetailService } from './grades-assessment-detail.service';
import { GradesAssessmentsService } from './grades-assessments.service';
import { GradesCrudService } from './grades-crud.service';
import { GradesOwnershipService } from './grades-ownership.service';
import { GradesUpsertService } from './grades-upsert.service';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../audit/audit.service';
import { DomainException } from '../common/errors/domain.exception';

describe('GradesAssessmentDetailService', () => {
  let service: GradesAssessmentDetailService;

  const mockPrismaService = {
    assessments: {
      findFirst: jest.fn(),
    },
    grades: {
      findMany: jest.fn(),
      aggregate: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesAssessmentDetailService,
        GradesAssessmentsService,
        GradesCrudService,
        GradesOwnershipService,
        GradesUpsertService,
        { provide: PrismaService, useValue: mockPrismaService },
        { provide: AuditService, useValue: { log: jest.fn() } },
      ],
    }).compile();

    service = module.get<GradesAssessmentDetailService>(
      GradesAssessmentDetailService,
    );
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('enriches the assessment with related names and stats', async () => {
    mockPrismaService.assessments.findFirst.mockResolvedValue({
      id: 'a1',
      name: 'Midterm',
      max_marks: 100,
      passing_marks: 50,
      classes: { name: 'Grade 5 A' },
      subjects: { name: 'Mathematics' },
      terms: { name: 'Term 1' },
    });
    // Stats are now DB-side aggregates over the full set (no take cap).
    mockPrismaService.grades.aggregate.mockResolvedValue({
      _count: 2,
      _avg: { marks_obtained: 70 },
      _max: { marks_obtained: 80 },
      _min: { marks_obtained: 60 },
    });
    mockPrismaService.grades.count.mockResolvedValue(2);

    const result = await service.getAssessmentDetailWithStats('a1', 'tenant-1');

    expect(result.id).toBe('a1');
    expect(result.class_name).toBe('Grade 5 A');
    expect(result.subject_name).toBe('Mathematics');
    expect(result.term_name).toBe('Term 1');
    expect(result.grade_count).toBe(2);
    expect(result.average_score).toBe(70);
    expect(result.statistics).toEqual(
      expect.objectContaining({ count: 2, average: 70, passRate: 100 }),
    );
    // related objects are stripped from the response
    expect(
      (result as unknown as { classes?: unknown }).classes,
    ).toBeUndefined();
  });

  it('returns undefined names when relations are absent', async () => {
    mockPrismaService.assessments.findFirst.mockResolvedValue({
      id: 'a2',
      name: 'Quiz',
      max_marks: 100,
      classes: null,
      subjects: null,
      terms: null,
    });
    mockPrismaService.grades.aggregate.mockResolvedValue({
      _count: 0,
      _avg: { marks_obtained: null },
      _max: { marks_obtained: null },
      _min: { marks_obtained: null },
    });

    const result = await service.getAssessmentDetailWithStats('a2', 'tenant-1');

    expect(result.class_name).toBeUndefined();
    expect(result.subject_name).toBeUndefined();
    expect(result.term_name).toBeUndefined();
    expect(result.grade_count).toBe(0);
    expect(result.average_score).toBe(0);
  });

  it('throws not-found when the assessment does not exist', async () => {
    mockPrismaService.assessments.findFirst.mockResolvedValue(null);

    await expect(
      service.getAssessmentDetailWithStats('missing', 'tenant-1'),
    ).rejects.toBeInstanceOf(DomainException);
  });
});
