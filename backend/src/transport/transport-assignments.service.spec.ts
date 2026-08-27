import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TransportAssignmentsService } from './transport-assignments.service';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

describe('TransportAssignmentsService', () => {
  let service: TransportAssignmentsService;

  const mockPrismaService = {
    students: { findFirst: jest.fn() },
    transport_routes: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    route_stops: { findFirst: jest.fn(), count: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    transport_drivers: { findFirst: jest.fn(), count: jest.fn() },
    transport_vehicles: { findFirst: jest.fn(), count: jest.fn() },
    transport_assignments: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    driver_vehicle_assignments: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    tenants: { findUnique: jest.fn() },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    $queryRaw: jest.fn().mockResolvedValue([{ id: 's1' }]),
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrismaService)
        : Promise.resolve(arg),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransportAssignmentsService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();
    // Instantiating the service through DI executes the constructor (line 18).
    service = module.get<TransportAssignmentsService>(
      TransportAssignmentsService,
    );
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(service).toBeDefined());

  describe('assignStudentToRoute', () => {
    const ok = () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 'st1' });
      // academic_year_id is a required FK resolved server-side from the tenant's
      // current year (the portal never sends it).
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-current',
      });
    };

    it('throws when student is not in the caller tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);
      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
    });

    it('throws when route is not in the caller tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('validates the stop when a stopId is supplied (stopId branch true)', async () => {
      ok();
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.transport_assignments.create.mockResolvedValue({
        id: 'a1',
      });
      // Tenant in EAT (UTC+3) at 23:30 UTC -> 02:30 local next day. A naive
      // `new Date()` into the @db.Date column would truncate to the UTC day,
      // storing 2026-06-15 instead of the tenant-local 2026-06-16.
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));

      await service.assignStudentToRoute({
        studentId: 's1',
        routeId: 'r1',
        stopId: 'st1',
        tenantId: 'tenant-1',
      });

      expect(mockPrismaService.route_stops.findFirst).toHaveBeenCalled();
      const arg =
        mockPrismaService.transport_assignments.create.mock.calls[0][0];
      expect(arg.data.stop_id).toBe('st1');
      // academic_year_id is the server-resolved current year, not a client value.
      expect(arg.data.academic_year_id).toBe('ay-current');
      // start_date is the tenant-local calendar date as a YYYY-MM-DD string.
      expect(arg.data.start_date).toBe('2026-06-16');
      jest.useRealTimers();
    });

    it('skips stop validation and defaults optional stop_id (stopId branch false)', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-current',
      });
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.transport_assignments.create.mockResolvedValue({
        id: 'a1',
      });

      await service.assignStudentToRoute({
        studentId: 's1',
        routeId: 'r1',
        tenantId: 'tenant-1',
      });

      expect(mockPrismaService.route_stops.findFirst).not.toHaveBeenCalled();
      const arg =
        mockPrismaService.transport_assignments.create.mock.calls[0][0];
      // stop_id falls back to the `?? (undefined as unknown as string)` default.
      expect(arg.data.stop_id).toBeUndefined();
      // academic_year_id is always the server-resolved current year.
      expect(arg.data.academic_year_id).toBe('ay-current');
    });

    it('throws BadRequest when the tenant has no active academic year', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      // No current academic_year row -> required FK cannot be resolved.
      mockPrismaService.academic_years.findFirst.mockResolvedValue(null);
      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
    });

    it('throws BadRequest when the student already has an active assignment', async () => {
      ok();
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue({
        id: 'existing',
      });
      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
    });

    it('serialises the check+create inside one transaction (R81 race fix)', async () => {
      ok();
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.transport_assignments.create.mockResolvedValue({
        id: 'a1',
      });
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });

      await service.assignStudentToRoute({
        studentId: 's1',
        routeId: 'r1',
        stopId: 'st1',
        tenantId: 'tenant-1',
      });

      expect(mockPrismaService.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      expect(mockPrismaService.transport_assignments.create).toHaveBeenCalled();
    });

    it('retries a P2034 so last-seat contention resolves to domain state, not HTTP 500', async () => {
      ok();
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.transport_assignments.create.mockResolvedValue({
        id: 'a1',
      });
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrismaService.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('write conflict', {
          code: 'P2034',
          clientVersion: 'test',
        }),
      );

      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        }),
      ).resolves.toEqual({ id: 'a1' });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(2);
    });

    it('maps a lost-race P2002 (partial unique index) to a 400 (R81)', async () => {
      ok();
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      const conflict = new Prisma.PrismaClientKnownRequestError(
        'Unique constraint failed',
        { code: 'P2002', clientVersion: 'test' },
      );
      mockPrismaService.transport_assignments.create.mockRejectedValue(
        conflict,
      );

      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
    });

    it('rethrows a non-P2002 error from the transaction (R81)', async () => {
      ok();
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrismaService.transport_assignments.create.mockRejectedValue(
        new Error('db down'),
      );

      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toThrow('db down');
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(1);
    });

    it('maps the final P2034 to a retryable 409 instead of leaking HTTP 500', async () => {
      ok();
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      const conflict = new Prisma.PrismaClientKnownRequestError(
        'write conflict',
        { code: 'P2034', clientVersion: 'test' },
      );
      mockPrismaService.$transaction
        .mockRejectedValueOnce(conflict)
        .mockRejectedValueOnce(conflict)
        .mockRejectedValueOnce(conflict);

      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(3);
    });

    it('rechecks the live student inside the transaction before consuming a seat', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.$queryRaw.mockResolvedValueOnce([]); // withdrawn before the tx callback
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.academic_years.findFirst.mockResolvedValue({
        id: 'ay-current',
      });
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.transport_assignments.create.mockResolvedValue({
        id: 'should-not-be-created',
      });
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });

      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
      const lockQuery = mockPrismaService.$queryRaw.mock.calls[0][0];
      expect(lockQuery.strings.join('')).toMatch(
        /students[\s\S]*deleted_at IS NULL[\s\S]*FOR UPDATE/,
      );
      expect(lockQuery.values).toEqual(
        expect.arrayContaining(['s1', 'tenant-1']),
      );
    });

    // Route seats are a bounded resource (transport_routes.capacity Int?).
    it('rejects assigning a student into a full route (capacity reached)', async () => {
      ok();
      // Route has 2 seats; recount already returns 2 active riders -> full.
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
        capacity: 2,
      });
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.transport_assignments.count.mockResolvedValue(2);
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });

      await expect(
        service.assignStudentToRoute({
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
      // Recount is scoped to ACTIVE (is_active) rows for this route + tenant.
      expect(
        mockPrismaService.transport_assignments.count,
      ).toHaveBeenCalledWith({
        where: { route_id: 'r1', is_active: true, tenant_id: 'tenant-1' },
      });
    });

    it('allows assignment when the route has a free seat (count < capacity)', async () => {
      ok();
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
        capacity: 2,
      });
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.transport_assignments.count.mockResolvedValue(1);
      mockPrismaService.transport_assignments.create.mockResolvedValue({
        id: 'a1',
      });
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });

      await service.assignStudentToRoute({
        studentId: 's1',
        routeId: 'r1',
        stopId: 'st1',
        tenantId: 'tenant-1',
      });

      expect(mockPrismaService.transport_assignments.create).toHaveBeenCalled();
    });

    it('treats a null capacity as unlimited (no recount block)', async () => {
      ok();
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
        capacity: null,
      });
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      // Even with many existing riders, a null capacity never blocks.
      mockPrismaService.transport_assignments.count.mockResolvedValue(999);
      mockPrismaService.transport_assignments.create.mockResolvedValue({
        id: 'a1',
      });
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });

      await service.assignStudentToRoute({
        studentId: 's1',
        routeId: 'r1',
        stopId: 'st1',
        tenantId: 'tenant-1',
      });

      expect(mockPrismaService.transport_assignments.create).toHaveBeenCalled();
    });
  });

  describe('removeStudentFromRoute', () => {
    it('404s when the assignment is not in the caller tenant', async () => {
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.removeStudentFromRoute('a1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.transport_assignments.update,
      ).not.toHaveBeenCalled();
    });

    it('soft-deletes the assignment, stamping end_date as the tenant-local date', async () => {
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue({
        id: 'a1',
      });
      mockPrismaService.transport_assignments.update.mockResolvedValue({
        id: 'a1',
        is_active: false,
      });
      // EAT (UTC+3) at 23:30 UTC -> 02:30 local next day. end_date is @db.Date;
      // new Date() would truncate to the UTC day (2026-06-15) instead of the
      // tenant-local day (2026-06-16).
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));
      await service.removeStudentFromRoute('a1', 'tenant-1');
      const arg =
        mockPrismaService.transport_assignments.update.mock.calls[0][0];
      expect(arg.data.is_active).toBe(false);
      expect(arg.data.end_date).toBe('2026-06-16');
      jest.useRealTimers();
    });
  });

  describe('findStudentAssignments', () => {
    it('defaults the live roster to active, non-deleted students', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      await service.findStudentAssignments('tenant-1');
      const arg =
        mockPrismaService.transport_assignments.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        is_active: true,
        students: { deleted_at: null },
        transport_routes: {},
      });
      expect(arg.take).toBe(100);
    });

    it('applies routeId, studentId and active=false filters', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      await service.findStudentAssignments('tenant-1', {
        routeId: 'r1',
        studentId: 's1',
        active: false,
      });
      const arg =
        mockPrismaService.transport_assignments.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        route_id: 'r1',
        student_id: 's1',
        is_active: false,
        students: { deleted_at: null },
        transport_routes: {},
      });
    });

    it('applies active=true filter', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      await service.findStudentAssignments('tenant-1', { active: true });
      const arg =
        mockPrismaService.transport_assignments.findMany.mock.calls[0][0];
      expect(arg.where.is_active).toBe(true);
    });

    it('PII clamp: projects identity fields only, never banned student columns', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      await service.findStudentAssignments('tenant-1');
      const arg =
        mockPrismaService.transport_assignments.findMany.mock.calls[0][0];
      expect(arg.include.students).toEqual({ select: STUDENT_IDENTITY_SELECT });
      const studentSelect = arg.include.students.select;
      expect(studentSelect.national_id).toBeUndefined();
      expect(studentSelect.date_of_birth).toBeUndefined();
      expect(
        Object.keys(studentSelect).some((k: string) =>
          k.startsWith('guardian_'),
        ),
      ).toBe(false);
    });
  });

  describe('assignDriverToVehicle', () => {
    it('throws when driver is not in the caller tenant', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue(null);
      await expect(
        service.assignDriverToVehicle({
          driverId: 'd1',
          vehicleId: 'v1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws when vehicle is not in the caller tenant', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd1',
      });
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(null);
      await expect(
        service.assignDriverToVehicle({
          driverId: 'd1',
          vehicleId: 'v1',
          tenantId: 'tenant-1',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('closes prior open assignments then creates a new one atomically, with tenant-local @db.Date stamps', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd1',
      });
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
        id: 'v1',
      });
      mockPrismaService.driver_vehicle_assignments.updateMany.mockResolvedValue(
        {
          count: 1,
        },
      );
      mockPrismaService.driver_vehicle_assignments.create.mockResolvedValue({
        id: 'dva1',
      });
      // EAT (UTC+3) at 23:30 UTC -> 02:30 local next day. assignment_date and
      // end_date are @db.Date; the tenant-local day is 2026-06-16.
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));

      const result = await service.assignDriverToVehicle({
        driverId: 'd1',
        vehicleId: 'v1',
        tenantId: 'tenant-1',
      });

      expect(
        mockPrismaService.driver_vehicle_assignments.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { driver_id: 'd1', tenant_id: 'tenant-1', end_date: null },
          data: { end_date: '2026-06-16' },
        }),
      );
      const createArg =
        mockPrismaService.driver_vehicle_assignments.create.mock.calls[0][0];
      expect(createArg.data.assignment_date).toBe('2026-06-16');
      expect(result).toEqual({ id: 'dva1' });
      expect(mockPrismaService.$transaction).toHaveBeenCalledWith(
        expect.any(Function),
        { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
      );
      jest.useRealTimers();
    });

    it('retries a serialisation conflict and returns the concurrently-open pair', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd1',
      });
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
        id: 'v1',
      });
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrismaService.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('write conflict', {
          code: 'P2034',
          clientVersion: 'test',
        }),
      );
      mockPrismaService.driver_vehicle_assignments.findFirst.mockResolvedValue({
        id: 'dva-concurrent',
      });

      await expect(
        service.assignDriverToVehicle({
          driverId: 'd1',
          vehicleId: 'v1',
          tenantId: 'tenant-1',
        }),
      ).resolves.toEqual({ id: 'dva-concurrent' });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(2);
      expect(
        mockPrismaService.driver_vehicle_assignments.create,
      ).not.toHaveBeenCalled();
    });
  });

  describe('endDriverAssignment', () => {
    it('404s when the driver assignment is not in the caller tenant', async () => {
      mockPrismaService.driver_vehicle_assignments.findFirst.mockResolvedValue(
        null,
      );
      await expect(
        service.endDriverAssignment('dva1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.driver_vehicle_assignments.update,
      ).not.toHaveBeenCalled();
    });

    it('stamps end_date as the tenant-local @db.Date when the assignment is found', async () => {
      mockPrismaService.driver_vehicle_assignments.findFirst.mockResolvedValue({
        id: 'dva1',
      });
      mockPrismaService.driver_vehicle_assignments.update.mockResolvedValue({
        id: 'dva1',
      });
      // EAT (UTC+3) at 23:30 UTC -> 02:30 local next day; tenant-local day is
      // 2026-06-16, not the UTC-truncated 2026-06-15.
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));
      await service.endDriverAssignment('dva1', 'tenant-1');
      const arg =
        mockPrismaService.driver_vehicle_assignments.update.mock.calls[0][0];
      expect(arg.data.end_date).toBe('2026-06-16');
      jest.useRealTimers();
    });
  });

  describe('getTransportStats', () => {
    // #19: the four portal tiles read totalRoutes/totalStops/totalStudents/
    // monthlyRevenue, and this handler returned only counts — so three tiles
    // rendered `undefined || 0` and "Monthly Revenue" was a constant "KES 0K".
    const primeStats = () => {
      mockPrismaService.transport_vehicles.count
        .mockResolvedValueOnce(10)
        .mockResolvedValueOnce(8);
      mockPrismaService.transport_drivers.count
        .mockResolvedValueOnce(5)
        .mockResolvedValueOnce(4);
      mockPrismaService.transport_routes.count
        .mockResolvedValueOnce(3)
        .mockResolvedValueOnce(2);
      mockPrismaService.transport_assignments.count.mockResolvedValueOnce(20);
      mockPrismaService.route_stops.count.mockResolvedValueOnce(17);
    };

    it('aggregates the tenant-scoped counts', async () => {
      primeStats();
      mockPrismaService.transport_routes.findMany.mockResolvedValueOnce([]);
      mockPrismaService.transport_assignments.groupBy.mockResolvedValueOnce([]);
      mockPrismaService.tenants.findUnique.mockResolvedValueOnce({
        currency: 'KES',
      });

      const result = await service.getTransportStats('tenant-1', 'actor-1');

      expect(result).toEqual({
        totalVehicles: 10,
        activeVehicles: 8,
        totalDrivers: 5,
        activeDrivers: 4,
        totalRoutes: 3,
        activeRoutes: 2,
        studentsUsingTransport: 20,
        totalStops: 17,
        totalStudents: 20,
        monthlyRevenue: '0.00',
        currency: 'KES',
      });
    });

    it('measures monthly revenue from active assignments x route fee, in the tenant currency', async () => {
      primeStats();
      // monthly_fee is @db.Decimal(10,2): Prisma serialises it to a STRING, so a
      // `+` on the raw value would concatenate instead of add.
      mockPrismaService.transport_routes.findMany.mockResolvedValueOnce([
        { id: 'route-a', monthly_fee: '3000.50' },
        { id: 'route-b', monthly_fee: '1500.00' },
        { id: 'route-no-fee', monthly_fee: null },
      ]);
      mockPrismaService.transport_assignments.groupBy.mockResolvedValueOnce([
        { route_id: 'route-a', _count: { _all: 4 } },
        { route_id: 'route-b', _count: { _all: 2 } },
        // A deactivated route is absent from the fee map — its riders must NOT
        // be billed into the total, and must not blow the sum up to NaN either.
        { route_id: 'route-retired', _count: { _all: 99 } },
        { route_id: 'route-no-fee', _count: { _all: 5 } },
      ]);
      mockPrismaService.tenants.findUnique.mockResolvedValueOnce({
        currency: 'NGN',
      });

      const result = await service.getTransportStats('tenant-1', 'actor-1');

      // 4 * 3000.50 + 2 * 1500.00 + 5 * 0 = 15002
      expect(result.monthlyRevenue).toBe('15002.00');
      expect(result.currency).toBe('NGN');
      expect(result.totalStops).toBe(17);
      expect(result.totalStudents).toBe(20);
      expect(
        mockPrismaService.transport_assignments.groupBy,
      ).toHaveBeenCalledWith({
        by: ['route_id'],
        where: {
          tenant_id: 'tenant-1',
          is_active: true,
          transport_routes: { tenant_id: 'tenant-1' },
        },
        _count: { _all: true },
      });
    });

    it('keeps 0.10 x 3 exact and serializes the aggregate as fixed-decimal text', async () => {
      primeStats();
      mockPrismaService.transport_routes.findMany.mockResolvedValueOnce([
        { id: 'route-fractional', monthly_fee: '0.10' },
      ]);
      mockPrismaService.transport_assignments.groupBy.mockResolvedValueOnce([
        { route_id: 'route-fractional', _count: { _all: 3 } },
      ]);
      mockPrismaService.tenants.findUnique.mockResolvedValueOnce({
        currency: 'ngn',
      });

      const result = await service.getTransportStats('tenant-1', 'actor-1');

      expect(result.monthlyRevenue).toBe('0.30');
      expect(typeof result.monthlyRevenue).toBe('string');
      expect(result.currency).toBe('NGN');
    });

    it('counts stops through the parent route because route_stops.tenant_id is nullable', async () => {
      primeStats();
      mockPrismaService.transport_routes.findMany.mockResolvedValueOnce([]);
      mockPrismaService.transport_assignments.groupBy.mockResolvedValueOnce([]);
      mockPrismaService.tenants.findUnique.mockResolvedValueOnce({
        currency: 'KES',
      });

      await service.getTransportStats('tenant-1', 'actor-1');

      expect(mockPrismaService.route_stops.count).toHaveBeenCalledWith({
        where: { transport_routes: { tenant_id: 'tenant-1' } },
      });
    });

    it('keeps currency unavailable when the tenant row cannot name it', async () => {
      primeStats();
      mockPrismaService.transport_routes.findMany.mockResolvedValueOnce([]);
      mockPrismaService.transport_assignments.groupBy.mockResolvedValueOnce([]);
      mockPrismaService.tenants.findUnique.mockResolvedValueOnce(null);

      const result = await service.getTransportStats('tenant-1', 'actor-1');

      expect(result.currency).toBeNull();
    });

    it('uses only the qualifying admin row in a mixed-school actor scope', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin', organization_id: 'org-a' },
        { role: 'student', organization_id: 'org-b' },
      ]);
      primeStats();
      mockPrismaService.transport_routes.findMany.mockResolvedValueOnce([]);
      mockPrismaService.transport_assignments.groupBy.mockResolvedValueOnce([]);
      mockPrismaService.tenants.findUnique.mockResolvedValueOnce({
        currency: 'KES',
      });

      await service.getTransportStats('tenant-1', 'mixed-actor');

      const organizationWhere = { organization_id: { in: ['org-a'] } };
      const scopedWhere = { tenant_id: 'tenant-1', ...organizationWhere };
      expect(
        mockPrismaService.transport_vehicles.count,
      ).toHaveBeenNthCalledWith(1, { where: scopedWhere });
      expect(
        mockPrismaService.transport_vehicles.count,
      ).toHaveBeenNthCalledWith(2, {
        where: { ...scopedWhere, status: 'active' },
      });
      expect(mockPrismaService.transport_drivers.count).toHaveBeenNthCalledWith(
        1,
        { where: scopedWhere },
      );
      expect(mockPrismaService.transport_drivers.count).toHaveBeenNthCalledWith(
        2,
        { where: { ...scopedWhere, status: 'active' } },
      );
      expect(mockPrismaService.transport_routes.count).toHaveBeenNthCalledWith(
        1,
        { where: scopedWhere },
      );
      expect(mockPrismaService.transport_routes.count).toHaveBeenNthCalledWith(
        2,
        { where: { ...scopedWhere, is_active: true } },
      );
      expect(
        mockPrismaService.transport_assignments.count,
      ).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          is_active: true,
          transport_routes: scopedWhere,
        },
      });
      expect(mockPrismaService.route_stops.count).toHaveBeenCalledWith({
        where: { transport_routes: scopedWhere },
      });
      expect(mockPrismaService.transport_routes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { ...scopedWhere, is_active: true },
        }),
      );
      expect(
        mockPrismaService.transport_assignments.groupBy,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            is_active: true,
            transport_routes: scopedWhere,
          },
        }),
      );
    });
  });
});
