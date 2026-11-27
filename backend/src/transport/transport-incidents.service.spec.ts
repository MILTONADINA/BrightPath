// PENDING-MIGRATION-COVERAGE: transport_trip_assignments @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_custody_events @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_incidents @ 20261020000100_bpa_transport.sql
// PENDING-MIGRATION-COVERAGE: transport_incident_escalations @ 20261020000100_bpa_transport.sql
import http from 'node:http';
import https from 'node:https';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { TransportIncidentsService } from './transport-incidents.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  TRANSPORT_COPY,
  findForbiddenFields,
} from '../common/graph-transport-policy-helper';

const uid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const TENANT = 'tenant-1';
/** Tenant and actor come from the request (required-actor API), never a lookup. */
const as = (userId: string) => ({ tenantId: TENANT, userId });
const ORG = 'org-1';
const TRIP = uid(100);
type Row = Record<string, any>;
const matches = (row: Row, where: Row = {}) =>
  Object.entries(where).every(([key, value]) =>
    value === undefined || typeof value === 'object'
      ? true
      : row[key] === value,
  );

/** Prisma double: stateful incidents and escalations, scripted rest. */
function makeDb() {
  const incidents: Row[] = [];
  const escalations: Row[] = [];
  const roles: Record<string, Row[]> = {
    'u-driver': [{ role: 'driver', organization_id: null }],
    'u-officer': [{ role: 'transport_officer', organization_id: ORG }],
    'u-officer-2': [{ role: 'transport_officer', organization_id: ORG }],
    'u-officer-other': [
      { role: 'transport_officer', organization_id: 'org-other' },
    ],
    'u-officer-driver': [
      { role: 'transport_officer', organization_id: ORG },
      { role: 'driver', organization_id: 'org-other' },
    ],
  };
  const db: any = {
    incidents,
    escalations,
    $transaction: jest.fn(async (work: (tx: unknown) => unknown) => work(db)),
    profiles: {
      findUnique: jest.fn().mockResolvedValue({ tenant_id: TENANT }),
    },
    user_roles: {
      findMany: jest.fn(async ({ where }: Row) => roles[where.user_id] ?? []),
    },
    driver_vehicle_assignments: {
      findMany: jest.fn(async () => [
        {
          id: 'dva-1',
          vehicle_id: 'veh-1',
          route_id: null,
          created_at: new Date(),
        },
      ]),
    },
    transport_trips: {
      findFirst: jest.fn(async ({ where }: Row) =>
        where.id === TRIP && where.tenant_id === TENANT
          ? { id: TRIP, tenant_id: TENANT, vehicle_id: 'veh-1' }
          : null,
      ),
    },
    transport_vehicles: {
      findFirst: jest.fn(async ({ where }: Row) =>
        where.id === 'veh-1' && where.tenant_id === TENANT
          ? { id: 'veh-1', organization_id: ORG, capacity: 30 }
          : null,
      ),
    },
    // Seats and custody on TRIP: the learner named by the tests is seated.
    transport_trip_assignments: {
      findFirst: jest.fn(async ({ where }: Row) =>
        where.trip_id === TRIP ? { id: 'seat-1' } : null,
      ),
    },
    transport_custody_events: { findFirst: jest.fn().mockResolvedValue(null) },
    transport_incidents: {
      findFirst: jest.fn(
        async ({ where }: Row) =>
          incidents.find((i) => matches(i, where)) ?? null,
      ),
      findMany: jest.fn(async () => incidents),
      create: jest.fn(async ({ data }: Row) => {
        const row = { synced_at: new Date(), ...data };
        incidents.push(row);
        return row;
      }),
      updateMany: jest.fn(async ({ where, data }: Row) => {
        const hit = incidents.filter((i) => matches(i, where));
        hit.forEach((i) => Object.assign(i, data));
        return { count: hit.length };
      }),
      update: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    transport_incident_escalations: {
      findFirst: jest.fn(
        async ({ where }: Row) =>
          escalations.find((e) => matches(e, where)) ?? null,
      ),
      create: jest.fn(async ({ data }: Row) => {
        const row = {
          id: `esc-${escalations.length + 1}`,
          escalated_at: new Date(),
          ...data,
        };
        escalations.push(row);
        return row;
      }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
  };
  return db;
}
const serviceFor = (db: unknown) =>
  new TransportIncidentsService(db as PrismaService);
const at = '2026-10-12T07:05:00.000Z';

describe('BPA-TRANSPORT D3 [PENDING MIGRATION — NOT DEPLOYED: transport_trip_assignments] [PENDING MIGRATION — NOT DEPLOYED: transport_custody_events] [PENDING MIGRATION — NOT DEPLOYED: transport_incidents] [PENDING MIGRATION — NOT DEPLOYED: transport_incident_escalations]', () => {
  it('BP-TRANSPORT-INCIDENT-AC-001: report is not a finding; no automatic police contact; outage keeps physical process', async () => {
    // Tripwire: nothing in this flow may reach out to any external party.
    // Inert stubs: a stray call is recorded (and fails the assertion cleanly)
    // without an unhandled rejection that would kill the Jest worker.
    const inertRequest = () =>
      ({
        on: () => undefined,
        end: () => undefined,
        write: () => undefined,
      }) as never;
    const outbound = [
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({} as Response),
      jest.spyOn(http, 'request').mockImplementation(inertRequest),
      jest.spyOn(https, 'request').mockImplementation(inertRequest),
    ];
    try {
      const db = makeDb();
      const service = serviceFor(db);
      const report = (extra: Row = {}, user = 'u-driver') =>
        service.record(as(user), {
          id: uid(1),
          trip_id: TRIP,
          kind: 'breakdown',
          summary: 'Engine stopped near the main gate',
          captured_at: at,
          location_present: true,
          stop_label: 'Main gate',
          ...extra,
        });

      // Recorded as a REPORT: not a finding, not a confirmed safety status.
      const first = await report();
      expect(first.duplicate).toBe(false);
      expect(first.incident).toMatchObject({
        id: uid(1),
        tripId: TRIP,
        kind: 'breakdown',
        recordKind: 'report',
        isFinding: false,
        safetyStatus: 'unconfirmed',
        escalationState: 'none',
        outboundContact: 'never',
        location: { present: true, label: 'Main gate' },
      });
      const stored = db.transport_incidents.create.mock.calls[0][0].data;
      expect(stored).toMatchObject({
        id: uid(1),
        tenant_id: TENANT,
        organization_id: ORG,
        trip_id: TRIP,
        kind: 'breakdown',
        escalation_state: 'none',
        recorded_by: 'u-driver',
        location_present: true,
        stop_label: 'Main gate',
      });
      expect(Object.keys(stored).sort()).toEqual(
        [
          'captured_at',
          'escalation_state',
          'id',
          'kind',
          'location_present',
          'organization_id',
          'recorded_by',
          'stop_label',
          'student_id',
          'summary',
          'tenant_id',
          'trip_id',
        ].sort(),
      );
      expect(findForbiddenFields(stored)).toEqual([]);

      // Replay (lost response) returns the stored report, creates nothing.
      const replay = await report();
      expect(replay).toMatchObject({
        duplicate: true,
        incident: { id: uid(1) },
      });
      expect(db.transport_incidents.create).toHaveBeenCalledTimes(1);

      // No location permission: stored with location_present = false, no label.
      await report({
        id: uid(2),
        location_present: false,
        stop_label: 'Main gate',
      });
      expect(db.transport_incidents.create.mock.calls[1][0].data).toMatchObject(
        {
          location_present: false,
          stop_label: null,
        },
      );

      // Escalation is a separate human act by someone other than the recorder.
      const driverTries: any = await service
        .escalate(as('u-driver'), uid(1), {
          intent_id: uid(50),
          authority_class: 'emergency_services',
          reason: 'Child unwell',
        })
        .catch((e) => e);
      expect(driverTries).toBeInstanceOf(ForbiddenException);
      expect(driverTries.getResponse()).toMatchObject({
        code: 'TRANSPORT.ACTOR.NOT_AUTHORIZED',
      });
      await report({ id: uid(3) }, 'u-officer');
      const alone: any = await service
        .escalate(as('u-officer'), uid(3), {
          intent_id: uid(51),
          authority_class: 'school_leadership',
          reason: 'Own report',
        })
        .catch((e) => e);
      expect(alone).toBeInstanceOf(ForbiddenException);
      expect(db.escalations).toHaveLength(0);

      const escalated = await service.escalate(as('u-officer-2'), uid(1), {
        intent_id: uid(52),
        authority_class: 'emergency_services',
        reason: 'Breakdown beside a busy road',
      });
      expect(escalated).toMatchObject({
        duplicate: false,
        outboundContact: 'never',
        escalation: {
          incidentId: uid(1),
          authorityClass: 'emergency_services',
        },
        incident: { id: uid(1), escalationState: 'escalated' },
      });
      expect(
        db.transport_incident_escalations.create.mock.calls[0][0].data,
      ).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        incident_id: uid(1),
        escalated_by: 'u-officer-2',
        authority_class: 'emergency_services',
        intent_id: uid(52),
      });
      // The report itself is only ever moved none -> escalated, never edited.
      expect(db.transport_incidents.updateMany).toHaveBeenCalledWith({
        where: {
          id: uid(1),
          tenant_id: TENANT,
          organization_id: ORG,
          escalation_state: 'none',
        },
        data: { escalation_state: 'escalated' },
      });
      for (const method of ['update', 'delete', 'deleteMany'] as const) {
        expect(db.transport_incidents[method]).not.toHaveBeenCalled();
      }
      // A replay of the escalation returns the first one: one record only.
      const again = await service.escalate(as('u-officer-2'), uid(1), {
        intent_id: uid(53),
        authority_class: 'emergency_services',
        reason: 'Retry',
      });
      expect(again).toMatchObject({
        duplicate: true,
        escalation: { id: escalated.escalation.id },
      });
      expect(db.escalations).toHaveLength(1);

      // Outage: the report cannot be confirmed, so the physical emergency
      // process is shown, nothing is claimed as recorded, and it is not a 500.
      db.transport_incidents.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError(
          "Can't reach database server",
          { code: 'P1001', clientVersion: 'test' },
        ),
      );
      const outage: any = await report({ id: uid(4) }).catch((e) => e);
      expect(outage).toBeInstanceOf(ServiceUnavailableException);
      expect(outage.getResponse()).toEqual({
        code: 'TRANSPORT.OUTAGE.MANUAL_PROCEDURE',
        message: TRANSPORT_COPY.emergencyProcess,
      });
      expect(db.incidents.some((i: Row) => i.id === uid(4))).toBe(false);

      // And through all of it, no call left the process.
      for (const spy of outbound) expect(spy).not.toHaveBeenCalled();
    } finally {
      outbound.forEach((spy) => spy.mockRestore());
    }
  });

  const reportOf = (
    service: TransportIncidentsService,
    extra: Row = {},
    user = 'u-driver',
  ) =>
    service.record(as(user), {
      id: uid(1),
      trip_id: TRIP,
      kind: 'breakdown',
      summary: 'Engine stopped near the main gate',
      captured_at: at,
      location_present: true,
      stop_label: 'Main gate',
      ...extra,
    });

  it('BP-TRANSPORT-INCIDENT-001 FR-009: an incident is a minimal report, never a finding; escalation is a separate authorized human act', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const first = await reportOf(service);
    expect(first.incident).toMatchObject({
      recordKind: 'report',
      isFinding: false,
      safetyStatus: 'unconfirmed',
      escalationState: 'none',
    });
    const stored = db.transport_incidents.create.mock.calls[0][0].data;
    expect(stored).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      escalation_state: 'none',
      location_present: true,
      stop_label: 'Main gate',
    });
    // Minimum location and child data: a label only, no coordinates or trail.
    expect(Object.keys(stored)).not.toEqual(
      expect.arrayContaining(['latitude', 'longitude', 'address']),
    );
    expect(findForbiddenFields(stored)).toEqual([]);
    expect(db.escalations).toHaveLength(0);

    // Recording never escalates: the report stays "none" until a human acts.
    const input = {
      intent_id: uid(60),
      authority_class: 'emergency_services',
      reason: 'Child unwell',
    };
    const recorderAlone: any = await service
      .escalate(as('u-driver'), uid(1), input)
      .catch((e) => e);
    expect(recorderAlone).toBeInstanceOf(ForbiddenException);
    expect(db.escalations).toHaveLength(0);
    const escalated = await service.escalate(as('u-officer'), uid(1), input);
    expect(escalated).toMatchObject({
      duplicate: false,
      incident: { escalationState: 'escalated' },
      escalation: { authorityClass: 'emergency_services' },
    });
    expect(db.escalations).toHaveLength(1);
    expect(
      db.transport_incident_escalations.create.mock.calls[0][0].data,
    ).toMatchObject({ escalated_by: 'u-officer', tenant_id: TENANT });
  });

  it('BP-TRANSPORT-INCIDENT-001 FR-010: recording and escalating make no outbound contact; an outage shows the physical process and stores nothing', async () => {
    const inert = () =>
      ({
        on: () => undefined,
        end: () => undefined,
        write: () => undefined,
      }) as never;
    const outbound = [
      jest.spyOn(globalThis, 'fetch').mockResolvedValue({} as Response),
      jest.spyOn(http, 'request').mockImplementation(inert),
      jest.spyOn(https, 'request').mockImplementation(inert),
    ];
    try {
      const db = makeDb();
      const service = serviceFor(db);
      await reportOf(service);
      await service.escalate(as('u-officer'), uid(1), {
        intent_id: uid(61),
        authority_class: 'emergency_services',
        reason: 'Breakdown beside a busy road',
      });
      db.transport_incidents.create.mockRejectedValueOnce(
        new Prisma.PrismaClientKnownRequestError(
          "Can't reach database server",
          {
            code: 'P1001',
            clientVersion: 'test',
          },
        ),
      );
      const outage: any = await reportOf(service, { id: uid(2) }).catch(
        (e) => e,
      );
      expect(outage).toBeInstanceOf(ServiceUnavailableException);
      expect(outage.getResponse()).toEqual({
        code: 'TRANSPORT.OUTAGE.MANUAL_PROCEDURE',
        message: TRANSPORT_COPY.emergencyProcess,
      });
      expect(db.incidents.some((i: Row) => i.id === uid(2))).toBe(false);
      for (const spy of outbound) expect(spy).not.toHaveBeenCalled();
    } finally {
      outbound.forEach((spy) => spy.mockRestore());
    }
  });
});

describe('TransportIncidentsService (access, listing and edge cases)', () => {
  it('answers 404 for a foreign trip or incident and keeps drivers on their own vehicle', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    await expect(
      service.record(as('u-officer'), {
        id: uid(9),
        trip_id: uid(999),
        kind: 'delay',
        captured_at: at,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    // A driver not assigned to the trip's vehicle gets the same 404.
    db.driver_vehicle_assignments.findMany.mockResolvedValueOnce([
      {
        id: 'dva-2',
        vehicle_id: 'veh-9',
        route_id: null,
        created_at: new Date(),
      },
    ]);
    await expect(
      service.record(as('u-driver'), {
        id: uid(9),
        trip_id: TRIP,
        kind: 'delay',
        captured_at: at,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    await expect(
      service.escalate(as('u-officer'), uid(404), {
        intent_id: uid(60),
        authority_class: 'school_leadership',
        reason: 'x',
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    // Reusing a report id for a different trip is a conflict, never an overwrite.
    await service.record(as('u-officer'), {
      id: uid(10),
      trip_id: TRIP,
      kind: 'delay',
      captured_at: at,
    });
    db.incidents[0].trip_id = uid(777);
    await expect(
      service.record(as('u-officer'), {
        id: uid(10),
        trip_id: TRIP,
        kind: 'delay',
        captured_at: at,
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('lets an unexpected trip-access failure surface instead of masking it as a missing incident', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    await service.record(as('u-driver'), {
      id: uid(1),
      trip_id: TRIP,
      kind: 'delay',
      captured_at: at,
    });
    const failure = new Error('database unavailable');
    db.transport_vehicles.findFirst.mockRejectedValueOnce(failure);
    await expect(
      service.escalate(as('u-officer-2'), uid(1), {
        intent_id: uid(60),
        authority_class: 'school_leadership',
        reason: 'Needs leadership',
      }),
    ).rejects.toBe(failure);
    expect(db.escalations).toHaveLength(0);
  });

  it('ignores a cursor that decodes to a non-object JSON value', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.transport_incidents.findMany.mockResolvedValue([]);
    for (const payload of ['null', '"text"', '7']) {
      await service.list(as('u-officer'), {
        after: Buffer.from(payload, 'utf8').toString('base64url'),
      });
    }
    for (const call of db.transport_incidents.findMany.mock.calls) {
      expect(call[0].where.OR).toBeUndefined();
    }
    expect(db.transport_incidents.findMany).toHaveBeenCalledTimes(3);
  });

  it('ignores a cursor whose id is not a UUID instead of feeding it to the query', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.transport_incidents.findMany.mockResolvedValue([]);
    const forged = JSON.stringify({ c: '2026-10-12T07:00:00.000Z', i: "x'--" });
    await service.list(as('u-officer'), {
      after: Buffer.from(forged, 'utf8').toString('base64url'),
    });
    expect(
      db.transport_incidents.findMany.mock.calls[0][0].where.OR,
    ).toBeUndefined();
  });

  it('lists minimum fields only, officers by school and drivers by their own reports', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const row = (n: number, extra: Row = {}) => ({
      id: uid(n),
      trip_id: TRIP,
      kind: 'delay',
      escalation_state: 'none',
      location_present: true,
      stop_label: 'Gate',
      captured_at: new Date(`2026-10-12T07:0${n}:00.000Z`),
      recorded_by: 'u-driver',
      summary: 'secret text',
      ...extra,
    });
    db.transport_incidents.findMany.mockResolvedValue([row(3), row(2), row(1)]);

    const page = await service.list(as('u-officer'), { limit: 2 });
    const args = db.transport_incidents.findMany.mock.calls[0][0];
    expect(args.where).toMatchObject({
      tenant_id: TENANT,
      organization_id: { in: [ORG] },
    });
    expect(args.take).toBe(3);
    expect(args.select.summary).toBeUndefined();
    expect(page.data).toHaveLength(2);
    expect(page.meta.nextCursor).toEqual(expect.any(String));
    expect(JSON.stringify(page)).not.toContain('secret text');
    expect(Object.keys(page.data[0]).sort()).toEqual([
      'capturedAt',
      'escalationState',
      'id',
      'kind',
      'location',
      'tripId',
    ]);

    // The cursor round-trips into a keyset predicate; a bad cursor is ignored.
    await service.list(as('u-officer'), {
      limit: 2,
      after: page.meta.nextCursor as string,
    });
    expect(
      db.transport_incidents.findMany.mock.calls[1][0].where.OR,
    ).toHaveLength(2);
    await service.list(as('u-officer'), { after: 'not-a-cursor' });
    expect(
      db.transport_incidents.findMany.mock.calls[2][0].where.OR,
    ).toBeUndefined();
    expect(db.transport_incidents.findMany.mock.calls[2][0].take).toBe(26);

    // A driver sees only what they recorded themselves.
    await service.list(as('u-driver'), {});
    expect(
      db.transport_incidents.findMany.mock.calls[3][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      recorded_by: 'u-driver',
    });
    // Unrelated users see nothing at all.
    await expect(service.list(as('u-nobody'), {})).resolves.toMatchObject({
      data: [],
    });
  });

  it('an officer of one school who drives for another sees both: that school and their own reports', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.transport_incidents.findMany.mockResolvedValue([]);
    await service.list(as('u-officer-driver'), {});
    expect(db.transport_incidents.findMany.mock.calls[0][0].where).toEqual({
      tenant_id: TENANT,
      AND: [
        {
          OR: [
            { organization_id: { in: [ORG] } },
            { recorded_by: 'u-officer-driver' },
          ],
        },
      ],
    });
  });

  it('returns the winner of a concurrent record or escalation of the same intent', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const unique = () =>
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      });
    db.transport_incidents.create.mockImplementationOnce(async () => {
      db.incidents.push({
        id: uid(30),
        tenant_id: TENANT,
        organization_id: ORG,
        trip_id: TRIP,
        student_id: null,
        kind: 'delay',
        summary: null,
        location_present: false,
        stop_label: null,
        escalation_state: 'none',
        recorded_by: 'u-driver',
        captured_at: new Date(at),
      });
      throw unique();
    });
    const twin = await service.record(as('u-driver'), {
      id: uid(30),
      trip_id: TRIP,
      kind: 'delay',
      captured_at: at,
    });
    expect(twin).toMatchObject({ duplicate: true, incident: { id: uid(30) } });

    db.transport_incident_escalations.create.mockImplementationOnce(
      async () => {
        db.escalations.push({
          id: 'esc-twin',
          tenant_id: TENANT,
          organization_id: ORG,
          incident_id: uid(30),
          authority_class: 'school_leadership',
          reason: 'r',
          escalated_at: new Date(),
          intent_id: uid(70),
        });
        throw unique();
      },
    );
    const raced = await service.escalate(as('u-officer'), uid(30), {
      intent_id: uid(70),
      authority_class: 'school_leadership',
      reason: 'r',
    });
    expect(raced).toMatchObject({
      duplicate: true,
      escalation: { id: 'esc-twin' },
    });
    // Every escalation lookup carries the incident's school, not the tenant alone.
    for (const [arg] of db.transport_incident_escalations.findFirst.mock
      .calls) {
      expect(arg.where).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
      });
    }
    db.transport_incident_escalations.create.mockRejectedValueOnce(
      new TypeError('bug'),
    );
    db.escalations.splice(0, db.escalations.length);
    db.incidents[0].escalation_state = 'none';
    await expect(
      service.escalate(as('u-officer-2'), uid(30), {
        intent_id: uid(71),
        authority_class: 'school_leadership',
        reason: 'r',
      }),
    ).rejects.toBeInstanceOf(TypeError);
    db.transport_incidents.create.mockRejectedValueOnce(new TypeError('bug'));
    await expect(
      service.record(as('u-driver'), {
        id: uid(31),
        trip_id: TRIP,
        kind: 'delay',
        captured_at: at,
      }),
    ).rejects.toBeInstanceOf(TypeError);
  });

  it('looks up a prior report within the trip school only, never another school of the tenant', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    await service.record(as('u-driver'), {
      id: uid(50),
      trip_id: TRIP,
      kind: 'delay',
      captured_at: at,
    });
    const lookups = db.transport_incidents.findFirst.mock.calls.map(
      (call: Row[]) => call[0].where,
    );
    expect(lookups.length).toBeGreaterThan(0);
    for (const where of lookups) {
      expect(where).toMatchObject({
        tenant_id: TENANT,
        organization_id: ORG,
        id: uid(50),
      });
    }
    // An id held by another school of the tenant is not found, not a conflict.
    db.transport_incidents.create.mockRejectedValueOnce(
      new Prisma.PrismaClientKnownRequestError('unique', {
        code: 'P2002',
        clientVersion: 'test',
      }),
    );
    db.incidents.push({
      id: uid(51),
      tenant_id: TENANT,
      organization_id: 'org-other',
      trip_id: uid(999),
      kind: 'delay',
      location_present: false,
      stop_label: null,
      captured_at: new Date(at),
    });
    await expect(
      service.record(as('u-driver'), {
        id: uid(51),
        trip_id: TRIP,
        kind: 'delay',
        captured_at: at,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
  });

  it('refuses a learner of the school who has no seat and no custody on THIS trip', async () => {
    const db = makeDb();
    db.students = { findFirst: jest.fn().mockResolvedValue({ id: uid(5) }) };
    db.transport_trip_assignments.findFirst.mockResolvedValue(null);
    const service = serviceFor(db);
    await expect(
      service.record(as('u-driver'), {
        id: uid(60),
        trip_id: TRIP,
        kind: 'medical',
        student_id: uid(5),
        captured_at: at,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(db.transport_incidents.create).not.toHaveBeenCalled();
    expect(
      db.transport_trip_assignments.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      trip_id: TRIP,
      student_id: uid(5),
    });
    expect(
      db.transport_custody_events.findFirst.mock.calls[0][0].where,
    ).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      trip_id: TRIP,
      student_id: uid(5),
    });
  });

  it('accepts a learner whose custody is recorded on the trip although the seat has ended', async () => {
    const db = makeDb();
    db.students = { findFirst: jest.fn().mockResolvedValue({ id: uid(5) }) };
    db.transport_trip_assignments.findFirst.mockResolvedValue(null);
    db.transport_custody_events.findFirst.mockResolvedValue({ id: 'ev-1' });
    const stored = await serviceFor(db).record(as('u-driver'), {
      id: uid(61),
      trip_id: TRIP,
      kind: 'medical',
      student_id: uid(5),
      captured_at: at,
    });
    expect(stored.duplicate).toBe(false);
  });

  it('checks the named learner belongs to the trip school and refuses a reused escalation intent', async () => {
    const db = makeDb();
    db.students = {
      findFirst: jest
        .fn()
        .mockResolvedValueOnce(null)
        .mockResolvedValue({ id: uid(5) }),
    };
    const service = serviceFor(db);
    await expect(
      service.record(as('u-driver'), {
        id: uid(40),
        trip_id: TRIP,
        kind: 'medical',
        student_id: uid(5),
        captured_at: at,
      }),
    ).rejects.toBeInstanceOf(NotFoundException);
    const stored = await service.record(as('u-driver'), {
      id: uid(41),
      trip_id: TRIP,
      kind: 'medical',
      student_id: uid(5),
      captured_at: at,
    });
    expect(db.transport_incidents.create.mock.calls[0][0].data.student_id).toBe(
      uid(5),
    );
    expect(stored.duplicate).toBe(false);
    expect(db.students.findFirst.mock.calls[0][0].where).toMatchObject({
      tenant_id: TENANT,
      organization_id: ORG,
      deleted_at: null,
    });
    await service.record(as('u-driver'), {
      id: uid(42),
      trip_id: TRIP,
      kind: 'delay',
      captured_at: at,
    });
    await service.escalate(as('u-officer'), uid(41), {
      intent_id: uid(80),
      authority_class: 'school_leadership',
      reason: 'r',
    });
    await expect(
      service.escalate(as('u-officer'), uid(42), {
        intent_id: uid(80),
        authority_class: 'school_leadership',
        reason: 'r',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  // ---- converge: a lost race never dereferences a winner that is not there --
  const unique = () =>
    new Prisma.PrismaClientKnownRequestError('unique', {
      code: 'P2002',
      clientVersion: 'test',
    });
  const stored = (n: number, extra: Row = {}) => ({
    id: uid(n),
    tenant_id: TENANT,
    organization_id: ORG,
    trip_id: TRIP,
    kind: 'delay',
    location_present: false,
    stop_label: null,
    escalation_state: 'none',
    recorded_by: 'u-driver',
    captured_at: new Date(at),
    ...extra,
  });

  it('settles a concurrent escalation under ANOTHER intent id on the escalation that won (one per incident)', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.incidents.push(stored(33));
    db.transport_incident_escalations.create.mockImplementationOnce(
      async () => {
        db.escalations.push({
          id: 'esc-first',
          tenant_id: TENANT,
          organization_id: ORG,
          incident_id: uid(33),
          authority_class: 'emergency_services',
          escalated_at: new Date(),
          intent_id: uid(90),
        });
        throw unique();
      },
    );
    const result = await service.escalate(as('u-officer'), uid(33), {
      intent_id: uid(91),
      authority_class: 'school_leadership',
      reason: 'second thoughts',
    });
    expect(result).toMatchObject({
      duplicate: true,
      outboundContact: 'never',
      escalation: { id: 'esc-first', authorityClass: 'emergency_services' },
    });
    // The winner is found by the incident OR the intent, both tenant-scoped.
    expect(
      db.transport_incident_escalations.findFirst.mock.calls.map(
        (call: any) => call[0].where,
      ),
    ).toEqual(
      expect.arrayContaining([
        { tenant_id: TENANT, organization_id: ORG, intent_id: uid(91) },
        { tenant_id: TENANT, organization_id: ORG, incident_id: uid(33) },
      ]),
    );
  });

  it('answers an escalation that lost to an id held by another school as not found, never a TypeError', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.incidents.push(stored(34));
    db.transport_incident_escalations.create.mockRejectedValueOnce(unique());
    const refused: any = await service
      .escalate(as('u-officer'), uid(34), {
        intent_id: uid(92),
        authority_class: 'school_leadership',
        reason: 'r',
      })
      .catch((e) => e);
    expect(refused).toBeInstanceOf(NotFoundException);
  });

  it('answers a report whose id was taken by a row outside this school as not found, never a TypeError', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.transport_incidents.create.mockRejectedValueOnce(unique());
    const refused: any = await service
      .record(as('u-driver'), {
        id: uid(35),
        trip_id: TRIP,
        kind: 'delay',
        captured_at: at,
      })
      .catch((e) => e);
    expect(refused).toBeInstanceOf(NotFoundException);
    expect(refused.getResponse()).toMatchObject({ message: 'Not found' });
  });

  it("a lost race for a report id that another trip already used is an intent conflict, not that trip's report", async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.transport_incidents.create.mockImplementationOnce(async () => {
      db.incidents.push(stored(36, { trip_id: uid(999) }));
      throw unique();
    });
    const refused: any = await service
      .record(as('u-driver'), {
        id: uid(36),
        trip_id: TRIP,
        kind: 'delay',
        captured_at: at,
      })
      .catch((e) => e);
    expect(refused).toBeInstanceOf(ConflictException);
    expect(JSON.stringify(refused.getResponse())).not.toContain(uid(999));
  });

  it('replays an escalation only when the payload is the same: a changed authority class or reason is an intent conflict', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    db.incidents.push(stored(36));
    const escalate = (extra: Row = {}) =>
      service.escalate(as('u-officer'), uid(36), {
        intent_id: uid(93),
        authority_class: 'school_leadership',
        reason: 'Bus stuck at the gate',
        ...extra,
      });
    const first = await escalate();
    expect(first).toMatchObject({ duplicate: false });
    expect(db.escalations).toHaveLength(1);

    for (const changed of [
      { authority_class: 'emergency_services' },
      { reason: 'A different account of the event' },
    ]) {
      const refused: any = await escalate(changed).catch((e) => e);
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.getResponse()).toMatchObject({
        code: 'TRANSPORT.INTENT.CONFLICT',
      });
    }
    expect(db.transport_incident_escalations.create).toHaveBeenCalledTimes(1);
    expect(await escalate()).toMatchObject({
      duplicate: true,
      escalation: { id: first.escalation.id },
    });

    // The same holds when the replay lost a race to the stored act.
    db.escalations.splice(0, db.escalations.length);
    db.incidents[0].escalation_state = 'none';
    db.transport_incident_escalations.create.mockImplementationOnce(
      async () => {
        db.escalations.push({
          id: 'esc-twin',
          tenant_id: TENANT,
          organization_id: ORG,
          incident_id: uid(36),
          authority_class: 'emergency_services',
          reason: 'Bus stuck at the gate',
          escalated_at: new Date(),
          intent_id: uid(93),
        });
        throw unique();
      },
    );
    const raced: any = await escalate().catch((e) => e);
    expect(raced).toBeInstanceOf(ConflictException);
    expect(raced.getResponse()).toMatchObject({
      code: 'TRANSPORT.INTENT.CONFLICT',
    });
  });
});

describe('TransportIncidentsService replay payload', () => {
  it('answers a replayed incident id with a different payload as 409, and never writes', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    const report = (extra: Row = {}) =>
      service.record(as('u-driver'), {
        id: uid(80),
        trip_id: TRIP,
        kind: 'breakdown',
        summary: 'Engine stopped near the main gate',
        captured_at: at,
        location_present: true,
        stop_label: 'Main gate',
        ...extra,
      });
    expect(await report()).toMatchObject({ duplicate: false });
    expect(db.transport_incidents.create).toHaveBeenCalledTimes(1);

    for (const changed of [
      { kind: 'delay' },
      { summary: 'A different account of the event' },
      { stop_label: 'Back gate' },
      { location_present: false },
      { captured_at: '2026-10-12T11:00:00.000Z' },
    ]) {
      const refused: any = await report(changed).catch((e) => e);
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.getResponse()).toMatchObject({
        code: 'TRANSPORT.INTENT.CONFLICT',
      });
    }
    expect(db.transport_incidents.create).toHaveBeenCalledTimes(1);
    expect(await report()).toMatchObject({ duplicate: true });
  });
});

describe('BPA-TRANSPORT incident escalation school scope', () => {
  const escalation = (n: number) => ({
    intent_id: uid(n),
    authority_class: 'school_leadership',
    reason: 'x',
  });

  it('an officer of another school gets the same 404 as for an absent incident', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    await service.record(as('u-driver'), {
      id: uid(1),
      trip_id: TRIP,
      kind: 'delay',
      captured_at: at,
    });
    const other: any = await service
      .escalate(as('u-officer-other'), uid(1), escalation(70))
      .catch((e) => e);
    const absent: any = await service
      .escalate(as('u-officer-other'), uid(404), escalation(71))
      .catch((e) => e);
    expect(other).toBeInstanceOf(NotFoundException);
    expect(other.message).toBe('Incident not found');
    expect(other.getResponse()).toEqual(absent.getResponse());
    expect(db.escalations).toHaveLength(0);
  });

  it('an incident filed under another school than its trip is not found', async () => {
    const db = makeDb();
    const service = serviceFor(db);
    await service.record(as('u-driver'), {
      id: uid(1),
      trip_id: TRIP,
      kind: 'delay',
      captured_at: at,
    });
    db.incidents[0].organization_id = 'org-other';
    await expect(
      service.escalate(as('u-officer-2'), uid(1), escalation(72)),
    ).rejects.toThrow('Incident not found');
    expect(db.escalations).toHaveLength(0);
  });
});
