import { Test, TestingModule } from '@nestjs/testing';
import { BoardingService } from './boarding.service';
import { PrismaService } from '../prisma/prisma.service';

describe('BoardingService', () => {
  let service: BoardingService;

  const mockPrismaService = {
    dormitory: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    dormitoryAssignment: {
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
    },
    dormitoryRoom: {
      findMany: jest.fn(),
      update: jest.fn(),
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

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createDormitory', () => {
    it('should create a new dormitory', async () => {
      const dormitoryDto = {
        tenantId: 'tenant-123',
        name: 'Boys Dormitory A',
        capacity: 100,
        wardenId: 'staff-123',
        gender: 'male',
      };

      mockPrismaService.dormitory.create.mockResolvedValue({
        id: '1',
        ...dormitoryDto,
      });

      const result = await service.createDormitory(dormitoryDto);

      expect(result.name).toBe('Boys Dormitory A');
    });
  });

  describe('getDormitories', () => {
    it('should return all dormitories for a tenant', async () => {
      const mockDorms = [
        { id: '1', name: 'Boys Dorm A', capacity: 100 },
        { id: '2', name: 'Girls Dorm A', capacity: 100 },
      ];

      mockPrismaService.dormitory.findMany.mockResolvedValue(mockDorms);

      const result = await service.getDormitories('tenant-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('assignStudent', () => {
    it('should assign a student to a dormitory room', async () => {
      const assignmentDto = {
        studentId: 'student-123',
        dormitoryId: 'dorm-123',
        roomId: 'room-123',
        bedNumber: 'A1',
      };

      mockPrismaService.dormitory.findUnique.mockResolvedValue({
        id: 'dorm-123',
        capacity: 100,
      });
      mockPrismaService.dormitoryAssignment.findMany.mockResolvedValue(
        new Array(50).fill({}),
      );
      mockPrismaService.dormitoryAssignment.create.mockResolvedValue({
        id: '1',
        ...assignmentDto,
      });

      const result = await service.assignStudent(assignmentDto);

      expect(result.bedNumber).toBe('A1');
    });

    it('should throw error when dormitory is full', async () => {
      mockPrismaService.dormitory.findUnique.mockResolvedValue({
        id: 'dorm-123',
        capacity: 50,
      });
      mockPrismaService.dormitoryAssignment.findMany.mockResolvedValue(
        new Array(50).fill({}),
      );

      await expect(
        service.assignStudent({
          studentId: 'student-123',
          dormitoryId: 'dorm-123',
          roomId: 'room-123',
          bedNumber: 'A1',
        }),
      ).rejects.toThrow('Dormitory is at full capacity');
    });
  });

  describe('unassignStudent', () => {
    it('should remove a student from dormitory', async () => {
      mockPrismaService.dormitoryAssignment.delete.mockResolvedValue({
        id: '1',
      });

      await expect(
        service.unassignStudent('student-123'),
      ).resolves.not.toThrow();
    });
  });

  describe('getOccupancyReport', () => {
    it('should return occupancy statistics', async () => {
      const mockDorms = [
        { id: '1', name: 'Boys Dorm', capacity: 100 },
        { id: '2', name: 'Girls Dorm', capacity: 100 },
      ];

      mockPrismaService.dormitory.findMany.mockResolvedValue(mockDorms);
      mockPrismaService.dormitoryAssignment.findMany.mockResolvedValueOnce(
        new Array(75).fill({}),
      );
      mockPrismaService.dormitoryAssignment.findMany.mockResolvedValueOnce(
        new Array(80).fill({}),
      );

      const report = await service.getOccupancyReport('tenant-123');

      expect(report.totalCapacity).toBe(200);
      expect(report.totalOccupied).toBe(155);
    });
  });

  describe('getRoomAvailability', () => {
    it('should return available beds in a room', async () => {
      const mockRoom = { id: 'room-123', totalBeds: 4 };
      const mockAssignments = [{ bedNumber: 'A1' }, { bedNumber: 'A2' }];

      mockPrismaService.dormitoryRoom.findUnique.mockResolvedValue(mockRoom);
      mockPrismaService.dormitoryAssignment.findMany.mockResolvedValue(
        mockAssignments,
      );

      const availability = await service.getRoomAvailability('room-123');

      expect(availability.totalBeds).toBe(4);
      expect(availability.occupiedBeds).toBe(2);
      expect(availability.availableBeds).toBe(2);
    });
  });
});
