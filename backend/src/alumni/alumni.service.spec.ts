import { Test, TestingModule } from '@nestjs/testing';
import { AlumniService } from './alumni.service';
import { PrismaService } from '../prisma/prisma.service';

describe('AlumniService', () => {
  let service: AlumniService;

  const mockPrismaService = {
    alumni: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    alumni_employment: {
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    alumni_contributions: {
      findMany: jest.fn(),
      create: jest.fn(),
      aggregate: jest.fn(),
    },
    alumni_events: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    alumni_event_registrations: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    students: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AlumniService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<AlumniService>(AlumniService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllAlumni', () => {
    it('should return all alumni', async () => {
      const mockAlumni = [
        { id: '1', graduation_year: 2023 },
        { id: '2', graduation_year: 2024 },
      ];
      mockPrismaService.alumni.findMany.mockResolvedValue(mockAlumni);

      const result = await service.findAllAlumni('tenant-1');

      expect(result).toHaveLength(2);
    });

    it('should filter by graduation year', async () => {
      mockPrismaService.alumni.findMany.mockResolvedValue([
        { id: '1', graduation_year: 2024 },
      ]);

      const result = await service.findAllAlumni('tenant-1', {
        graduationYear: 2024,
      });

      expect(result[0].graduation_year).toBe(2024);
    });
  });

  describe('getAlumniStats', () => {
    it('should return alumni statistics', async () => {
      mockPrismaService.alumni.count
        .mockResolvedValueOnce(100)
        .mockResolvedValueOnce(75);
      mockPrismaService.alumni_contributions.aggregate.mockResolvedValue({
        _sum: { amount: 50000 },
        _count: 30,
      });
      mockPrismaService.alumni_events.count.mockResolvedValue(5);
      mockPrismaService.alumni.groupBy.mockResolvedValue([]);

      const result = await service.getAlumniStats('tenant-1');

      expect(result.totalAlumni).toBe(100);
      expect(result.activeAlumni).toBe(75);
    });
  });
});
