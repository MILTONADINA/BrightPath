import { Test, TestingModule } from '@nestjs/testing';
import { ActivitiesService } from './activities.service';
import { PrismaService } from '../prisma/prisma.service';

describe('ActivitiesService', () => {
  let service: ActivitiesService;

  const mockPrismaService = {
    activity: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    activityParticipant: {
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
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

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createActivity', () => {
    it('should create an extracurricular activity', async () => {
      const activityDto = {
        tenantId: 'tenant-123',
        name: 'Chess Club',
        description: 'Weekly chess meetings',
        category: 'Clubs',
        schedule: 'Every Friday 3-5PM',
        maxParticipants: 20,
      };

      mockPrismaService.activity.create.mockResolvedValue({
        id: '1',
        ...activityDto,
      });

      const result = await service.createActivity(activityDto);

      expect(result.name).toBe('Chess Club');
    });
  });

  describe('getActivities', () => {
    it('should return all activities for a tenant', async () => {
      const mockActivities = [
        { id: '1', name: 'Chess Club', category: 'Clubs' },
        { id: '2', name: 'Football', category: 'Sports' },
      ];

      mockPrismaService.activity.findMany.mockResolvedValue(mockActivities);

      const result = await service.getActivities('tenant-123');

      expect(result).toHaveLength(2);
    });

    it('should filter by category', async () => {
      const mockActivities = [
        { id: '2', name: 'Football', category: 'Sports' },
      ];

      mockPrismaService.activity.findMany.mockResolvedValue(mockActivities);

      const result = await service.getActivities('tenant-123', {
        category: 'Sports',
      });

      expect(result[0].category).toBe('Sports');
    });
  });

  describe('enrollStudent', () => {
    it('should enroll a student in an activity', async () => {
      const enrollmentDto = {
        activityId: 'activity-123',
        studentId: 'student-123',
      };

      mockPrismaService.activity.findUnique.mockResolvedValue({
        id: 'activity-123',
        maxParticipants: 20,
      });
      mockPrismaService.activityParticipant.findMany.mockResolvedValue(
        new Array(15).fill({}),
      );
      mockPrismaService.activityParticipant.create.mockResolvedValue({
        id: '1',
        ...enrollmentDto,
      });

      const result = await service.enrollStudent(enrollmentDto);

      expect(result.studentId).toBe('student-123');
    });

    it('should throw error when activity is full', async () => {
      mockPrismaService.activity.findUnique.mockResolvedValue({
        id: 'activity-123',
        maxParticipants: 20,
      });
      mockPrismaService.activityParticipant.findMany.mockResolvedValue(
        new Array(20).fill({}),
      );

      await expect(
        service.enrollStudent({
          activityId: 'activity-123',
          studentId: 'student-123',
        }),
      ).rejects.toThrow('Activity is at maximum capacity');
    });
  });

  describe('unenrollStudent', () => {
    it('should remove a student from an activity', async () => {
      mockPrismaService.activityParticipant.delete.mockResolvedValue({
        id: '1',
      });

      await expect(
        service.unenrollStudent('activity-123', 'student-123'),
      ).resolves.not.toThrow();
    });
  });

  describe('getActivityParticipants', () => {
    it('should return all participants for an activity', async () => {
      const mockParticipants = [
        { studentId: 'student-1', enrolledAt: new Date() },
        { studentId: 'student-2', enrolledAt: new Date() },
      ];

      mockPrismaService.activityParticipant.findMany.mockResolvedValue(
        mockParticipants,
      );

      const result = await service.getActivityParticipants('activity-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('getStudentActivities', () => {
    it('should return all activities for a student', async () => {
      const mockEnrollments = [
        { activity: { id: '1', name: 'Chess Club' } },
        { activity: { id: '2', name: 'Football' } },
      ];

      mockPrismaService.activityParticipant.findMany.mockResolvedValue(
        mockEnrollments,
      );

      const result = await service.getStudentActivities('student-123');

      expect(result).toHaveLength(2);
    });
  });
});
