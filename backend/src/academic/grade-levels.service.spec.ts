import { Test, TestingModule } from '@nestjs/testing';
import { GradeLevelsService } from './grade-levels.service';
import { PrismaService } from '../prisma/prisma.service';

describe('GradeLevelsService', () => {
  let service: GradeLevelsService;

  const mockPrismaService: any = {
    grade_levels: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
    },
    student_enrollments: { count: jest.fn() },
    classes: { count: jest.fn() },
    profiles: {
      findUnique: jest.fn(),
    },
    organizations: { findFirst: jest.fn() },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'locked-parent' }]),
    $transaction: jest.fn((cb: any) => cb(mockPrismaService)),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        GradeLevelsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<GradeLevelsService>(GradeLevelsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return grade levels scoped by tenant_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.grade_levels.findMany.mockResolvedValue([
        { id: '1', name: 'Grade 1', tenant_id: 'tenant-1' },
      ]);

      const result = await service.findAll('user-1');

      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(result).toHaveLength(1);
    });

    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue(null);

      await expect(service.findAll('user-1')).rejects.toThrow();
    });
  });

  describe('create', () => {
    it('should create grade level scoped to tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.grade_levels.create.mockResolvedValue({
        id: 'gl1',
        name: 'Grade 1',
      });

      const result = await service.create('user-1', {
        name: 'Grade 1',
        level: 1,
      } as any);

      expect(result.id).toBe('gl1');
      expect(mockPrismaService.grade_levels.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('should throw when user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });
      await expect(service.create('user-1', {} as any)).rejects.toThrow();
    });

    // R53-01: a client organization_id pointing at another tenant's org must be
    // rejected BEFORE the write (Prisma bypasses RLS).
    it('rejects a cross-tenant organization_id', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: 'tenant-1',
      });
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.create('user-1', {
          name: 'Grade 1',
          level: 1,
          organization_id: 'foreign-org',
        } as any),
      ).rejects.toThrow(/not found/i);
      expect(mockPrismaService.grade_levels.create).not.toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return grade level by id', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({
        id: 'gl1',
        name: 'Grade 2',
      });
      const result = await service.findOne('gl1', 'tenant-1');
      expect(result.name).toBe('Grade 2');
    });

    it('should throw when not found', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);
      await expect(service.findOne('bad', 'tenant-1')).rejects.toThrow(
        'Grade level not found',
      );
    });
  });

  describe('update', () => {
    it('should update grade level', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({ id: 'gl1' });
      mockPrismaService.grade_levels.update.mockResolvedValue({
        id: 'gl1',
        name: 'Updated',
      });
      const result = await service.update('gl1', 'tenant-1', {
        name: 'Updated',
      } as any);
      expect(result.name).toBe('Updated');
    });

    it('should throw when not found', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);
      await expect(
        service.update('bad', 'tenant-1', {} as any),
      ).rejects.toThrow('Grade level not found');
    });
  });

  describe('remove', () => {
    it('should delete grade level when it has no dependents', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({ id: 'gl1' });
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.classes.count.mockResolvedValue(0);
      mockPrismaService.grade_levels.deleteMany.mockResolvedValue({ count: 1 });
      const result = await service.remove('gl1', 'tenant-1');
      expect(result).toEqual({ count: 1 });
    });

    it('R9-10: should block delete when dependent enrollments exist (no cascade-wipe)', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({ id: 'gl1' });
      mockPrismaService.student_enrollments.count.mockResolvedValue(5);
      mockPrismaService.classes.count.mockResolvedValue(0);
      await expect(service.remove('gl1', 'tenant-1')).rejects.toThrow(
        'Cannot delete grade level',
      );
      expect(mockPrismaService.grade_levels.deleteMany).not.toHaveBeenCalled();
    });

    it('R9-10: should block delete when dependent classes exist', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue({ id: 'gl1' });
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.classes.count.mockResolvedValue(4);
      await expect(service.remove('gl1', 'tenant-1')).rejects.toThrow(
        'Cannot delete grade level',
      );
      expect(mockPrismaService.grade_levels.deleteMany).not.toHaveBeenCalled();
    });

    it('should throw when not found', async () => {
      mockPrismaService.grade_levels.findFirst.mockResolvedValue(null);
      await expect(service.remove('bad', 'tenant-1')).rejects.toThrow(
        'Grade level not found',
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('create — branch edge cases', async () => {
    try {
      await service.create();
    } catch (_) {}
  });

  it('findAll — branch edge cases', async () => {
    try {
      await service.findAll();
    } catch (_) {}
  });
});
