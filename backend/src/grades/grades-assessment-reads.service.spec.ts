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
        {
          marks_obtained: '85.50',
          percentage: '85.50',
          max_marks: 100,
          assessment_id: 'a1',
        },
        {
          marks_obtained: null,
          percentage: null,
          max_marks: 100,
          assessment_id: 'a2',
        },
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
        { score: 85.5, percentage: 85.5, assessment_id: 'a1' },
        { score: null, percentage: null, assessment_id: 'a2' },
      ]);
    });

    // A 20-mark quiz is the whole point of carrying `percentage`: the raw score
    // (18) is NOT a percentage, and the analytics page divided it by 100.
    it('carries the per-row percentage for non-100 scales', async () => {
      mockPrisma.grades.findMany.mockResolvedValue([
        {
          marks_obtained: '18.00',
          percentage: '90.00',
          max_marks: 20,
          assessment_id: 'a1',
        },
      ]);

      const result = await service.gradesByAssessments('t1', ['a1']);

      expect(result).toEqual([
        { score: 18, percentage: 90, assessment_id: 'a1' },
      ]);
      expect(
        (mockPrisma.grades.findMany.mock.calls[0][0] as { select: object })
          .select,
      ).toEqual({
        id: true,
        marks_obtained: true,
        percentage: true,
        max_marks: true,
        assessment_id: true,
      });
    });

    // Rows written before the generated default existed have a null percentage.
    it('derives percentage from marks/max_marks when the column is null', async () => {
      mockPrisma.grades.findMany.mockResolvedValue([
        {
          marks_obtained: '18.00',
          percentage: null,
          max_marks: 20,
          assessment_id: 'a1',
        },
        // max_marks 0 would divide by zero — stays null rather than Infinity.
        {
          marks_obtained: '5.00',
          percentage: null,
          max_marks: 0,
          assessment_id: 'a2',
        },
      ]);

      const result = await service.gradesByAssessments('t1', ['a1', 'a2']);

      expect(result).toEqual([
        { score: 18, percentage: 90, assessment_id: 'a1' },
        { score: 5, percentage: null, assessment_id: 'a2' },
      ]);
    });

    it('exhausts every score page before returning teacher analytics', async () => {
      const grades = Array.from({ length: 5001 }, (_, index) => ({
        id: `grade-${String(index).padStart(5, '0')}`,
        marks_obtained: String(index),
        percentage: String(index % 101),
        max_marks: 100,
        assessment_id: 'a1',
      }));
      mockPrisma.grades.findMany.mockImplementation(
        (args: { cursor?: { id: string }; skip?: number; take: number }) => {
          const start = args.cursor
            ? grades.findIndex((row) => row.id === args.cursor?.id) +
              (args.skip ?? 0)
            : 0;
          return Promise.resolve(grades.slice(start, start + args.take));
        },
      );

      const result = await service.gradesByAssessments('t1', ['a1']);

      expect(result).toHaveLength(5001);
      expect(result.at(-1)).toEqual({
        score: 5000,
        percentage: 51,
        assessment_id: 'a1',
      });
      expect(mockPrisma.grades.findMany).toHaveBeenCalledTimes(11);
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
