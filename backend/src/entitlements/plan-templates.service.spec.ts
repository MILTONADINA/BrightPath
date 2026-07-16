import { NotFoundException } from '@nestjs/common';
import { PlanTemplatesService } from './plan-templates.service';

describe('PlanTemplatesService', () => {
  let service: PlanTemplatesService;
  const prisma = {
    plan_templates: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PlanTemplatesService(prisma as never);
  });

  describe('findAll', () => {
    it('returns templates', async () => {
      prisma.plan_templates.findMany.mockResolvedValue([{ id: 'p1' }]);
      const result = await service.findAll();
      expect(prisma.plan_templates.findMany).toHaveBeenCalled();
      expect(result).toEqual([{ id: 'p1' }]);
    });

    it('filters by status when provided', async () => {
      prisma.plan_templates.findMany.mockResolvedValue([]);
      await service.findAll('active');
      expect(prisma.plan_templates.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { status: 'active' } }),
      );
    });

    it('returns empty array on error', async () => {
      prisma.plan_templates.findMany.mockRejectedValue(new Error('db'));
      expect(await service.findAll()).toEqual([]);
    });

    it('returns empty array on non-Error throw', async () => {
      prisma.plan_templates.findMany.mockRejectedValue('boom');
      expect(await service.findAll()).toEqual([]);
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
