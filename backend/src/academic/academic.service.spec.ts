import { Test, TestingModule } from '@nestjs/testing';
import { AcademicYearsService } from './academic-years.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicYearsService', () => {
  let service: AcademicYearsService;

  const mockPrismaService = {
    $transaction: jest.fn(),
    academic_years: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    profiles: {
      findUnique: jest.fn(),
    },
    terms: {
      count: jest.fn(),
    },
    student_enrollments: {
      count: jest.fn(),
    },
    invoices: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicYearsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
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
    it('should return all academic years for user tenant', async () => {
      const mockUser = { tenant_id: 'tenant-1' };
      const mockYears = [
        {
          id: '1',
          name: '2024-2025',
          is_current: false,
          tenant_id: 'tenant-1',
        },
      ];
      mockPrismaService.profiles.findUnique.mockResolvedValue(mockUser);
      mockPrismaService.academic_years.findMany.mockResolvedValue(mockYears);

      const result = await service.findAll('user-1');

      expect(result).toHaveLength(1);
      expect(mockPrismaService.profiles.findUnique).toHaveBeenCalledWith({
        where: { id: 'user-1' },
        select: { tenant_id: true },
      });
      expect(mockPrismaService.academic_years.findMany).toHaveBeenCalledWith({
        where: { tenant_id: 'tenant-1' },
        orderBy: { start_date: 'desc' },
        take: 100,
      });
    });
  });

  describe('findOne', () => {
    it('should return a single academic year', async () => {
      const mockYear = {
        id: '1',
        name: '2025-2026',
        is_current: true,
        tenant_id: 'tenant-1',
      };
      mockPrismaService.academic_years.findFirst.mockResolvedValue(mockYear);

      const result = await service.findOne('1', 'tenant-1');

      expect(result).toEqual(mockYear);
      expect(mockPrismaService.academic_years.findFirst).toHaveBeenCalledWith({
        where: { id: '1', tenant_id: 'tenant-1' },
      });
    });
  });

  describe('create', () => {
    it('should create an academic year', async () => {
      const createData = {
        name: '2026-2027',
        start_date: new Date('2026-01-01'),
        end_date: new Date('2026-12-31'),
        tenant_id: 'tenant-1',
      };
      const mockCreated = { id: '3', ...createData };
      mockPrismaService.academic_years.create.mockResolvedValue(mockCreated);

      const result = await service.create(createData);

      expect(result.name).toBe('2026-2027');
      expect(mockPrismaService.academic_years.create).toHaveBeenCalled();
    });
  });

  describe('update', () => {
    it('should update an academic year', async () => {
      const updateData = { is_current: true };
      const mockUpdated = { id: '1', name: '2025-2026', is_current: true };
      // R92: update() first re-reads the existing row via findOne (findFirst)
      // to merge dates and re-run the start<=end invariant before writing.
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: '1',
        name: '2025-2026',
        is_current: false,
        tenant_id: 'tenant-1',
        start_date: new Date('2025-01-01'),
        end_date: new Date('2025-12-31'),
      });
      // is_current:true takes the atomic $transaction branch.
      mockPrismaService.$transaction.mockImplementation(
        async (cb: (tx: typeof mockPrismaService) => unknown) =>
          cb(mockPrismaService),
      );
      mockPrismaService.academic_years.updateMany.mockResolvedValue({
        count: 0,
      });
      mockPrismaService.academic_years.update.mockResolvedValue(mockUpdated);

      const result = await service.update('1', 'tenant-1', updateData);

      expect(result.is_current).toBe(true);
    });
  });

  describe('remove', () => {
    it('should delete an academic year', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: '1',
        tenant_id: 'tenant-1',
      });
      // R9-10: remove() now counts dependent terms/enrollments/invoices scoped
      // to the tenant BEFORE the deleteMany. No dependents => delete proceeds.
      mockPrismaService.terms.count.mockResolvedValue(0);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.invoices.count.mockResolvedValue(0);
      mockPrismaService.academic_years.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.remove('1', 'tenant-1');

      expect(result.count).toBe(1);
      expect(mockPrismaService.terms.count).toHaveBeenCalledWith({
        where: { academic_year_id: '1', tenant_id: 'tenant-1' },
      });
      expect(mockPrismaService.student_enrollments.count).toHaveBeenCalledWith({
        where: { academic_year_id: '1', tenant_id: 'tenant-1' },
      });
      expect(mockPrismaService.invoices.count).toHaveBeenCalledWith({
        where: { academic_year_id: '1', tenant_id: 'tenant-1' },
      });
      expect(mockPrismaService.academic_years.deleteMany).toHaveBeenCalledWith({
        where: { id: '1', tenant_id: 'tenant-1' },
      });
    });

    it('should throw and NOT deleteMany when dependent records exist', async () => {
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: '1',
        tenant_id: 'tenant-1',
      });
      // R9-10: a dependent term references the year => Conflict, no delete.
      mockPrismaService.terms.count.mockResolvedValue(2);
      mockPrismaService.student_enrollments.count.mockResolvedValue(0);
      mockPrismaService.invoices.count.mockResolvedValue(0);

      await expect(service.remove('1', 'tenant-1')).rejects.toThrow(
        /Cannot delete academic year/,
      );

      expect(
        mockPrismaService.academic_years.deleteMany,
      ).not.toHaveBeenCalled();
    });
  });
});
