import { Test, TestingModule } from '@nestjs/testing';
import { AcademicYearsService } from './academic-years.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicYearsService', () => {
  let service: AcademicYearsService;

  const mockPrismaService: any = {
    academic_years: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    terms: { count: jest.fn() },
    student_enrollments: { count: jest.fn() },
    invoices: { count: jest.fn() },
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
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);
      await expect(service.remove('bad-id', 't1')).rejects.toThrow();
    });

    it('should delete year when it has no dependents', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
      });
      mockPrismaService.terms.count.mockResolvedValue(0);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.invoices.count.mockResolvedValue(0);
      mockPrismaService.academic_years.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.remove('ay-1', 'tenant-1');
      expect(result.count).toBe(1);
    });

    it('R9-10: should block delete when dependent terms exist (would cascade to grades)', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-1',
      });
      mockPrismaService.terms.count.mockResolvedValue(2);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.invoices.count.mockResolvedValue(0);

      await expect(service.remove('ay-1', 'tenant-1')).rejects.toThrow(
        'Cannot delete academic year',
      );
      expect(
        mockPrismaService.academic_years.deleteMany,
      ).not.toHaveBeenCalled();
    });
  });
});
