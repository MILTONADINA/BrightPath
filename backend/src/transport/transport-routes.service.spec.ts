import { Test, TestingModule } from '@nestjs/testing';
import { NotFoundException, ConflictException } from '@nestjs/common';
import { TransportRoutesService } from './transport-routes.service';
import { PrismaService } from '../prisma/prisma.service';

describe('TransportRoutesService', () => {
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
    $transaction: jest.fn((arg: unknown) =>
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

  describe('findRouteById', () => {
    it('returns the route when it belongs to the tenant', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      const result = await service.findRouteById('r1', 'tenant-1');
      expect(result).toEqual({ id: 'r1' });
    });

    it('404s when the route is not in the tenant', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.findRouteById('r1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    // Child-safety IDOR: a parent-only caller (includeRoster=false) must NOT get
    // the transport_assignments → students roster; staff (default true) does.
    it('omits the student roster include when includeRoster is false', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      await service.findRouteById('r1', 'tenant-1', false);
      const arg = mockPrismaService.transport_routes.findFirst.mock.calls[0][0];
      expect(arg.include.transport_assignments).toBeUndefined();
      expect(arg.include.route_stops).toBeDefined();
    });

    it('includes the student roster by default (staff)', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      await service.findRouteById('r1', 'tenant-1', true);
      const arg = mockPrismaService.transport_routes.findFirst.mock.calls[0][0];
      expect(arg.include.transport_assignments).toBeDefined();
    });

    it('the staff roster includes only active, non-deleted students', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      await service.findRouteById('r1', 'tenant-1', true);
      const arg = mockPrismaService.transport_routes.findFirst.mock.calls[0][0];
      expect(arg.include.transport_assignments.where).toEqual({
        is_active: true,
        students: { deleted_at: null },
      });
    });
  });

  describe('updateRoute', () => {
    it('updates after asserting tenant ownership', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.transport_routes.update.mockResolvedValue({ id: 'r1' });
      await service.updateRoute('r1', 'tenant-1', { route_name: 'B' } as never);
      const arg = mockPrismaService.transport_routes.update.mock.calls[0][0];
      expect(arg.data.updated_at).toBeInstanceOf(Date);
    });

    it('propagates the 404 from the ownership check', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.updateRoute('r1', 'tenant-1', {} as never),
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
      await service.deleteRoute('r1', 'tenant-1');
      expect(
        mockPrismaService.transport_routes.deleteMany,
      ).toHaveBeenCalledWith({ where: { id: 'r1', tenant_id: 'tenant-1' } });
    });

    it('propagates the 404 from the ownership check', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.deleteRoute('r1', 'tenant-1'),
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
        service.deleteRoute('r1', 'tenant-1'),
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
      await service.addRouteStop('r1', 'tenant-1', {
        stop_name: 'Stop A',
      } as never);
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
      await service.addRouteStop('r1', 'tenant-1', {
        stop_name: 'Stop B',
        stop_order: 99, // client value must be ignored
      } as never);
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
      await service.addRouteStop('r1', 'tenant-1', {
        stop_name: 'Stop A',
        pickup_time: '07:15',
        dropoff_time: '07:45',
      } as never);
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
      await service.addRouteStop('r1', 'tenant-1', {
        stop_name: 'Stop A',
      } as never);
      const arg = mockPrismaService.route_stops.create.mock.calls[0][0];
      expect(arg.data.pickup_time).toBeUndefined();
      expect(arg.data.dropoff_time).toBeUndefined();
    });

    it('404s when the route is not in the tenant', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue(null);
      await expect(
        service.addRouteStop('r1', 'tenant-1', {} as never),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.route_stops.create).not.toHaveBeenCalled();
    });
  });

  describe('updateRouteStop', () => {
    it('updates the stop when it resolves through the tenant relation', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 'st1' });
      mockPrismaService.route_stops.update.mockResolvedValue({ id: 'st1' });
      await service.updateRouteStop('st1', 'tenant-1', {
        stop_name: 'B',
      } as never);
      expect(mockPrismaService.route_stops.update).toHaveBeenCalledWith({
        where: { id: 'st1' },
        data: { stop_name: 'B' },
      });
    });

    // R73: a bare "HH:mm" on update must also be converted to a Date.
    it('converts supplied HH:mm times to Dates on update', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 'st1' });
      mockPrismaService.route_stops.update.mockResolvedValue({ id: 'st1' });
      await service.updateRouteStop('st1', 'tenant-1', {
        pickup_time: '08:00',
        dropoff_time: '08:30',
      } as never);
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
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 'st1' });
      mockPrismaService.route_stops.update.mockResolvedValue({ id: 'st1' });
      await service.updateRouteStop('st1', 'tenant-1', {
        stop_order: 3,
      } as never);
      const arg = mockPrismaService.route_stops.update.mock.calls[0][0];
      expect(arg.data).toEqual({ stop_order: 3 });
      expect('pickup_time' in arg.data).toBe(false);
      expect('dropoff_time' in arg.data).toBe(false);
    });

    it('404s when the stop is not in the tenant', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue(null);
      await expect(
        service.updateRouteStop('st1', 'tenant-1', {} as never),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('deleteRouteStop', () => {
    it('deletes the stop when it resolves through the tenant relation and nothing references it', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 'st1' });
      // Explicit: an unreferenced stop is still hard-deletable (data-entry fix).
      mockPrismaService.transport_assignments.count.mockResolvedValue(0);
      mockPrismaService.route_stops.deleteMany.mockResolvedValue({ count: 1 });
      await service.deleteRouteStop('st1', 'tenant-1');
      expect(mockPrismaService.route_stops.deleteMany).toHaveBeenCalledWith({
        where: { id: 'st1', tenant_id: 'tenant-1' },
      });
    });

    it('404s when the stop is not in the tenant', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue(null);
      await expect(
        service.deleteRouteStop('st1', 'tenant-1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(mockPrismaService.route_stops.deleteMany).not.toHaveBeenCalled();
    });

    // transport_assignments.stop_id is onDelete: SetNull (schema.prisma:5260) —
    // an unguarded delete blanks the boarding point of every rider on the stop
    // instead of failing, which is unrecoverable.
    it('409s instead of SET-NULLing the boarding point of assigned students', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 'st1' });
      // total = 4, active = 3 (the guard issues the unfiltered count first).
      mockPrismaService.transport_assignments.count
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(3);
      await expect(
        service.deleteRouteStop('st1', 'tenant-1'),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(mockPrismaService.route_stops.deleteMany).not.toHaveBeenCalled();
    });

    it('reports the affected rider counts (active vs historical) in the 409', async () => {
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 'st1' });
      mockPrismaService.transport_assignments.count
        .mockResolvedValueOnce(4)
        .mockResolvedValueOnce(3);
      await expect(service.deleteRouteStop('st1', 'tenant-1')).rejects.toThrow(
        /4 student transport assignment\(s\)/,
      );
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
      mockPrismaService.route_stops.findFirst.mockResolvedValue({ id: 'st1' });
      mockPrismaService.transport_assignments.count
        .mockResolvedValueOnce(2)
        .mockResolvedValueOnce(0);
      await expect(service.deleteRouteStop('st1', 'tenant-1')).rejects.toThrow(
        /0 still active, 2 historical/,
      );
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
        ),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('two-pass reorders each stop inside a transaction (temp range then final)', async () => {
      mockPrismaService.transport_routes.findFirst.mockResolvedValue({
        id: 'r1',
      });
      mockPrismaService.route_stops.updateMany.mockResolvedValue({ count: 1 });
      await service.reorderRouteStops(
        'r1',
        [
          { stopId: 'st1', order: 2 },
          { stopId: 'st2', order: 1 },
        ],
        'tenant-1',
      );
      // Two passes × two stops = 4 scoped updateMany calls. Pass 1 parks the
      // stop in the +1_000_000 temp range to avoid the unique-constraint swap.
      expect(mockPrismaService.route_stops.updateMany).toHaveBeenCalledTimes(4);
      expect(mockPrismaService.route_stops.updateMany).toHaveBeenCalledWith({
        where: { id: 'st1', route_id: 'r1' },
        data: { stop_order: 1_000_002 },
      });
      expect(mockPrismaService.route_stops.updateMany).toHaveBeenCalledWith({
        where: { id: 'st1', route_id: 'r1' },
        data: { stop_order: 2 },
      });
      expect(mockPrismaService.$transaction).toHaveBeenCalled();
    });
  });
});
