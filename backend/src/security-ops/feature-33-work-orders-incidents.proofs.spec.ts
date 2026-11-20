import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import { FacilityWorkOrdersService } from './facility-work-orders.service';
import { FacilityWorkOrdersController } from './facility-work-orders.controller';
import { SecurityIncidentEvidenceService } from './security-incident-evidence.service';
import { SecurityIncidentActorsService } from './security-incident-actors.service';
import {
  SecurityOperationsCapabilityGuard,
  SECURITY_CAPABILITY_KEY,
} from './security-operations-capability.guard';
import { SECURITY_CAPABILITY_RECORD } from '../common/capabilities/security-operations.capabilities';
import {
  actorOf,
  OTHER_TENANT,
  SCHOOL_A,
  SCHOOL_B,
  SecurityOpsFakeDb,
  seedProfile,
  TENANT,
} from './security-ops-fake-db.spec-helper';

const COORD = '33333333-3333-4333-8333-333333333333';
const TECH = '66666666-6666-4666-8666-666666666666';
const OFFICER = '88888888-8888-4888-8888-888888888888';
const REVIEWER = '99999999-9999-4999-8999-999999999999';
const ORDER = '77777777-7777-4777-8777-777777777777';
const INC = '55555555-5555-4555-8555-555555555555';
const INC_2 = '56565656-5656-4656-8656-565656565656';
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const t0 = new Date('2026-05-01T09:00:00Z');

function setup(periodDays = 365) {
  const db = new SecurityOpsFakeDb();
  for (const p of [COORD, TECH, OFFICER, REVIEWER]) seedProfile(db, p);
  db.seed('facility_work_order_types', {
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    type_code: 'lock_repair',
    version: 1,
    required_evidence_kinds: ['completion_note', 'photo'],
  });
  db.seed('security_retention_policies', {
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    record_kind: 'incident_evidence',
    retention_class: 'incident_lb08',
    period_days: periodDays,
    version: 1,
  });
  const prisma = db as unknown as PrismaService;
  return {
    db,
    orders: new FacilityWorkOrdersService(prisma),
    incidents: new SecurityIncidentEvidenceService(prisma),
    actors: new SecurityIncidentActorsService(prisma),
  };
}

const orderDto = {
  id: ORDER,
  type_code: 'lock_repair',
  title: 'Fix lock',
  location_label: 'Block C',
  linked_security_incident_id: INC,
};
const report = (id = INC, extra: object = {}) => ({
  id,
  incident_type: 'damage',
  severity: 'low',
  title: 'Broken lock',
  description: 'Lock broken in Block C',
  location: 'Block C',
  ...extra,
});

describe('feature 33 work orders (BP-FACILITY-WORK-ORDER-001)', () => {
  it('BP-FACILITY-WORK-ORDER-001 FR-001: the order has its own actor set and a linked security report adds none', async () => {
    const { db, orders, incidents } = setup();
    await incidents.record(actorOf(OFFICER), report(), t0);
    const incidentRowsBefore = JSON.stringify(db.rows('security_incidents'));
    const actorRowsBefore = JSON.stringify(db.rows('security_incident_actors'));

    const created = await orders.create(actorOf(COORD), orderDto, t0);
    // The creator is the facilities coordinator, not the reporting officer;
    // no assignee or approver exists because of the link alone.
    expect(created).toMatchObject({
      created_by: COORD,
      linked_security_incident_id: INC,
    });
    expect(
      [created.assignee_id, created.approver_id, created.completed_by].map(
        (v) => v ?? null,
      ),
    ).toEqual([null, null, null]);
    expect(created.created_by).not.toBe(OFFICER);
    // Linking changed nothing on the security side.
    expect(JSON.stringify(db.rows('security_incidents'))).toBe(
      incidentRowsBefore,
    );
    expect(JSON.stringify(db.rows('security_incident_actors'))).toBe(
      actorRowsBefore,
    );
    // The reporter gains no work-order read through the report.
    const list = await orders.list(actorOf(OFFICER), {});
    expect(list.data.map((o) => o.assignee_id ?? null)).toEqual([null]);

    // Assignment is a separate act that fills the assignee slot only.
    const assigned = await orders.assign(
      actorOf(COORD),
      ORDER,
      { intent_id: uuid(1), assignee_id: TECH },
      t0,
    );
    expect(assigned).toMatchObject({ assignee_id: TECH, created_by: COORD });
    expect(
      [assigned.approver_id, assigned.completed_by].map((v) => v ?? null),
    ).toEqual([null, null]);
    const completed = await orders.complete(
      actorOf(TECH),
      ORDER,
      {
        intent_id: uuid(2),
        evidence: [
          { kind: 'completion_note', reference: 'n1' },
          { kind: 'photo', reference: 'p1' },
        ],
      },
      t0,
    );
    expect(completed).toMatchObject({
      completed_by: TECH,
      created_by: COORD,
      assignee_id: TECH,
    });
  });

  it('BP-FACILITY-WORK-ORDER-001 FR-001: no security capability opens a work-order route and no work-order capability opens a security one', async () => {
    const proto = FacilityWorkOrdersController.prototype as unknown as Record<
      string,
      object
    >;
    const handlers = Object.getOwnPropertyNames(proto).filter(
      (n) => n !== 'constructor',
    );
    expect(handlers.sort()).toEqual([
      'assign',
      'complete',
      'create',
      'get',
      'list',
    ]);
    for (const name of handlers) {
      const required = Reflect.getMetadata(
        SECURITY_CAPABILITY_KEY,
        proto[name],
      ) as string[];
      expect(required.length).toBeGreaterThan(0);
      for (const c of required)
        expect(
          SECURITY_CAPABILITY_RECORD[
            c as keyof typeof SECURITY_CAPABILITY_RECORD
          ],
        ).toBe('work_order');
    }
    const ctx = (handler: object) =>
      ({
        getHandler: () => handler,
        getClass: () => FacilityWorkOrdersController,
        switchToHttp: () => ({
          getRequest: () => ({ user: { sub: OFFICER, tenant_id: TENANT } }),
        }),
      }) as unknown as ExecutionContext;
    // A principal with every security capability (incident review + record,
    // visitor, round) is still denied every work-order route.
    const securityHolder = new SecurityOperationsCapabilityGuard(
      new Reflector(),
      {
        grantedCapabilities: async () => [
          'security.incident.review',
          'security.incident.record',
          'security.visitor.record',
          'security.round.record',
        ],
      },
    );
    for (const name of handlers) {
      await expect(
        securityHolder.canActivate(ctx(proto[name])),
      ).rejects.toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });
    }
    // The manage capability creates and assigns but cannot complete.
    const manager = new SecurityOperationsCapabilityGuard(new Reflector(), {
      grantedCapabilities: async () => ['facility.workorder.manage'],
    });
    await expect(manager.canActivate(ctx(proto.create))).resolves.toBe(true);
    await expect(
      manager.canActivate(ctx(proto.complete)),
    ).rejects.toMatchObject({ code: 'SECURITY.CAPABILITY.REQUIRED' });
  });

  it('BP-FACILITY-WORK-ORDER-001 FR-002: closure needs every configured evidence kind and never sets site safe', async () => {
    const { db, orders } = setup();
    await orders.create(actorOf(COORD), orderDto, t0);
    await orders.assign(
      actorOf(COORD),
      ORDER,
      { intent_id: uuid(1), assignee_id: TECH },
      t0,
    );
    const refused = (
      evidence: { kind: string; reference: string }[],
      n: number,
    ) =>
      orders.complete(
        actorOf(TECH),
        ORDER,
        { intent_id: uuid(n), evidence },
        t0,
      );
    await expect(
      refused([{ kind: 'completion_note', reference: 'n' }], 10),
    ).rejects.toMatchObject({
      code: 'FACILITY.WORK_ORDER.EVIDENCE_REQUIRED',
      details: { missing: ['photo'] },
    });
    await expect(
      refused(
        [
          { kind: 'completion_note', reference: 'n' },
          { kind: 'photo', reference: '   ' },
        ],
        11,
      ),
    ).rejects.toMatchObject({ details: { missing: ['photo'] } });
    await expect(
      refused([{ kind: 'other_kind', reference: 'x' }], 12),
    ).rejects.toMatchObject({
      details: { missing: ['completion_note', 'photo'] },
    });
    // Refusals leave the order assigned and append no completion event.
    expect(db.rows('facility_work_orders')[0].status).toBe('assigned');
    expect(db.rows('facility_work_orders')[0].completed_by ?? null).toBeNull();
    expect(
      db.rows('facility_work_order_events').map((e) => e.event_type),
    ).toEqual(['created', 'assigned']);

    const closed = await refused(
      [
        { kind: 'completion_note', reference: 'n' },
        { kind: 'photo', reference: 'p' },
      ],
      13,
    );
    expect(closed).toMatchObject({
      status: 'completed',
      site_safety: 'not_decided',
    });
    expect(db.rows('facility_work_order_safety_decisions')).toHaveLength(0);

    // Only a separately recorded decision changes the safety display.
    db.seed('facility_work_order_safety_decisions', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      work_order_id: ORDER,
      decision: 'not_safe',
      recorded_at: t0,
    });
    expect((await orders.get(actorOf(COORD), ORDER)).site_safety).toBe(
      'decided_not_safe',
    );
    db.seed('facility_work_order_safety_decisions', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      work_order_id: ORDER,
      decision: 'site_safe',
      recorded_at: new Date('2026-05-02T09:00:00Z'),
    });
    expect((await orders.get(actorOf(COORD), ORDER)).site_safety).toBe(
      'decided_safe',
    );
  });

  it('BP-FACILITY-WORK-ORDER-001 FR-003: scope is server-derived, other tenant or school sees nothing and every query predicates it', async () => {
    const { db, orders } = setup();
    // The DTO carries no scope; the stored row takes the caller's.
    await orders.create(actorOf(COORD), orderDto, t0);
    expect(db.rows('facility_work_orders')[0]).toMatchObject({
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      created_by: COORD,
    });
    await orders.assign(
      actorOf(COORD),
      ORDER,
      { intent_id: uuid(1), assignee_id: TECH },
      t0,
    );

    const foreignTenant = actorOf(COORD, SCHOOL_A, OTHER_TENANT);
    const foreignSchool = actorOf(COORD, SCHOOL_B);
    for (const stranger of [foreignTenant, foreignSchool]) {
      await expect(orders.get(stranger, ORDER)).rejects.toMatchObject({
        code: 'SECURITY.RECORD.NOT_FOUND',
      });
      await expect(
        orders.complete(
          stranger,
          ORDER,
          {
            intent_id: uuid(2),
            evidence: [
              { kind: 'completion_note', reference: 'n' },
              { kind: 'photo', reference: 'p' },
            ],
          },
          t0,
        ),
      ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
      expect((await orders.list(stranger, {})).data).toEqual([]);
    }
    expect(db.rows('facility_work_orders')[0].status).toBe('assigned');
    const orderCalls = db.calls.filter(
      (c) => c.table === 'facility_work_orders',
    );
    expect(orderCalls.length).toBeGreaterThan(5);
    for (const call of orderCalls.filter((c) => c.op !== 'create')) {
      const where = call.args.where as Record<string, unknown>;
      expect(where.tenant_id).toBeDefined();
      expect(where.organization_id).toBeDefined();
    }
  });

  it('BP-FACILITY-WORK-ORDER-001 FR-003: a replayed close returns the one prior outcome and a changed payload under the same intent is refused', async () => {
    const { db, orders } = setup();
    await orders.create(actorOf(COORD), orderDto, t0);
    await orders.assign(
      actorOf(COORD),
      ORDER,
      { intent_id: uuid(1), assignee_id: TECH },
      t0,
    );
    const evidence = [
      { kind: 'completion_note', reference: 'n' },
      { kind: 'photo', reference: 'p' },
    ];
    const first = await orders.complete(
      actorOf(TECH),
      ORDER,
      { intent_id: uuid(2), evidence },
      t0,
    );
    const replay = await orders.complete(
      actorOf(TECH),
      ORDER,
      { intent_id: uuid(2), evidence },
      new Date('2026-05-09T09:00:00Z'),
    );
    expect(replay).toEqual(first);
    expect(
      db
        .rows('audit_logs')
        .filter((a) => a.action === 'facility.workorder.completed'),
    ).toHaveLength(1);
    await expect(
      orders.complete(
        actorOf(TECH),
        ORDER,
        {
          intent_id: uuid(2),
          evidence: [
            { kind: 'completion_note', reference: 'different' },
            { kind: 'photo', reference: 'p' },
          ],
        },
        t0,
      ),
    ).rejects.toMatchObject({
      code: 'IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST',
    });
    // Replaying an assign does not append a second event either.
    await orders.assign(
      actorOf(COORD),
      ORDER,
      { intent_id: uuid(1), assignee_id: TECH },
      t0,
    );
    expect(
      db.rows('facility_work_order_events').map((e) => e.event_type),
    ).toEqual(['created', 'assigned', 'completed']);
  });
});

describe('feature 33 incidents (BP-SECURITY-INCIDENT-001)', () => {
  it('BP-SECURITY-INCIDENT-001 FR-004: a weapon category with prior history yields no risk, label or outbound report', async () => {
    const { db, incidents } = setup();
    const fetchSpy = jest
      .spyOn(globalThis, 'fetch' as never)
      .mockImplementation((() => {
        throw new Error('outbound call from security-ops');
      }) as never);
    try {
      const prior = await incidents.record(
        actorOf(OFFICER),
        report(INC, { incident_type: 'fight', severity: 'high' }),
        t0,
      );
      const latest = await incidents.record(
        actorOf(OFFICER),
        report(INC_2, { incident_type: 'weapon', severity: 'critical' }),
        t0,
      );
      for (const summary of [prior, latest]) {
        expect(Object.keys(summary).sort()).toEqual([
          'external_reports',
          'id',
          'incident_type',
          'legal_hold',
          'location',
          'occurred_at',
          'retention_class',
          'severity',
          'status',
          'title',
        ]);
        expect(summary.external_reports).toEqual([]);
        expect(summary.status).toBe('open');
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
    // The second incident stores no field derived from the first, and the
    // only tables written are the incident records and the audit row.
    for (const row of db.rows('security_incidents')) {
      expect(
        Object.keys(row).filter((k) =>
          /risk|danger|score|label|threat|watch|flag/.test(k),
        ),
      ).toEqual([]);
    }
    expect(db.writtenTables().sort()).toEqual([
      'audit_logs',
      'security_incident_actors',
      'security_incident_evidence_versions',
      'security_incidents',
    ]);
    // Each forbidden inference key is refused, none is stored.
    for (const key of [
      'dangerousness',
      'risk_level',
      'person_label',
      'auto_report',
      'police_notified',
    ]) {
      await expect(
        incidents.record(
          actorOf(OFFICER),
          report(uuid(77), { [key]: true }),
          t0,
        ),
      ).rejects.toMatchObject({
        code: 'SECURITY.INCIDENT.INFERENCE_FORBIDDEN',
        details: { fields: [key] },
      });
    }
    expect(db.rows('security_incidents')).toHaveLength(2);
  });

  it('BP-SECURITY-INCIDENT-001 FR-005: only current actors (reporter, handler, reviewer) read, a role or review capability does not', async () => {
    const { db, incidents, actors } = setup();
    await incidents.record(actorOf(OFFICER), report(), t0);
    // Reporter is the first actor.
    await expect(
      incidents.readEvidence(actorOf(OFFICER), INC, t0),
    ).resolves.toMatchObject({ reader_role: 'reporter' });
    // A reviewer who is not yet an actor holds review authority but reads nothing.
    await expect(
      incidents.readEvidence(actorOf(REVIEWER), INC, t0),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
    await actors.change(
      actorOf(REVIEWER),
      INC,
      {
        intent_id: uuid(1),
        principal_id: REVIEWER,
        role: 'reviewer',
        action: 'add',
      },
      t0,
    );
    await expect(
      incidents.readEvidence(actorOf(REVIEWER), INC, t0),
    ).resolves.toMatchObject({ reader_role: 'reviewer' });
    // The denial of a non-actor was audited without a payload.
    const denied = db
      .rows('audit_logs')
      .filter((a) => a.action === 'security.incident.evidence_read_denied');
    expect(denied).toHaveLength(1);
    expect(JSON.stringify(denied[0])).not.toContain('Lock broken in Block C');
    // Ending the reviewer closes access on the very next read; no cache.
    await actors.change(
      actorOf(REVIEWER),
      INC,
      {
        intent_id: uuid(3),
        principal_id: REVIEWER,
        role: 'reviewer',
        action: 'end',
      },
      new Date('2026-05-01T10:00:00Z'),
    );
    await expect(
      incidents.readEvidence(
        actorOf(REVIEWER),
        INC,
        new Date('2026-05-01T10:30:00Z'),
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
    // Another school never reaches the record.
    await expect(
      incidents.readEvidence(actorOf(OFFICER, SCHOOL_B), INC, t0),
    ).rejects.toMatchObject({ code: 'SECURITY.RECORD.NOT_FOUND' });
  });

  it('BP-SECURITY-INCIDENT-001 FR-006: retention class comes from the policy, expiry is server-enforced, a hold extends it, corrections append', async () => {
    const { db, incidents } = setup(30);
    expect(
      await incidents.record(actorOf(OFFICER), report(), t0),
    ).toMatchObject({ retention_class: 'incident_lb08', legal_hold: false });
    const original = {
      ...(db.rows('security_incident_evidence_versions')[0] as object),
    };
    await incidents.appendEvidence(
      actorOf(OFFICER),
      INC,
      { intent_id: uuid(1), description: 'Corrected', reason: 'fix' },
      t0,
    );
    // The original version row is untouched and a second one exists.
    const versions = db.rows('security_incident_evidence_versions');
    expect(versions).toHaveLength(2);
    expect(versions[0]).toEqual(original);
    expect(versions.map((v) => v.version)).toEqual([1, 2]);

    await expect(
      incidents.readEvidence(
        actorOf(OFFICER),
        INC,
        new Date('2026-05-20T09:00:00Z'),
      ),
    ).resolves.toMatchObject({ reader_role: 'reporter' });
    const afterExpiry = new Date('2026-06-15T09:00:00Z');
    await expect(
      incidents.readEvidence(actorOf(OFFICER), INC, afterExpiry),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
    await expect(
      incidents.appendEvidence(
        actorOf(OFFICER),
        INC,
        { intent_id: uuid(2), description: 'Late', reason: 'x' },
        afterExpiry,
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
    expect(db.rows('security_incident_evidence_versions')).toHaveLength(2);
    db.rows('security_incidents')[0].legal_hold = true;
    await expect(
      incidents.readEvidence(actorOf(OFFICER), INC, afterExpiry),
    ).resolves.toMatchObject({ reader_role: 'reporter' });
  });
});
