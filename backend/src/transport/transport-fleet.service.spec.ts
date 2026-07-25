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
    transport_vehicles: {
      findFirst: jest.fn(),
      findMany: jest.fn(),
      deleteMany: jest.fn(),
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
    await service.findAllVehicles('tenant-1');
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
});
