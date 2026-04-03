import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesService } from './activities.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ActivitiesService', () => {
  let service: ActivitiesService;

  const mockPrismaService = {
    extra_curricular_activities: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    activity_participation: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    activity_sessions: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    houses: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    student_house_assignments: {
      findFirst: jest.fn(),
      upsert: jest.fn(),
    },
    house_points: {
      create: jest.fn(),
      findMany: jest.fn(),
      groupBy: jest.fn(),
    },
    academic_years: {
      findFirst: jest.fn(),
    },
    sports_teams: {
      findMany: jest.fn(),
      create: jest.fn(),
      count: jest.fn(),
    },
    sports_team_members: {
      count: jest.fn(),
    },
    sports_events: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ActivitiesService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<ActivitiesService>(ActivitiesService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllActivities', () => {
    it('should return all activities for a tenant', async () => {
      const mockActivities = [
        { id: '1', activity_name: 'Chess Club', activity_type: 'club' },
        { id: '2', activity_name: 'Football', activity_type: 'sport' },
      ];
      mockPrismaService.extra_curricular_activities.findMany.mockResolvedValue(
        mockActivities,
      );
      mockPrismaService.extra_curricular_activities.count.mockResolvedValue(2);

      const result = await service.findAllActivities('tenant-1');

      expect(result.data).toHaveLength(2);
      expect(result.meta.total).toBe(2);
      expect(
        mockPrismaService.extra_curricular_activities.findMany,
      ).toHaveBeenCalled();
    });
  });

  describe('getActivitiesStats', () => {
    it('should return activities statistics', async () => {
      mockPrismaService.extra_curricular_activities.count
        .mockResolvedValueOnce(20)
        .mockResolvedValueOnce(15);
      mockPrismaService.activity_participation.count.mockResolvedValue(100);
      mockPrismaService.activity_sessions.count
        .mockResolvedValueOnce(50)
        .mockResolvedValueOnce(10);
      mockPrismaService.houses.count.mockResolvedValue(4);
      mockPrismaService.extra_curricular_activities.groupBy.mockResolvedValue(
        [],
      );

      const result = await service.getActivitiesStats('tenant-1');

      expect(result.totalActivities).toBe(20);
      expect(result.activeActivities).toBe(15);
      expect(result.totalHouses).toBe(4);
    });
  });
});
