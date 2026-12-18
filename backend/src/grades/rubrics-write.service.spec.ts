import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { RubricsWriteService } from './rubrics-write.service';
import { PrismaService } from '../prisma/prisma.service';
import { CreateRubricDto } from './dto/create-rubric.dto';
import { UpdateRubricDto } from './dto/update-rubric.dto';

describe('RubricsWriteService', () => {
  let service: RubricsWriteService;
  let prisma: any;
  let tx: any;

  beforeEach(async () => {
    tx = {
      grading_rubrics: { create: jest.fn() },
      rubric_criteria: { create: jest.fn() },
      rubric_levels: { create: jest.fn() },
    };
    prisma = {
      profiles: { findUnique: jest.fn() },
      grading_rubrics: { findFirst: jest.fn(), update: jest.fn() },
      $transaction: jest.fn((cb: any) => cb(tx)),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        RubricsWriteService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();

    service = module.get<RubricsWriteService>(RubricsWriteService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('persists the rubric with nested criteria and levels, mapping points/sort_order', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      tx.grading_rubrics.create.mockResolvedValue({ id: 'r1' });
      tx.rubric_criteria.create.mockResolvedValue({ id: 'c1' });
      tx.rubric_levels.create.mockResolvedValue({ id: 'l1' });

      const dto: CreateRubricDto = {
        name: 'Essay',
        description: 'desc',
        max_points: 100,
        is_template: true,
        criteria: [
          {
            name: 'Clarity',
            description: 'cd',
            points: 40,
            sort_order: 0,
            levels: [
              {
                name: 'Excellent',
                description: 'ld',
                points: 40,
                sort_order: 0,
              },
            ],
          },
        ],
      };

      const result = await service.create(dto, 'u1');

      expect(tx.grading_rubrics.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't1',
          name: 'Essay',
          description: 'desc',
          max_points: 100,
          is_template: true,
          created_by: 'u1',
          criteria: [],
        },
        select: { id: true },
      });
      expect(tx.rubric_criteria.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't1',
          rubric_id: 'r1',
          name: 'Clarity',
          description: 'cd',
          max_points: 40,
          order_index: 0,
        },
        select: { id: true },
      });
      expect(tx.rubric_levels.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't1',
          criteria_id: 'c1',
          name: 'Excellent',
          description: 'ld',
          points: 40,
          order_index: 0,
        },
      });
      expect(result).toEqual({ id: 'r1' });
    });

    it('creates a rubric with no criteria', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      tx.grading_rubrics.create.mockResolvedValue({ id: 'r1' });

      const dto: CreateRubricDto = { name: 'Bare', max_points: 10 };

      const result = await service.create(dto, 'u1');

      expect(tx.grading_rubrics.create).toHaveBeenCalledWith({
        data: {
          tenant_id: 't1',
          name: 'Bare',
          description: null,
          max_points: 10,
          is_template: false,
          created_by: 'u1',
          criteria: [],
        },
        select: { id: true },
      });
      expect(tx.rubric_criteria.create).not.toHaveBeenCalled();
      expect(result).toEqual({ id: 'r1' });
    });

    it('rejects a caller with no tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue(null);
      const dto: CreateRubricDto = { name: 'X', max_points: 1 };

      await expect(service.create(dto, 'u1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(prisma.$transaction).not.toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('patches allowlisted fields after a tenant-scoped 404 guard', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.grading_rubrics.findFirst.mockResolvedValue({ id: 'r1' });

      const dto: UpdateRubricDto = {
        name: 'New',
        description: 'nd',
        max_points: 50,
        is_template: false,
      };

      const result = await service.update('r1', dto, 'u1');

      expect(prisma.grading_rubrics.findFirst).toHaveBeenCalledWith({
        where: { id: 'r1', tenant_id: 't1' },
        select: { id: true },
      });
      const updateArg = prisma.grading_rubrics.update.mock.calls[0][0];
      expect(updateArg.where).toEqual({ id: 'r1', tenant_id: 't1' });
      expect(updateArg.data).toMatchObject({
        name: 'New',
        description: 'nd',
        max_points: 50,
        is_template: false,
      });
      expect(updateArg.data.updated_at).toBeInstanceOf(Date);
      expect(result).toEqual({ id: 'r1' });
    });

    it('only sets provided fields and never sets is_active', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.grading_rubrics.findFirst.mockResolvedValue({ id: 'r1' });

      await service.update('r1', { name: 'Only name' }, 'u1');

      const updateArg = prisma.grading_rubrics.update.mock.calls[0][0];
      expect(updateArg.data).toHaveProperty('name', 'Only name');
      expect(updateArg.data).not.toHaveProperty('description');
      expect(updateArg.data).not.toHaveProperty('max_points');
      expect(updateArg.data).not.toHaveProperty('is_template');
      expect(updateArg.data).not.toHaveProperty('is_active');
    });

    it('throws 404 when the rubric is not in the caller tenant', async () => {
      prisma.profiles.findUnique.mockResolvedValue({ tenant_id: 't1' });
      prisma.grading_rubrics.findFirst.mockResolvedValue(null);

      await expect(
        service.update('r1', { name: 'X' }, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(prisma.grading_rubrics.update).not.toHaveBeenCalled();
    });
  });
});
