import { Test, TestingModule } from '@nestjs/testing';
import { AcademicYearsService } from './academic-years.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicYearsService', () => {
  let service: AcademicYearsService;

  const mockPrismaService = {
    academic_years: {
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
    it('should return all academic years', async () => {
      const mockYears = [
        { id: '1', name: '2024-2025', is_current: false },
        { id: '2', name: '2025-2026', is_current: true },
      ];
      mockPrismaService.academic_years.findMany.mockResolvedValue(mockYears);

      const result = await service.findAll();

      expect(result).toHaveLength(2);
      expect(mockPrismaService.academic_years.findMany).toHaveBeenCalled();
    });
  });

  describe('findOne', () => {
    it('should return a single academic year', async () => {
      const mockYear = { id: '1', name: '2025-2026', is_current: true };
      mockPrismaService.academic_years.findUnique.mockResolvedValue(mockYear);

      const result = await service.findOne('1');

      expect(result).toEqual(mockYear);
      expect(mockPrismaService.academic_years.findUnique).toHaveBeenCalledWith({
        where: { id: '1' },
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
      mockPrismaService.academic_years.update.mockResolvedValue(mockUpdated);

      const result = await service.update('1', updateData);

      expect(result.is_current).toBe(true);
    });
  });

  describe('remove', () => {
    it('should delete an academic year', async () => {
      mockPrismaService.academic_years.delete.mockResolvedValue({ id: '1' });

      const result = await service.remove('1');

      expect(result.id).toBe('1');
      expect(mockPrismaService.academic_years.delete).toHaveBeenCalledWith({
        where: { id: '1' },
      });
    });
  });
});
