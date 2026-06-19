import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { RubricsScoringService } from './rubrics-scoring.service';
import { PrismaService } from '../prisma/prisma.service';
import { SaveRubricScoreDto } from './dto/save-rubric-score.dto';

describe('RubricsScoringService', () => {
  let service: RubricsScoringService;
  let prisma: any;

  const baseDto: SaveRubricScoreDto = {
    criteria_id: 'c1',
    points_awarded: 8,
  };

  beforeEach(async () => {
    prisma = {
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 't1' }),
      },
      assignment_submissions: { findFirst: jest.fn() },
      rubric_criteria: { findFirst: jest.fn(), findMany: jest.fn() },
      rubric_levels: { findFirst: jest.fn(), findMany: jest.fn() },
      submission_rubric_scores: {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
      },
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RubricsScoringService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<RubricsScoringService>(RubricsScoringService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('listScores', () => {
    it('returns scores joined with criteria and level, tenant-scoped', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 's1' });
      prisma.submission_rubric_scores.findMany.mockResolvedValue([
        { id: 'sc1', criteria_id: 'c1', level_id: 'l1' },
        { id: 'sc2', criteria_id: 'c2', level_id: null },
      ]);
      // R72-16: criteria + levels are now batched into ONE findMany each.
      prisma.rubric_criteria.findMany.mockResolvedValue([
        { id: 'c1' },
        { id: 'c2' },
      ]);
      prisma.rubric_levels.findMany.mockResolvedValue([{ id: 'l1' }]);

      const result = await service.listScores('s1', 'u1');

      expect(prisma.assignment_submissions.findFirst).toHaveBeenCalledWith({
        where: { id: 's1', tenant_id: 't1' },
        select: { id: true },
      });
      expect(result[0].criteria).toEqual({ id: 'c1' });
      expect(result[0].level).toEqual({ id: 'l1' });
      expect(result[1].criteria).toEqual({ id: 'c2' });
      expect(result[1].level).toBeNull();
      // batched — one query each, not a per-score findFirst pair.
      expect(prisma.rubric_criteria.findMany).toHaveBeenCalledTimes(1);
      expect(prisma.rubric_levels.findMany).toHaveBeenCalledTimes(1);
    });

    it('throws 404 when the submission is not in the caller tenant', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);

      await expect(service.listScores('s1', 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.submission_rubric_scores.findMany).not.toHaveBeenCalled();
    });
  });

  describe('saveScore', () => {
    it('rejects a cross-tenant submission_id before any write', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue(null);

      await expect(
        service.saveScore('s-foreign', baseDto, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.rubric_criteria.findFirst).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.update).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant criteria_id', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 's1' });
      prisma.rubric_criteria.findFirst.mockResolvedValue(null);

      await expect(
        service.saveScore('s1', baseDto, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
    });

    it('rejects a cross-tenant level_id when one is supplied', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 's1' });
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.rubric_levels.findFirst.mockResolvedValue(null);

      await expect(
        service.saveScore('s1', { ...baseDto, level_id: 'l-foreign' }, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
    });

    it('rejects points_awarded above the criterion max_points (no write)', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 's1' });
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });

      await expect(
        service.saveScore('s1', { ...baseDto, points_awarded: 50 }, 'u1'),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.submission_rubric_scores.findFirst).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
      expect(prisma.submission_rubric_scores.update).not.toHaveBeenCalled();
    });

    it('rejects points_awarded that disagrees with the selected level (no write)', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 's1' });
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.rubric_levels.findFirst.mockResolvedValue({ id: 'l1', points: 6 });

      await expect(
        service.saveScore(
          's1',
          { ...baseDto, level_id: 'l1', points_awarded: 8 },
          'u1',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
    });

    it('creates a new score, stamping graded_by/graded_at server-side', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 's1' });
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.submission_rubric_scores.findFirst.mockResolvedValue(null);
      prisma.submission_rubric_scores.create.mockResolvedValue({ id: 'new' });

      const result = await service.saveScore(
        's1',
        { ...baseDto, feedback: 'good' },
        'u1',
      );

      const createArg = prisma.submission_rubric_scores.create.mock.calls[0][0];
      expect(createArg.data).toMatchObject({
        tenant_id: 't1',
        submission_id: 's1',
        criteria_id: 'c1',
        level_id: null,
        points_awarded: 8,
        feedback: 'good',
        graded_by: 'u1',
      });
      expect(createArg.data.graded_at).toBeInstanceOf(Date);
      expect(result).toEqual({ id: 'new' });
    });

    it('updates the existing score on the (submission, criteria) key', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 's1' });
      prisma.rubric_criteria.findFirst.mockResolvedValue({
        id: 'c1',
        max_points: 10,
      });
      prisma.rubric_levels.findFirst.mockResolvedValue({ id: 'l1', points: 8 });
      prisma.submission_rubric_scores.findFirst.mockResolvedValue({ id: 'ex' });
      prisma.submission_rubric_scores.update.mockResolvedValue({ id: 'ex' });

      const result = await service.saveScore(
        's1',
        { ...baseDto, level_id: 'l1' },
        'u1',
      );

      const updateArg = prisma.submission_rubric_scores.update.mock.calls[0][0];
      expect(updateArg.where).toEqual({ id: 'ex' });
      expect(updateArg.data).toMatchObject({ level_id: 'l1', graded_by: 'u1' });
      expect(prisma.submission_rubric_scores.create).not.toHaveBeenCalled();
      expect(result).toEqual({ id: 'ex' });
    });
  });

  describe('calculate', () => {
    it('sums points_awarded across the submission scores', async () => {
      prisma.assignment_submissions.findFirst.mockResolvedValue({ id: 's1' });
      prisma.submission_rubric_scores.findMany.mockResolvedValue([
        { points_awarded: 4 },
        { points_awarded: 6 },
        { points_awarded: null },
      ]);

      const result = await service.calculate('s1', 'u1');

      expect(result).toEqual({ totalScore: 10 });
    });

    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);

      await expect(service.calculate('s1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });
});
