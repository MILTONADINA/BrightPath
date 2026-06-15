import { Test, TestingModule } from '@nestjs/testing';
import { BoardingStatsService } from './boarding-stats.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BoardingStatsService', () => {
  let service: BoardingStatsService;

  const mockPrismaService = {
    dormitories: { count: jest.fn() },
    dormitory_rooms: { count: jest.fn(), aggregate: jest.fn() },
    bed_allocations: { count: jest.fn() },
    exeat_requests: { count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BoardingStatsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();

    service = module.get<BoardingStatsService>(BoardingStatsService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('aggregates boarding occupancy + exeat counts scoped to the tenant', async () => {
    mockPrismaService.dormitories.count.mockResolvedValue(4);
    mockPrismaService.dormitory_rooms.count.mockResolvedValue(20);
    mockPrismaService.dormitory_rooms.aggregate.mockResolvedValue({
      _sum: { capacity: 200 },
    });
    mockPrismaService.bed_allocations.count.mockResolvedValue(150);
    mockPrismaService.exeat_requests.count
      .mockResolvedValueOnce(5) // pending
      .mockResolvedValueOnce(3); // on exeat

    const result = await service.getBoardingStats('tenant-1');

    expect(result).toEqual({
      totalDormitories: 4,
      totalRooms: 20,
      totalCapacity: 200,
      occupiedBeds: 150,
      availableBeds: 50,
      occupancyRate: 75,
      pendingExeats: 5,
      studentsOnExeat: 3,
    });
    // Every count is tenant-scoped (Prisma bypasses RLS).
    expect(mockPrismaService.dormitories.count).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1' },
    });
    // occupiedBeds counts the canonical 'occupied' status, never 'active'.
    expect(mockPrismaService.bed_allocations.count).toHaveBeenCalledWith({
      where: { tenant_id: 'tenant-1', status: 'occupied' },
    });
  });

  it('handles zero/null capacity without dividing by zero', async () => {
    mockPrismaService.dormitories.count.mockResolvedValue(0);
    mockPrismaService.dormitory_rooms.count.mockResolvedValue(0);
    mockPrismaService.dormitory_rooms.aggregate.mockResolvedValue({
      _sum: { capacity: null },
    });
    mockPrismaService.bed_allocations.count.mockResolvedValue(0);
    mockPrismaService.exeat_requests.count
      .mockResolvedValueOnce(0)
      .mockResolvedValueOnce(0);

    const result = await service.getBoardingStats('tenant-1');

    expect(result.totalCapacity).toBe(0);
    expect(result.occupancyRate).toBe(0);
    expect(result.availableBeds).toBe(0);
  });
});
