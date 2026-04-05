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

  // =========================================================================
  // createActivity
  // =========================================================================
  describe('createActivity', () => {
    it('should create and return an activity', async () => {
      const input = {
        tenant_id: 'tenant-1',
        activity_name: 'Chess Club',
        activity_type: 'club',
        status: 'active',
      };
      const created = { id: 'a1', ...input };
      mockPrismaService.extra_curricular_activities.create.mockResolvedValue(created);

      const result = await service.createActivity(input as any);

      expect(result).toEqual(created);
      expect(mockPrismaService.extra_curricular_activities.create).toHaveBeenCalledWith({ data: input });
    });
  });

  // =========================================================================
  // findAllActivities — filter branches
  // =========================================================================
  describe('findAllActivities — filters', () => {
    beforeEach(() => {
      mockPrismaService.extra_curricular_activities.findMany.mockResolvedValue([]);
      mockPrismaService.extra_curricular_activities.count.mockResolvedValue(0);
    });

    it('should apply category filter', async () => {
      await service.findAllActivities('tenant-1', { category: 'sport' });

      expect(
        mockPrismaService.extra_curricular_activities.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ activity_type: 'sport' }),
        }),
      );
    });

    it('should apply status filter', async () => {
      await service.findAllActivities('tenant-1', { status: 'active' });

      expect(
        mockPrismaService.extra_curricular_activities.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'active' }),
        }),
      );
    });

    it('should apply search filter with OR condition', async () => {
      await service.findAllActivities('tenant-1', { search: 'chess' });

      expect(
        mockPrismaService.extra_curricular_activities.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ activity_name: expect.any(Object) }),
            ]),
          }),
        }),
      );
    });

    it('should paginate correctly', async () => {
      await service.findAllActivities('tenant-1', undefined, 3, 10);

      expect(
        mockPrismaService.extra_curricular_activities.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({ skip: 20, take: 10 }),
      );
    });

    it('should report hasMore when more pages exist', async () => {
      mockPrismaService.extra_curricular_activities.findMany.mockResolvedValue([{ id: '1' }]);
      mockPrismaService.extra_curricular_activities.count.mockResolvedValue(50);

      const result = await service.findAllActivities('tenant-1', undefined, 1, 25);

      expect(result.meta.hasMore).toBe(true);
    });

    it('should report hasMore false on last page', async () => {
      mockPrismaService.extra_curricular_activities.findMany.mockResolvedValue([]);
      mockPrismaService.extra_curricular_activities.count.mockResolvedValue(10);

      const result = await service.findAllActivities('tenant-1', undefined, 1, 25);

      expect(result.meta.hasMore).toBe(false);
    });
  });

  // =========================================================================
  // findActivityById
  // =========================================================================
  describe('findActivityById', () => {
    it('should return the activity when found', async () => {
      const activity = { id: 'a1', activity_name: 'Chess', activity_participation: [], activity_sessions: [] };
      mockPrismaService.extra_curricular_activities.findFirst.mockResolvedValue(activity);

      const result = await service.findActivityById('a1', 'tenant-1');

      expect(result).toEqual(activity);
    });

    it('should throw NotFoundException when not found', async () => {
      mockPrismaService.extra_curricular_activities.findFirst.mockResolvedValue(null);

      await expect(service.findActivityById('bad', 'tenant-1')).rejects.toThrow(
        'Activity not found',
      );
    });
  });

  // =========================================================================
  // updateActivity
  // =========================================================================
  describe('updateActivity', () => {
    it('should update an activity after verifying existence', async () => {
      const existing = { id: 'a1', activity_name: 'Chess', activity_participation: [], activity_sessions: [] };
      mockPrismaService.extra_curricular_activities.findFirst.mockResolvedValue(existing);
      const updated = { ...existing, activity_name: 'Chess Club' };
      mockPrismaService.extra_curricular_activities.update.mockResolvedValue(updated);

      const result = await service.updateActivity('a1', 'tenant-1', {
        activity_name: 'Chess Club',
      });

      expect(result.activity_name).toBe('Chess Club');
      expect(mockPrismaService.extra_curricular_activities.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'a1' },
          data: expect.objectContaining({ activity_name: 'Chess Club' }),
        }),
      );
    });

    it('should throw NotFoundException for non-existent activity', async () => {
      mockPrismaService.extra_curricular_activities.findFirst.mockResolvedValue(null);

      await expect(
        service.updateActivity('bad', 'tenant-1', { activity_name: 'X' }),
      ).rejects.toThrow('Activity not found');
    });
  });

  // =========================================================================
  // deleteActivity
  // =========================================================================
  describe('deleteActivity', () => {
    it('should delete an activity after verifying existence', async () => {
      const existing = { id: 'a1', activity_participation: [], activity_sessions: [] };
      mockPrismaService.extra_curricular_activities.findFirst.mockResolvedValue(existing);
      (mockPrismaService.extra_curricular_activities as any).deleteMany = jest.fn().mockResolvedValue({ count: 1 });

      const result = await service.deleteActivity('a1', 'tenant-1');

      expect(result).toEqual({ count: 1 });
    });

    it('should throw NotFoundException for non-existent activity', async () => {
      mockPrismaService.extra_curricular_activities.findFirst.mockResolvedValue(null);

      await expect(service.deleteActivity('bad', 'tenant-1')).rejects.toThrow(
        'Activity not found',
      );
    });
  });

  // =========================================================================
  // createSession
  // =========================================================================
  describe('createSession', () => {
    it('should create and return a session', async () => {
      const input = {
        tenant_id: 'tenant-1',
        activity_id: 'a1',
        session_date: new Date(),
      };
      const created = { id: 's1', ...input };
      mockPrismaService.activity_sessions.create.mockResolvedValue(created);

      const result = await service.createSession(input as any);

      expect(result).toEqual(created);
    });
  });

  // =========================================================================
  // findParticipation (getParticipation)
  // =========================================================================
  describe('findParticipation', () => {
    it('should return participation records with no filters', async () => {
      const records = [{ id: 'p1', student_id: 's1', activity_id: 'a1' }];
      mockPrismaService.activity_participation.findMany.mockResolvedValue(records);

      const result = await service.findParticipation('tenant-1');

      expect(result).toEqual(records);
      expect(mockPrismaService.activity_participation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1' },
        }),
      );
    });

    it('should apply activityId filter', async () => {
      mockPrismaService.activity_participation.findMany.mockResolvedValue([]);

      await service.findParticipation('tenant-1', { activityId: 'a1' });

      expect(mockPrismaService.activity_participation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ activity_id: 'a1' }),
        }),
      );
    });

    it('should apply studentId filter', async () => {
      mockPrismaService.activity_participation.findMany.mockResolvedValue([]);

      await service.findParticipation('tenant-1', { studentId: 's1' });

      expect(mockPrismaService.activity_participation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 's1' }),
        }),
      );
    });

    it('should apply status filter', async () => {
      mockPrismaService.activity_participation.findMany.mockResolvedValue([]);

      await service.findParticipation('tenant-1', { status: 'active' });

      expect(mockPrismaService.activity_participation.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'active' }),
        }),
      );
    });
  });

  // =========================================================================
  // getHousePointsLeaderboard
  // =========================================================================
  describe('getHousePointsLeaderboard', () => {
    it('should return houses sorted by total points descending', async () => {
      const houses = [
        { id: 'h1', name: 'Red', tenant_id: 'tenant-1' },
        { id: 'h2', name: 'Blue', tenant_id: 'tenant-1' },
      ];
      const points = [
        { house_id: 'h1', _sum: { points: 50 } },
        { house_id: 'h2', _sum: { points: 100 } },
      ];
      mockPrismaService.house_points.groupBy.mockResolvedValue(points);
      mockPrismaService.houses.findMany.mockResolvedValue(houses);

      const result = await service.getHousePointsLeaderboard('tenant-1');

      expect(result).toHaveLength(2);
      expect(result[0].house.name).toBe('Blue');
      expect(result[0].totalPoints).toBe(100);
      expect(result[1].house.name).toBe('Red');
      expect(result[1].totalPoints).toBe(50);
    });

    it('should default to 0 points for houses with no points', async () => {
      const houses = [{ id: 'h1', name: 'Red', tenant_id: 'tenant-1' }];
      mockPrismaService.house_points.groupBy.mockResolvedValue([]);
      mockPrismaService.houses.findMany.mockResolvedValue(houses);

      const result = await service.getHousePointsLeaderboard('tenant-1');

      expect(result[0].totalPoints).toBe(0);
    });
  });
});
