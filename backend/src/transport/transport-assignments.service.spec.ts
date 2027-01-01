// PENDING-MIGRATION-COVERAGE: transport_route_versions @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_vehicle_evidence @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_trip_assignments @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_trip_assignment_intents @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_handover_authorities @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_custody_events @ 20261020000100_bpa_transport.sql
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TransportAssignmentsService } from './transport-assignments.service';
import { TransportTripsService } from './transport-trips.service';
import { isSerializationConflict } from './transport-assignment-idempotency.helper';
import {
  TRANSPORT_COPY,
  containsAssuranceClaim,
  findForbiddenFields,
} from '../common/graph-transport-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import { STUDENT_IDENTITY_SELECT } from '../institution/services/student-identity-select';

describe('TransportAssignmentsService [PENDING MIGRATION — NOT DEPLOYED: transport_route_versions] [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_evidence] [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignment_intents] [PENDING MIGRATION — NOT DEPLOYED: transport_handover_authorities] [PENDING MIGRATION — NOT DEPLOYED: transport_custody_events]', () => {
  let service: TransportAssignmentsService;

  const mockPrismaService = {
    students: { findFirst: jest.fn() },
    transport_routes: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn(),
    },
    route_stops: { findFirst: jest.fn(), count: jest.fn() },
    // FR-011: only a route with a published version enrolls riders.
    transport_route_versions: { findFirst: jest.fn() },
    academic_years: { findFirst: jest.fn() },
    transport_drivers: { findFirst: jest.fn(), count: jest.fn() },
    transport_vehicles: { findFirst: jest.fn(), count: jest.fn() },
    transport_assignments: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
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
    $transaction: jest.fn(async (arg: unknown): Promise<unknown> =>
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
      mockPrismaService.transport_route_versions.findFirst.mockResolvedValue({
        id: 'rv-1',
        version: 1,
      });
    };

    it("locks the student in the ROUTE's school, not on tenant alone", async () => {
      ok();
      mockPrismaService.students.findFirst.mockResolvedValue({
        id: 's1',
        organization_id: 'org-route',
      });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
        organization_id: 'org-route',
      });
      await service.assignStudentToRoute(
        { studentId: 's1', routeId: 'r1', tenantId: 'tenant-1' },
        'actor-1',
      );
      const lock = mockPrismaService.$queryRaw.mock.calls[0][0];
      expect(lock.sql).toContain('organization_id =');
      expect(lock.values).toContain('org-route');
    });

    it('throws when student is not in the caller tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue(null);
      await expect(
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
    });

    /**
     * FR-011 / ROUTE-AC-001: a draft (never published) route enrolls no rider.
     * The trip path already refused; the legacy route path created the
     * assignment anyway.
     */
    it('REGRESSION: refuses to enroll a rider on a route that was never published', async () => {
      ok();
      mockPrismaService.transport_route_versions.findFirst.mockResolvedValue(
        null,
      );
      const refused = await service
        .assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        )
        .catch((error: unknown) => error);
      expect(refused).toBeInstanceOf(ConflictException);
      expect((refused as ConflictException).getResponse()).toMatchObject({
        code: 'TRANSPORT.ROUTE.NOT_PUBLISHED',
      });
      expect(
        mockPrismaService.transport_route_versions.findFirst,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { tenant_id: 'tenant-1', route_id: 'r1' },
        }),
      );
      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
      expect(mockPrismaService.$transaction).not.toHaveBeenCalled();
    });

    it('throws when route is not in the caller tenant', async () => {
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's1' });
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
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

      await service.assignStudentToRoute(
        {
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        },
        'actor-1',
      );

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

    it('fails closed on an empty-string stopId instead of skipping stop validation', async () => {
      ok();
      mockPrismaService.route_stops.findFirst.mockResolvedValue(null);
      await expect(
        service.assignStudentToRoute(
          { studentId: 's1', routeId: 'r1', stopId: '', tenantId: 'tenant-1' },
          'actor-1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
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

      await service.assignStudentToRoute(
        {
          studentId: 's1',
          routeId: 'r1',
          tenantId: 'tenant-1',
        },
        'actor-1',
      );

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
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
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
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            stopId: 'st1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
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

      await service.assignStudentToRoute(
        {
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        },
        'actor-1',
      );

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
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            stopId: 'st1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).resolves.toEqual({ id: 'a1' });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(2);
    });

    /**
     * Observed against a real PostgreSQL 17 with Prisma 7 + adapter-pg: a
     * serialization conflict detected at COMMIT reaches the caller as the raw
     * DriverAdapterError (cause TransactionWriteConflict), not as P2034. About
     * a third of 21 racers for one seat got it and, unrecognised, turned into
     * an HTTP 500 instead of being retried to a domain answer.
     */
    const commitTimeConflict = () =>
      Object.assign(new Error('TransactionWriteConflict'), {
        name: 'DriverAdapterError',
        cause: { kind: 'TransactionWriteConflict' },
      });

    it('REGRESSION: retries a commit-time driver-adapter write conflict, not only P2034', async () => {
      ok();
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      mockPrismaService.transport_assignments.create.mockResolvedValue({
        id: 'a1',
      });
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      mockPrismaService.$transaction
        .mockRejectedValueOnce(commitTimeConflict())
        .mockRejectedValueOnce(commitTimeConflict());
      await expect(
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).resolves.toEqual({ id: 'a1' });
      expect(mockPrismaService.$transaction).toHaveBeenCalledTimes(3);
    });

    it('REGRESSION: a commit-time conflict that never clears ends as a retryable 409, never a 500', async () => {
      ok();
      mockPrismaService.$transaction.mockRejectedValue(commitTimeConflict());
      const refused: any = await service
        .assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        )
        .catch((e: unknown) => e);
      expect(refused).toBeInstanceOf(ConflictException);
      mockPrismaService.$transaction.mockReset();
      mockPrismaService.$transaction.mockImplementation(async (arg: unknown) =>
        typeof arg === 'function'
          ? (arg as (tx: unknown) => unknown)(mockPrismaService)
          : Promise.resolve(arg),
      );
    });

    it('does not mistake other driver-adapter or plain errors for a serialization conflict', () => {
      expect(isSerializationConflict(commitTimeConflict())).toBe(true);
      expect(
        isSerializationConflict(
          new Prisma.PrismaClientKnownRequestError('x', {
            code: 'P2034',
            clientVersion: 'test',
          }),
        ),
      ).toBe(true);
      for (const other of [
        Object.assign(new Error('x'), {
          name: 'DriverAdapterError',
          cause: { kind: 'UniqueConstraintViolation' },
        }),
        Object.assign(new Error('x'), {
          name: 'OtherError',
          cause: { kind: 'TransactionWriteConflict' },
        }),
        new Prisma.PrismaClientKnownRequestError('x', {
          code: 'P2002',
          clientVersion: 'test',
        }),
        new Error('plain'),
        null,
        undefined,
      ]) {
        expect(isSerializationConflict(other)).toBe(false);
      }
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
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            stopId: 'st1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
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
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            stopId: 'st1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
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
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            stopId: 'st1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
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
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.transport_assignments.create,
      ).not.toHaveBeenCalled();
      const lockQuery = mockPrismaService.$queryRaw.mock.calls[0][0];
      expect(lockQuery.strings.join('')).toMatch(
        /students[\s\S]*deleted_at IS NULL[\s\S]*FOR UPDATE/,
      );
      // A retained withdrawn/graduated/transferred learner is not eligible.
      expect(lockQuery.strings.join('')).toMatch(
        /current_status NOT IN \('withdrawn', 'graduated', 'transferred'\)/,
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
        service.assignStudentToRoute(
          {
            studentId: 's1',
            routeId: 'r1',
            stopId: 'st1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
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

      await service.assignStudentToRoute(
        {
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        },
        'actor-1',
      );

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

      await service.assignStudentToRoute(
        {
          studentId: 's1',
          routeId: 'r1',
          stopId: 'st1',
          tenantId: 'tenant-1',
        },
        'actor-1',
      );

      expect(mockPrismaService.transport_assignments.create).toHaveBeenCalled();
    });
  });

  describe('removeStudentFromRoute', () => {
    it('404s when the assignment is not in the caller tenant', async () => {
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(null);
      await expect(
        service.removeStudentFromRoute('a1', 'tenant-1', 'actor-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.transport_assignments.update,
      ).not.toHaveBeenCalled();
    });

    it('refuses a call that carries no actor instead of substituting a sentinel id', async () => {
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue({
        id: 'a1',
      });
      await expect(
        service.removeStudentFromRoute('a1', 'tenant-1', undefined as never),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(
        mockPrismaService.transport_assignments.update,
      ).not.toHaveBeenCalled();
    });

    it('soft-deletes the assignment, stamping end_date as the tenant-local date', async () => {
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue({
        id: 'a1',
        is_active: true,
      });
      mockPrismaService.transport_assignments.updateMany.mockResolvedValue({
        count: 1,
      });
      // EAT (UTC+3) at 23:30 UTC -> 02:30 local next day. end_date is @db.Date;
      // new Date() would truncate to the UTC day (2026-06-15) instead of the
      // tenant-local day (2026-06-16).
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));
      await service.removeStudentFromRoute('a1', 'tenant-1', 'actor-1');
      const arg =
        mockPrismaService.transport_assignments.updateMany.mock.calls[0][0];
      // The write repeats the tenant, school and open-row predicates.
      expect(arg.where).toEqual(
        expect.objectContaining({
          id: 'a1',
          tenant_id: 'tenant-1',
          is_active: true,
          transport_routes: expect.anything(),
        }),
      );
      expect(arg.data.is_active).toBe(false);
      expect(arg.data.end_date).toBe('2026-06-16');
      expect(
        mockPrismaService.transport_assignments.update,
      ).not.toHaveBeenCalled();
      jest.useRealTimers();
    });

    it('a repeated DELETE leaves the stored end_date untouched', async () => {
      const closed = { id: 'a1', is_active: false, end_date: '2026-06-01' };
      mockPrismaService.transport_assignments.findFirst.mockResolvedValue(
        closed,
      );
      await expect(
        service.removeStudentFromRoute('a1', 'tenant-1', 'actor-1'),
      ).resolves.toBe(closed);
      expect(
        mockPrismaService.transport_assignments.updateMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('findStudentAssignments', () => {
    it('defaults the live roster to active, non-deleted students', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      await service.findStudentAssignments('tenant-1', 'actor-1');
      const arg =
        mockPrismaService.transport_assignments.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        is_active: true,
        students: { deleted_at: null },
        transport_routes: {},
      });
      expect(arg.take).toBe(25);
      expect(arg.skip).toBe(0);
    });

    it('returns the paginated envelope with total and hasMore', async () => {
      const rows = [{ id: 'a1' }, { id: 'a2' }];
      mockPrismaService.transport_assignments.findMany.mockResolvedValue(rows);
      mockPrismaService.transport_assignments.count.mockResolvedValue(7);
      const result = await service.findStudentAssignments(
        'tenant-1',
        'actor-1',
        {
          page: 2,
          limit: 2,
        },
      );
      const arg =
        mockPrismaService.transport_assignments.findMany.mock.calls[0][0];
      expect(arg.take).toBe(2);
      expect(arg.skip).toBe(2);
      expect(result).toEqual({
        data: rows,
        meta: { total: 7, page: 2, limit: 2, hasMore: true },
      });
    });

    it('clamps the page size to 100 even if a caller bypasses the DTO', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      mockPrismaService.transport_assignments.count.mockResolvedValue(0);
      const result = await service.findStudentAssignments(
        'tenant-1',
        'actor-1',
        {
          limit: 5000,
        },
      );
      const arg =
        mockPrismaService.transport_assignments.findMany.mock.calls[0][0];
      expect(arg.take).toBe(100);
      expect(result.meta.limit).toBe(100);
    });

    it('applies routeId, studentId and active=false filters', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      await service.findStudentAssignments('tenant-1', 'actor-1', {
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
      await service.findStudentAssignments('tenant-1', 'actor-1', {
        active: true,
      });
      const arg =
        mockPrismaService.transport_assignments.findMany.mock.calls[0][0];
      expect(arg.where.is_active).toBe(true);
    });

    it('PII clamp: projects identity fields only, never banned student columns', async () => {
      mockPrismaService.transport_assignments.findMany.mockResolvedValue([]);
      await service.findStudentAssignments('tenant-1', 'actor-1');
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
        service.assignDriverToVehicle(
          {
            driverId: 'd1',
            vehicleId: 'v1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('throws when vehicle is not in the caller tenant', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd1',
      });
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(null);
      await expect(
        service.assignDriverToVehicle(
          {
            driverId: 'd1',
            vehicleId: 'v1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('closes prior open assignments then creates a new one atomically, with tenant-local @db.Date stamps', async () => {
      mockPrismaService.transport_drivers.findFirst.mockResolvedValue({
        id: 'd1',
        organization_id: 'org-1',
      });
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
        id: 'v1',
        organization_id: 'org-1',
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

      const result = await service.assignDriverToVehicle(
        {
          driverId: 'd1',
          vehicleId: 'v1',
          tenantId: 'tenant-1',
        },
        'actor-1',
      );

      expect(
        mockPrismaService.driver_vehicle_assignments.updateMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            driver_id: 'd1',
            tenant_id: 'tenant-1',
            end_date: null,
            transport_drivers: { organization_id: 'org-1' },
            transport_vehicles: { organization_id: 'org-1' },
          },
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
        service.assignDriverToVehicle(
          {
            driverId: 'd1',
            vehicleId: 'v1',
            tenantId: 'tenant-1',
          },
          'actor-1',
        ),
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
        service.endDriverAssignment('dva1', 'tenant-1', 'actor-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.driver_vehicle_assignments.update,
      ).not.toHaveBeenCalled();
    });

    it('stamps end_date as the tenant-local @db.Date when the assignment is found', async () => {
      mockPrismaService.driver_vehicle_assignments.findFirst.mockResolvedValue({
        id: 'dva1',
        end_date: null,
      });
      mockPrismaService.driver_vehicle_assignments.updateMany.mockResolvedValue(
        { count: 1 },
      );
      // EAT (UTC+3) at 23:30 UTC -> 02:30 local next day; tenant-local day is
      // 2026-06-16, not the UTC-truncated 2026-06-15.
      mockPrismaService.tenants.findUnique.mockResolvedValue({
        timezone: 'Africa/Nairobi',
      });
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00.000Z'));
      await service.endDriverAssignment('dva1', 'tenant-1', 'actor-1');
      const arg =
        mockPrismaService.driver_vehicle_assignments.updateMany.mock
          .calls[0][0];
      expect(arg.where).toEqual(
        expect.objectContaining({
          id: 'dva1',
          tenant_id: 'tenant-1',
          end_date: null,
          transport_vehicles: expect.anything(),
        }),
      );
      expect(arg.data.end_date).toBe('2026-06-16');
      expect(
        mockPrismaService.driver_vehicle_assignments.update,
      ).not.toHaveBeenCalled();
      jest.useRealTimers();
    });

    it('a repeated DELETE leaves the stored end_date untouched', async () => {
      const ended = { id: 'dva1', end_date: '2026-06-01' };
      mockPrismaService.driver_vehicle_assignments.findFirst.mockResolvedValue(
        ended,
      );
      await expect(
        service.endDriverAssignment('dva1', 'tenant-1', 'actor-1'),
      ).resolves.toBe(ended);
      expect(
        mockPrismaService.driver_vehicle_assignments.updateMany,
      ).not.toHaveBeenCalled();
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

// ---------------------------------------------------------------------------
// BPA-TRANSPORT D3: trip assignment (capacity, consent) and the assignment /
// authority gate on custody changes. Separate top-level describe so the Jest
// full name is exactly "BPA-TRANSPORT D3 <acceptance id>: ...".
// ---------------------------------------------------------------------------
describe('BPA-TRANSPORT D3', () => {
  const uid = (n: number) =>
    `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const TENANT = 'tenant-1';
  const ORG = 'org-1';
  const TRIP = uid(100);
  const PAST = new Date(Date.now() - 30 * 86_400_000);
  const FUTURE = new Date(Date.now() + 30 * 86_400_000);
  type Row = Record<string, any>;
  // The Prisma operators the transport queries use, evaluated for real so a
  // dropped or mangled predicate (revocation, window, school) is DETECTED by
  // the rows the double returns rather than hidden by an ignore-everything stub.
  const time = (value: unknown) => (value as Date).getTime();
  const matches = (row: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([key, value]) => {
      if (value === undefined) return true;
      if (key === 'OR') return (value as Row[]).some((w) => matches(row, w));
      if (key === 'AND') return (value as Row[]).every((w) => matches(row, w));
      const cell = row[key] ?? null;
      if (value instanceof Date)
        return cell !== null && time(cell) === time(value);
      if (value && typeof value === 'object') {
        const op = value as Row;
        return (
          (!('in' in op) || op.in.includes(cell)) &&
          (!('not' in op) || cell !== op.not) &&
          (!('notIn' in op) || !op.notIn.includes(cell)) &&
          (!('lte' in op) || (cell !== null && time(cell) <= time(op.lte))) &&
          (!('lt' in op) || (cell !== null && time(cell) < time(op.lt))) &&
          (!('gt' in op) || (cell !== null && time(cell) > time(op.gt))) &&
          (!('gte' in op) || (cell !== null && time(cell) >= time(op.gte)))
        );
      }
      return cell === value;
    });
  const serializationFailure = () =>
    new Prisma.PrismaClientKnownRequestError('serialization failure', {
      code: 'P2034',
      clientVersion: 'test',
    });

  /**
   * Prisma double shared by both services. Assignment writes are staged and
   * committed with a version check, so two overlapping writers conflict the way
   * a SERIALIZABLE transaction does (P2034), and the helper's bounded retry
   * then re-reads the committed state.
   */
  function makeDb(
    options: {
      capacity?: number;
      seatsTaken?: number;
      evidenceComplete?: boolean;
      routeVersionId?: string | null;
      studentStatus?: string;
    } = {},
  ) {
    const {
      capacity = 2,
      seatsTaken = 1,
      evidenceComplete = true,
      routeVersionId = 'rv-1',
      studentStatus = 'active',
    } = options;
    const assignments: Row[] = Array.from({ length: seatsTaken }, (_, i) => ({
      id: `seed-${i}`,
      tenant_id: TENANT,
      organization_id: ORG,
      trip_id: TRIP,
      student_id: uid(900 + i),
      intent_id: uid(800 + i),
      status: 'assigned',
    }));
    const intents: Row[] = assignments.map((a) => ({
      tenant_id: TENANT,
      organization_id: ORG,
      assignment_id: a.id,
      intent_id: a.intent_id,
    }));
    const events: Row[] = [];
    const authorities: Row[] = [];
    const roles: Record<string, Row[]> = {
      'u-officer': [{ role: 'transport_officer', organization_id: ORG }],
      'u-officer-2': [{ role: 'transport_officer', organization_id: ORG }],
      'u-parent': [{ role: 'parent', organization_id: ORG }],
    };
    const settings: Row = {
      required_evidence_kinds: ['insurance'],
      guardian_assignment_enabled: false,
    };
    const guardianLinks: Row[] = [];
    // guardians.user_id is NOT unique: one account may own several rows.
    const guardianProfiles: Row[] = [
      { id: 'guardian-row-1', tenant_id: TENANT, user_id: 'u-parent' },
    ];
    let version = 0;
    const db: any = {
      assignments,
      intents,
      events,
      authorities,
      roles,
      settings,
      guardianLinks,
      guardianProfiles,
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) => {
        const startVersion = version;
        const staged: Row[] = [];
        const stagedIntents: Row[] = [];
        const tx = {
          ...db,
          transport_trip_assignment_intents: {
            ...db.transport_trip_assignment_intents,
            create: jest.fn(async ({ data }: Row) => {
              if (
                intents
                  .concat(stagedIntents)
                  .some(
                    (i) =>
                      i.tenant_id === data.tenant_id &&
                      i.intent_id === data.intent_id,
                  )
              ) {
                throw uniqueViolation();
              }
              stagedIntents.push(data);
              return data;
            }),
          },
          transport_trip_assignments: {
            ...db.transport_trip_assignments,
            create: jest.fn(async ({ data }: Row) => {
              if (
                assignments
                  .concat(staged)
                  .some(
                    (a) =>
                      a.trip_id === data.trip_id &&
                      a.student_id === data.student_id,
                  )
              ) {
                throw new Prisma.PrismaClientKnownRequestError('unique', {
                  code: 'P2002',
                  clientVersion: 'test',
                });
              }
              const row = {
                id: `asg-${assignments.length + staged.length}`,
                status: 'assigned',
                ...data,
              };
              staged.push(row);
              return row;
            }),
          },
        };
        tx.$executeRaw = jest.fn(async (query: Prisma.Sql) => {
          const [
            tenant_id,
            organization_id,
            assignment_id,
            intent_id,
            consent_ref,
          ] = query.values;
          await tx.transport_trip_assignment_intents.create({
            data: {
              tenant_id,
              organization_id,
              assignment_id,
              intent_id,
              consent_ref,
            },
          });
          return 1;
        });
        const result = await work(tx);
        intents.push(...stagedIntents);
        if (staged.length > 0) {
          if (version !== startVersion) throw serializationFailure();
          assignments.push(...staged);
          version += 1;
        }
        return result;
      }),
      profiles: {
        findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
      },
      user_roles: {
        findMany: jest.fn(async ({ where }: Row) => roles[where.user_id] ?? []),
      },
      driver_vehicle_assignments: { findMany: jest.fn().mockResolvedValue([]) },
      transport_trips: {
        findFirst: jest.fn(async ({ where }: Row) =>
          where.id === TRIP && where.tenant_id === TENANT
            ? {
                id: TRIP,
                tenant_id: TENANT,
                vehicle_id: 'veh-1',
                route_id: 'r-1',
                route_version_id: routeVersionId,
                trip_date: new Date('2026-10-12'),
              }
            : null,
        ),
      },
      transport_vehicles: {
        findFirst: jest.fn(async ({ where }: Row) =>
          where.id === 'veh-1' && where.tenant_id === TENANT
            ? {
                id: 'veh-1',
                organization_id: ORG,
                capacity,
                insurance_policy: null,
                insurance_expiry: null,
                last_service_date: null,
                next_service_due: null,
              }
            : null,
        ),
      },
      students: {
        findFirst: jest.fn(async ({ where }: Row) =>
          where.organization_id === ORG &&
          where.tenant_id === TENANT &&
          where.deleted_at === null &&
          matches(
            { current_status: studentStatus },
            { current_status: where.current_status },
          )
            ? { id: where.id }
            : null,
        ),
        findMany: jest.fn().mockResolvedValue([]),
      },
      tenant_settings: { findFirst: jest.fn(async () => ({ settings })) },
      transport_vehicle_evidence: {
        findMany: jest.fn(async () =>
          evidenceComplete
            ? [
                { kind: 'capacity', expires_at: FUTURE, reference: 'plate-2' },
                {
                  kind: 'insurance',
                  expires_at: FUTURE,
                  reference: 'policy-1',
                },
              ]
            : [{ kind: 'capacity', expires_at: PAST, reference: 'plate-2' }],
        ),
      },
      student_guardians: {
        findMany: jest.fn(async ({ where }: Row) =>
          guardianLinks
            .filter(
              (l) =>
                matches(l, {
                  tenant_id: where.tenant_id,
                  student_id: where.student_id,
                }) &&
                guardianProfiles.some(
                  (g) => g.id === l.guardian_id && matches(g, where.guardians),
                ),
            )
            .map((l) => ({ guardian_id: l.guardian_id })),
        ),
      },
      transport_trip_assignment_intents: {
        findFirst: jest.fn(
          async ({ where }: Row) =>
            intents.find((i) => matches(i, where)) ?? null,
        ),
      },
      transport_trip_assignments: {
        findFirst: jest.fn(
          async ({ where }: Row) =>
            assignments.find((a) => matches(a, where)) ?? null,
        ),
        findMany: jest.fn(async ({ where }: Row) =>
          assignments.filter((a) => matches(a, where)),
        ),
        count: jest.fn(
          async ({ where }: Row) =>
            assignments.filter((a) => matches(a, where)).length,
        ),
        updateMany: jest.fn(async ({ where, data }: Row) => {
          const hit = assignments.filter((a) => matches(a, where));
          hit.forEach((a) => Object.assign(a, data));
          return { count: hit.length };
        }),
      },
      // The row lock the end operation takes: the seat, scoped to the tenant.
      $queryRaw: jest.fn(
        async (query: { values: string[]; strings: string[] }) => {
          if (
            query.strings
              .join('?')
              .includes('public.transport_trip_assignment_intents')
          ) {
            // The school read binds (tenant, school, intent); the existence
            // probe for another school's receipt binds only (tenant, intent).
            const scoped = query.strings.join('?').includes('organization_id');
            const [tenant_id, ...rest] = query.values;
            const intent_id = rest[rest.length - 1];
            const organization_id = scoped ? rest[0] : undefined;
            const receipt = intents.find(
              (row) =>
                row.tenant_id === tenant_id &&
                row.intent_id === intent_id &&
                (organization_id === undefined ||
                  row.organization_id === organization_id),
            );
            return receipt ? [receipt] : [];
          }
          if (query.strings.join('?').includes('bp_guardian_barred'))
            return [{ ok: true }];
          if (query.strings.join('?').includes('public.students'))
            return [{ id: query.values[0] }];
          const [id, tenant] = query.values;
          const seat = assignments.find(
            (a) => a.id === id && a.tenant_id === tenant,
          );
          return seat ? [{ ...seat }] : [];
        },
      ),
      transport_custody_events: {
        findFirst: jest.fn(
          async ({ where }: Row) =>
            events.find((e) => matches(e, where)) ?? null,
        ),
        findMany: jest.fn(async ({ where }: Row) =>
          events.filter((e) => matches(e, where)),
        ),
        create: jest.fn(async ({ data }: Row) => {
          const row = { synced_at: new Date(), ...data };
          events.push(row);
          return row;
        }),
      },
      transport_handover_authorities: {
        findMany: jest.fn(async ({ where, orderBy, take }: Row) =>
          authorities
            .filter((a) => matches(a, where))
            .sort((a, b) =>
              orderBy ? time(b.valid_from) - time(a.valid_from) : 0,
            )
            .slice(0, take ?? authorities.length),
        ),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    return db;
  }
  const assigner = (db: unknown) =>
    new TransportAssignmentsService(db as PrismaService);
  const assign = (
    service: TransportAssignmentsService,
    studentId: string,
    extra: Row = {},
    actor = 'u-officer',
  ) =>
    service.assignLearnerToTrip(
      {
        tenantId: TENANT,
        tripId: TRIP,
        studentId,
        consentRef: 'consent-2026-10',
        intentId: uid(Number(studentId.slice(-4)) + 5000),
        ...extra,
      },
      actor,
    );

  it.each(['withdrawn', 'graduated', 'transferred'])(
    'refuses a new trip seat for a retained %s learner',
    async (studentStatus) => {
      const db = makeDb({ capacity: 3, seatsTaken: 0, studentStatus });
      await expect(assign(assigner(db), uid(1501))).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(db.assignments).toHaveLength(0);
      expect(db.intents).toHaveLength(0);
    },
  );

  it('binds consent to each assignment intent across reassignments and duplicate requests', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const service = assigner(db);
    const learner = uid(1502);
    const first = await assign(service, learner, { consentRef: 'consent-A' });
    const duplicate = uid(9502);
    await assign(service, learner, {
      intentId: duplicate,
      consentRef: 'consent-B',
    });
    await endSeat(db, first.assignment.id);
    const reassign = uid(9503);
    await assign(service, learner, {
      intentId: reassign,
      consentRef: 'consent-C',
    });
    for (const [intentId, consentRef] of [
      [uid(6502), 'consent-A'],
      [duplicate, 'consent-B'],
      [reassign, 'consent-C'],
    ]) {
      await expect(
        assign(service, learner, { intentId, consentRef }),
      ).resolves.toMatchObject({ replayed: true });
      await expect(
        assign(service, learner, { intentId, consentRef: 'changed' }),
      ).rejects.toBeInstanceOf(ConflictException);
    }
    expect(db.intents).toHaveLength(3);
    expect(seatOf(db, learner).consent_ref).toBe('consent-C');
  });

  it.each(['P2002', 'P2010'])(
    'rejects changed consent after a %s unique race instead of returning the winner',
    async (code) => {
      const db = makeDb({ capacity: 3, seatsTaken: 0 });
      const service = assigner(db);
      await assign(service, uid(1503), { consentRef: 'original' });
      db.$transaction.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError('unique', {
          code,
          clientVersion: 'test',
          meta: { code: '23505' },
        }),
      );
      await expect(
        assign(service, uid(1503), { consentRef: 'changed' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(db.intents).toHaveLength(1);
    },
  );

  it('replays the retained receipt when the same intent loses a unique race to itself', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const service = assigner(db);
    await assign(service, uid(1508), { consentRef: 'same' });
    db.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { code: '23505' },
      }),
    );
    await expect(
      assign(service, uid(1508), { consentRef: 'same' }),
    ).resolves.toMatchObject({ replayed: true });
    expect(db.intents).toHaveLength(1);
    expect(db.assignments).toHaveLength(1);
  });

  it('retains a new intent that lost the unique-seat race by re-entering the decision', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const service = assigner(db);
    await assign(service, uid(1504), { consentRef: 'same' });
    db.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
        meta: { code: '23505' },
      }),
    );
    await expect(
      assign(service, uid(1504), { consentRef: 'same', intentId: uid(9504) }),
    ).resolves.toMatchObject({ replayed: expect.any(Boolean) });
    expect(db.intents).toHaveLength(2);
    expect(db.assignments).toHaveLength(1);
  });

  it('refuses a trip seat when the learner row is gone by the time the lock is taken', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const real = db.$queryRaw.getMockImplementation();
    db.$queryRaw.mockImplementation(
      async (query: { values: string[]; strings: string[] }) =>
        query.strings.join('?').includes('public.students')
          ? []
          : real?.(query),
    );
    await expect(assign(assigner(db), uid(1507))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(db.assignments).toHaveLength(0);
  });

  it('retries a raw-query serialization failure from a contended student lock', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    db.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('serialization', {
        code: 'P2010',
        clientVersion: 'test',
        meta: { code: '40001' },
      }),
    );
    await expect(assign(assigner(db), uid(1505))).resolves.toMatchObject({
      replayed: false,
    });
    expect(db.assignments).toHaveLength(1);
  });

  it('retries the real adapter-pg raw-query abort (P2010 with a driver write conflict, no meta.code)', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const driver = Object.assign(new Error('TransactionWriteConflict'), {
      name: 'DriverAdapterError',
    });
    db.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('serialization', {
        code: 'P2010',
        clientVersion: 'test',
        meta: { driverAdapterError: driver },
      }),
    );
    await expect(assign(assigner(db), uid(1506))).resolves.toMatchObject({
      replayed: false,
    });
    expect(db.assignments).toHaveLength(1);
  });

  it('refuses an unverifiable legacy intent receipt without changing the seat', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const service = assigner(db);
    await assign(service, uid(1504));
    db.intents[0].consent_ref = null;
    await expect(assign(service, uid(1504))).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(db.assignments).toHaveLength(1);
  });

  it('BP-TRANSPORT-ASSIGN-AC-001: competing assignments respect capacity; guardian needs custody and consent', async () => {
    const db = makeDb({ capacity: 2, seatsTaken: 1 });
    const service = assigner(db);
    const learnerA = uid(1001);
    const learnerB = uid(1002);

    // Two assignments race for the last seat: exactly one succeeds and the other
    // receives a domain conflict (409), never an over-full trip, never a 500.
    const settled = await Promise.allSettled([
      assign(service, learnerA),
      assign(service, learnerB),
    ]);
    const won = settled.filter(
      (r) => r.status === 'fulfilled',
    ) as PromiseFulfilledResult<any>[];
    const lost = settled.filter(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult[];
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toBeInstanceOf(ConflictException);
    expect(lost[0].reason.getResponse()).toMatchObject({
      code: 'TRANSPORT.CAPACITY.EXCEEDED',
    });
    expect(
      db.assignments.filter(
        (a: Row) => a.trip_id === TRIP && a.status === 'assigned',
      ),
    ).toHaveLength(2);

    // The success names only its own assignment: no other learner is exposed.
    const mine = won[0].value;
    expect(mine.replayed).toBe(false);
    expect(Object.keys(mine.assignment).sort()).toEqual([
      'id',
      'status',
      'studentId',
      'tripId',
    ]);
    expect(JSON.stringify(mine)).not.toContain(uid(900));
    expect(findForbiddenFields(mine)).toEqual([]);

    // A replay of the same intent returns the same assignment, creates nothing.
    const winnerStudent = mine.assignment.studentId;
    const replay = await assign(service, winnerStudent);
    expect(replay).toMatchObject({
      replayed: true,
      assignment: { id: mine.assignment.id },
    });
    expect(db.assignments).toHaveLength(2);

    // Consent: the officer path needs the recorded consent reference.
    const noConsent: any = await assign(service, uid(1003), {
      consentRef: '  ',
    }).catch((e) => e);
    expect(noConsent).toBeInstanceOf(ForbiddenException);
    expect(noConsent.getResponse()).toMatchObject({
      code: 'TRANSPORT.CONSENT.REQUIRED',
    });

    // A guardian without custody, without consent, or while the school has not
    // enabled the guardian path cannot create an assignment.
    const roomy = makeDb({ capacity: 5, seatsTaken: 0 });
    const guardianService = assigner(roomy);
    const asGuardian = (extra: Row = {}) =>
      assign(guardianService, uid(1004), extra, 'u-parent').catch((e) => e);
    const noCustody = await asGuardian();
    expect(noCustody).toBeInstanceOf(ForbiddenException);
    expect(noCustody.getResponse()).toMatchObject({
      code: 'TRANSPORT.CONSENT.REQUIRED',
    });
    roomy.settings.guardian_assignment_enabled = true;
    // The school enabled the path, but this guardian has no custody link.
    expect(await asGuardian()).toBeInstanceOf(ForbiddenException);
    roomy.guardianLinks.push({
      tenant_id: TENANT,
      student_id: uid(1004),
      guardian_id: 'guardian-row-1',
    });
    const noAuthority = await asGuardian();
    expect(noAuthority).toBeInstanceOf(ForbiddenException);
    roomy.authorities.push({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: uid(1004),
      recipient_ref: 'guardian-row-1',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
    });
    const noConsentRef = await asGuardian({ consentRef: '' });
    expect(noConsentRef).toBeInstanceOf(ForbiddenException);
    roomy.settings.guardian_assignment_enabled = false;
    const pathClosed = await asGuardian();
    expect(pathClosed).toBeInstanceOf(ForbiddenException);
    expect(roomy.assignments).toHaveLength(0);
    // Only when the school enabled the path AND custody AND consent all hold.
    roomy.settings.guardian_assignment_enabled = true;
    const allowed: any = await asGuardian();
    expect(allowed).toMatchObject({
      replayed: false,
      assignment: { studentId: uid(1004), status: 'assigned' },
    });

    // The guardian's custody authority is judged by the ONE window rule: a
    // revoked, lapsed or not-yet-valid authority grants nothing, however many
    // historic rows precede the current one.
    const windowDb = makeDb({ capacity: 5, seatsTaken: 0 });
    windowDb.settings.guardian_assignment_enabled = true;
    windowDb.guardianLinks.push({
      tenant_id: TENANT,
      student_id: uid(1010),
      guardian_id: 'guardian-row-1',
    });
    const authorityRow = (override: Row = {}) => ({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: uid(1010),
      recipient_ref: 'guardian-row-1',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
      ...override,
    });
    const asWindowGuardian = () =>
      assign(assigner(windowDb), uid(1010), {}, 'u-parent').catch((e) => e);
    for (const [label, override] of [
      ['revoked', { revoked_at: new Date() }],
      [
        'expired',
        { valid_from: new Date(PAST.getTime() - 9e8), valid_to: PAST },
      ],
      [
        'future-dated',
        { valid_from: FUTURE, valid_to: new Date(FUTURE.getTime() + 9e8) },
      ],
    ] as Array<[string, Row]>) {
      windowDb.authorities.splice(
        0,
        windowDb.authorities.length,
        authorityRow(override),
      );
      const refused = await asWindowGuardian();
      expect([label, refused]).toEqual([label, expect.any(ForbiddenException)]);
      expect(refused.getResponse()).toMatchObject({
        code: 'TRANSPORT.CONSENT.REQUIRED',
      });
    }
    expect(windowDb.assignments).toHaveLength(0);
    // A current authority behind sixty lapsed ones is still found.
    windowDb.authorities.splice(
      0,
      windowDb.authorities.length,
      ...Array.from({ length: 60 }, (_, i) =>
        authorityRow({
          valid_from: new Date(PAST.getTime() - (i + 2) * 86_400_000),
          valid_to: PAST,
        }),
      ),
      authorityRow(),
    );
    expect(await asWindowGuardian()).toMatchObject({
      replayed: false,
      assignment: { studentId: uid(1010), status: 'assigned' },
    });
    // The authority read names the guardian, the learner, the school and the
    // current window - the judge is the predicate AND the pure rule.
    const guardianQuery =
      windowDb.transport_handover_authorities.findMany.mock.calls.at(-1)[0];
    expect(guardianQuery.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: uid(1010),
      recipient_ref: 'guardian-row-1',
      revoked_at: null,
    });

    // A replay is answered only AFTER authorization: a guardian without custody
    // who names a learner that already holds a seat is refused exactly as for
    // an unassigned learner and never sees the assignment (FR-004).
    await assign(guardianService, uid(1007), {}, 'u-officer');
    const probe = await assign(
      guardianService,
      uid(1007),
      {},
      'u-parent',
    ).catch((e) => e);
    expect(probe).toBeInstanceOf(ForbiddenException);
    expect(probe.getResponse()).toMatchObject({
      code: 'TRANSPORT.CONSENT.REQUIRED',
    });
    expect(JSON.stringify(probe.getResponse())).not.toContain(uid(1007));
    expect(JSON.stringify(probe.getResponse())).not.toContain('asg-');
    // ... while the officer who holds the authority still gets the replay.
    expect(
      await assign(guardianService, uid(1007), {}, 'u-officer'),
    ).toMatchObject({ replayed: true, assignment: { studentId: uid(1007) } });

    // A foreign tenant, school or trip is a 404; an unrelated actor is refused.
    await expect(
      assign(service, uid(1005), {}, 'u-nobody'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.assignLearnerToTrip(
        {
          tenantId: 'tenant-2',
          tripId: TRIP,
          studentId: uid(1005),
          consentRef: 'c',
          intentId: uid(7000),
        },
        'u-officer',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('finds the custody link through ANY guardian row of the account, not an arbitrary first one', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    db.settings.guardian_assignment_enabled = true;
    // The account owns two guardian rows; only the SECOND is linked to the learner.
    db.guardianProfiles.unshift({
      id: 'guardian-row-0',
      tenant_id: TENANT,
      user_id: 'u-parent',
    });
    db.guardianLinks.push({
      tenant_id: TENANT,
      student_id: uid(1011),
      guardian_id: 'guardian-row-1',
    });
    db.authorities.push({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: uid(1011),
      recipient_ref: 'guardian-row-1',
      revoked_at: null,
      valid_from: PAST,
      valid_to: FUTURE,
    });
    const result: any = await assign(
      assigner(db),
      uid(1011),
      {},
      'u-parent',
    ).catch((e) => e);
    expect(result).not.toBeInstanceOf(Error);
    expect(db.student_guardians.findMany.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      student_id: uid(1011),
      guardians: { tenant_id: TENANT, user_id: 'u-parent' },
    });
  });

  it('refuses the guardian path for a user who has no guardian profile at all', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    db.settings.guardian_assignment_enabled = true;
    db.guardianProfiles.length = 0;
    const refused: any = await assign(
      assigner(db),
      uid(1006),
      {},
      'u-parent',
    ).catch((e) => e);
    expect(refused).toBeInstanceOf(ForbiddenException);
    expect(refused.getResponse()).toMatchObject({
      code: 'TRANSPORT.CONSENT.REQUIRED',
    });
    expect(db.transport_handover_authorities.findMany).not.toHaveBeenCalled();
    expect(db.assignments).toHaveLength(0);
  });

  it('BP-TRANSPORT-CHILD-CUSTODY-AC-001: custody changes only against current assignment and authority; outage shows manual procedure', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    const assignments = assigner(db);
    const trips = new TransportTripsService(db as PrismaService);
    const learner = uid(1101);
    const at = '2026-10-12T06:40:00.000Z';
    const board = (eventId: string, student = learner) =>
      trips.recordBoarding({ tenantId: TENANT, userId: 'u-officer' }, TRIP, {
        event_id: eventId,
        student_id: student,
        captured_at: at,
        location_present: false,
      });
    const alight = (eventId: string, extra: Row = {}) =>
      trips.recordAlighting({ tenantId: TENANT, userId: 'u-officer' }, TRIP, {
        event_id: eventId,
        student_id: learner,
        captured_at: at,
        location_present: false,
        outcome: 'confirmed',
        recipient_ref: 'guardian-1',
        verification_ref: 'id-check-1',
        ...extra,
      });
    const code = async (promise: Promise<unknown>) =>
      promise.then(
        () => undefined,
        (error: unknown) =>
          error instanceof ForbiddenException ||
          error instanceof ConflictException ||
          error instanceof ServiceUnavailableException
            ? (error.getResponse() as { code?: string }).code
            : undefined,
      );

    // No assignment yet: nothing can change custody.
    expect(await code(board(uid(1)))).toBe('TRANSPORT.TRIP.WRONG');
    // An ended or cancelled assignment is not a current assignment.
    db.assignments.push({
      id: 'old',
      tenant_id: TENANT,
      organization_id: ORG,
      trip_id: TRIP,
      student_id: learner,
      status: 'ended',
    });
    expect(await code(board(uid(2)))).toBe('TRANSPORT.TRIP.WRONG');
    db.assignments.splice(0, db.assignments.length);
    expect(db.events).toHaveLength(0);

    // A current assignment alone, with only a stale pickup permission, is refused.
    await assign(assignments, learner);
    db.authorities.push({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: learner,
      recipient_ref: 'guardian-1',
      valid_from: PAST,
      valid_to: PAST,
      revoked_at: null,
    });
    expect(await code(board(uid(3)))).toBe('TRANSPORT.AUTHORITY.STALE');
    expect(db.events).toHaveLength(0);

    // With the current authority the custody change happens exactly once, and a
    // duplicate scan (a new client id) creates no second change.
    db.authorities.push({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: learner,
      recipient_ref: 'guardian-1',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
    });
    await board(uid(4));
    const duplicate = await board(uid(5));
    expect(duplicate.duplicate).toBe(true);
    expect(db.events.map((e: Row) => e.kind)).toEqual(['boarded']);

    // Release is refused once the permission is revoked mid-run ...
    db.authorities.splice(0, db.authorities.length, {
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: learner,
      recipient_ref: 'guardian-1',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: new Date(),
    });
    expect(await code(alight(uid(6)))).toBe('TRANSPORT.AUTHORITY.STALE');
    expect(db.events.map((e: Row) => e.kind)).toEqual(['boarded']);
    // ... and succeeds against the current authority, again exactly once.
    db.authorities.splice(0, db.authorities.length, {
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: learner,
      recipient_ref: 'guardian-1',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
    });
    await alight(uid(7));
    expect((await alight(uid(8))).duplicate).toBe(true);
    expect(db.events.map((e: Row) => e.kind)).toEqual(['boarded', 'alighted']);

    // Outage: the write cannot be confirmed, so the approved manual procedure is
    // shown (503 + code) and no custody state is claimed or stored.
    const second = uid(1102);
    await assign(assignments, second);
    db.authorities.push({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: second,
      recipient_ref: 'guardian-1',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
    });
    db.transport_custody_events.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Can't reach database server", {
        code: 'P1001',
        clientVersion: 'test',
      }),
    );
    const outage: any = await board(uid(9), second).catch((e) => e);
    expect(outage).toBeInstanceOf(ServiceUnavailableException);
    expect(outage.getResponse()).toEqual({
      code: 'TRANSPORT.OUTAGE.MANUAL_PROCEDURE',
      message: TRANSPORT_COPY.notConfirmedManual,
    });
    expect(db.events.filter((e: Row) => e.student_id === second)).toHaveLength(
      0,
    );
    db.transport_custody_events.create.mockRejectedValueOnce(
      new Prisma.PrismaClientInitializationError('connection refused', 'test'),
    );
    expect(await code(board(uid(10), second))).toBe(
      'TRANSPORT.OUTAGE.MANUAL_PROCEDURE',
    );
    // A programming error is NOT dressed up as an outage.
    db.transport_custody_events.create.mockRejectedValueOnce(
      new TypeError('bug'),
    );
    await expect(board(uid(11), second)).rejects.toBeInstanceOf(TypeError);
  });

  // ---- recovery, scope and refusal paths (support the anchors above) ----
  const uniqueViolation = () =>
    new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
  const failWithTwin = (db: any, twin: Row | null) =>
    db.$transaction.mockImplementationOnce(async () => {
      if (twin) db.assignments.push(twin);
      throw uniqueViolation();
    });
  const twinOf = (studentId: string): Row => ({
    id: 'twin',
    tenant_id: TENANT,
    organization_id: ORG,
    trip_id: TRIP,
    student_id: studentId,
    intent_id: uid(8000),
    status: 'assigned',
  });

  it('returns the winner when a concurrent assignment of the same learner commits first', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    const service = assigner(db);
    failWithTwin(db, twinOf(uid(1201)));
    const result: any = await assign(service, uid(1201));
    expect(result).toMatchObject({
      replayed: true,
      assignment: { id: 'twin', studentId: uid(1201) },
    });
    // The winner is read inside the trip's school, not by tenant alone.
    // (the first lookup is the race winner's: the failed attempt read nothing.)
    expect(
      db.transport_trip_assignments.findFirst.mock.calls[0][0].where,
    ).toEqual({
      tenant_id: TENANT,
      organization_id: ORG,
      trip_id: TRIP,
      student_id: uid(1201),
    });
  });

  it('re-enters the serializable decision so the losing intent is recorded on the winner seat', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    const service = assigner(db);
    failWithTwin(db, twinOf(uid(1211)));
    const calls = db.$transaction.mock.calls.length;
    const result: any = await assign(service, uid(1211));
    expect(result).toMatchObject({
      replayed: true,
      assignment: { id: 'twin', studentId: uid(1211) },
    });
    // The failed attempt plus one fresh serializable decision, not a bare read.
    expect(db.$transaction.mock.calls.length - calls).toBe(2);
    // The request id is now a durable receipt of that seat: retrying it after
    // an officer ends the seat can never re-seat the learner.
    expect(db.intents.filter((i: Row) => i.intent_id === uid(6211))).toEqual([
      expect.objectContaining({ assignment_id: 'twin' }),
    ]);
  });

  it('refuses with an intent conflict when a unique race has no matching winner', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    const service = assigner(db);
    failWithTwin(db, null);
    const refused: any = await assign(service, uid(1202)).catch((e) => e);
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.getResponse()).toMatchObject({
      code: 'TRANSPORT.INTENT.CONFLICT',
    });
  });

  it('refuses a request id already used for a different learner', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 1 });
    const service = assigner(db);
    const reuse: any = await assign(service, uid(1203), {
      intentId: uid(800),
    }).catch((e) => e);
    expect(reuse).toBeInstanceOf(ConflictException);
    expect(reuse.getResponse()).toMatchObject({
      code: 'TRANSPORT.INTENT.CONFLICT',
    });
    expect(db.assignments).toHaveLength(1);
  });

  it('hides trips and learners outside the officer school and refuses unrelated users', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    db.roles['u-other-school'] = [
      { role: 'transport_officer', organization_id: 'org-2' },
    ];
    const service = assigner(db);
    await expect(
      assign(service, uid(1204), {}, 'u-other-school'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.students.findFirst.mockResolvedValueOnce(null);
    await expect(assign(service, uid(1205))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(db.assignments).toHaveLength(0);
  });

  it('never enrolls a rider on a draft route or an over-full or unsupported vehicle', async () => {
    const draft = makeDb({ capacity: 5, seatsTaken: 0, routeVersionId: null });
    const onDraft: any = await assign(assigner(draft), uid(1206)).catch(
      (e) => e,
    );
    expect(onDraft.getResponse()).toMatchObject({
      code: 'TRANSPORT.ROUTE.NOT_PUBLISHED',
    });
    const over = makeDb({ capacity: 2, seatsTaken: 3 });
    const overFull: any = await assign(assigner(over), uid(1207)).catch(
      (e) => e,
    );
    expect(overFull.getResponse()).toMatchObject({
      code: 'TRANSPORT.CAPACITY.EXCEEDED',
    });
    const stale = makeDb({
      capacity: 5,
      seatsTaken: 0,
      evidenceComplete: false,
    });
    const incomplete: any = await assign(assigner(stale), uid(1208)).catch(
      (e) => e,
    );
    expect(incomplete.getResponse()).toMatchObject({
      code: 'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE',
    });
    for (const db of [draft, over, stale]) {
      expect(
        db.assignments.filter((a: Row) => a.id.startsWith('asg-')),
      ).toHaveLength(0);
    }
  });

  it('counts refusals by reason without any identifier and survives an audit failure', async () => {
    const db = makeDb({ capacity: 2, seatsTaken: 2 });
    db.audit_logs.create.mockRejectedValue(new Error('audit store down'));
    const refused: any = await assign(assigner(db), uid(1209)).catch((e) => e);
    expect(refused.getResponse()).toMatchObject({
      code: 'TRANSPORT.CAPACITY.EXCEEDED',
    });
    expect(db.audit_logs.create).toHaveBeenCalled();
    expect(
      JSON.stringify(db.audit_logs.create.mock.calls[0][0].data),
    ).not.toContain(uid(1209));
    expect(
      JSON.stringify(db.audit_logs.create.mock.calls[0][0].data),
    ).not.toContain(TRIP);
  });

  // ---- converge: the seat lifecycle (end, replay, assign again) -----------
  const seatOf = (db: any, student: string) =>
    db.assignments.find((a: Row) => a.student_id === student);
  const endSeat = (
    db: unknown,
    id: string,
    tenant = TENANT,
    actor = 'u-officer',
  ) => assigner(db).endTripAssignment(id, tenant, actor);
  const eventRow = (student: string, kind: string, n: number) => ({
    id: uid(n),
    tenant_id: TENANT,
    organization_id: ORG,
    trip_id: TRIP,
    student_id: student,
    kind,
    recorded_by: 'u-driver',
    captured_at: new Date(),
  });

  it('ends a seat once, frees its place, and leaves history in place', async () => {
    const db = makeDb({ capacity: 1, seatsTaken: 0 });
    const service = assigner(db);
    const first: any = await assign(service, uid(1301));
    const seat = seatOf(db, uid(1301));
    expect(
      (await assign(service, uid(1302)).catch((e) => e)).getResponse(),
    ).toMatchObject({ code: 'TRANSPORT.CAPACITY.EXCEEDED' });

    const ended: any = await endSeat(db, first.assignment.id);
    expect(ended).toEqual({
      ended: true,
      assignment: {
        id: seat.id,
        tripId: TRIP,
        studentId: uid(1301),
        status: 'ended',
      },
    });
    // The row stays (history is retained) with a status and an end time.
    expect(seat).toMatchObject({ status: 'ended', ended_at: expect.any(Date) });
    expect(
      db.audit_logs.create.mock.calls.map((c: any) => c[0].data.action),
    ).toContain('transport.assignment.ended');
    // The scope: tenant and school on the write, exactly the locked seat.
    expect(db.transport_trip_assignments.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: seat.id,
          tenant_id: TENANT,
          organization_id: ORG,
          status: 'assigned',
        }),
      }),
    );

    // Ending it again changes nothing and audits nothing more.
    const audits = db.audit_logs.create.mock.calls.length;
    const again: any = await endSeat(db, first.assignment.id);
    expect(again).toMatchObject({
      ended: false,
      assignment: { status: 'ended' },
    });
    expect(db.audit_logs.create.mock.calls).toHaveLength(audits);

    // The freed place goes to the next learner.
    expect(await assign(service, uid(1302))).toMatchObject({ replayed: false });
  });

  it.each(['boarded', 'uncertain'])(
    'keeps the seat of a withdrawn learner who is still %s occupied until custody resolves',
    async (kind) => {
      const db = makeDb({ capacity: 1, seatsTaken: 0 });
      const service = assigner(db);
      await assign(service, uid(1401));
      const seat = seatOf(db, uid(1401));
      db.events.push(eventRow(uid(1401), 'boarded', 7001));
      if (kind === 'uncertain') {
        db.events.push(eventRow(uid(1401), 'uncertain', 7002));
      }
      // The withdrawal cascade ends the seat whatever the custody state is.
      seat.status = 'ended';
      const blocked: any = await assign(service, uid(1402)).catch((e) => e);
      expect(blocked.getResponse()).toMatchObject({
        code: 'TRANSPORT.CAPACITY.EXCEEDED',
      });
      expect(db.assignments).toHaveLength(1);
      // Once custody resolves the place is free again.
      db.events.push(
        eventRow(
          uid(1401),
          kind === 'boarded' ? 'alighted' : 'uncertain_resolved',
          7003,
        ),
      );
      expect(await assign(service, uid(1402))).toMatchObject({
        replayed: false,
      });
    },
  );

  it("does not count the requester's own ended seat twice when re-seating", async () => {
    const db = makeDb({ capacity: 1, seatsTaken: 0 });
    const service = assigner(db);
    await assign(service, uid(1411));
    seatOf(db, uid(1411)).status = 'ended';
    db.events.push(eventRow(uid(1411), 'boarded', 7011));
    expect(
      await assign(service, uid(1411), { intentId: uid(7012) }),
    ).toMatchObject({ replayed: false });
  });

  it('refuses to end a seat while the learner is on board, and ends it once handed over', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const service = assigner(db);
    const learner = uid(1311);
    const { assignment }: any = await assign(service, learner);
    db.events.push(eventRow(learner, 'boarded', 1));
    for (const withheld of [undefined, 'uncertain']) {
      if (withheld) db.events.push(eventRow(learner, 'uncertain', 2));
      const refused: any = await endSeat(db, assignment.id).catch((e) => e);
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.getResponse()).toMatchObject({
        code: 'TRANSPORT.CUSTODY.OPEN',
      });
      expect(seatOf(db, learner).status).toBe('assigned');
    }
    // A resolved handover (and a normal release) closes custody.
    db.events.push({
      ...eventRow(learner, 'uncertain_resolved', 3),
      resolves_event_id: uid(2),
    });
    expect(await endSeat(db, assignment.id)).toMatchObject({ ended: true });
    // A refusal is counted by reason only: no learner, seat or trip identifier.
    expect(JSON.stringify(db.audit_logs.create.mock.calls)).toContain(
      'transport.assignment.denied',
    );
  });

  it('shows a foreign or unknown seat to nobody: tenant, school and role scope the end', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const { assignment }: any = await assign(assigner(db), uid(1321));
    await expect(endSeat(db, uid(9999))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    await expect(endSeat(db, assignment.id, 'tenant-2')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    db.roles['u-officer-other'] = [
      { role: 'transport_officer', organization_id: 'org-9' },
    ];
    await expect(
      endSeat(db, assignment.id, TENANT, 'u-officer-other'),
    ).rejects.toBeInstanceOf(NotFoundException);
    // An actor with no transport capability is refused before any seat is read.
    await expect(
      endSeat(db, assignment.id, TENANT, 'u-parent'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(seatOf(db, uid(1321)).status).toBe('assigned');
    // The seat lock names the tenant as well as the seat.
    expect(db.$queryRaw.mock.calls[0][0].strings.join('?')).toContain(
      'tenant_id',
    );
  });

  it("takes the seat-end row lock on the actor's schools, not on tenant and id alone", async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const { assignment }: any = await assign(assigner(db), uid(1322));
    db.roles['u-officer-other'] = [
      { role: 'transport_officer', organization_id: 'org-9' },
    ];
    const lockCalls = () =>
      db.$queryRaw.mock.calls
        .map((call: any[]) => call[0])
        .filter((q: { strings: string[] }) =>
          q.strings.join('?').includes('FOR UPDATE'),
        );
    const before = lockCalls().length;
    await expect(
      endSeat(db, assignment.id, TENANT, 'u-officer-other'),
    ).rejects.toBeInstanceOf(NotFoundException);
    const scoped = lockCalls().slice(before);
    expect(scoped).toHaveLength(1);
    expect(scoped[0].strings.join('?')).toContain('organization_id = ANY(');
    expect(scoped[0].values).toContainEqual(['org-9']);
  });

  it('a retried create never resurrects an ended seat, but a new request assigns it again', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const service = assigner(db);
    const learner = uid(1331);
    const { assignment }: any = await assign(service, learner);
    await endSeat(db, assignment.id);

    // The retry of the ORIGINAL request (same intent) is a replay: it reports
    // the truth - the seat has ended - and takes no seat.
    const retried: any = await assign(service, learner);
    expect(retried).toMatchObject({
      replayed: true,
      assignment: { id: assignment.id, status: 'ended' },
    });
    expect(seatOf(db, learner).status).toBe('ended');

    // A new request (new intent) re-seats the learner on the SAME row.
    const fresh: any = await assign(service, learner, { intentId: uid(9331) });
    expect(fresh).toMatchObject({
      replayed: false,
      assignment: { id: assignment.id, status: 'assigned' },
    });
    expect(
      db.assignments.filter((a: Row) => a.student_id === learner),
    ).toHaveLength(1);
    // The row keeps the intent it was created under; the new one is recorded.
    expect(seatOf(db, learner)).toMatchObject({
      status: 'assigned',
      ended_at: null,
      intent_id: uid(Number(learner.slice(-4)) + 5000),
    });
    expect(db.intents.map((i: Row) => i.intent_id)).toContain(uid(9331));
    expect(
      db.audit_logs.create.mock.calls.map((c: any) => c[0].data.action),
    ).toContain('transport.assignment.reassigned');
    // Re-seating still obeys capacity and consent like any assignment.
    const noConsent: any = await endSeat(db, assignment.id).then(() =>
      assign(service, learner, { intentId: uid(9332), consentRef: ' ' }).catch(
        (e) => e,
      ),
    );
    expect(noConsent).toBeInstanceOf(ForbiddenException);
    expect(seatOf(db, learner).status).toBe('ended');
  });

  it('retains a duplicate assignment intent so its retry cannot resurrect an ended seat', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const service = assigner(db);
    const learner = uid(1391);
    const { assignment } = await assign(service, learner);
    const duplicateIntent = uid(9391);
    expect(
      await assign(service, learner, { intentId: duplicateIntent }),
    ).toMatchObject({ replayed: true });
    await endSeat(db, assignment.id);
    expect(
      await assign(service, learner, { intentId: duplicateIntent }),
    ).toMatchObject({
      replayed: true,
      assignment: { id: assignment.id, status: 'ended' },
    });
    expect(
      db.intents.filter((intent: Row) => intent.intent_id === duplicateIntent),
    ).toHaveLength(1);
    expect(seatOf(db, learner).status).toBe('ended');
  });

  it('recognises a replay of the ORIGINAL intent after a reassignment, whatever the seat has become', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const service = assigner(db);
    const learner = uid(1371);
    const original = uid(1371 + 5000);
    const { assignment }: any = await assign(service, learner);
    await endSeat(db, assignment.id);
    await assign(service, learner, { intentId: uid(9371) });
    await endSeat(db, assignment.id);

    // Both intents now belong to the one seat, which is ended: each replays it
    // as ended, takes no seat and creates no second row.
    for (const intentId of [original, uid(9371)]) {
      const replay: any = await assign(service, learner, { intentId });
      expect(replay).toMatchObject({
        replayed: true,
        assignment: { id: assignment.id, status: 'ended' },
      });
    }
    expect(seatOf(db, learner).status).toBe('ended');
    expect(
      db.assignments.filter((a: Row) => a.student_id === learner),
    ).toHaveLength(1);

    // A third, new intent still re-seats; the first two keep replaying.
    await assign(service, learner, { intentId: uid(9372) });
    await endSeat(db, assignment.id);
    const again: any = await assign(service, learner, { intentId: original });
    expect(again).toMatchObject({ replayed: true });
    expect(seatOf(db, learner).status).toBe('ended');

    // Either intent used for a different learner is a conflict, not a replay.
    const reuse: any = await assign(service, uid(1372), {
      intentId: original,
    }).catch((e) => e);
    expect(reuse).toBeInstanceOf(ConflictException);
    expect(reuse.getResponse()).toMatchObject({
      code: 'TRANSPORT.INTENT.CONFLICT',
    });
  });

  it('refuses to seat again when a concurrent writer already re-seated the learner', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    const service = assigner(db);
    const { assignment }: any = await assign(service, uid(1341));
    await endSeat(db, assignment.id);
    db.transport_trip_assignments.updateMany.mockResolvedValueOnce({
      count: 0,
    });
    const lost: any = await assign(service, uid(1341), {
      intentId: uid(9341),
    }).catch((e) => e);
    expect(lost).toBeInstanceOf(ConflictException);
    expect(lost.getMessage?.() ?? lost.message).toMatch(/changed concurrently/);
  });

  it('answers a request id reused for another learner as an intent conflict, never a 500', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    // The unique index on the intent fires although no row of THIS learner
    // exists: the id belongs to a different request.
    db.$transaction.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    const refused: any = await assign(assigner(db), uid(1351)).catch((e) => e);
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.getResponse()).toMatchObject({
      code: 'TRANSPORT.INTENT.CONFLICT',
    });
  });

  it('reads and decides everything FR-003 names inside the one serializable transaction', async () => {
    const db = makeDb({ capacity: 3, seatsTaken: 0 });
    await assign(assigner(db), uid(1361));
    const opened = db.$transaction.mock.invocationCallOrder[0];
    for (const read of [
      db.transport_trips.findFirst,
      db.transport_vehicles.findFirst,
      db.students.findFirst,
      db.tenant_settings.findFirst,
      db.transport_vehicle_evidence.findMany,
      db.transport_trip_assignments.findFirst,
      db.transport_trip_assignments.count,
    ]) {
      expect(read.mock.invocationCallOrder[0]).toBeGreaterThan(opened);
    }
    expect(db.$transaction.mock.calls[0][1]).toMatchObject({
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
    });
  });

  it('BP-TRANSPORT-ASSIGN-001 FR-003: assignment is decided serializably against eligibility, school scope and capacity; racers never exceed capacity', async () => {
    const db = makeDb({ capacity: 2, seatsTaken: 1 });
    const service = assigner(db);
    const racers = [uid(2001), uid(2002)];
    const settled = await Promise.allSettled(
      racers.map((id) => assign(service, id)),
    );
    const won = settled.filter((r) => r.status === 'fulfilled');
    const lost = settled.filter(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult[];
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    for (const l of lost) {
      expect(l.reason).toBeInstanceOf(ConflictException);
      expect(l.reason.getResponse()).toMatchObject({
        code: 'TRANSPORT.CAPACITY.EXCEEDED',
      });
    }
    expect(
      db.assignments.filter(
        (a: Row) => a.trip_id === TRIP && a.status === 'assigned',
      ),
    ).toHaveLength(2);
    // The full trip stays full for every later learner too.
    await expect(assign(service, uid(2005))).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(db.assignments).toHaveLength(2);
    for (const call of db.$transaction.mock.calls) {
      expect(call[1]).toMatchObject({
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    }

    // Eligibility: a withdrawn learner is refused and nothing is stored.
    const withdrawn = makeDb({
      capacity: 3,
      seatsTaken: 0,
      studentStatus: 'withdrawn',
    });
    await expect(assign(assigner(withdrawn), uid(2010))).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(withdrawn.assignments).toHaveLength(0);

    // Consent: no consent reference, no seat.
    const roomy = makeDb({ capacity: 3, seatsTaken: 0 });
    await expect(
      assign(assigner(roomy), uid(2011), { consentRef: '' }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(roomy.assignments).toHaveLength(0);

    // School scope: a trip of another tenant is a 404 and writes nothing.
    await expect(
      assigner(roomy).assignLearnerToTrip(
        {
          tenantId: 'tenant-2',
          tripId: TRIP,
          studentId: uid(2012),
          consentRef: 'c',
          intentId: uid(7100),
        },
        'u-officer',
      ),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(roomy.assignments).toHaveLength(0);
  });

  it('BP-TRANSPORT-ASSIGN-001 FR-004: a guardian without custody and consent creates no assignment and learns nothing about other learners', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    db.settings.guardian_assignment_enabled = true;
    const service = assigner(db);
    const asGuardian = (studentId: string, extra: Row = {}) =>
      assign(service, studentId, extra, 'u-parent').catch((e) => e);

    // No custody link: refused with the neutral consent code, no row written.
    const noCustody = await asGuardian(uid(2101));
    expect(noCustody).toBeInstanceOf(ForbiddenException);
    expect(noCustody.getResponse()).toMatchObject({
      code: 'TRANSPORT.CONSENT.REQUIRED',
    });
    expect(db.assignments).toHaveLength(0);

    // Another learner already holds a seat: the guardian still sees nothing.
    await assign(service, uid(2102), {}, 'u-officer');
    const probe = await asGuardian(uid(2102));
    expect(probe).toBeInstanceOf(ForbiddenException);
    expect(JSON.stringify(probe.getResponse())).not.toContain(uid(2102));
    expect(db.assignments).toHaveLength(1);

    // Custody + current authority + consent: allowed, with a minimal projection.
    db.guardianLinks.push({
      tenant_id: TENANT,
      student_id: uid(2101),
      guardian_id: 'guardian-row-1',
    });
    db.authorities.push({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: uid(2101),
      recipient_ref: 'guardian-row-1',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
    });
    const noConsent = await asGuardian(uid(2101), { consentRef: ' ' });
    expect(noConsent).toBeInstanceOf(ForbiddenException);
    const allowed: any = await asGuardian(uid(2101));
    expect(Object.keys(allowed.assignment).sort()).toEqual([
      'id',
      'status',
      'studentId',
      'tripId',
    ]);
    expect(findForbiddenFields(allowed)).toEqual([]);
    expect(JSON.stringify(allowed)).not.toContain(uid(2102));
    expect(db.assignments).toHaveLength(2);
  });

  it('BP-TRANSPORT-CHILD-CUSTODY-001 FR-007: boarding and alighting need a current assignment and current authority; stale permission or duplicate scan makes no second change', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    const trips = new TransportTripsService(db as PrismaService);
    const learner = uid(2201);
    const at = '2026-10-12T06:40:00.000Z';
    const actor = { tenantId: TENANT, userId: 'u-officer' };
    const board = (eventId: string) =>
      trips.recordBoarding(actor, TRIP, {
        event_id: eventId,
        student_id: learner,
        captured_at: at,
        location_present: false,
      });
    const alight = (eventId: string) =>
      trips.recordAlighting(actor, TRIP, {
        event_id: eventId,
        student_id: learner,
        captured_at: at,
        location_present: false,
        outcome: 'confirmed',
        recipient_ref: 'guardian-1',
        verification_ref: 'id-check-1',
      });
    const authority = (override: Row = {}) => ({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: learner,
      recipient_ref: 'guardian-1',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
      ...override,
    });
    const refusal = async (p: Promise<unknown>): Promise<any> =>
      p.then(
        () => undefined,
        (e: unknown) => e,
      );

    // No current assignment: boarding refused as a wrong trip, nothing stored.
    const none = await refusal(board(uid(1)));
    expect(none).toBeInstanceOf(ConflictException);
    expect(none.getResponse()).toMatchObject({ code: 'TRANSPORT.TRIP.WRONG' });
    await assign(assigner(db), learner);

    // Stale pickup permission: refused, nothing stored.
    db.authorities.push(authority({ valid_to: PAST }));
    const stale = await refusal(board(uid(2)));
    expect(stale).toBeInstanceOf(ConflictException);
    expect(stale.getResponse()).toMatchObject({
      code: 'TRANSPORT.AUTHORITY.STALE',
    });
    expect(db.events).toHaveLength(0);

    // Current authority: one boarding; a duplicate scan (new id) and a replay
    // never create a second custody change.
    db.authorities.splice(0, db.authorities.length, authority());
    await board(uid(3));
    expect((await board(uid(4))).duplicate).toBe(true);
    expect((await board(uid(3))).duplicate).toBe(true);
    expect(db.events.map((e: Row) => e.kind)).toEqual(['boarded']);

    // Authority revoked mid-run: release refused; restored: released once.
    db.authorities.splice(
      0,
      db.authorities.length,
      authority({ revoked_at: new Date() }),
    );
    const revoked = await refusal(alight(uid(5)));
    expect(revoked).toBeInstanceOf(ConflictException);
    expect(revoked.getResponse()).toMatchObject({
      code: 'TRANSPORT.AUTHORITY.STALE',
    });
    db.authorities.splice(0, db.authorities.length, authority());
    await alight(uid(6));
    expect((await alight(uid(7))).duplicate).toBe(true);
    expect(db.events.map((e: Row) => e.kind)).toEqual(['boarded', 'alighted']);
  });

  it('BP-TRANSPORT-CHILD-CUSTODY-001 FR-008: during an outage the manual procedure is returned and no custody state is claimed or stored', async () => {
    const db = makeDb({ capacity: 5, seatsTaken: 0 });
    const trips = new TransportTripsService(db as PrismaService);
    const learner = uid(2301);
    await assign(assigner(db), learner);
    db.authorities.push({
      tenant_id: TENANT,
      organization_id: ORG,
      student_id: learner,
      recipient_ref: 'guardian-1',
      valid_from: PAST,
      valid_to: FUTURE,
      revoked_at: null,
    });
    db.transport_custody_events.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError("Can't reach database server", {
        code: 'P1001',
        clientVersion: 'test',
      }),
    );
    const outage: any = await trips
      .recordBoarding({ tenantId: TENANT, userId: 'u-officer' }, TRIP, {
        event_id: uid(20),
        student_id: learner,
        captured_at: '2026-10-12T06:40:00.000Z',
        location_present: false,
      })
      .catch((e) => e);
    expect(outage).toBeInstanceOf(ServiceUnavailableException);
    expect(outage.getResponse()).toEqual({
      code: 'TRANSPORT.OUTAGE.MANUAL_PROCEDURE',
      message: TRANSPORT_COPY.notConfirmedManual,
    });
    expect(containsAssuranceClaim(TRANSPORT_COPY.notConfirmedManual)).toBe(
      false,
    );
    expect(outage.getResponse()).not.toHaveProperty('state');
    expect(db.events).toHaveLength(0);
  });
});
