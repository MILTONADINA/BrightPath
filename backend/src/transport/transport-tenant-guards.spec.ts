import { NotFoundException } from '@nestjs/common';
import {
  assertDriverInTenant,
  assertDriverVehicleInSchool,
  assertRouteInTenant,
  assertTripRefsInSchool,
  assertVehicleInTenant,
} from './transport-tenant-guards';
import type { PrismaService } from '../prisma/prisma.service';

describe('transport tenant guards pin the authorised school', () => {
  const prisma = {
    transport_drivers: { findFirst: jest.fn() },
    transport_vehicles: { findFirst: jest.fn() },
    transport_routes: { findFirst: jest.fn() },
  };
  const db = prisma as unknown as PrismaService;
  const scoped = (id: string) => ({
    where: { id, tenant_id: 't1', organization_id: 'org-1' },
    select: { id: true },
  });

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.transport_drivers.findFirst.mockResolvedValue({ id: 'd1' });
    prisma.transport_vehicles.findFirst.mockResolvedValue({ id: 'v1' });
    prisma.transport_routes.findFirst.mockResolvedValue({ id: 'r1' });
  });

  it('driver lookup carries tenant and school', async () => {
    await assertDriverInTenant(db, 'd1', 't1', 'org-1');
    expect(prisma.transport_drivers.findFirst).toHaveBeenCalledWith(
      scoped('d1'),
    );
  });

  it('vehicle lookup carries tenant and school', async () => {
    await assertVehicleInTenant(db, 'v1', 't1', 'org-1');
    expect(prisma.transport_vehicles.findFirst).toHaveBeenCalledWith(
      scoped('v1'),
    );
  });

  it('route lookup carries tenant and school', async () => {
    await assertRouteInTenant(db, 'r1', 't1', 'org-1');
    expect(prisma.transport_routes.findFirst).toHaveBeenCalledWith(
      scoped('r1'),
    );
  });

  it('404s a same-tenant row of another school', async () => {
    prisma.transport_drivers.findFirst.mockResolvedValue(null);
    await expect(
      assertDriverInTenant(db, 'd-other-school', 't1', 'org-1'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('combined helpers apply the school to every supplied reference', async () => {
    await assertTripRefsInSchool(
      db,
      { routeId: 'r1', driverId: 'd1' },
      't1',
      'org-1',
    );
    await assertDriverVehicleInSchool(
      db,
      { driverId: 'd1', vehicleId: 'v1' },
      't1',
      'org-1',
    );
    expect(prisma.transport_routes.findFirst).toHaveBeenCalledWith(
      scoped('r1'),
    );
    expect(prisma.transport_drivers.findFirst).toHaveBeenCalledTimes(2);
    expect(prisma.transport_vehicles.findFirst).toHaveBeenCalledWith(
      scoped('v1'),
    );
  });

  it('skips absent optional references', async () => {
    await assertTripRefsInSchool(db, {}, 't1', 'org-1');
    expect(prisma.transport_routes.findFirst).not.toHaveBeenCalled();
    expect(prisma.transport_drivers.findFirst).not.toHaveBeenCalled();
  });
});
