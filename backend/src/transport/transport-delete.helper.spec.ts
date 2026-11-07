// PENDING-MIGRATION-COVERAGE: transport_route_versions @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_vehicle_evidence @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_vehicle_write_intents @ 20261023000100_transport_evidence_history_and_guards.sql
import {
  ConflictException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  deleteDriverLocked,
  deleteRouteLocked,
  deleteRouteStopLocked,
  deleteVehicleLocked,
} from './transport-delete.helper';

function lockedPrisma(tx: Record<string, unknown>) {
  return {
    $transaction: jest.fn(
      (callback: (client: Record<string, unknown>) => unknown) => callback(tx),
    ),
  };
}

describe('locked transport delete callbacks [PENDING MIGRATION — NOT DEPLOYED: transport_route_versions] [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_evidence] [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_write_intents]', () => {
  it('checks vehicle history and deletes the same tenant row under lock', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'vehicle-a' }]),
      fuel_logs: { count: jest.fn().mockResolvedValue(0) },
      transport_trips: { count: jest.fn().mockResolvedValue(0) },
      transport_vehicle_evidence: { count: jest.fn().mockResolvedValue(0) },
      transport_vehicle_write_intents: {
        count: jest.fn().mockResolvedValue(0),
      },
      transport_vehicles: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = lockedPrisma(tx);

    await expect(
      deleteVehicleLocked(prisma as never, 'vehicle-a', 'tenant-a', 'org-a'),
    ).resolves.toEqual({ count: 1 });
    expect(tx.fuel_logs.count).toHaveBeenCalledWith({
      where: { vehicle_id: 'vehicle-a', tenant_id: 'tenant-a' },
    });
    expect(tx.transport_vehicle_evidence.count).toHaveBeenCalledWith({
      where: { vehicle_id: 'vehicle-a', tenant_id: 'tenant-a' },
    });
    expect(tx.transport_vehicle_write_intents.count).toHaveBeenCalledWith({
      where: { vehicle_id: 'vehicle-a', tenant_id: 'tenant-a' },
    });
    expect(tx.transport_vehicles.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'vehicle-a',
        tenant_id: 'tenant-a',
        organization_id: 'org-a',
      },
    });
  });

  it('checks both route assignment stores before deleting', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'route-a' }])
        .mockResolvedValueOnce([{ n: 0n }]),
      transport_assignments: { count: jest.fn().mockResolvedValue(0) },
      transport_route_versions: { count: jest.fn().mockResolvedValue(0) },
      transport_routes: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = lockedPrisma(tx);

    await expect(
      deleteRouteLocked(prisma as never, 'route-a', 'tenant-a', 'org-a'),
    ).resolves.toEqual({ count: 1 });
    expect(tx.transport_route_versions.count).toHaveBeenCalledWith({
      where: { route_id: 'route-a', tenant_id: 'tenant-a' },
    });
    expect(tx.transport_assignments.count).toHaveBeenCalledWith({
      where: { route_id: 'route-a', tenant_id: 'tenant-a' },
    });
    expect(tx.$queryRaw).toHaveBeenCalledTimes(2);
    expect(tx.transport_routes.deleteMany).toHaveBeenCalledWith({
      where: { id: 'route-a', tenant_id: 'tenant-a', organization_id: 'org-a' },
    });
  });

  it('refuses with a 409 and deletes nothing while the route has published versions', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'route-a' }])
        .mockResolvedValueOnce([{ n: 0n }]),
      transport_assignments: { count: jest.fn().mockResolvedValue(0) },
      transport_route_versions: { count: jest.fn().mockResolvedValue(2) },
      transport_routes: { deleteMany: jest.fn() },
    };

    await expect(
      deleteRouteLocked(
        lockedPrisma(tx) as never,
        'route-a',
        'tenant-a',
        'org-a',
      ),
    ).rejects.toThrow(ConflictException);
    expect(tx.transport_routes.deleteMany).not.toHaveBeenCalled();
  });

  it('checks active and historical stop assignments before deleting', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'stop-a' }]),
      transport_assignments: { count: jest.fn().mockResolvedValue(0) },
      route_stops: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const prisma = lockedPrisma(tx);

    await expect(
      deleteRouteStopLocked(prisma as never, 'stop-a', 'tenant-a', 'org-a'),
    ).resolves.toEqual({ count: 1 });
    expect(tx.transport_assignments.count).toHaveBeenCalledTimes(2);
    expect(tx.route_stops.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'stop-a',
        tenant_id: 'tenant-a',
        transport_routes: { organization_id: 'org-a' },
      },
    });
  });

  it('checks trip and assignment history before deleting a driver', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([{ id: 'driver-a' }]),
      transport_trips: { count: jest.fn().mockResolvedValue(0) },
      driver_vehicle_assignments: { count: jest.fn().mockResolvedValue(0) },
      transport_drivers: {
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
    };
    const prisma = lockedPrisma(tx);

    await expect(
      deleteDriverLocked(prisma as never, 'driver-a', 'tenant-a', 'org-a'),
    ).resolves.toEqual({ count: 1 });
    expect(tx.transport_trips.count).toHaveBeenCalledWith({
      where: { driver_id: 'driver-a', tenant_id: 'tenant-a' },
    });
    expect(tx.driver_vehicle_assignments.count).toHaveBeenCalledWith({
      where: { driver_id: 'driver-a', tenant_id: 'tenant-a' },
    });
    expect(tx.transport_drivers.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'driver-a',
        tenant_id: 'tenant-a',
        organization_id: 'org-a',
      },
    });
  });

  it('returns each resource-specific not-found error when the tenant row cannot be locked', async () => {
    const missing = () =>
      lockedPrisma({ $queryRaw: jest.fn().mockResolvedValue([]) }) as never;

    await expect(
      deleteVehicleLocked(missing(), 'vehicle-a', 'tenant-a', 'org-a'),
    ).rejects.toEqual(new NotFoundException('Vehicle not found'));
    await expect(
      deleteRouteLocked(missing(), 'route-a', 'tenant-a', 'org-a'),
    ).rejects.toEqual(new NotFoundException('Route not found'));
    await expect(
      deleteRouteStopLocked(missing(), 'stop-a', 'tenant-a', 'org-a'),
    ).rejects.toEqual(new NotFoundException('Route stop not found'));
    await expect(
      deleteDriverLocked(missing(), 'driver-a', 'tenant-a', 'org-a'),
    ).rejects.toEqual(new NotFoundException('Driver not found'));
  });

  it('answers 503, not a raw error, when route versions are not migrated', async () => {
    const tx = {
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'route-a' }])
        .mockResolvedValueOnce([{ n: 0n }]),
      transport_assignments: { count: jest.fn().mockResolvedValue(0) },
      transport_route_versions: {
        count: jest.fn().mockRejectedValue({
          code: 'P2021',
          message: 'The table `public.transport_route_versions` does not exist',
        }),
      },
      transport_routes: { deleteMany: jest.fn() },
    };
    await expect(
      deleteRouteLocked(
        lockedPrisma(tx) as never,
        'route-a',
        'tenant-a',
        'org-a',
      ),
    ).rejects.toThrow(ServiceUnavailableException);
    expect(tx.transport_routes.deleteMany).not.toHaveBeenCalled();
  });
});
