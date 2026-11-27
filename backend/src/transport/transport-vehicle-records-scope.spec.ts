// PENDING-MIGRATION-COVERAGE: transport_vehicle_evidence @ 20261020000100_bpa_transport.sql
import { ForbiddenException, NotFoundException } from '@nestjs/common';
import { getVehicleRecordsView } from './transport-vehicle-records.helper';

const TENANT = 'tenant-1';
const ACTOR = 'actor-1';
const SCHOOL_A = 'school-a';
const SCHOOL_B = 'school-b';
const VEHICLE_A = 'vehicle-a';
const VEHICLE_B = 'vehicle-b';

type Row = Record<string, unknown>;

/** A prisma double that honours tenant, id and organization_id like the table would. */
function prismaWith(roleRows: Row[]) {
  const vehicles: Row[] = [VEHICLE_A, VEHICLE_B].map((id, index) => ({
    id,
    tenant_id: TENANT,
    organization_id: index === 0 ? SCHOOL_A : SCHOOL_B,
    capacity: 40,
    insurance_policy: null,
    insurance_expiry: null,
    last_service_date: null,
    next_service_due: null,
  }));
  const matches = (row: Row, where: Row) =>
    Object.entries(where).every(([key, value]) => {
      if (typeof value === 'object' && value !== null && 'in' in value) {
        return (value.in as unknown[]).includes(row[key]);
      }
      return row[key] === value;
    });
  return {
    user_roles: { findMany: jest.fn(async () => roleRows) },
    transport_vehicles: {
      findFirst: jest.fn(
        async ({ where }: { where: Row }) =>
          vehicles.find((row) => matches(row, where)) ?? null,
      ),
    },
    transport_vehicle_evidence: { findMany: jest.fn(async () => []) },
    tenant_settings: { findFirst: jest.fn(async () => null) },
  };
}

const view = (db: ReturnType<typeof prismaWith>, vehicleId: string) =>
  getVehicleRecordsView(db as never, TENANT, ACTOR, vehicleId);

describe('getVehicleRecordsView school scope [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_evidence]', () => {
  it('reads a vehicle in the actor school', async () => {
    const db = prismaWith([{ role: 'teacher', organization_id: SCHOOL_A }]);
    await expect(view(db, VEHICLE_A)).resolves.toMatchObject({
      vehicleId: VEHICLE_A,
    });
    expect(db.transport_vehicles.findFirst.mock.calls[0][0].where).toEqual({
      id: VEHICLE_A,
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL_A] },
    });
  });

  it('answers a vehicle held by another school as 404', async () => {
    const db = prismaWith([{ role: 'teacher', organization_id: SCHOOL_A }]);
    await expect(view(db, VEHICLE_B)).rejects.toBeInstanceOf(NotFoundException);
    expect(db.transport_vehicle_evidence.findMany).not.toHaveBeenCalled();
  });

  it('reads any school for a tenant-wide grant', async () => {
    const db = prismaWith([{ role: 'admin', organization_id: null }]);
    await expect(view(db, VEHICLE_B)).resolves.toMatchObject({
      vehicleId: VEHICLE_B,
    });
  });

  it('does not let a DRIVER row at B widen a TEACHER row at A (the route gate is the list roles)', async () => {
    const db = prismaWith([
      { role: 'teacher', organization_id: SCHOOL_A },
      { role: 'driver', organization_id: SCHOOL_B },
    ]);
    await expect(view(db, VEHICLE_B)).rejects.toBeInstanceOf(NotFoundException);
    expect(db.transport_vehicles.findFirst.mock.calls[0][0].where).toEqual({
      id: VEHICLE_B,
      tenant_id: TENANT,
      organization_id: { in: [SCHOOL_A] },
    });
    await expect(view(db, VEHICLE_A)).resolves.toMatchObject({
      vehicleId: VEHICLE_A,
    });
  });

  it('refuses a caller whose only row is DRIVER', async () => {
    const db = prismaWith([{ role: 'driver', organization_id: SCHOOL_B }]);
    await expect(view(db, VEHICLE_B)).rejects.toBeInstanceOf(
      ForbiddenException,
    );
    expect(db.transport_vehicles.findFirst).not.toHaveBeenCalled();
  });
});
