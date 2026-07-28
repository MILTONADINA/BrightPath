import { Test, TestingModule } from '@nestjs/testing';
import { GradesAssessmentReadsService } from './grades-assessment-reads.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GradesAssessmentReadsService', () => {
  let service: GradesAssessmentReadsService;
  const mockPrisma = {
    grades: { findMany: jest.fn(), groupBy: jest.fn() },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradesAssessmentReadsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();
    service = module.get(GradesAssessmentReadsService);
  });

  describe('gradesByAssessments', () => {
    it('returns [] without querying when no ids given', async () => {
      const result = await service.gradesByAssessments('t1', []);
      expect(result).toEqual([]);
      expect(mockPrisma.grades.findMany).not.toHaveBeenCalled();
    });

    it('maps marks_obtained → numeric score, tenant-scoped, excludes soft-deleted', async () => {
      mockPrisma.grades.findMany.mockResolvedValue([
        { marks_obtained: '85.50', assessment_id: 'a1' },
        { marks_obtained: null, assessment_id: 'a2' },
      ]);

      const result = await service.gradesByAssessments('t1', ['a1', 'a2']);

      expect(mockPrisma.grades.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            deleted_at: null,
            tenant_id: 't1',
            assessment_id: { in: ['a1', 'a2'] },
            students: { deleted_at: null },
          },
        }),
      );
      expect(result).toEqual([
        { score: 85.5, assessment_id: 'a1' },
        { score: null, assessment_id: 'a2' },
      ]);
    });
  });

  describe('gradeCountsByAssessment', () => {
    it('groups counts by assessment scoped to tenant + class-section + subject', async () => {
      mockPrisma.grades.groupBy.mockResolvedValue([
        { assessment_id: 'a1', _count: { _all: 3 } },
        { assessment_id: 'a2', _count: { _all: 1 } },
      ]);

      const result = await service.gradeCountsByAssessment('t1', 'cs1', 'sub1');

      expect(mockPrisma.grades.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({
          by: ['assessment_id'],
          where: {
            deleted_at: null,
            tenant_id: 't1',
            class_section_id: 'cs1',
            subject_id: 'sub1',
            students: { deleted_at: null },
          },
        }),
      );
      expect(result).toEqual({ a1: 3, a2: 1 });
    });
  });
});
