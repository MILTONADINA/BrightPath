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
      grading_rubrics: { findFirst: jest.fn(), findMany: jest.fn() },
      rubric_criteria: { findMany: jest.fn() },
      rubric_levels: { findMany: jest.fn() },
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

  describe('listRubrics', () => {
    it('queries grading_rubrics tenant-scoped, newest first, capped at 100', async () => {
      const rows = [{ id: 'r1' }, { id: 'r2' }];
      prisma.grading_rubrics.findMany.mockResolvedValue(rows);

      const result = await service.listRubrics('tenant-1');

      expect(prisma.grading_rubrics.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: { created_at: 'desc' },
        take: 100,
      });
      expect(result).toBe(rows);
    });
  });

  describe('getRubricDetails', () => {
    it('returns the rubric with nested criteria and their levels', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.grading_rubrics.findFirst.mockResolvedValue({
        id: 'r1',
        name: 'R',
      });
      prisma.rubric_criteria.findMany.mockResolvedValue([{ id: 'c1' }]);
      // R72-16: levels are now fetched in ONE query keyed by criteria_id IN[...]
      // and grouped in memory, so the rows carry criteria_id.
      prisma.rubric_levels.findMany.mockResolvedValue([
        { id: 'l1', criteria_id: 'c1' },
      ]);

      const result = await service.getRubricDetails('r1', 'u1');

      expect(prisma.grading_rubrics.findFirst).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1' },
      });
      expect(prisma.rubric_criteria.findMany).toHaveBeenCalledWith({
        where: { rubric_id: 'r1', tenant_id: 't1' },
        orderBy: { order_index: 'asc' },
      });
      expect(prisma.rubric_levels.findMany).toHaveBeenCalledWith({
        where: { criteria_id: { in: ['c1'] }, tenant_id: 't1' },
        orderBy: { order_index: 'asc' },
      });
      expect(prisma.rubric_levels.findMany).toHaveBeenCalledTimes(1);
      expect(result).toEqual({
        id: 'r1',
        name: 'R',
        criteria: [{ id: 'c1', levels: [{ id: 'l1', criteria_id: 'c1' }] }],
      });
    });

    it('throws 404 when the rubric is not in the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.grading_rubrics.findFirst.mockResolvedValue(null);

      await expect(service.getRubricDetails('r1', 'u1')).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(prisma.rubric_criteria.findMany).not.toHaveBeenCalled();
    });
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
