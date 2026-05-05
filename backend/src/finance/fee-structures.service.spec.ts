import { Test, TestingModule } from '@nestjs/testing';
import { FeeStructuresService } from './fee-structures.service';
import { PrismaService } from '../prisma/prisma.service';

describe('FeeStructuresService', () => {
  let service: FeeStructuresService;

  const mockPrismaService = {
    fee_structures: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    fee_items: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FeeStructuresService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<FeeStructuresService>(FeeStructuresService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('create', () => {
    it('should create fee structure with tenant_id from user profile', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.create.mockResolvedValue({
        id: 'fs-1',
        name: 'Term 1',
      });

      const result = await service.create('user-1', { name: 'Term 1' } as any);

      expect(result.id).toBe('fs-1');
      expect(mockPrismaService.fee_structures.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ tenant_id: 'tenant-1' }),
        }),
      );
    });

    it('should throw ForbiddenException when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      await expect(service.create('user-1', {} as any)).rejects.toThrow(
        'User does not have a tenant assigned',
      );
    });
  });

  describe('findAll', () => {
    it('should return fee structures for tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.findMany.mockResolvedValue([
        { id: 'fs-1' },
      ]);

      const result = await service.findAll('user-1');

      expect(result).toHaveLength(1);
    });

    it('should return empty array when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      const result = await service.findAll('user-1');

      expect(result).toEqual([]);
    });

    it('should filter by academicYearId', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.findMany.mockResolvedValue([]);

      await service.findAll('user-1', 'ay-1');

      expect(mockPrismaService.fee_structures.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ academic_year_id: 'ay-1' }),
        }),
      );
    });

    it('should filter by gradeLevelId with OR condition', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.findMany.mockResolvedValue([]);

      await service.findAll('user-1', undefined, 'gl-1');

      expect(mockPrismaService.fee_structures.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: [{ grade_level_id: 'gl-1' }, { grade_level_id: null }],
          }),
        }),
      );
    });
  });

  describe('findOne', () => {
    it('should return fee structure when found', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.findUnique.mockResolvedValue({
        id: 'fs-1',
      });

      const result = await service.findOne('user-1', 'fs-1');

      expect(result).toEqual({ id: 'fs-1' });
    });

    it('should return null when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      const result = await service.findOne('user-1', 'fs-1');

      expect(result).toBeNull();
    });
  });

  describe('update', () => {
    it('should update fee structure', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.update.mockResolvedValue({
        id: 'fs-1',
        amount: 6000,
      });

      const result = await service.update('user-1', 'fs-1', {
        amount: 6000,
      } as any);

      expect(result.amount).toBe(6000);
    });

    it('should throw ForbiddenException when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      await expect(service.update('user-1', 'fs-1', {} as any)).rejects.toThrow(
        'User does not have a tenant assigned',
      );
    });
  });

  describe('remove', () => {
    it('should soft-delete by setting is_active to false', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: 'tenant-1' }),
      };
      mockPrismaService.fee_structures.update.mockResolvedValue({
        id: 'fs-1',
        is_active: false,
      });

      const result = await service.remove('user-1', 'fs-1');

      expect(result.is_active).toBe(false);
      expect(mockPrismaService.fee_structures.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { is_active: false },
        }),
      );
    });

    it('should throw ForbiddenException when user has no tenant', async () => {
      mockPrismaService.profiles = {
        findUnique: jest.fn().mockResolvedValue(null),
      };

      await expect(service.remove('user-1', 'fs-1')).rejects.toThrow(
        'User does not have a tenant assigned',
      );
    });
  });
});
