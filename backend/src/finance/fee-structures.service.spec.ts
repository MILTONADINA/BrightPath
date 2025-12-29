import { Test, TestingModule } from '@nestjs/testing';
import { FeeStructuresService } from './fee-structures.service';
import { PrismaService } from '../prisma/prisma.service';

describe('FeeStructuresService', () => {
  let service: FeeStructuresService;
  let prisma: PrismaService;

  const mockPrismaService = {
    feeStructure: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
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
    prisma = module.get<PrismaService>(PrismaService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return all fee structures for a tenant', async () => {
      const mockFeeStructures = [
        { id: '1', name: 'Tuition', amount: 5000 },
        { id: '2', name: 'Library', amount: 500 },
      ];

      mockPrismaService.feeStructure.findMany.mockResolvedValue(
        mockFeeStructures,
      );

      const result = await service.findAll('tenant-123');

      expect(result).toEqual(mockFeeStructures);
      expect(mockPrismaService.feeStructure.findMany).toHaveBeenCalledWith({
        where: { tenantId: 'tenant-123' },
      });
    });
  });

  describe('findOne', () => {
    it('should return a single fee structure', async () => {
      const mockFeeStructure = { id: '1', name: 'Tuition', amount: 5000 };

      mockPrismaService.feeStructure.findUnique.mockResolvedValue(
        mockFeeStructure,
      );

      const result = await service.findOne('1');

      expect(result).toEqual(mockFeeStructure);
    });

    it('should return null for non-existent fee structure', async () => {
      mockPrismaService.feeStructure.findUnique.mockResolvedValue(null);

      const result = await service.findOne('non-existent');

      expect(result).toBeNull();
    });
  });

  describe('create', () => {
    it('should create a new fee structure', async () => {
      const createDto = {
        name: 'Tuition',
        amount: 5000,
        tenantId: 'tenant-123',
      };
      const createdFee = { id: '1', ...createDto };

      mockPrismaService.feeStructure.create.mockResolvedValue(createdFee);

      const result = await service.create(createDto);

      expect(result).toEqual(createdFee);
    });
  });

  describe('update', () => {
    it('should update an existing fee structure', async () => {
      const updateDto = { amount: 6000 };
      const updatedFee = { id: '1', name: 'Tuition', amount: 6000 };

      mockPrismaService.feeStructure.update.mockResolvedValue(updatedFee);

      const result = await service.update('1', updateDto);

      expect(result).toEqual(updatedFee);
    });
  });

  describe('delete', () => {
    it('should delete a fee structure', async () => {
      mockPrismaService.feeStructure.delete.mockResolvedValue({ id: '1' });

      await expect(service.delete('1')).resolves.not.toThrow();
    });
  });
});
