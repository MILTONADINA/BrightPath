import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { TransportFleetService } from './transport-fleet.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Focused on the destructive path: DELETE /transport/vehicles/:id.
 *
 * fuel_logs.vehicle_id and transport_trips.vehicle_id are both
 * `REFERENCES public.transport_vehicles(id) ON DELETE CASCADE`
 * (supabase/migrations/20260714091000_create_transport_trips_fuel_logs.sql:72
 * and :36), so an unguarded hard delete takes every fuel receipt and every trip
 * record with it, silently and irreversibly.
 */
describe('TransportFleetService (vehicle delete guard)', () => {
  let service: TransportFleetService;

  const mockPrismaService = {
    // The delete now holds the parent row locked (SELECT ... FOR UPDATE) across
    // the dependency guard and the delete itself, so a child committed in
    // between can no longer be cascade-erased while both requests report
    // success. $queryRaw returns the locked row; a [] would mean "vanished".
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'veh-1' }]),
    $transaction: jest.fn((arg: unknown) =>
      typeof arg === 'function'
        ? (arg as (tx: unknown) => unknown)(mockPrismaService)
        : Promise.all(arg as Promise<unknown>[]),
    ),

    // Vehicle reads derive `service_due` from next_service_due against the
    // TENANT-LOCAL calendar day, which reads tenants.timezone.
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    transport_vehicles: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      deleteMany: jest.fn(),
    },
    transport_drivers: { findMany: jest.fn(), count: jest.fn() },
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'admin', organization_id: null }]),
    },
    fuel_logs: { count: jest.fn() },
    transport_trips: { count: jest.fn() },
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        TransportFleetService,
        { provide: PrismaService, useValue: mockPrismaService },
      ],
    }).compile();
    service = module.get<TransportFleetService>(TransportFleetService);
  });

  afterEach(() => jest.clearAllMocks());

  it('deletes a vehicle that has no fuel or trip history', async () => {
    mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
      id: 'v1',
      tenant_id: 'tenant-1',
    });
    mockPrismaService.fuel_logs.count.mockResolvedValue(0);
    mockPrismaService.transport_trips.count.mockResolvedValue(0);
    mockPrismaService.transport_vehicles.deleteMany.mockResolvedValue({
      count: 1,
    });

    await expect(service.deleteVehicle('v1', 'tenant-1')).resolves.toEqual({
      count: 1,
    });
    expect(
      mockPrismaService.transport_vehicles.deleteMany,
    ).toHaveBeenCalledWith({ where: { id: 'v1', tenant_id: 'tenant-1' } });
  });

  it('404s (and never counts or deletes) when the vehicle is not in the tenant', async () => {
    mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(null);
    await expect(
      service.deleteVehicle('v1', 'tenant-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(mockPrismaService.fuel_logs.count).not.toHaveBeenCalled();
    expect(
      mockPrismaService.transport_vehicles.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('409s instead of cascade-destroying recorded fuel spend', async () => {
    mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
      id: 'v1',
      tenant_id: 'tenant-1',
    });
    mockPrismaService.fuel_logs.count.mockResolvedValue(12);
    mockPrismaService.transport_trips.count.mockResolvedValue(0);

    await expect(
      service.deleteVehicle('v1', 'tenant-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(
      mockPrismaService.transport_vehicles.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('409s instead of cascade-destroying trip/safety history', async () => {
    mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
      id: 'v1',
      tenant_id: 'tenant-1',
    });
    mockPrismaService.fuel_logs.count.mockResolvedValue(0);
    mockPrismaService.transport_trips.count.mockResolvedValue(7);

    await expect(service.deleteVehicle('v1', 'tenant-1')).rejects.toThrow(
      /7 trip record\(s\)/,
    );
    expect(
      mockPrismaService.transport_vehicles.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('reports both dependent counts and stays tenant-scoped', async () => {
    mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
      id: 'v1',
      tenant_id: 'tenant-1',
    });
    mockPrismaService.fuel_logs.count.mockResolvedValue(3);
    mockPrismaService.transport_trips.count.mockResolvedValue(5);

    await expect(service.deleteVehicle('v1', 'tenant-1')).rejects.toThrow(
      /3 fuel log\(s\) and 5 trip record\(s\)/,
    );
    // Prisma runs as service_role and bypasses RLS: tenant_id must be in the
    // WHERE of every dependency count, not just the vehicle lookup.
    expect(mockPrismaService.fuel_logs.count).toHaveBeenCalledWith({
      where: { vehicle_id: 'v1', tenant_id: 'tenant-1' },
    });
    expect(mockPrismaService.transport_trips.count).toHaveBeenCalledWith({
      where: { vehicle_id: 'v1', tenant_id: 'tenant-1' },
    });
  });

  // The driver projection was hoisted to a shared const to keep this file under
  // the 200-line service cap; pin the shape so the two read paths can't drift.
  it('projects the same driver summary on list and detail reads', async () => {
    mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);
    mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
      id: 'v1',
    });
    await service.findAllVehicles('tenant-1', 'actor-1');
    await service.findVehicleById('v1', 'tenant-1');

    const listSelect =
      mockPrismaService.transport_vehicles.findMany.mock.calls[0][0].include
        .driver_vehicle_assignments.include.transport_drivers.select;
    const detailSelect =
      mockPrismaService.transport_vehicles.findFirst.mock.calls[0][0].include
        .driver_vehicle_assignments.include.transport_drivers.select;
    expect(listSelect).toEqual({
      id: true,
      first_name: true,
      last_name: true,
      phone: true,
      license_number: true,
      status: true,
    });
    expect(detailSelect).toEqual(listSelect);
    // Only the list view clamps to currently-open driver assignments.
    expect(
      mockPrismaService.transport_vehicles.findMany.mock.calls[0][0].include
        .driver_vehicle_assignments.where,
    ).toEqual({ end_date: null });
  });

  /**
   * The portal fleet card guards its "Service due" warning on
   * `vehicle.service_due`, and its "vehicles due service" view sends
   * ?serviceDue=true. Neither existed on this path: there is no service_due
   * column, and findAllVehicles read only status/search — so the warning could
   * never render and the filtered view returned the WHOLE fleet.
   */
  describe('service_due (derived) and the ?serviceDue filter', () => {
    // Africa/Nairobi is UTC+3; at 09:00 UTC the tenant-local day is 2026-07-26.
    const at = new Date('2026-07-26T09:00:00.000Z');
    const localDayStart = new Date('2026-07-26T00:00:00.000Z');

    beforeEach(() => jest.useFakeTimers().setSystemTime(at));
    afterEach(() => jest.useRealTimers());

    it('derives service_due per row on the list read', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([
        { id: 'v1', next_service_due: new Date('2026-07-20T00:00:00.000Z') },
        { id: 'v2', next_service_due: new Date('2026-07-26T00:00:00.000Z') },
        { id: 'v3', next_service_due: new Date('2026-08-20T00:00:00.000Z') },
        { id: 'v4', next_service_due: null },
      ]);

      const rows = await service.findAllVehicles('tenant-1', 'actor-1');

      // overdue, due today (inclusive), future, never scheduled
      expect(rows.map((r) => r.service_due)).toEqual([
        true,
        true,
        false,
        false,
      ]);
    });

    it('filters server-side on the tenant-local day when serviceDue is set', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', 'actor-1', {
        serviceDue: true,
      });

      expect(
        mockPrismaService.transport_vehicles.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: 'tenant-1',
        next_service_due: { not: null, lte: localDayStart },
      });
    });

    it('does not constrain the due date when the filter is absent', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', 'actor-1');

      expect(
        mockPrismaService.transport_vehicles.findMany.mock.calls[0][0].where,
      ).toEqual({ tenant_id: 'tenant-1' });
    });

    it('scopes vehicle and driver catalogs to qualifying mixed-role rows', async () => {
      mockPrismaService.user_roles.findMany.mockResolvedValue([
        { role: 'admin', organization_id: 'org-a' },
        { role: 'driver', organization_id: 'org-b' },
        { role: 'student', organization_id: 'org-c' },
      ]);
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);
      mockPrismaService.transport_drivers.findMany.mockResolvedValue([]);

      await service.findAllVehicles('tenant-1', 'mixed-actor');
      await service.findAllDrivers('tenant-1', 'mixed-actor');

      expect(
        mockPrismaService.transport_vehicles.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: 'tenant-1',
        organization_id: { in: ['org-a'] },
      });
      expect(
        mockPrismaService.transport_drivers.findMany.mock.calls[0][0].where,
      ).toEqual({
        tenant_id: 'tenant-1',
        organization_id: { in: ['org-a'] },
      });
    });

    it('carries service_due on the detail read too', async () => {
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
        id: 'v1',
        next_service_due: new Date('2026-07-01T00:00:00.000Z'),
      });

      const vehicle = await service.findVehicleById('v1', 'tenant-1');

      expect(vehicle.service_due).toBe(true);
    });
  });
});
