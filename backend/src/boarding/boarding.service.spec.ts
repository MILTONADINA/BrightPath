import { Test, TestingModule } from '@nestjs/testing';
import { BoardingService } from './boarding.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BoardingService', () => {
  let service: BoardingService;

  const mockPrismaService = {
    dormitories: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    dormitory_rooms: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    bed_allocations: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    exeat_requests: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    mess_bills: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardingService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<BoardingService>(BoardingService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllDormitories', () => {
    it('should return all dormitories for a tenant', async () => {
      const mockDorms = [
        { id: '1', name: 'Boys Dorm A', capacity: 100 },
        { id: '2', name: 'Girls Dorm A', capacity: 100 },
      ];
      mockPrismaService.dormitories.findMany.mockResolvedValue(mockDorms);

      const result = await service.findAllDormitories('tenant-1');

      expect(result).toHaveLength(2);
    });
  });

  describe('getBoardingStats', () => {
    it('should return boarding statistics', async () => {
      mockPrismaService.dormitories.count.mockResolvedValue(4);
      mockPrismaService.dormitory_rooms.count.mockResolvedValue(20);
      mockPrismaService.dormitory_rooms.aggregate.mockResolvedValue({
        _sum: { capacity: 200 },
      });
      mockPrismaService.bed_allocations.count.mockResolvedValue(150);
      mockPrismaService.exeat_requests.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(3);

      const result = await service.getBoardingStats('tenant-1');

      expect(result.totalDormitories).toBe(4);
      expect(result.totalRooms).toBe(20);
      expect(result.totalCapacity).toBe(200);
    });
  });
});
