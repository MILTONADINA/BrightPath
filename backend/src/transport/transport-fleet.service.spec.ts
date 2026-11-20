// PENDING-MIGRATION-COVERAGE: transport_vehicle_evidence @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_trip_assignments @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_trip_assignment_intents @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_vehicle_evidence_history @ 20261023000100_transport_evidence_history_and_guards.sql
// PENDING-MIGRATION-COVERAGE: transport_vehicle_write_intents @ 20261023000100_transport_evidence_history_and_guards.sql
import { Prisma } from '@prisma/client';
import { UpdateVehicleDto } from './dto/transport.dto';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { TransportFleetService } from './transport-fleet.service';
import { TransportAssignmentsService } from './transport-assignments.service';
import { PrismaService } from '../prisma/prisma.service';
import { evidenceIntentId } from './transport-vehicle-records.helper';
import {
  VEHICLE_RECORDS_LABEL,
  containsAssuranceClaim,
} from '../common/graph-transport-policy-helper';

/**
 * Focused on the destructive path: DELETE /transport/vehicles/:id.
 *
 * fuel_logs.vehicle_id and transport_trips.vehicle_id are both
 * `REFERENCES public.transport_vehicles(id) ON DELETE CASCADE`
 * (supabase/migrations/20260714091000_create_transport_trips_fuel_logs.sql:72
 * and :36), so an unguarded hard delete takes every fuel receipt and every trip
 * record with it, silently and irreversibly.
 */
describe('TransportFleetService (vehicle delete guard) [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_evidence] [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignment_intents] [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_evidence_history] [PENDING MIGRATION — NOT DEPLOYED: transport_vehicle_write_intents]', () => {
  let service: TransportFleetService;

  const mockPrismaService = {
    // The delete now holds the parent row locked (SELECT ... FOR UPDATE) across
    // the dependency guard and the delete itself, so a child committed in
    // between can no longer be cascade-erased while both requests report
    // success. $queryRaw returns the locked row; a [] would mean "vanished".
    $queryRaw: jest.fn().mockResolvedValue([{ id: 'veh-1' }]),
    $transaction: jest.fn(async (arg: unknown): Promise<unknown> =>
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
    transport_vehicle_evidence: { count: jest.fn().mockResolvedValue(0) },
    transport_vehicle_write_intents: {
      count: jest.fn().mockResolvedValue(0),
    },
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

    await expect(
      service.deleteVehicle('v1', 'tenant-1', 'actor-1'),
    ).resolves.toEqual({
      count: 1,
    });
    expect(
      mockPrismaService.transport_vehicles.deleteMany,
    ).toHaveBeenCalledWith({ where: { id: 'v1', tenant_id: 'tenant-1' } });
  });

  it('404s (and never counts or deletes) when the vehicle is not in the tenant', async () => {
    mockPrismaService.transport_vehicles.findFirst.mockResolvedValue(null);
    await expect(
      service.deleteVehicle('v1', 'tenant-1', 'actor-1'),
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
      service.deleteVehicle('v1', 'tenant-1', 'actor-1'),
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

    await expect(
      service.deleteVehicle('v1', 'tenant-1', 'actor-1'),
    ).rejects.toThrow(/7 trip record\(s\)/);
    expect(
      mockPrismaService.transport_vehicles.deleteMany,
    ).not.toHaveBeenCalled();
  });

  it('409s instead of destroying vehicle safety evidence', async () => {
    mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
      id: 'v1',
      tenant_id: 'tenant-1',
    });
    mockPrismaService.fuel_logs.count.mockResolvedValue(0);
    mockPrismaService.transport_trips.count.mockResolvedValue(0);
    mockPrismaService.transport_vehicle_evidence.count.mockResolvedValueOnce(2);

    await expect(
      service.deleteVehicle('v1', 'tenant-1', 'actor-1'),
    ).rejects.toThrow(/2 safety evidence record\(s\)/);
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

    await expect(
      service.deleteVehicle('v1', 'tenant-1', 'actor-1'),
    ).rejects.toThrow(/3 fuel log\(s\) and 5 trip record\(s\)/);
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
    await service.findVehicleById('v1', 'tenant-1', 'actor-1');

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
    // List and detail share one DTO: both clamp to open driver assignments.
    expect(
      mockPrismaService.transport_vehicles.findMany.mock.calls[0][0].include
        .driver_vehicle_assignments.where,
    ).toEqual({ end_date: null });
    expect(
      mockPrismaService.transport_vehicles.findFirst.mock.calls[0][0].include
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

    it('clamps an out-of-range limit and page on the vehicle and driver lists', async () => {
      mockPrismaService.transport_vehicles.findMany.mockResolvedValue([]);
      mockPrismaService.transport_drivers.findMany.mockResolvedValue([]);
      mockPrismaService.transport_drivers.count.mockResolvedValue(0);

      await service.findAllVehicles('tenant-1', 'actor-1', {
        limit: 5000,
        page: 0,
      });
      await service.findAllDrivers('tenant-1', 'actor-1', {
        limit: 5000,
        page: 0,
      });

      const vehicleArgs =
        mockPrismaService.transport_vehicles.findMany.mock.calls[0][0];
      const driverArgs =
        mockPrismaService.transport_drivers.findMany.mock.calls[0][0];
      expect([vehicleArgs.take, vehicleArgs.skip]).toEqual([100, 0]);
      expect([driverArgs.take, driverArgs.skip]).toEqual([100, 0]);
    });

    it('carries service_due on the detail read too', async () => {
      mockPrismaService.transport_vehicles.findFirst.mockResolvedValue({
        id: 'v1',
        next_service_due: new Date('2026-07-01T00:00:00.000Z'),
      });

      const vehicle = await service.findVehicleById(
        'v1',
        'tenant-1',
        'actor-1',
      );

      expect(vehicle.service_due).toBe(true);
    });
  });
});

// ---------------------------------------------------------------------------
// BPA-TRANSPORT D3: vehicle records (school-required evidence, stale capacity)
// and the assignment gate. Separate top-level describe so the Jest full name is
// exactly "BPA-TRANSPORT D3 <acceptance id>: ...".
// ---------------------------------------------------------------------------
describe('BPA-TRANSPORT D3', () => {
  type Row = Record<string, any>;
  const TENANT = 'tenant-1';
  const ORG = 'org-1';
  const TRIP = '00000000-0000-4000-8000-000000000100';
  const STUDENT = '00000000-0000-4000-8000-000000000201';
  const DAY = 86_400_000;
  const future = (days: number) => new Date(Date.now() + days * DAY);
  const past = (days: number) => new Date(Date.now() - days * DAY);
  const evidence = (
    kind: string,
    expiresAt: Date | null = future(60),
    reference = `${kind}-ref`,
  ) => ({
    kind,
    expires_at: expiresAt,
    reference,
  });

  const INTENT_A = '00000000-0000-4000-8000-0000000003a1';
  const INTENT_B = '00000000-0000-4000-8000-0000000003b2';
  const INTENT_C = '00000000-0000-4000-8000-0000000003c3';

  function makeDb() {
    const evidenceRows: Row[] = [];
    // The database appends a history row for every evidence insert/update and
    // refuses a reused (tenant, intent): the trigger and unique key, modelled.
    const historyRows: Row[] = [];
    // Applied vehicle write intents: the append-only table and its unique key.
    const writeIntents: Row[] = [];
    const settings: { value: Row | null } = { value: null };
    const vehicle: Row = {
      id: 'veh-1',
      tenant_id: TENANT,
      organization_id: ORG,
      vehicle_registration: 'KDA 001A',
      capacity: 30,
      insurance_policy: null,
      insurance_expiry: null,
      last_service_date: null,
      next_service_due: null,
    };
    const assignments: Row[] = [];
    const db: any = {
      evidenceRows,
      historyRows,
      writeIntents,
      settings,
      vehicle,
      assignments,
      $transaction: jest.fn(async (work: (tx: unknown) => unknown) => work(db)),
      tenants: {
        findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
      },
      organizations: { findFirst: jest.fn().mockResolvedValue({ id: ORG }) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'admin', organization_id: null }]),
      },
      transport_vehicles: {
        findFirst: jest.fn(async ({ where }: Row) =>
          where.id === 'veh-1' && where.tenant_id === TENANT
            ? { ...vehicle, driver_vehicle_assignments: [] }
            : null,
        ),
        create: jest.fn(async ({ data }: Row) =>
          Object.assign(vehicle, data, { id: 'veh-1' }),
        ),
        update: jest.fn(async ({ data }: Row) => Object.assign(vehicle, data)),
      },
      transport_vehicle_evidence: {
        findMany: jest.fn(async ({ where }: Row) =>
          evidenceRows.filter(
            (r) =>
              r.vehicle_id === where.vehicle_id &&
              r.tenant_id === where.tenant_id,
          ),
        ),
        findUnique: jest.fn(async ({ where }: Row) => {
          const key = where.tenant_id_vehicle_id_kind;
          return (
            evidenceRows.find(
              (r) =>
                r.tenant_id === key.tenant_id &&
                r.vehicle_id === key.vehicle_id &&
                r.kind === key.kind,
            ) ?? null
          );
        }),
        upsert: jest.fn(async ({ where, create, update }: Row) => {
          const key = where.tenant_id_vehicle_id_kind;
          const next = { ...create, ...update };
          if (historyRows.some((h) => h.intent_id === next.intent_id)) {
            throw new Error('unique violation: evidence intent reused');
          }
          historyRows.push({
            tenant_id: key.tenant_id,
            organization_id: create.organization_id,
            vehicle_id: key.vehicle_id,
            kind: key.kind,
            intent_id: next.intent_id,
          });
          const hit = evidenceRows.find(
            (r) =>
              r.tenant_id === key.tenant_id &&
              r.vehicle_id === key.vehicle_id &&
              r.kind === key.kind,
          );
          if (hit) return Object.assign(hit, update);
          const row = { ...create };
          evidenceRows.push(row);
          return row;
        }),
      },
      transport_vehicle_write_intents: {
        findUnique: jest.fn(async ({ where }: Row) => {
          const key = where.tenant_id_intent_id;
          return (
            writeIntents.find(
              (w) =>
                w.tenant_id === key.tenant_id && w.intent_id === key.intent_id,
            ) ?? null
          );
        }),
        create: jest.fn(async ({ data }: Row) => {
          if (
            writeIntents.some(
              (w) =>
                w.tenant_id === data.tenant_id &&
                w.intent_id === data.intent_id,
            )
          ) {
            throw new Prisma.PrismaClientKnownRequestError('unique', {
              code: 'P2002',
              clientVersion: 'test',
            });
          }
          writeIntents.push({ ...data });
          return data;
        }),
      },
      transport_vehicle_evidence_history: {
        findUnique: jest.fn(async ({ where }: Row) => {
          const key = where.tenant_id_intent_id;
          return (
            historyRows.find(
              (h) =>
                h.tenant_id === key.tenant_id && h.intent_id === key.intent_id,
            ) ?? null
          );
        }),
      },
      tenant_settings: {
        findFirst: jest.fn(async () =>
          settings.value ? { settings: settings.value } : null,
        ),
      },
      audit_logs: { create: jest.fn().mockResolvedValue({}) },
      transport_trips: {
        findFirst: jest.fn(async ({ where }: Row) =>
          where.id === TRIP
            ? {
                id: TRIP,
                tenant_id: TENANT,
                vehicle_id: 'veh-1',
                route_id: 'r-1',
                route_version_id: 'rv-1',
              }
            : null,
        ),
      },
      students: { findFirst: jest.fn().mockResolvedValue({ id: STUDENT }) },
      // Receipt read (SELECT ... FROM transport_trip_assignment_intents), the
      // student row lock and the receipt insert all go through raw SQL.
      $queryRaw: jest.fn(async (query: { strings: string[] }) =>
        query.strings.join('?').includes('transport_trip_assignment_intents')
          ? []
          : [{ id: STUDENT }],
      ),
      $executeRaw: jest.fn(async () => 1),
      transport_trip_assignments: {
        findFirst: jest.fn(async () => null),
        findMany: jest.fn(async () => []),
        count: jest.fn(async () => assignments.length),
        create: jest.fn(
          async ({ data }: Row) => (
            assignments.push(data),
            { id: 'asg-1', status: 'assigned', ...data }
          ),
        ),
      },
    };
    return db;
  }
  const fleetFor = (db: unknown) =>
    new TransportFleetService(db as PrismaService);
  const policyOf = (...kinds: string[]) => ({ required_evidence_kinds: kinds });
  const sync = (db: Row, items: Row[]) => {
    db.evidenceRows.splice(0, db.evidenceRows.length);
    items.forEach((i) =>
      db.evidenceRows.push({
        tenant_id: TENANT,
        vehicle_id: 'veh-1',
        organization_id: ORG,
        ...i,
      }),
    );
  };

  it('BP-TRANSPORT-VEHICLE-AC-001: stale capacity or missing safety evidence blocks new assignments; no fitness claim', async () => {
    const db = makeDb();
    const fleet = fleetFor(db);
    const records = () => fleet.getVehicleRecords('veh-1', TENANT, 'u-admin');

    // No signed school policy: the required list is NOT defaulted (fail closed).
    sync(db, [
      evidence('capacity'),
      evidence('insurance'),
      evidence('inspection'),
    ]);
    const unconfigured = await records();
    expect(unconfigured).toMatchObject({
      vehicleId: 'veh-1',
      status: 'records_incomplete',
      label: 'records incomplete',
      assignable: false,
    });
    expect(unconfigured.blockers).toContainEqual({
      code: 'policy_unconfigured',
    });

    // With the school's list, missing evidence blocks; complete evidence does not.
    db.settings.value = policyOf('insurance', 'inspection');
    sync(db, [evidence('capacity'), evidence('insurance')]);
    const missing = await records();
    expect(missing.assignable).toBe(false);
    expect(missing.blockers).toContainEqual({
      code: 'evidence_missing',
      kind: 'inspection',
    });
    sync(db, [
      evidence('capacity'),
      evidence('insurance'),
      evidence('inspection'),
    ]);
    const complete = await records();
    expect(complete).toMatchObject({
      status: 'records_complete',
      label: 'records complete',
      assignable: true,
      blockers: [],
    });

    // Stale capacity (the capacity evidence lapsed) and expired evidence block.
    sync(db, [
      evidence('capacity', past(1)),
      evidence('insurance'),
      evidence('inspection', past(2)),
    ]);
    const stale = await records();
    expect(stale.blockers).toEqual(
      expect.arrayContaining([
        { code: 'capacity_stale', kind: 'capacity' },
        { code: 'evidence_expired', kind: 'inspection' },
      ]),
    );
    // The legacy insurance fields on the vehicle count as insurance evidence
    // unless an evidence row of that kind exists.
    db.settings.value = policyOf('insurance');
    sync(db, [evidence('capacity')]);
    db.vehicle.insurance_policy = 'POL-7';
    db.vehicle.insurance_expiry = future(20);
    expect((await records()).assignable).toBe(true);
    db.vehicle.insurance_expiry = past(3);
    expect((await records()).blockers).toContainEqual({
      code: 'evidence_expired',
      kind: 'insurance',
    });

    // Registering a vehicle with its evidence stores the evidence under the
    // vehicle's own school and reports records_complete - computed, not stored.
    db.vehicle.insurance_policy = null;
    db.vehicle.insurance_expiry = null;
    sync(db, []);
    db.settings.value = policyOf('insurance', 'inspection');
    const registered: any = await fleet.createVehicle(
      {
        tenant_id: TENANT,
        organization_id: ORG,
        vehicle_registration: 'KDA 002B',
        vehicle_type: 'bus',
        capacity: 30,
        intent_id: INTENT_A,
        evidence: [
          {
            kind: 'capacity',
            expires_at: future(90).toISOString(),
            reference: 'plate-30',
          },
          {
            kind: 'insurance',
            expires_at: future(60).toISOString(),
            reference: 'policy-1',
          },
          {
            kind: 'inspection',
            expires_at: future(30).toISOString(),
            reference: 'insp-1',
          },
        ],
      },
      'u-admin',
    );
    expect(
      db.transport_vehicles.create.mock.calls[0][0].data,
    ).not.toHaveProperty('evidence');
    expect(db.transport_vehicle_evidence.upsert).toHaveBeenCalledTimes(3);
    expect(db.transport_vehicle_evidence.upsert.mock.calls[0][0]).toMatchObject(
      {
        where: {
          tenant_id_vehicle_id_kind: {
            tenant_id: TENANT,
            vehicle_id: 'veh-1',
            kind: 'capacity',
          },
        },
        create: {
          tenant_id: TENANT,
          organization_id: ORG,
          vehicle_id: 'veh-1',
          kind: 'capacity',
          reference: 'plate-30',
          recorded_by: 'u-admin',
        },
      },
    );
    expect(registered.records).toMatchObject({
      status: 'records_complete',
      label: 'records complete',
      assignable: true,
    });
    // Updating the capacity evidence to a lapsed date makes the records stale.
    const evidenceUpdate: UpdateVehicleDto = {
      intent_id: INTENT_B,
      evidence: [
        {
          kind: 'capacity',
          expires_at: past(1).toISOString(),
          reference: 'plate-30',
        },
      ],
    };
    const updated = await fleet.updateVehicle(
      'veh-1',
      TENANT,
      evidenceUpdate,
      'u-admin',
    );
    expect(db.transport_vehicles.update.mock.calls[0][0].where).toEqual({
      id: 'veh-1',
      tenant_id: TENANT,
      organization_id: ORG,
    });
    expect(
      db.transport_vehicles.update.mock.calls[0][0].data,
    ).not.toHaveProperty('evidence');
    expect(updated.records.status).toBe('records_incomplete');
    expect(updated.records.blockers).toContainEqual({
      code: 'capacity_stale',
      kind: 'capacity',
    });

    // Incomplete records block a NEW assignment (409); complete records do not.
    const assignments = new TransportAssignmentsService(db as PrismaService);
    const assign = () =>
      assignments.assignLearnerToTrip(
        {
          tenantId: TENANT,
          tripId: TRIP,
          studentId: STUDENT,
          consentRef: 'consent-1',
          intentId: '00000000-0000-4000-8000-000000009001',
        },
        'u-admin',
      );
    const blocked: any = await assign().catch((e) => e);
    expect(blocked).toBeInstanceOf(ConflictException);
    expect(blocked.getResponse()).toMatchObject({
      code: 'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE',
    });
    expect(db.transport_trip_assignments.create).not.toHaveBeenCalled();
    sync(db, [
      evidence('capacity'),
      evidence('insurance'),
      evidence('inspection'),
    ]);
    await expect(assign()).resolves.toMatchObject({
      replayed: false,
      assignment: { studentId: STUDENT },
    });

    // The status never claims the vehicle is safe or fit.
    for (const verdict of [
      unconfigured,
      missing,
      complete,
      stale,
      registered.records,
      updated.records,
    ]) {
      expect(containsAssuranceClaim(verdict.label)).toBe(false);
      expect(Object.values(VEHICLE_RECORDS_LABEL)).toContain(verdict.label);
      expect(JSON.stringify(verdict)).not.toMatch(
        /\bsafe\b|\bfit\b|roadworthy/i,
      );
    }
    // A foreign vehicle id is a 404.
    await expect(
      fleet.getVehicleRecords('veh-9', TENANT, 'u-admin'),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('BP-TRANSPORT-VEHICLE-001 FR-013: a vehicle carries capacity and required safety evidence; stale capacity or missing evidence blocks new assignments', async () => {
    const db = makeDb();
    const fleet = fleetFor(db);
    const assignments = new TransportAssignmentsService(db as PrismaService);
    const assign = (n: number) =>
      assignments.assignLearnerToTrip(
        {
          tenantId: TENANT,
          tripId: TRIP,
          studentId: STUDENT,
          consentRef: 'consent-1',
          intentId: `00000000-0000-4000-8000-00000000${9100 + n}`,
        },
        'u-admin',
      );
    db.settings.value = policyOf('insurance', 'inspection');

    // Missing required evidence: blocked with the typed code, nothing stored.
    sync(db, [evidence('capacity'), evidence('insurance')]);
    const missing: any = await assign(1).catch((e) => e);
    expect(missing).toBeInstanceOf(ConflictException);
    expect(missing.getResponse()).toMatchObject({
      code: 'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE',
    });
    // Stale capacity evidence blocks even when everything else is current.
    sync(db, [
      evidence('capacity', past(1)),
      evidence('insurance'),
      evidence('inspection'),
    ]);
    const stale: any = await assign(2).catch((e) => e);
    expect(stale).toBeInstanceOf(ConflictException);
    expect(stale.getResponse()).toMatchObject({
      code: 'TRANSPORT.VEHICLE.RECORDS_INCOMPLETE',
    });
    expect(
      (await fleet.getVehicleRecords('veh-1', TENANT, 'u-admin')).blockers,
    ).toContainEqual({
      code: 'capacity_stale',
      kind: 'capacity',
    });
    expect(db.transport_trip_assignments.create).not.toHaveBeenCalled();

    // Complete, current evidence admits the assignment.
    sync(db, [
      evidence('capacity'),
      evidence('insurance'),
      evidence('inspection'),
    ]);
    await expect(assign(3)).resolves.toMatchObject({ replayed: false });

    // The record carries capacity and evidence under the vehicle's own school.
    sync(db, []);
    await fleet.createVehicle(
      {
        tenant_id: TENANT,
        organization_id: ORG,
        vehicle_registration: 'KDA 003C',
        vehicle_type: 'bus',
        capacity: 30,
        intent_id: INTENT_A,
        evidence: [
          {
            kind: 'capacity',
            expires_at: future(90).toISOString(),
            reference: 'plate-30',
          },
          {
            kind: 'insurance',
            expires_at: future(60).toISOString(),
            reference: 'policy-1',
          },
        ],
      },
      'u-admin',
    );
    expect(db.transport_vehicles.create.mock.calls[0][0].data).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      capacity: 30,
    });
    expect(db.transport_vehicle_evidence.upsert).toHaveBeenCalledTimes(2);
    expect(
      db.transport_vehicle_evidence.upsert.mock.calls[1][0].create,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      kind: 'insurance',
      reference: 'policy-1',
    });
  });

  it('BP-TRANSPORT-VEHICLE-001 FR-014: records status never certifies fitness; it says "records complete" or "records incomplete", never "safe"', async () => {
    const db = makeDb();
    const fleet = fleetFor(db);
    const records = () => fleet.getVehicleRecords('veh-1', TENANT, 'u-admin');
    db.settings.value = policyOf('insurance');
    const verdicts = [];
    sync(db, [evidence('capacity'), evidence('insurance')]);
    verdicts.push(await records());
    sync(db, [evidence('capacity')]);
    verdicts.push(await records());
    sync(db, [evidence('capacity', past(1)), evidence('insurance', past(2))]);
    verdicts.push(await records());
    db.settings.value = { required_evidence_kinds: [] };
    verdicts.push(await records());
    expect(verdicts.map((v) => v.label)).toEqual([
      'records complete',
      'records incomplete',
      'records incomplete',
      expect.stringMatching(/^records (in)?complete$/),
    ]);
    expect(verdicts[0].status).toBe('records_complete');
    expect(verdicts[1].status).toBe('records_incomplete');
    for (const verdict of verdicts) {
      expect(Object.values(VEHICLE_RECORDS_LABEL)).toContain(verdict.label);
      expect(containsAssuranceClaim(verdict.label)).toBe(false);
      expect(JSON.stringify(verdict)).not.toMatch(
        /\bsafe\b|\bfit\b|roadworthy/i,
      );
    }
  });

  describe('evidence writes carry a durable intent', () => {
    const insurance = (reference: string): UpdateVehicleDto['evidence'] => [
      { kind: 'insurance', expires_at: future(60).toISOString(), reference },
    ];

    it('a replay of an applied intent changes nothing, even after newer evidence replaced it', async () => {
      const db = makeDb();
      const fleet = fleetFor(db);
      const first = { intent_id: INTENT_A, evidence: insurance('policy-1') };
      await fleet.updateVehicle('veh-1', TENANT, first, 'u-admin');
      await fleet.updateVehicle('veh-1', TENANT, first, 'u-replayer');
      expect(db.transport_vehicle_evidence.upsert).toHaveBeenCalledTimes(1);
      await fleet.updateVehicle(
        'veh-1',
        TENANT,
        { intent_id: INTENT_B, evidence: insurance('policy-2') },
        'u-replayer',
      );
      expect(db.evidenceRows[0]).toMatchObject({
        reference: 'policy-2',
        recorded_by: 'u-replayer',
      });
      // The first request arrives late, after the second was applied.
      await fleet.updateVehicle('veh-1', TENANT, first, 'u-admin');
      expect(db.transport_vehicle_evidence.upsert).toHaveBeenCalledTimes(2);
      expect(db.evidenceRows[0].reference).toBe('policy-2');
    });

    it('an identical value under a new intent is recorded but keeps its recorder', async () => {
      const db = makeDb();
      const fleet = fleetFor(db);
      const evidence = insurance('policy-1');
      await fleet.updateVehicle(
        'veh-1',
        TENANT,
        { intent_id: INTENT_A, evidence },
        'u-admin',
      );
      await fleet.updateVehicle(
        'veh-1',
        TENANT,
        { intent_id: INTENT_C, evidence },
        'u-replayer',
      );
      expect(db.transport_vehicle_evidence.upsert).toHaveBeenCalledTimes(2);
      expect(db.evidenceRows[0].recorded_by).toBe('u-admin');
      expect(db.historyRows).toHaveLength(2);
    });

    it('refuses evidence with no intent (400) and an intent already used by another vehicle (409)', async () => {
      const db = makeDb();
      const fleet = fleetFor(db);
      await expect(
        fleet.updateVehicle(
          'veh-1',
          TENANT,
          { evidence: insurance('p') },
          'u-admin',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      db.historyRows.push({
        tenant_id: TENANT,
        organization_id: ORG,
        vehicle_id: 'veh-other',
        kind: 'insurance',
        intent_id: evidenceIntentId(INTENT_A, 'insurance'),
      });
      await expect(
        fleet.updateVehicle(
          'veh-1',
          TENANT,
          { intent_id: INTENT_A, evidence: insurance('p') },
          'u-admin',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(db.transport_vehicle_evidence.upsert).not.toHaveBeenCalled();
    });

    it('a replayed create returns the registered vehicle instead of registering another', async () => {
      const db = makeDb();
      const fleet = fleetFor(db);
      const create = {
        tenant_id: TENANT,
        organization_id: ORG,
        vehicle_registration: 'KDA 001A',
        vehicle_type: 'bus',
        capacity: 30,
        intent_id: INTENT_A,
        evidence: insurance('policy-1'),
      };
      await fleet.createVehicle(create, 'u-admin');
      const replay: any = await fleet.createVehicle(create, 'u-admin');
      expect(db.transport_vehicles.create).toHaveBeenCalledTimes(1);
      expect(replay.id).toBe('veh-1');
      expect(db.transport_vehicle_evidence.upsert).toHaveBeenCalledTimes(1);
    });

    it('a stale PATCH replay with no evidence cannot overwrite newer values', async () => {
      const db = makeDb();
      const fleet = fleetFor(db);
      await fleet.updateVehicle(
        'veh-1',
        TENANT,
        { intent_id: INTENT_A, capacity: 20 },
        'u-admin',
      );
      await fleet.updateVehicle(
        'veh-1',
        TENANT,
        { intent_id: INTENT_B, capacity: 40 },
        'u-admin',
      );
      const replay: any = await fleet.updateVehicle(
        'veh-1',
        TENANT,
        { intent_id: INTENT_A, capacity: 20 },
        'u-admin',
      );
      expect(db.transport_vehicles.update).toHaveBeenCalledTimes(2);
      expect(db.vehicle.capacity).toBe(40);
      expect(replay.capacity).toBe(40);
      expect(db.writeIntents).toHaveLength(2);
    });

    it('refuses a reused intent carrying a different request, another vehicle or another operation (409)', async () => {
      const db = makeDb();
      const fleet = fleetFor(db);
      await fleet.updateVehicle(
        'veh-1',
        TENANT,
        { intent_id: INTENT_A, capacity: 20 },
        'u-admin',
      );
      await expect(
        fleet.updateVehicle(
          'veh-1',
          TENANT,
          { intent_id: INTENT_A, capacity: 99 },
          'u-admin',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      db.writeIntents.push({
        tenant_id: TENANT,
        organization_id: ORG,
        vehicle_id: 'veh-other',
        intent_id: INTENT_B,
        operation: 'update',
        request_digest: 'x',
      });
      await expect(
        fleet.updateVehicle(
          'veh-1',
          TENANT,
          { intent_id: INTENT_B, capacity: 20 },
          'u-admin',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      await expect(
        fleet.createVehicle(
          {
            tenant_id: TENANT,
            organization_id: ORG,
            vehicle_registration: 'KDA 001A',
            vehicle_type: 'bus',
            capacity: 20,
            intent_id: INTENT_A,
          },
          'u-admin',
        ),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(db.transport_vehicles.update).toHaveBeenCalledTimes(1);
      expect(db.transport_vehicles.create).not.toHaveBeenCalled();
    });

    it('refuses a vehicle write with no intent (400)', async () => {
      const db = makeDb();
      const fleet = fleetFor(db);
      await expect(
        fleet.updateVehicle('veh-1', TENANT, { capacity: 20 }, 'u-admin'),
      ).rejects.toBeInstanceOf(BadRequestException);
      await expect(
        fleet.createVehicle(
          {
            tenant_id: TENANT,
            organization_id: ORG,
            vehicle_registration: 'KDA 001A',
            vehicle_type: 'bus',
            capacity: 20,
          },
          'u-admin',
        ),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(db.transport_vehicles.update).not.toHaveBeenCalled();
    });

    it('a concurrent same-intent write that loses the unique key replays instead of failing raw', async () => {
      const db = makeDb();
      const fleet = fleetFor(db);
      const request = { intent_id: INTENT_A, capacity: 20 };
      const real =
        db.transport_vehicle_write_intents.create.getMockImplementation();
      db.transport_vehicle_write_intents.create.mockImplementationOnce(
        async ({ data }: any) => {
          // The winner commits between this request's lookup and its insert.
          await fleet.updateVehicle('veh-1', TENANT, request, 'u-winner');
          return real!({ data });
        },
      );
      const result: any = await fleet.updateVehicle(
        'veh-1',
        TENANT,
        request,
        'u-loser',
      );
      expect(result.capacity).toBe(20);
      expect(db.writeIntents).toHaveLength(1);
      expect(db.transport_vehicles.update).toHaveBeenCalledTimes(1);
    });
  });

  it('counts the vehicle service record as evidence of kind service and an unknown actor as forbidden', async () => {
    const db = makeDb();
    db.settings.value = { required_evidence_kinds: ['service'] };
    sync(db, [evidence('capacity')]);
    const fleet = fleetFor(db);
    expect(
      (await fleet.getVehicleRecords('veh-1', TENANT, 'u-admin')).blockers,
    ).toContainEqual({ code: 'evidence_missing', kind: 'service' });
    db.vehicle.last_service_date = past(30);
    db.vehicle.next_service_due = future(30);
    expect(
      (await fleet.getVehicleRecords('veh-1', TENANT, 'u-admin')).assignable,
    ).toBe(true);
    db.vehicle.next_service_due = past(2);
    expect(
      (await fleet.getVehicleRecords('veh-1', TENANT, 'u-admin')).blockers,
    ).toContainEqual({ code: 'evidence_expired', kind: 'service' });
    // No named actor holds a role: nothing is disclosed.
    db.user_roles.findMany.mockResolvedValueOnce([]);
    await expect(
      fleet.getVehicleRecords('veh-1', TENANT, 'u-none'),
    ).rejects.toThrow('role');
  });

  it("counts the vehicle's own insurance and service dates as valid through their whole day", async () => {
    jest.useFakeTimers();
    try {
      const db = makeDb();
      db.settings.value = policyOf('insurance', 'service');
      sync(db, [evidence('capacity')]);
      Object.assign(db.vehicle, {
        insurance_policy: 'POL-7',
        insurance_expiry: new Date('2026-10-12T00:00:00.000Z'),
        last_service_date: new Date('2026-09-01T00:00:00.000Z'),
        next_service_due: new Date('2026-10-12T00:00:00.000Z'),
      });
      const fleet = fleetFor(db);
      // A @db.Date value is midnight UTC of its day; the record stays current
      // until that day is over, so an officer is not blocked on the expiry day.
      jest.setSystemTime(new Date('2026-10-12T23:59:59.000Z'));
      expect(
        await fleet.getVehicleRecords('veh-1', TENANT, 'u-admin'),
      ).toMatchObject({
        status: 'records_complete',
        blockers: [],
      });
      jest.setSystemTime(new Date('2026-10-13T00:00:00.000Z'));
      const next: any = await fleet.getVehicleRecords(
        'veh-1',
        TENANT,
        'u-admin',
      );
      expect(next.status).toBe('records_incomplete');
      expect(next.blockers).toEqual(
        expect.arrayContaining([
          { code: 'evidence_expired', kind: 'insurance' },
          { code: 'evidence_expired', kind: 'service' },
        ]),
      );
      expect(next.label).toBe('records incomplete');
    } finally {
      jest.useRealTimers();
    }
  });
});
