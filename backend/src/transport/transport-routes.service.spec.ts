// PENDING-MIGRATION-COVERAGE: transport_route_versions @ 20261020000100_bpa_transport.sql
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
  ConflictException,
  ForbiddenException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TransportRoutesService } from './transport-routes.service';
import { TransportAssignmentsService } from './transport-assignments.service';
import { createTripWithLockedVehicle } from './transport-trip-create-helper';
import { PrismaService } from '../prisma/prisma.service';
import { findForbiddenFields } from '../common/graph-transport-policy-helper';

describe('TransportRoutesService [PENDING MIGRATION — NOT DEPLOYED: transport_route_versions]', () => {
  let service: TransportRoutesService;

  const mockPrismaService = {
    // The delete now holds the parent row locked (SELECT ... FOR UPDATE) across
    // the dependency guard and the delete itself, so a child committed in
    // between can no longer be cascade-erased while both requests report
    // success. $queryRaw returns the locked row; a [] would mean "vanished".
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'route-1' }]),

    transport_routes: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    route_stops: {
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      deleteMany: jest.fn(),
      // addRouteStop computes stop_order server-side (max+1). Default: empty
      // route → nextOrder 1.
      aggregate: jest.fn().mockResolvedValue({ _max: { stop_order: null } }),
    },
    transport_assignments: {
      count: jest.fn().mockResolvedValue(0),
    },
    // BPA-TRANSPORT: route reads need to know whether a version is published.
    // Default: published, so the pre-existing staff-roster cases keep their
    // meaning; the draft case is covered by the BPA-TRANSPORT D3 block.
    transport_route_versions: {
      findFirst: jest.fn().mockResolvedValue({ id: 'rv-1', version: 1 }),
      // deleteRoute refuses while any published version exists.
      count: jest.fn().mockResolvedValue(0),
    },
    // R42-02: createRoute validates a client-supplied organization_id against
    // the caller's tenant via assertOrganizationInTenant.
    organizations: {
      findFirst: jest.fn(),
    },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    $transaction: jest.fn(async (arg: unknown): Promise<unknown> =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrismaService)
        : Promise.resolve(arg),
    ),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransportRoutesService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();
    // DI instantiation executes the constructor (line 7).
    service = module.get<TransportRoutesService>(TransportRoutesService);
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => expect(service).toBeDefined());

  describe('createRoute', () => {
    it('creates a route with the supplied data', async () => {
      mockPrismaService.transport_routes.create.mockResolvedValue({ id: 'r1' });
      const data = { route_name: 'A', tenant_id: 'tenant-1' } as never;
      const result = await service.createRoute(data, 'actor-1');
      expect(mockPrismaService.transport_routes.create).toHaveBeenCalledWith({
        data,
      });
      expect(result).toEqual({ id: 'r1' });
    });

    // R42-02 REGRESSION: a foreign-tenant organization_id (in-tenant lookup
    // returns null) must 404 and must never create the route.
    it('rejects a foreign-tenant organization_id and does not create', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);
      const data = {
        route_name: 'A',
        tenant_id: 'tenant-1',
        organization_id: '22222222-2222-4222-8222-222222222222',
      } as never;

      await expect(service.createRoute(data, 'actor-1')).rejects.toThrow(
        NotFoundException,
      );
      expect(mockPrismaService.transport_routes.create).not.toHaveBeenCalled();
    });
  });

  describe('findAllRoutes — filter branches', () => {
    it('scopes by tenant only when no filters are supplied', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);
      await service.findAllRoutes('tenant-1', 'actor-1');
      const arg = mockPrismaService.transport_routes.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({ tenant_id: 'tenant-1' });
      expect(arg.take).toBe(101);
      expect(arg.include.route_stops.take).toBe(100);
    });

    it('applies vehicleRegistration and active=true filters', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);
      await service.findAllRoutes('tenant-1', 'actor-1', {
        vehicleRegistration: 'KAA 123A',
        active: true,
      });
      const arg = mockPrismaService.transport_routes.findMany.mock.calls[0][0];
      expect(arg.where).toEqual({
        tenant_id: 'tenant-1',
        vehicle_registration: 'KAA 123A',
        is_active: true,
      });
    });

    it('applies active=false filter', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);
      await service.findAllRoutes('tenant-1', 'actor-1', { active: false });
      const arg = mockPrismaService.transport_routes.findMany.mock.calls[0][0];
      expect(arg.where.is_active).toBe(false);
      expect(arg.where.vehicle_registration).toBeUndefined();
    });

    it('counts only active, non-deleted students as current passengers', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);
      await service.findAllRoutes('tenant-1', 'actor-1');
      const arg = mockPrismaService.transport_routes.findMany.mock.calls[0][0];
      expect(arg.include._count.select.transport_assignments).toEqual({
        where: { is_active: true, students: { deleted_at: null } },
      });
    });

    it('uses only qualifying role rows in a mixed-school actor scope', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin', organization_id: 'org-a' },
        { role: 'student', organization_id: 'org-b' },
      ]);
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);

      await service.findAllRoutes('tenant-1', 'mixed-actor');

      expect(mockPrismaService.transport_routes.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            tenant_id: 'tenant-1',
            organization_id: { in: ['org-a'] },
          },
        }),
      );
      expect(mockPrismaService.user_roles.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { user_id: 'mixed-actor', tenant_id: 'tenant-1' },
        }),
      );
    });

    it('returns authoritative cursor metadata and keeps the first unseen route', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([
        { id: 'r1', created_at: new Date('2026-08-25T10:00:00Z') },
        { id: 'r2', created_at: new Date('2026-08-25T09:00:00Z') },
      ]);
      mockPrismaService.transport_routes.count.mockResolvedValueOnce(2);

      const result = await service.findAllRoutes('tenant-1', 'actor-1', {
        limit: 1,
      });

      expect(result.data).toEqual([
        { id: 'r1', created_at: new Date('2026-08-25T10:00:00Z') },
      ]);
      expect(result.meta).toMatchObject({ total: 2, limit: 1, hasMore: true });
      expect(result.meta.nextCursor).toEqual(expect.any(String));
      expect(
        mockPrismaService.transport_routes.findMany.mock.calls[0][0].take,
      ).toBe(2);
    });

    it('does not let an organization filter escape the caller school scope', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValueOnce([
        { role: 'admin', organization_id: 'org-a' },
      ]);
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);

      await service.findAllRoutes('tenant-1', 'actor-1', {
        organizationId: 'org-b',
      });

      expect(
        mockPrismaService.transport_routes.findMany.mock.calls[0][0].where,
      ).toEqual({ tenant_id: 'tenant-1', organization_id: { in: [] } });
    });
  });

  describe('findAssignedRoutePage', () => {
    it('pages only the supplied route ids inside the tenant', async () => {
      mockPrismaService.transport_routes.findMany.mockResolvedValue([]);
      mockPrismaService.transport_routes.count.mockResolvedValueOnce(0);

      await service.findAssignedRoutePage('tenant-1', ['r-1'], { limit: 5 });

      expect(
        mockPrismaService.transport_routes.findMany.mock.calls[0][0],
      ).toMatchObject({
        where: { tenant_id: 'tenant-1', id: { in: ['r-1'] } },
        take: 6,
      });
    });
  });

  describe('findRouteById', () => {
    it('returns the route when it belongs to the tenant', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      const result = await service.findRouteById(
        'r1',
        'tenant-1',
        true,
        'actor-1',
      );
      // The route plus whether a version is published (here: version 1).
      expect(result).toEqual({
        id: 'r1',
        publication: { state: 'published', version: 1 },
      });
    });

    it('404s when the route is not in the tenant', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.findRouteById('r1', 'tenant-1', true, 'actor-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    // Child-safety IDOR: a parent-only caller (includeRoster=false) must NOT get
    // the transport_assignments → students roster; staff (default true) does.
    it('omits the student roster include when includeRoster is false', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      await service.findRouteById('r1', 'tenant-1', false, 'actor-1');
      const arg = mockPrismaService.transport_routes.findFirst.mock.calls[0][0];
      expect(arg.include.transport_assignments).toBeUndefined();
      expect(arg.include.route_stops).toBeDefined();
    });

    it('includes the student roster by default (staff)', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      await service.findRouteById('r1', 'tenant-1', true, 'actor-1');
      const arg = mockPrismaService.transport_routes.findFirst.mock.calls[0][0];
      expect(arg.include.transport_assignments).toBeDefined();
    });

    it('bounds the embedded stops and roster at the 100-item list cap', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      await service.findRouteById('r1', 'tenant-1', true, 'actor-1');
      const arg = mockPrismaService.transport_routes.findFirst.mock.calls[0][0];
      expect(arg.include.route_stops.take).toBe(100);
      expect(arg.include.transport_assignments.take).toBe(100);
      expect(arg.include.transport_assignments.orderBy).toEqual([
        { created_at: 'asc' },
        { id: 'asc' },
      ]);
    });

    it('the staff roster includes only active, non-deleted students', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      await service.findRouteById('r1', 'tenant-1', true, 'actor-1');
      const arg = mockPrismaService.transport_routes.findFirst.mock.calls[0][0];
      expect(arg.include.transport_assignments.where).toEqual({
        is_active: true,
        students: { deleted_at: null },
        transport_routes: {},
      });
    });

    describe("the roster is authorized in the ROUTE's school", () => {
      // First read: the route-detail scope; second read: the roster-role scope.
      const rosterWhere = async (rows: Array<Record<string, unknown>>) => {
        mockPrismaService.user_roles.findMany
          .mockResolvedValueOnce([
            { role: 'teacher', organization_id: 'org-a' },
            { role: 'parent', organization_id: 'org-b' },
          ])
          .mockResolvedValueOnce(rows);
        mockPrismaService.transport_routes.findFirst.mockResolvedValue({
          id: 'r1',
        });
        await service.findRouteById('r1', 'tenant-1', true, 'actor-1');
        return mockPrismaService.transport_routes.findFirst.mock.calls[0][0]
          .include.transport_assignments.where.transport_routes;
      };

      it('a teacher role held in school A does not unlock the roster of a route in school B', async () => {
        expect(
          await rosterWhere([
            { role: 'teacher', organization_id: 'org-a' },
            { role: 'parent', organization_id: 'org-b' },
          ]),
        ).toEqual({ organization_id: { in: ['org-a'] } });
      });

      it('a caller with no roster role anywhere gets no roster rows at all', async () => {
        expect(
          await rosterWhere([{ role: 'parent', organization_id: 'org-b' }]),
        ).toEqual({ organization_id: { in: [] } });
      });
    });
  });

  describe('updateRoute', () => {
    it('updates after asserting tenant ownership', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
        organization_id: 'org-1',
      });
      mockPrismaService.transport_routes.update.mockResolvedValue({ id: 'r1' });
      await service.updateRoute(
        'r1',
        'tenant-1',
        { route_name: 'B' } as never,
        'actor-1',
      );
      const arg = mockPrismaService.transport_routes.update.mock.calls[0][0];
      expect(arg.data.updated_at).toBeInstanceOf(Date);
      // The write itself carries the tenant AND school predicate, not only the earlier read.
      expect(arg.where).toEqual({
        id: 'r1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
      });
    });

    it('refuses a call that carries no actor instead of substituting a sentinel id', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      await expect(
        service.updateRoute(
          'r1',
          'tenant-1',
          { route_name: 'B' } as never,
          undefined as never,
        ),
      ).rejects.toBeInstanceOf(ForbiddenException);
      expect(mockPrismaService.transport_routes.update).not.toHaveBeenCalled();
    });

    it('propagates the 404 from the ownership check', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.updateRoute('r1', 'tenant-1', {} as never, 'actor-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.transport_routes.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteRoute', () => {
    it('deletes after asserting tenant ownership and zero assignments', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.transport_assignments.count.mockResolvedValue(0);
      mockPrismaService.transport_routes.deleteMany.mockResolvedValue({
        count: 1,
      });
      await service.deleteRoute('r1', 'tenant-1', 'actor-1');
      expect(
        mockPrismaService.transport_routes.deleteMany,
      ).toHaveBeenCalledWith({ where: { id: 'r1', tenant_id: 'tenant-1' } });
    });

    it('propagates the 404 from the ownership check', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.deleteRoute('r1', 'tenant-1', 'actor-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(
        mockPrismaService.transport_routes.deleteMany,
      ).not.toHaveBeenCalled();
    });

    // R28-02: refuse to cascade-wipe student transport assignments.
    it('throws ConflictException (409) when student assignments reference the route', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.transport_assignments.count.mockResolvedValue(5);
      await expect(
        service.deleteRoute('r1', 'tenant-1', 'actor-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(
        mockPrismaService.transport_assignments.count,
      ).toHaveBeenCalledWith({
        where: { route_id: 'r1', tenant_id: 'tenant-1' },
      });
      expect(
        mockPrismaService.transport_routes.deleteMany,
      ).not.toHaveBeenCalled();
    });
  });

  describe('addRouteStop', () => {
    it('creates the stop after asserting the route belongs to the tenant', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.route_stops.create.mockResolvedValue({ id: 'st1' });
      await service.addRouteStop(
        'r1',
        'tenant-1',
        {
          stop_name: 'Stop A',
        } as never,
        'actor-1',
      );
      const arg = mockPrismaService.route_stops.create.mock.calls[0][0];
      expect(arg.data.route_id).toBe('r1');
      expect(arg.data.tenant_id).toBe('tenant-1');
    });

    it('computes stop_order server-side (max+1) and ignores any client value', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.route_stops.aggregate.mockResolvedValue({
        _max: { stop_order: 4 },
      });
      mockPrismaService.route_stops.create.mockResolvedValue({ id: 'st1' });
      await service.addRouteStop(
        'r1',
        'tenant-1',
        {
          stop_name: 'Stop B',
          stop_order: 99, // client value must be ignored
        } as never,
        'actor-1',
      );
      const arg = mockPrismaService.route_stops.create.mock.calls[0][0];
      expect(arg.data.stop_order).toBe(5); // 4 + 1, not the client's 99
    });

    // R73: route_stops.pickup_time/dropoff_time are @db.Time(6). A bare "HH:mm"
    // string must be converted to a full Date before the create or Prisma's
    // query engine 500s at runtime.
    it('converts a bare HH:mm pickup/dropoff time to a Date for prisma', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.route_stops.create.mockResolvedValue({ id: 'st1' });
      await service.addRouteStop(
        'r1',
        'tenant-1',
        {
          stop_name: 'Stop A',
          pickup_time: '07:15',
          dropoff_time: '07:45',
        } as never,
        'actor-1',
      );
      const arg = mockPrismaService.route_stops.create.mock.calls[0][0];
      expect(arg.data.pickup_time).toBeInstanceOf(Date);
      expect(arg.data.pickup_time.toISOString()).toBe(
        '1970-01-01T07:15:00.000Z',
      );
      expect(arg.data.dropoff_time).toBeInstanceOf(Date);
      expect(arg.data.dropoff_time.toISOString()).toBe(
        '1970-01-01T07:45:00.000Z',
      );
    });

    it('leaves time fields undefined when not supplied', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.route_stops.create.mockResolvedValue({ id: 'st1' });
      await service.addRouteStop(
        'r1',
        'tenant-1',
        {
          stop_name: 'Stop A',
        } as never,
        'actor-1',
      );
      const arg = mockPrismaService.route_stops.create.mock.calls[0][0];
      expect(arg.data.pickup_time).toBeUndefined();
      expect(arg.data.dropoff_time).toBeUndefined();
    });

    it('404s when the route is not in the tenant', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.addRouteStop('r1', 'tenant-1', {} as never, 'actor-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.route_stops.create).not.toHaveBeenCalled();
    });
  });

  describe('updateRouteStop', () => {
    it('updates the stop when it resolves through the tenant relation', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({
        id: 'st1',
        transport_routes: { organization_id: 'org-1' },
      });
      mockPrismaService.route_stops.update.mockResolvedValue({ id: 'st1' });
      await service.updateRouteStop(
        'st1',
        'tenant-1',
        {
          stop_name: 'B',
        } as never,
        'actor-1',
      );
      expect(mockPrismaService.route_stops.update).toHaveBeenCalledWith({
        where: { id: 'st1', transport_routes: { tenant_id: 'tenant-1' } },
        data: { stop_name: 'B' },
      });
    });

    // R73: a bare "HH:mm" on update must also be converted to a Date.
    it('converts supplied HH:mm times to Dates on update', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({
        id: 'st1',
        transport_routes: { organization_id: 'org-1' },
      });
      mockPrismaService.route_stops.update.mockResolvedValue({ id: 'st1' });
      await service.updateRouteStop(
        'st1',
        'tenant-1',
        {
          pickup_time: '08:00',
          dropoff_time: '08:30',
        } as never,
        'actor-1',
      );
      const arg = mockPrismaService.route_stops.update.mock.calls[0][0];
      expect(arg.data.pickup_time).toBeInstanceOf(Date);
      expect(arg.data.pickup_time.toISOString()).toBe(
        '1970-01-01T08:00:00.000Z',
      );
      expect(arg.data.dropoff_time).toBeInstanceOf(Date);
      expect(arg.data.dropoff_time.toISOString()).toBe(
        '1970-01-01T08:30:00.000Z',
      );
    });

    it('does not touch time fields when they are not supplied on update', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({
        id: 'st1',
        transport_routes: { organization_id: 'org-1' },
      });
      mockPrismaService.route_stops.update.mockResolvedValue({ id: 'st1' });
      await service.updateRouteStop(
        'st1',
        'tenant-1',
        {
          stop_order: 3,
        } as never,
        'actor-1',
      );
      const arg = mockPrismaService.route_stops.update.mock.calls[0][0];
      expect(arg.data).toEqual({ stop_order: 3 });
      expect('pickup_time' in arg.data).toBe(false);
      expect('dropoff_time' in arg.data).toBe(false);
    });

    it('404s when the stop is not in the tenant', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue(null);
      await expect(
        service.updateRouteStop('st1', 'tenant-1', {} as never, 'actor-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('deleteRouteStop', () => {
    it('deletes the stop when it resolves through the tenant relation and nothing references it', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({
        id: 'st1',
        transport_routes: { organization_id: 'org-1' },
      });
      // Explicit: an unreferenced stop is still hard-deletable (data-entry fix).
      mockPrismaService.transport_assignments.count.mockResolvedValue(0);
      mockPrismaService.route_stops.deleteMany.mockResolvedValue({ count: 1 });
      await service.deleteRouteStop('st1', 'tenant-1', 'actor-1');
      expect(mockPrismaService.route_stops.deleteMany).toHaveBeenCalledWith({
        where: {
          id: 'st1',
          tenant_id: 'tenant-1',
          transport_routes: { organization_id: 'org-1' },
        },
      });
    });

    it('404s when the stop is not in the tenant', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue(null);
      await expect(
        service.deleteRouteStop('st1', 'tenant-1', 'actor-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.route_stops.deleteMany).not.toHaveBeenCalled();
    });

    // transport_assignments.stop_id is onDelete: SetNull (schema.prisma:5260) —
    // an unguarded delete blanks the boarding point of every rider on the stop
    // instead of failing, which is unrecoverable.
    it('409s instead of SET-NULLing the boarding point of assigned students', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({
        id: 'st1',
        transport_routes: { organization_id: 'org-1' },
      });
      // total = 4, active = 3 (the guard issues the unfiltered count first).
      mockPrismaService.transport_assignments.count
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(3);
      await expect(
        service.deleteRouteStop('st1', 'tenant-1', 'actor-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrismaService.route_stops.deleteMany).not.toHaveBeenCalled();
    });

    it('reports the affected rider counts (active vs historical) in the 409', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({
        id: 'st1',
        transport_routes: { organization_id: 'org-1' },
      });
      mockPrismaService.transport_assignments.count
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(3);
      await expect(
        service.deleteRouteStop('st1', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(/4 student transport assignment\(s\)/);
      // Both counts are tenant-scoped on the stop (Prisma bypasses RLS).
      expect(
        mockPrismaService.transport_assignments.count,
      ).toHaveBeenNthCalledWith(1, {
        where: { stop_id: 'st1', tenant_id: 'tenant-1' },
      });
      expect(
        mockPrismaService.transport_assignments.count,
      ).toHaveBeenNthCalledWith(2, {
        where: { stop_id: 'st1', tenant_id: 'tenant-1', is_active: true },
      });
    });

    // History-only case: every rider has moved on, but the record of where they
    // boarded is exactly what SET NULL would erase — still refused.
    it('409s when only ENDED assignments reference the stop', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({
        id: 'st1',
        transport_routes: { organization_id: 'org-1' },
      });
      mockPrismaService.transport_assignments.count
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(0);
      await expect(
        service.deleteRouteStop('st1', 'tenant-1', 'actor-1'),
      ).rejects.toThrow(/0 still active, 2 historical/);
      expect(mockPrismaService.route_stops.deleteMany).not.toHaveBeenCalled();
    });
  });

  describe('reorderRouteStops', () => {
    it('404s when the route is not in the tenant', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.reorderRouteStops(
          'r1',
          [{ stopId: 'st1', order: 1 }],
          'tenant-1',
          'actor-1',
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('two-pass reorders each stop inside a transaction (temp range then final)', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
        organization_id: 'org-1',
      });
      mockPrismaService.route_stops.updateMany.mockResolvedValue({ count: 1 });
      const result = await service.reorderRouteStops(
        'r1',
        [
          { stopId: 'st1', order: 2 },
          { stopId: 'st2', order: 1 },
        ],
        'tenant-1',
        'actor-1',
      );
      expect(result).toEqual({ count: 2 });
      // Two passes × two stops = 4 scoped updateMany calls. Pass 1 parks the
      // stop in the +1_000_000 temp range to avoid the unique-constraint swap.
      expect(mockPrismaService.route_stops.updateMany).toHaveBeenCalledTimes(4);
      // The write itself carries tenant + school (service_role bypasses RLS).
      const scopedWhere = (id: string) => ({
        id,
        route_id: 'r1',
        transport_routes: { tenant_id: 'tenant-1', organization_id: 'org-1' },
      });
      expect(mockPrismaService.route_stops.updateMany).toHaveBeenCalledWith({
        where: scopedWhere('st1'),
        data: { stop_order: 1_000_002 },
      });
      expect(mockPrismaService.route_stops.updateMany).toHaveBeenCalledWith({
        where: scopedWhere('st1'),
        data: { stop_order: 2 },
      });
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
    });
  });
});

// ---------------------------------------------------------------------------
// BPA-TRANSPORT D3: route versions. Separate top-level describe so the Jest
// full name is exactly "BPA-TRANSPORT D3 <acceptance id>: ...".
// ---------------------------------------------------------------------------
describe('BPA-TRANSPORT D3', () => {
  type Row = Record<string, any>;
  const TENANT = 'tenant-1';
  const ORG = 'org-1';
  const ADDRESS = '12 Acacia Road, behind the chemist';
  const time = (hhmm: string) => new Date(`1970-01-01T${hhmm}:00.000Z`);
  const stopRow = (
    order: number,
    name: string,
    pickup: string,
    drop: string,
    description: string | null,
  ) => ({
    id: `stop-${order}`,
    route_id: 'route-1',
    stop_name: name,
    stop_order: order,
    pickup_time: time(pickup),
    dropoff_time: time(drop),
    location_description: description,
  });
  const matches = (row: Row, where: Row = {}) =>
    Object.entries(where).every(([key, value]) =>
      value === undefined || (value && typeof value === 'object')
        ? true
        : row[key] === value,
    );

  /** Prisma double: stateful route versions and stops, scripted rest. */
  function makeDb(published = false) {
    const versions: Row[] = [];
    const stops: Row[] = [
      stopRow(1, 'Main gate', '06:40', '14:55', ADDRESS),
      stopRow(2, 'Market', '06:55', '14:40', null),
    ];
    const db: any = {
      versions,
      stops,
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'route-1' }]),
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) => work(db)),
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([
            { role: 'transport_officer', organization_id: ORG },
          ]),
      },
      transport_routes: {
        findFirst: jest.fn(async ({ where, include }: Row) =>
          where.id === 'route-1' && where.tenant_id === TENANT
            ? {
                id: 'route-1',
                tenant_id: TENANT,
                organization_id: ORG,
                route_name: 'North loop',
                ...(include?.route_stops ? { route_stops: stops } : {}),
                ...(include?.transport_assignments
                  ? {
                      transport_assignments: [
                        {
                          id: 'a1',
                          students: { id: 's1', first_name: 'Amina' },
                        },
                      ],
                    }
                  : {}),
              }
            : null,
        ),
      },
      route_stops: {
        findMany: jest.fn(async () =>
          stops.slice().sort((a, b) => a.stop_order - b.stop_order),
        ),
      },
      transport_route_versions: {
        findFirst: jest.fn(async ({ where }: Row = {}) => {
          const hits = versions.filter((v) => matches(v, where));
          return hits.sort((a, b) => b.version - a.version)[0] ?? null;
        }),
        findMany: jest.fn(async ({ where }: Row = {}) =>
          versions
            .filter((v) => matches(v, where))
            .sort((a, b) => b.version - a.version),
        ),
        create: jest.fn(async ({ data }: Row) => {
          if (
            versions.some(
              (v) => v.route_id === data.route_id && v.version === data.version,
            )
          ) {
            throw new Prisma.PrismaClientKnownRequestError('unique', {
              code: 'P2002',
              clientVersion: 'test',
            });
          }
          const row = {
            id: `rv-${versions.length + 1}`,
            published_at: new Date('2026-10-12T05:00:00Z'),
            ...data,
          };
          versions.push(row);
          return row;
        }),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
      },
      transport_trips: { update: jest.fn(), updateMany: jest.fn() },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
    };
    if (published) {
      versions.push({
        id: 'rv-0',
        tenant_id: TENANT,
        organization_id: ORG,
        route_id: 'route-1',
        version: 1,
        stops: [],
        published_at: new Date(),
        intent_id: 'i0',
      });
    }
    return db;
  }
  const routesFor = (db: unknown) =>
    new TransportRoutesService(db as PrismaService);
  const intent = (n: number) =>
    `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

  it('BP-TRANSPORT-ROUTE-AC-001: draft reveals no learner locations; versions preserve assigned-trip history', async () => {
    const db = makeDb();
    const service = routesFor(db);

    // The draft (never published) shows stops but no roster: no learner, no
    // learner location, and no rider can be enrolled on it.
    const draft: any = await service.findRouteById(
      'route-1',
      TENANT,
      true,
      'u-officer',
    );
    expect(draft.publication).toEqual({ state: 'draft', version: null });
    expect(draft.transport_assignments).toBeUndefined();
    const include = db.transport_routes.findFirst.mock.calls[0][0].include;
    expect(include.transport_assignments).toBeUndefined();
    expect(JSON.stringify(draft)).not.toContain('Amina');
    const history = await service.listRouteVersions(
      'route-1',
      TENANT,
      {},
      'u-officer',
    );
    expect(history.data).toEqual([]);
    expect(history.draft).toEqual({
      routeId: 'route-1',
      state: 'draft',
      ridersEnrolled: 0,
      learners: [],
      stops: [
        {
          order: 1,
          label: 'Main gate',
          pickupTime: '06:40',
          dropoffTime: '14:55',
        },
        {
          order: 2,
          label: 'Market',
          pickupTime: '06:55',
          dropoffTime: '14:40',
        },
      ],
    });
    expect(JSON.stringify(history)).not.toContain('Acacia');

    // FR-011: a draft enrolls no rider on EITHER path. The legacy route
    // assignment used to seat a learner on a route nobody had published; it is
    // refused until a version exists, and then goes through.
    const enrolDb: any = {
      ...db,
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
        work(enrolDb),
      ),
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stu-1', organization_id: ORG }),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({ id: 'ay-1' }),
      },
      transport_assignments: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(async ({ data }: Row) => ({ id: 'ta-1', ...data })),
      },
    };
    const enrol = () =>
      new TransportAssignmentsService(enrolDb).assignStudentToRoute(
        { studentId: 'stu-1', routeId: 'route-1', tenantId: TENANT },
        'u-admin',
      );
    const refusedRider: any = await enrol().catch((e) => e);
    expect(refusedRider).toBeInstanceOf(ConflictException);
    expect(refusedRider.getResponse()).toMatchObject({
      code: 'TRANSPORT.ROUTE.NOT_PUBLISHED',
    });
    expect(enrolDb.transport_assignments.create).not.toHaveBeenCalled();
    expect(enrolDb.$transaction).not.toHaveBeenCalled();

    // Publishing creates version 1: an immutable snapshot of stops and times
    // only (no address text, no learner), reported as the minimum projection.
    const v1: any = await service.publishRoute(
      'route-1',
      TENANT,
      intent(1),
      'u-officer',
    );
    expect(v1).toMatchObject({
      replayed: false,
      routeId: 'route-1',
      state: 'published',
      version: 1,
    });
    expect(v1.stops).toEqual(history.draft.stops);
    const stored = db.transport_route_versions.create.mock.calls[0][0].data;
    expect(stored).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      route_id: 'route-1',
      version: 1,
      published_by: 'u-officer',
      intent_id: intent(1),
    });
    expect(JSON.stringify(stored.stops)).not.toContain('Acacia');
    expect(findForbiddenFields(v1)).toEqual([]);
    const snapshotV1 = JSON.stringify(db.versions[0]);
    // Once a version is published the same legacy enrolment is admitted.
    expect(await enrol()).toMatchObject({ id: 'ta-1', route_id: 'route-1' });
    expect(enrolDb.transport_assignments.create).toHaveBeenCalledTimes(1);

    // A trip scheduled now keeps version 1 ...
    const created: Row[] = [];
    const tripDb: any = {
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
        work(tripDb),
      ),
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { id: 'veh-1', status: 'active', organization_id: ORG },
        ]),
      transport_route_versions: db.transport_route_versions,
      transport_trips: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }: Row) => (created.push(data), data)),
      },
    };
    await createTripWithLockedVehicle(
      tripDb,
      TENANT,
      ORG,
      'veh-1',
      {
        tenant_id: TENANT,
        vehicle_id: 'veh-1',
        route_id: 'route-1',
        trip_date: new Date('2026-10-12'),
      },
      { id: intent(11), digest: 'digest-1' },
    );
    expect(created[0].route_version_id).toBe('rv-1');

    // ... and revising the route publishes version 2 without touching version 1
    // or any trip already scheduled.
    db.stops.push(stopRow(3, 'Library', '07:10', '14:25', null));
    const v2: any = await service.publishRoute(
      'route-1',
      TENANT,
      intent(2),
      'u-officer',
    );
    expect(v2).toMatchObject({ version: 2, state: 'published' });
    expect(v2.stops).toHaveLength(3);
    expect(JSON.stringify(db.versions[0])).toBe(snapshotV1);
    for (const method of [
      'update',
      'updateMany',
      'delete',
      'deleteMany',
    ] as const) {
      expect(db.transport_route_versions[method]).not.toHaveBeenCalled();
    }
    expect(db.transport_trips.update).not.toHaveBeenCalled();
    expect(db.transport_trips.updateMany).not.toHaveBeenCalled();
    await createTripWithLockedVehicle(
      tripDb,
      TENANT,
      ORG,
      'veh-1',
      {
        tenant_id: TENANT,
        vehicle_id: 'veh-1',
        route_id: 'route-1',
        trip_date: new Date('2026-10-13'),
      },
      { id: intent(12), digest: 'digest-2' },
    );
    expect(created.map((t) => t.route_version_id)).toEqual(['rv-1', 'rv-2']);

    // Replaying a publish returns the first result and adds no version.
    const replay: any = await service.publishRoute(
      'route-1',
      TENANT,
      intent(1),
      'u-officer',
    );
    expect(replay).toMatchObject({ replayed: true, version: 1 });
    expect(db.versions).toHaveLength(2);

    // The viewer's published projection lists newest first, minimum fields only.
    const after = await service.listRouteVersions(
      'route-1',
      TENANT,
      {},
      'u-officer',
    );
    expect(after.data.map((v: any) => v.version)).toEqual([2, 1]);
    expect(findForbiddenFields(after)).toEqual([]);
    expect(JSON.stringify(after)).not.toContain('Acacia');

    // Once published, the staff view may carry the roster again.
    const live: any = await service.findRouteById(
      'route-1',
      TENANT,
      true,
      'u-officer',
    );
    expect(live.publication).toEqual({ state: 'published', version: 2 });
    expect(live.transport_assignments).toHaveLength(1);

    // Foreign routes are 404; a route with no stops cannot be published.
    await expect(
      service.publishRoute('route-9', TENANT, intent(3), 'u-officer'),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.publishRoute('route-1', 'tenant-2', intent(3), 'u-officer'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.stops.splice(0, db.stops.length);
    await expect(
      service.publishRoute('route-1', TENANT, intent(4), 'u-officer'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BP-TRANSPORT-ROUTE-001 FR-011: a draft reveals no learner locations and enrols no rider; publishing creates an immutable minimum-projection version', async () => {
    const db = makeDb();
    const service = routesFor(db);
    const draft: any = await service.findRouteById(
      'route-1',
      TENANT,
      true,
      'u-officer',
    );
    expect(draft.publication).toEqual({ state: 'draft', version: null });
    expect(draft.transport_assignments).toBeUndefined();
    expect(JSON.stringify(draft)).not.toContain('Amina');
    const history = await service.listRouteVersions(
      'route-1',
      TENANT,
      {},
      'u-officer',
    );
    expect(history.data).toEqual([]);
    expect(history.draft).toMatchObject({ ridersEnrolled: 0, learners: [] });
    expect(JSON.stringify(history)).not.toContain('Acacia');

    // A draft cannot enrol a rider on the legacy route-assignment path.
    const enrolDb: any = {
      ...db,
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
        work(enrolDb),
      ),
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      students: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'stu-1', organization_id: ORG }),
      },
      tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
      academic_years: {
        findFirst: jest.fn().mockResolvedValue({ id: 'ay-1' }),
      },
      transport_assignments: {
        findFirst: jest.fn().mockResolvedValue(null),
        count: jest.fn().mockResolvedValue(0),
        create: jest.fn(async ({ data }: Row) => ({ id: 'ta-1', ...data })),
      },
    };
    const refused: any = await new TransportAssignmentsService(enrolDb)
      .assignStudentToRoute(
        { studentId: 'stu-1', routeId: 'route-1', tenantId: TENANT },
        'u-admin',
      )
      .catch((e) => e);
    expect(refused).toBeInstanceOf(ConflictException);
    expect(refused.getResponse()).toMatchObject({
      code: 'TRANSPORT.ROUTE.NOT_PUBLISHED',
    });
    expect(enrolDb.transport_assignments.create).not.toHaveBeenCalled();

    // Publishing snapshots stops and times only: no address, no learner.
    const v1: any = await service.publishRoute(
      'route-1',
      TENANT,
      intent(1),
      'u-officer',
    );
    expect(v1).toMatchObject({
      replayed: false,
      state: 'published',
      version: 1,
    });
    expect(v1.stops).toEqual([
      {
        order: 1,
        label: 'Main gate',
        pickupTime: '06:40',
        dropoffTime: '14:55',
      },
      { order: 2, label: 'Market', pickupTime: '06:55', dropoffTime: '14:40' },
    ]);
    const stored = db.transport_route_versions.create.mock.calls[0][0].data;
    expect(stored).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      route_id: 'route-1',
      version: 1,
      published_by: 'u-officer',
    });
    expect(JSON.stringify(stored.stops)).not.toContain('Acacia');
    expect(findForbiddenFields(v1)).toEqual([]);
    for (const m of ['update', 'updateMany', 'delete', 'deleteMany'] as const) {
      expect(db.transport_route_versions[m]).not.toHaveBeenCalled();
    }
    // A replay returns the first publication and adds no version.
    expect(
      await service.publishRoute('route-1', TENANT, intent(1), 'u-officer'),
    ).toMatchObject({
      replayed: true,
      version: 1,
    });
    expect(db.versions).toHaveLength(1);
    // A route with no stops cannot be published.
    db.stops.splice(0, db.stops.length);
    await expect(
      service.publishRoute('route-1', TENANT, intent(2), 'u-officer'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('BP-TRANSPORT-ROUTE-001 FR-012: changing a route keeps earlier versions and their trips intact; a stop with assignments is never deleted', async () => {
    const db = makeDb();
    const service = routesFor(db);
    await service.publishRoute('route-1', TENANT, intent(1), 'u-officer');
    const v1Snapshot = JSON.stringify(db.versions[0]);

    const created: Row[] = [];
    const tripDb: any = {
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
        work(tripDb),
      ),
      $queryRaw: jest
        .fn()
        .mockResolvedValue([
          { id: 'veh-1', status: 'active', organization_id: ORG },
        ]),
      transport_route_versions: db.transport_route_versions,
      transport_trips: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn(async ({ data }: Row) => (created.push(data), data)),
      },
    };
    const scheduleTrip = (n: number, day: string) =>
      createTripWithLockedVehicle(
        tripDb,
        TENANT,
        ORG,
        'veh-1',
        {
          tenant_id: TENANT,
          vehicle_id: 'veh-1',
          route_id: 'route-1',
          trip_date: new Date(day),
        },
        { id: intent(10 + n), digest: `digest-${n}` },
      );
    await scheduleTrip(1, '2026-10-12');

    // Revising the route publishes version 2; version 1 and its trip are untouched.
    db.stops.push(stopRow(3, 'Library', '07:10', '14:25', null));
    const v2: any = await service.publishRoute(
      'route-1',
      TENANT,
      intent(2),
      'u-officer',
    );
    expect(v2).toMatchObject({ version: 2 });
    expect(v2.stops).toHaveLength(3);
    expect(JSON.stringify(db.versions[0])).toBe(v1Snapshot);
    expect(db.transport_trips.update).not.toHaveBeenCalled();
    expect(db.transport_trips.updateMany).not.toHaveBeenCalled();
    await scheduleTrip(2, '2026-10-13');
    expect(created.map((t) => t.route_version_id)).toEqual(['rv-1', 'rv-2']);
    const history = await service.listRouteVersions(
      'route-1',
      TENANT,
      {},
      'u-officer',
    );
    expect(history.data.map((v: any) => v.version)).toEqual([2, 1]);

    // The existing delete guard refuses a stop that assignments still reference.
    const guarded: any = {
      ...db,
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
        work(guarded),
      ),
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      route_stops: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'st1',
          transport_routes: { organization_id: ORG },
        }),
        deleteMany: jest.fn(),
      },
      transport_assignments: {
        count: jest.fn().mockResolvedValueOnce(2).mockResolvedValueOnce(1),
      },
    };
    await expect(
      routesFor(guarded).deleteRouteStop('st1', TENANT, 'u-admin'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(guarded.route_stops.deleteMany).not.toHaveBeenCalled();
    expect(guarded.transport_assignments.count).toHaveBeenNthCalledWith(1, {
      where: { stop_id: 'st1', tenant_id: TENANT },
    });

    // Reordering stops rewrites only stop_order by stop id: assignments keep
    // pointing at the same stop ids and are never read, written or deleted.
    const assignmentsTouched = {
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    };
    const reorderDb: any = {
      ...db,
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) =>
        work(reorderDb),
      ),
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      transport_routes: {
        findFirst: jest
          .fn()
          .mockResolvedValue({ id: 'route-1', organization_id: ORG }),
      },
      route_stops: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
      transport_assignments: assignmentsTouched,
    };
    const reordered = await routesFor(reorderDb).reorderRouteStops(
      'route-1',
      [
        { stopId: 'stop-1', order: 2 },
        { stopId: 'stop-2', order: 1 },
      ],
      TENANT,
      'u-admin',
    );
    expect(reordered).toEqual({ count: 2 });
    const finalOrders = reorderDb.route_stops.updateMany.mock.calls
      .map(([arg]: [Row]) => [arg.where.id, arg.data.stop_order])
      .filter(([, order]: [string, number]) => order < 1_000_000);
    expect(finalOrders).toEqual([
      ['stop-1', 2],
      ['stop-2', 1],
    ]);
    for (const fn of Object.values(assignmentsTouched)) {
      expect(fn).not.toHaveBeenCalled();
    }
  });

  // ---- recovery and paging (support the anchor above) ----
  const uniqueViolation = () =>
    new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });

  it('returns the winner when a concurrent publish with the same intent commits first', async () => {
    const db = makeDb();
    const service = routesFor(db);
    db.transport_route_versions.create.mockImplementationOnce(async () => {
      db.versions.push({
        id: 'rv-twin',
        tenant_id: TENANT,
        organization_id: ORG,
        route_id: 'route-1',
        version: 1,
        stops: [],
        published_at: new Date(),
        intent_id: intent(11),
      });
      throw uniqueViolation();
    });
    const result: any = await service.publishRoute(
      'route-1',
      TENANT,
      intent(11),
      'u-officer',
    );
    expect(result).toMatchObject({ replayed: true, version: 1 });
  });

  it('answers an intent id held by another school as not found, never a conflict', async () => {
    const db = makeDb();
    const service = routesFor(db);
    db.versions.push({
      id: 'rv-foreign',
      tenant_id: TENANT,
      organization_id: 'org-other',
      route_id: 'route-9',
      version: 1,
      stops: [],
      published_at: new Date(),
      intent_id: intent(15),
    });
    db.transport_route_versions.create.mockRejectedValueOnce(uniqueViolation());
    await expect(
      service.publishRoute('route-1', TENANT, intent(15), 'u-officer'),
    ).rejects.toBeInstanceOf(NotFoundException);
    for (const call of db.transport_route_versions.findFirst.mock.calls) {
      if (call[0].where.intent_id === intent(15)) {
        expect(call[0].where.organization_id).toBe(ORG);
      }
    }
  });

  it('refuses an intent that was used for another route or has no winner', async () => {
    const db = makeDb();
    const service = routesFor(db);
    db.versions.push({
      id: 'rv-x',
      tenant_id: TENANT,
      organization_id: ORG,
      route_id: 'route-2',
      version: 1,
      stops: [],
      published_at: new Date(),
      intent_id: intent(12),
    });
    await expect(
      service.publishRoute('route-1', TENANT, intent(12), 'u-officer'),
    ).rejects.toBeInstanceOf(ConflictException);
    // A unique violation with no winner in this school means another school
    // holds the id: a 404, never a 409 that confirms it exists.
    db.transport_route_versions.create.mockRejectedValueOnce(uniqueViolation());
    await expect(
      service.publishRoute('route-1', TENANT, intent(13), 'u-officer'),
    ).rejects.toBeInstanceOf(NotFoundException);
    db.transport_route_versions.create.mockRejectedValueOnce(
      new TypeError('bug'),
    );
    await expect(
      service.publishRoute('route-1', TENANT, intent(14), 'u-officer'),
    ).rejects.toBeInstanceOf(TypeError);
  });

  it('pages the version history newest first with a bounded limit', async () => {
    const db = makeDb(true);
    const service = routesFor(db);
    for (const version of [2, 3]) {
      db.versions.push({
        id: `rv-${version}`,
        tenant_id: TENANT,
        organization_id: ORG,
        route_id: 'route-1',
        version,
        stops: [],
        published_at: new Date(),
        intent_id: intent(20 + version),
      });
    }
    const page = await service.listRouteVersions(
      'route-1',
      TENANT,
      { limit: 2 },
      'u-officer',
    );
    expect(page.data.map((v: any) => v.version)).toEqual([3, 2]);
    expect(page.meta).toEqual({ limit: 2, nextBeforeVersion: 2 });
    const clamped = await service.listRouteVersions(
      'route-1',
      TENANT,
      { limit: 9999, before_version: 3 },
      'u-officer',
    );
    expect(clamped.meta.limit).toBe(100);
    expect(
      db.transport_route_versions.findMany.mock.calls.at(-1)[0].where.version,
    ).toEqual({ lt: 3 });
    await expect(
      service.listRouteVersions('route-9', TENANT, {}, 'u-officer'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('rejects a route with more stops than can be published or previewed whole', async () => {
    const db = makeDb();
    const service = routesFor(db);
    const many = Array.from({ length: 101 }, (_, i) =>
      stopRow(i + 1, `Stop ${i + 1}`, '06:00', '14:00', null),
    );
    db.route_stops.findMany.mockResolvedValue(many);
    await expect(
      service.publishRoute('route-1', TENANT, intent(30), 'u-officer'),
    ).rejects.toBeInstanceOf(BadRequestException);
    await expect(
      service.listRouteVersions('route-1', TENANT, {}, 'u-officer'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(db.versions).toHaveLength(0);
  });
});
