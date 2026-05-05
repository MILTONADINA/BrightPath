import { Test, TestingModule } from '@nestjs/testing';
import { AcademicYearsService } from './academic-years.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicYearsService', () => {
  let service: AcademicYearsService;

  const mockPrismaService = {
    academic_years: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicYearsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<AcademicYearsService>(AcademicYearsService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAll', () => {
    it('should return academic years scoped by tenant_id', async () => {
      const tenantId = 'tenant-1';
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: tenantId,
      });
      mockPrismaService.academic_years.findMany.mockResolvedValue([
        { id: '1', name: '2025-2026', tenant_id: tenantId },
      ]);

      const result = await service.findAll('user-1');

      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(mockPrismaService.academic_years.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: { tenant_id: tenantId } }),
      );
      expect(result).toHaveLength(1);
    });

    it('should throw if user has no tenant', async () => {
      mockPrismaService.profiles.findUnique.mockResolvedValue({
        tenant_id: null,
      });

      await expect(service.findAll('user-1')).rejects.toThrow();
    });
  });

  describe('remove', () => {
    it('should throw when year not found', async () => {
      service['prisma'].academic_years = {
        findFirst: jest.fn().mockResolvedValue(null),
        deleteMany: jest.fn(),
      };
      await expect(service.remove('bad-id', 't1')).rejects.toThrow();
    });
  });
});
