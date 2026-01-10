import { Test, TestingModule } from '@nestjs/testing';
import { TvetService } from './tvet.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TvetService', () => {
  let service: TvetService;

  const mockPrismaService = {
    competency_units: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    competency_assessments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    industry_attachments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    attachment_logbooks: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    trade_departments: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    industry_partners: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    attachment_placements: {
      count: jest.fn(),
    },
    programs: {
      findMany: jest.fn(),
    },
    students: {
      count: jest.fn(),
    },
    staff: {
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TvetService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TvetService>(TvetService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllCompetencyUnits', () => {
    it('should return all competency units for a tenant', async () => {
      const mockUnits = [
        { id: '1', unit_title: 'Unit 1', unit_code: 'U001' },
        { id: '2', unit_title: 'Unit 2', unit_code: 'U002' },
      ];
      mockPrismaService.competency_units.findMany.mockResolvedValue(mockUnits);

      const result = await service.findAllCompetencyUnits('tenant-1');

      expect(result).toHaveLength(2);
      expect(mockPrismaService.competency_units.findMany).toHaveBeenCalled();
    });
  });

  describe('getTvetStats', () => {
    it('should return TVET statistics', async () => {
      mockPrismaService.competency_units.count.mockResolvedValue(50);
      mockPrismaService.competency_assessments.count
        .mockResolvedValueOnce(200)
        .mockResolvedValueOnce(150);
      mockPrismaService.industry_attachments.count
        .mockResolvedValueOnce(25)
        .mockResolvedValueOnce(10);

      const result = await service.getTvetStats('tenant-1');

      expect(result.totalCompetencyUnits).toBe(50);
      expect(result.totalAssessments).toBe(200);
      expect(result.competentAssessments).toBe(150);
    });
  });

  describe('getTrades', () => {
    it('should return all active trades', async () => {
      const mockTrades = [
        { id: '1', name: 'Electrical Installation', code: 'EI' },
        { id: '2', name: 'Plumbing', code: 'PL' },
      ];
      mockPrismaService.trade_departments.findMany.mockResolvedValue(
        mockTrades,
      );

      const result = await service.getTrades('tenant-1');

      expect(result).toHaveLength(2);
    });
  });
});
