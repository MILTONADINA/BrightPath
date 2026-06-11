import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { RubricsService } from './rubrics.service';
import { PrismaService } from '../prisma/prisma.service';

describe('RubricsService', () => {
  let service: RubricsService;
  let prisma: any;
  let tx: any;

  beforeEach(async () => {
    tx = {
      rubric_criteria: { findMany: jest.fn(), deleteMany: jest.fn() },
      rubric_levels: { deleteMany: jest.fn() },
      submission_rubric_scores: { deleteMany: jest.fn() },
      grading_rubrics: { deleteMany: jest.fn() },
    };
    prisma = {
      profiles: { findUnique: jest.fn() },
      grading_rubrics: { findFirst: jest.fn() },
      $transaction: jest.fn((cb: any) => cb(tx)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [RubricsService, { provide: PrismaService, useValue: prisma }],
    }).compile();

    service = module.get<RubricsService>(RubricsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('returns an empty list (no backing query yet)', async () => {
    const result = await service.listRubrics('tenant-1');
    expect(result).toEqual([]);
  });

  describe('remove', () => {
    it('deletes a tenant-owned rubric and cascades children', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.grading_rubrics.findFirst.mockResolvedValue({ id: 'r1' });
      tx.rubric_criteria.findMany.mockResolvedValue([
        { id: 'c1' },
        { id: 'c2' },
      ]);

      const result = await service.remove('r1', 'u1');

      expect(prisma.grading_rubrics.findFirst).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1' },
        select: { id: true },
      });
      expect(tx.submission_rubric_scores.deleteMany).toHaveBeenCalledWith({
        where: { criteria_id: { in: ['c1', 'c2'] }, tenant_id: 't1' },
      });
      expect(tx.rubric_levels.deleteMany).toHaveBeenCalledWith({
        where: { criteria_id: { in: ['c1', 'c2'] }, tenant_id: 't1' },
      });
      expect(tx.rubric_criteria.deleteMany).toHaveBeenCalledWith({
        where: { rubric_id: 'r1', tenant_id: 't1' },
      });
      expect(tx.grading_rubrics.deleteMany).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1' },
      });
      expect(result).toEqual({ id: 'r1', deleted: true });
    });

    it('skips child cascade when the rubric has no criteria', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.grading_rubrics.findFirst.mockResolvedValue({ id: 'r1' });
      tx.rubric_criteria.findMany.mockResolvedValue([]);

      await service.remove('r1', 'u1');

      expect(tx.submission_rubric_scores.deleteMany).not.toHaveBeenCalled();
      expect(tx.rubric_levels.deleteMany).not.toHaveBeenCalled();
    });

    it('throws 404 when the rubric is not in the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.grading_rubrics.findFirst.mockResolvedValue(null);

      await expect(service.remove('r1', 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);

      await expect(service.remove('r1', 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.grading_rubrics.findFirst).not.toHaveBeenCalled();
    });
  });
});
