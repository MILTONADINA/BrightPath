import { BadRequestException, NotFoundException } from '@nestjs/common';
import { PlanTemplatesService } from './plan-templates.service';

describe('PlanTemplatesService', () => {
  let service: PlanTemplatesService;
  const prisma = {
    plan_templates: {
      findMany: jest.fn(),
      count: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.plan_templates.count.mockResolvedValue(0);
    service = new PlanTemplatesService(prisma as never);
  });

  describe('findAll', () => {
    it('returns templates', async () => {
      prisma.plan_templates.findMany.mockResolvedValue([{ id: 'p1-tag' }]);
      prisma.plan_templates.count.mockResolvedValue(1);
      const result = await service.findAll();
      expect(prisma.plan_templates.findMany).toHaveBeenCalled();
      expect(result).toEqual({
        items: [{ id: 'p1-tag' }],
        total: 1,
        hasMore: false,
        nextCursor: null,
      });
    });

    it('filters by status when provided', async () => {
      prisma.plan_templates.findMany.mockResolvedValue([]);
      await service.findAll('active');
      expect(prisma.plan_templates.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'active' } }),
      );
    });

    it('preserves a successful genuinely empty page', async () => {
      prisma.plan_templates.findMany.mockResolvedValue([]);
      prisma.plan_templates.count.mockResolvedValue(0);
      await expect(service.findAll()).resolves.toEqual({
        items: [],
        total: 0,
        hasMore: false,
        nextCursor: null,
      });
    });

    it('propagates a database failure instead of rendering an empty catalog', async () => {
      const outage = new Error('db-outage-tag');
      prisma.plan_templates.findMany.mockRejectedValue(outage);
      await expect(service.findAll()).rejects.toBe(outage);
    });

    it('returns at most 100 rows with explicit continuation metadata', async () => {
      const rows = Array.from({ length: 101 }, (_, index) => ({
        id: `plan-tag-${String(index + 1).padStart(3, '0')}`,
      }));
      expect(rows).not.toHaveLength(0);
      prisma.plan_templates.findMany.mockResolvedValue(rows);
      prisma.plan_templates.count.mockResolvedValue(205);

      const result = await service.findAll('active', undefined, 100);

      expect(result.items).not.toHaveLength(0);
      expect(result.items).toHaveLength(100);
      expect(result).toMatchObject({
        total: 205,
        hasMore: true,
        nextCursor: 'plan-tag-100',
      });
      expect(prisma.plan_templates.findMany).toHaveBeenCalledWith({
        where: { status: 'active' },
        orderBy: [{ created_at: 'asc' }, { id: 'asc' }],
        take: 101,
      });
    });

    it('continues after the supplied cursor and rejects oversized pages', async () => {
      prisma.plan_templates.findMany.mockResolvedValue([{ id: 'next-tag' }]);
      await service.findAll(undefined, 'cursor-tag', 25);
      expect(prisma.plan_templates.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          cursor: { id: 'cursor-tag' },
          skip: 1,
          take: 26,
        }),
      );
      await expect(service.findAll(undefined, undefined, 101)).rejects.toBeInstanceOf(
        BadRequestException,
      );
    });
  });

  describe('create', () => {
    it('creates a template with defaults', async () => {
      prisma.plan_templates.create.mockResolvedValue({ id: 'p2' });
      await service.create({ name: 'Basic' } as never);
      expect(prisma.plan_templates.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ version: 1, status: 'draft' }),
        }),
      );
    });

    it('rejects (throws) on a prisma error instead of swallowing it', async () => {
      const err = new Error('constraint');
      prisma.plan_templates.create.mockRejectedValue(err);
      await expect(service.create({ name: 'Bad' } as never)).rejects.toBe(err);
    });
  });

  describe('update', () => {
    it('throws NotFound when template is missing', async () => {
      prisma.plan_templates.findUnique.mockResolvedValue(null);
      await expect(service.update('id', {} as never)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('updates only provided fields', async () => {
      prisma.plan_templates.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.plan_templates.update.mockResolvedValue({ id: 'p1' });
      await service.update('p1', {
        name: 'New',
        version: 2,
        status: 'archived',
        features: { a: 1 },
        parameters: { b: 2 },
        pricing: { base_monthly: 5 },
      } as never);
      expect(prisma.plan_templates.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'p1' },
          data: expect.objectContaining({
            name: 'New',
            version: 2,
            status: 'archived',
          }),
        }),
      );
    });

    it('only bumps updated_at when no fields are sent', async () => {
      prisma.plan_templates.findUnique.mockResolvedValue({ id: 'p1' });
      prisma.plan_templates.update.mockResolvedValue({ id: 'p1' });
      await service.update('p1', {} as never);
      const call = prisma.plan_templates.update.mock.calls[0][0];
      expect(Object.keys(call.data)).toEqual(['updated_at']);
    });
  });

  describe('duplicate', () => {
    it('throws NotFound when source is missing', async () => {
      prisma.plan_templates.findUnique.mockResolvedValue(null);
      await expect(service.duplicate('id')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it('creates a copy as a draft', async () => {
      prisma.plan_templates.findUnique.mockResolvedValue({
        id: 'p1',
        name: 'Basic',
        features: { a: 1 },
        parameters: null,
        pricing: { base_monthly: 5 },
        metadata: null,
      });
      prisma.plan_templates.create.mockResolvedValue({ id: 'p3' });
      await service.duplicate('p1');
      expect(prisma.plan_templates.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            name: 'Basic (Copy)',
            status: 'draft',
            version: 1,
          }),
        }),
      );
    });
  });
});
