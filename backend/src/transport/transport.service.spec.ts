import { Test, TestingModule } from '@nestjs/testing';
import { TransportService } from './transport.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TransportService', () => {
  let service: TransportService;

  const mockPrismaService = {
    transportRoute: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    transportStop: {
      findMany: jest.fn(),
      create: jest.fn(),
    },
    studentTransport: {
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransportService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<TransportService>(TransportService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createRoute', () => {
    it('should create a transport route', async () => {
      const routeDto = {
        tenantId: 'tenant-123',
        routeName: 'Route A',
        vehicleNumber: 'KBC 123A',
        driverName: 'John Driver',
        capacity: 40,
      };

      mockPrismaService.transportRoute.create.mockResolvedValue({
        id: '1',
        ...routeDto,
      });

      const result = await service.createRoute(routeDto);

      expect(result.routeName).toBe('Route A');
    });
  });

  describe('getRoutes', () => {
    it('should return all routes for a tenant', async () => {
      const mockRoutes = [
        { id: '1', routeName: 'Route A', capacity: 40 },
        { id: '2', routeName: 'Route B', capacity: 35 },
      ];

      mockPrismaService.transportRoute.findMany.mockResolvedValue(mockRoutes);

      const result = await service.getRoutes('tenant-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('addStop', () => {
    it('should add a stop to a route', async () => {
      const stopDto = {
        routeId: 'route-123',
        stopName: 'Downtown Plaza',
        pickupTime: '07:30',
        dropoffTime: '16:30',
        sequence: 1,
      };

      mockPrismaService.transportStop.create.mockResolvedValue({
        id: '1',
        ...stopDto,
      });

      const result = await service.addStop(stopDto);

      expect(result.stopName).toBe('Downtown Plaza');
    });
  });

  describe('assignStudent', () => {
    it('should assign a student to a route', async () => {
      const assignmentDto = {
        studentId: 'student-123',
        routeId: 'route-123',
        stopId: 'stop-123',
      };

      mockPrismaService.studentTransport.create.mockResolvedValue({
        id: '1',
        ...assignmentDto,
      });

      const result = await service.assignStudent(assignmentDto);

      expect(result.studentId).toBe('student-123');
    });
  });

  describe('getRouteStudents', () => {
    it('should return all students on a route', async () => {
      const mockAssignments = [
        { studentId: 'student-1', stopId: 'stop-1' },
        { studentId: 'student-2', stopId: 'stop-1' },
        { studentId: 'student-3', stopId: 'stop-2' },
      ];

      mockPrismaService.studentTransport.findMany.mockResolvedValue(
        mockAssignments,
      );

      const result = await service.getRouteStudents('route-123');

      expect(result).toHaveLength(3);
    });
  });

  describe('getRouteCapacity', () => {
    it('should calculate remaining capacity', async () => {
      const route = { id: 'route-123', capacity: 40 };
      const assignments = new Array(35).fill({ studentId: 'student' });

      mockPrismaService.transportRoute.findUnique.mockResolvedValue(route);
      mockPrismaService.studentTransport.findMany.mockResolvedValue(
        assignments,
      );

      const capacity = await service.getRouteCapacity('route-123');

      expect(capacity.total).toBe(40);
      expect(capacity.used).toBe(35);
      expect(capacity.remaining).toBe(5);
    });
  });
});
