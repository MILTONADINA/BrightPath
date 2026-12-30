import type { PrismaService } from '../prisma/prisma.service';
import { FacilityWorkOrdersService } from './facility-work-orders.service';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import {
  actorOf,
  SCHOOL_A,
  SCHOOL_B,
  SecurityOpsFakeDb,
  seedProfile,
  TENANT,
} from './security-ops-fake-db.spec-helper';

const COORDINATOR = '33333333-3333-4333-8333-333333333333';
const TECHNICIAN = '66666666-6666-4666-8666-666666666666';
const OFFICER = '88888888-8888-4888-8888-888888888888';
const ORDER = '77777777-7777-4777-8777-777777777777';
const INCIDENT = '99999999-9999-4999-8999-999999999999';
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const now = new Date('2026-05-01T09:00:00Z');

function setup() {
  const db = new SecurityOpsFakeDb();
  for (const p of [COORDINATOR, TECHNICIAN, OFFICER]) seedProfile(db, p);
  db.seed('facility_work_order_types', {
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    type_code: 'lock_repair',
    version: 1,
    required_evidence_kinds: ['completion_note'],
  });
  db.seed('security_retention_policies', {
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    record_kind: 'incident_evidence',
    retention_class: 'incident_lb08',
    period_days: 365,
    version: 1,
  });
  const prisma = db as unknown as PrismaService;
  return {
    db,
    orders: new FacilityWorkOrdersService(prisma),
    incidents: new SecurityIncidentEvidenceService(prisma),
  };
}

const createDto = {
  id: ORDER,
  type_code: 'lock_repair',
  title: 'Fix lock',
  location_label: 'Block C',
  linked_security_incident_id: INCIDENT,
};

describe('FacilityWorkOrdersService (FR-001, FR-002, FR-003, US-33.4)', () => {
  it('BPA-SECURITY-OPERATIONS D3 BP-FACILITY-WORK-ORDER-AC-001: security report cannot authorize maintenance access; closure needs evidence', async () => {
    const { db, orders, incidents } = setup();
    await incidents.record(
      actorOf(OFFICER),
      {
        id: INCIDENT,
        incident_type: 'damage',
        severity: 'low',
        title: 'Broken lock',
        description: 'Lock broken in Block C',
        location: 'Block C',
      },
      now,
    );
    expect(db.rows('facility_work_orders')).toHaveLength(0);
    expect(db.writtenTables()).not.toContain('facility_work_order_events');

    await orders.create(actorOf(COORDINATOR), createDto, now);
    await orders.assign(
      actorOf(COORDINATOR),
      ORDER,
      { intent_id: uuid(1), assignee_id: TECHNICIAN },
      now,
    );
    await expect(
      orders.complete(
        actorOf(TECHNICIAN),
        ORDER,
        { intent_id: uuid(2), evidence: [] },
        now,
      ),
    ).rejects.toMatchObject({
      code: 'FACILITY.WORK_ORDER.EVIDENCE_REQUIRED',
      details: { missing: ['completion_note'] },
    });
    const closed = await orders.complete(
      actorOf(TECHNICIAN),
      ORDER,
      {
        intent_id: uuid(3),
        evidence: [{ kind: 'completion_note', reference: 'note-1' }],
      },
      now,
    );
    expect(closed).toMatchObject({
      status: 'completed',
      site_safety: 'not_decided',
    });
  });

  it('FR-003: replays create and close by intent to the one prior outcome', async () => {
    const { db, orders } = setup();
    const a = await orders.create(actorOf(COORDINATOR), createDto, now);
    const b = await orders.create(actorOf(COORDINATOR), createDto, now);
    expect(b).toEqual(a);
    await expect(
      orders.create(
        actorOf(COORDINATOR),
        { ...createDto, title: 'Other' },
        now,
      ),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    await orders.assign(
      actorOf(COORDINATOR),
      ORDER,
      { intent_id: uuid(1), assignee_id: TECHNICIAN },
      now,
    );
    const close = {
      intent_id: uuid(2),
      evidence: [{ kind: 'completion_note', reference: 'n' }],
    };
    await orders.complete(actorOf(TECHNICIAN), ORDER, close, now);
    await expect(
      orders.complete(actorOf(TECHNICIAN), ORDER, close, now),
    ).resolves.toMatchObject({ status: 'completed' });
    expect(
      db
        .rows('facility_work_order_events')
        .filter((e) => e.event_type === 'completed'),
    ).toHaveLength(1);
  });

  it('FR-003: keeps every read and assignment inside the leaf school', async () => {
    const { orders } = setup();
    await orders.create(actorOf(COORDINATOR), createDto, now);
    await expect(
      orders.get(actorOf(COORDINATOR, SCHOOL_B), ORDER),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
    expect(
      (await orders.list(actorOf(COORDINATOR, SCHOOL_B), {})).data,
    ).toEqual([]);
    await expect(
      orders.assign(
        actorOf(COORDINATOR),
        ORDER,
        { intent_id: uuid(9), assignee_id: uuid(404) },
        now,
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
  });

  it('FR-002: refuses an order of an unconfigured type', async () => {
    const { orders } = setup();
    await expect(
      orders.create(
        actorOf(COORDINATOR),
        { ...createDto, type_code: 'unknown' },
        now,
      ),
    ).rejects.toMatchObject({ code: 'FACILITY.WORK_ORDER.TYPE_UNCONFIGURED' });
  });
});
