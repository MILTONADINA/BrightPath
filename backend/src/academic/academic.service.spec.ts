import { Test, TestingModule } from '@nestjs/testing';
import { AcademicService } from './academic.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AcademicService', () => {
  let service: AcademicService;

  const mockPrismaService = {
    academicYear: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    term: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    subject: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AcademicService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<AcademicService>(AcademicService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createAcademicYear', () => {
    it('should create a new academic year', async () => {
      const yearDto = {
        tenantId: 'tenant-123',
        name: '2025-2026',
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-12-31'),
      };

      mockPrismaService.academicYear.create.mockResolvedValue({
        id: '1',
        ...yearDto,
        isCurrent: true,
      });

      const result = await service.createAcademicYear(yearDto);

      expect(result.name).toBe('2025-2026');
    });
  });

  describe('getAcademicYears', () => {
    it('should return all academic years', async () => {
      const mockYears = [
        { id: '1', name: '2024-2025', isCurrent: false },
        { id: '2', name: '2025-2026', isCurrent: true },
      ];

      mockPrismaService.academicYear.findMany.mockResolvedValue(mockYears);

      const result = await service.getAcademicYears('tenant-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('getCurrentYear', () => {
    it('should return the current academic year', async () => {
      const currentYear = { id: '2', name: '2025-2026', isCurrent: true };

      mockPrismaService.academicYear.findFirst.mockResolvedValue(currentYear);

      const result = await service.getCurrentYear('tenant-123');

      expect(result.isCurrent).toBe(true);
    });
  });

  describe('createTerm', () => {
    it('should create a term within an academic year', async () => {
      const termDto = {
        academicYearId: 'year-123',
        name: 'Term 1',
        startDate: new Date('2025-01-01'),
        endDate: new Date('2025-04-30'),
      };

      mockPrismaService.term.create.mockResolvedValue({ id: '1', ...termDto });

      const result = await service.createTerm(termDto);

      expect(result.name).toBe('Term 1');
    });
  });

  describe('getSubjects', () => {
    it('should return all subjects for a tenant', async () => {
      const mockSubjects = [
        { id: '1', name: 'Mathematics', code: 'MATH' },
        { id: '2', name: 'English', code: 'ENG' },
      ];

      mockPrismaService.subject.findMany.mockResolvedValue(mockSubjects);

      const result = await service.getSubjects('tenant-123');

      expect(result).toHaveLength(2);
    });
  });
});
