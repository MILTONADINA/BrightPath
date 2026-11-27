import { Reflector } from '@nestjs/core';
import type { ExecutionContext } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import {
  actorOf,
  SCHOOL_A,
  SecurityOpsFakeDb,
  seedProfile,
  TENANT,
} from '../security-ops/security-ops-fake-db.spec-helper';
import { SecurityVisitorEntriesService } from '../security-ops/security-visitor-entries.service';
import { SecurityRoundObservationsService } from '../security-ops/security-round-observations.service';
import { SecurityIncidentEvidenceService } from '../security-ops/security-incident-evidence.service';
import { SecurityIncidentActorsService } from '../security-ops/security-incident-actors.service';
import { FacilityWorkOrdersService } from '../security-ops/facility-work-orders.service';
import {
  SECURITY_CAPABILITY_KEY,
  SecurityOperationsCapabilityGuard,
} from '../security-ops/security-operations-capability.guard';
import { SecurityOperationsController } from '../security-ops/security-operations.controller';
import { SecurityIncidentRecordsController } from '../security-ops/security-incident-records.controller';
import {
  containsCompletionClaim,
  securityOutagePresentation,
} from './graph-security-operations-policy-helper';

/**
 * BPA-SECURITY-OPERATIONS D5 - adverse acceptance across the feature's
 * services (US-33.1..US-33.5), with an outbound-call tripwire (SC-004).
 */
const GUARD = '11111111-0000-4000-8000-000000000001';
const HANDLER = '11111111-0000-4000-8000-000000000002';
const FORMER = '11111111-0000-4000-8000-000000000003';
const REVIEWER = '11111111-0000-4000-8000-000000000004';
const COORD = '11111111-0000-4000-8000-000000000005';
const ROUND = '22222222-0000-4000-8000-000000000001';
const INCIDENT = '22222222-0000-4000-8000-000000000002';
const ORDER = '22222222-0000-4000-8000-000000000003';
const uuid = (n: number) =>
  `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const t0 = new Date('2026-05-01T21:00:00Z');
const t1 = new Date('2026-05-02T08:00:00Z');

function world() {
  const db = new SecurityOpsFakeDb();
  for (const p of [GUARD, HANDLER, FORMER, REVIEWER, COORD]) seedProfile(db, p);
  const scope = { tenant_id: TENANT, organization_id: SCHOOL_A };
  db.seed('security_entry_procedures', {
    ...scope,
    version: 1,
    required_fields: [],
    retention_class: 'visitor_entry_lb08',
    day_boundary_minutes: 0,
  });
  db.seed('security_retention_policies', {
    ...scope,
    record_kind: 'incident_evidence',
    retention_class: 'incident_lb08',
    period_days: 365,
    version: 1,
  });
  db.seed('facility_work_order_types', {
    ...scope,
    type_code: 'lock_repair',
    version: 1,
    required_evidence_kinds: ['completion_note'],
  });
  db.seed('security_round_assignments', {
    ...scope,
    round_id: ROUND,
    officer_id: GUARD,
    window_start: new Date('2026-05-01T20:00:00Z'),
    window_end: new Date('2026-05-01T22:00:00Z'),
    required_checkpoints: ['Gate A', 'Gate B', 'Gate C'],
    completion_rule: {
      requireLocationFix: true,
      requireCaptureInWindow: true,
      allowLate: false,
    },
  });
  const prisma = db as unknown as PrismaService;
  return {
    db,
    visitors: new SecurityVisitorEntriesService(prisma),
    rounds: new SecurityRoundObservationsService(prisma),
    incidents: new SecurityIncidentEvidenceService(prisma),
    actors: new SecurityIncidentActorsService(prisma),
    orders: new FacilityWorkOrdersService(prisma),
  };
}

const incident = {
  id: INCIDENT,
  incident_type: 'weapon',
  severity: 'high',
  title: 'Report',
  description: 'Alleged item',
  location: 'Block C',
};

let fetchSpy: jest.SpyInstance;
beforeEach(() => {
  fetchSpy = jest
    .spyOn(globalThis, 'fetch' as never)
    .mockImplementation((() => {
      throw new Error('outbound call from security operations');
    }) as never);
});
afterEach(() => {
  expect(fetchSpy).not.toHaveBeenCalled();
  fetchSpy.mockRestore();
});

describe('BPA-SECURITY-OPERATIONS D5 acceptance', () => {
  it('BPA-SECURITY-OPERATIONS D5 BP-FACILITY-WORK-ORDER-AC-001: security report cannot authorize maintenance access; closure needs evidence', async () => {
    const w = world();
    await w.incidents.record(actorOf(GUARD), incident, t0);
    expect(w.db.rows('facility_work_orders')).toHaveLength(0);
    await w.orders.create(
      actorOf(COORD),
      {
        id: ORDER,
        type_code: 'lock_repair',
        title: 'Fix',
        location_label: 'Block C',
        linked_security_incident_id: INCIDENT,
      },
      t0,
    );
    await w.orders.assign(
      actorOf(COORD),
      ORDER,
      { intent_id: uuid(1), assignee_id: HANDLER },
      t0,
    );
    await expect(
      w.orders.complete(
        actorOf(HANDLER),
        ORDER,
        { intent_id: uuid(2), evidence: [] },
        t0,
      ),
    ).rejects.toMatchObject({ code: 'FACILITY.WORK_ORDER.EVIDENCE_REQUIRED' });
    const done = await w.orders.complete(
      actorOf(HANDLER),
      ORDER,
      {
        intent_id: uuid(3),
        evidence: [{ kind: 'completion_note', reference: 'n-1' }],
      },
      t0,
    );
    expect(done.site_safety).toBe('not_decided');
  });

  it('BPA-SECURITY-OPERATIONS D5 BP-SECURITY-INCIDENT-AC-001: category or history cannot infer dangerousness; evidence follows current actors', async () => {
    const w = world();
    await w.incidents.record(actorOf(GUARD), { ...incident, id: uuid(50) }, t0);
    const summary = await w.incidents.record(actorOf(GUARD), incident, t0);
    expect(Object.keys(summary)).not.toEqual(
      expect.arrayContaining(['risk_score']),
    );
    await w.actors.change(
      actorOf(REVIEWER),
      INCIDENT,
      {
        intent_id: uuid(1),
        principal_id: FORMER,
        role: 'handler',
        action: 'add',
      },
      t0,
    );
    await w.actors.change(
      actorOf(REVIEWER),
      INCIDENT,
      {
        intent_id: uuid(2),
        principal_id: FORMER,
        role: 'handler',
        action: 'end',
      },
      t0,
    );
    await w.actors.change(
      actorOf(REVIEWER),
      INCIDENT,
      {
        intent_id: uuid(3),
        principal_id: HANDLER,
        role: 'handler',
        action: 'add',
      },
      t0,
    );
    await expect(
      w.incidents.readEvidence(actorOf(HANDLER), INCIDENT, t1),
    ).resolves.toMatchObject({ reader_role: 'handler' });
    await expect(
      w.incidents.readEvidence(actorOf(FORMER), INCIDENT, t1),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
    await expect(
      w.incidents.readEvidence(
        actorOf(HANDLER),
        INCIDENT,
        new Date('2027-06-01T00:00:00Z'),
      ),
    ).rejects.toMatchObject({ code: 'SECURITY.INCIDENT.ACCESS_ENDED' });
  });

  it('BPA-SECURITY-OPERATIONS D5 BP-SECURITY-OPERATION-PRIVACY-AC-001: round capability reads no visitor or incident data; outage shows manual procedure', async () => {
    const w = world();
    const recorded = await w.rounds.record(
      actorOf(GUARD),
      ROUND,
      {
        id: uuid(1),
        checkpoint: 'Gate A',
        captured_at: t0.toISOString(),
        location_present: true,
      },
      t0,
    );
    expect(recorded.outcome).toBe('recorded');
    const guard = new SecurityOperationsCapabilityGuard(new Reflector(), {
      grantedCapabilities: async () => ['security.round.record'],
    });
    for (const controller of [
      SecurityOperationsController,
      SecurityIncidentRecordsController,
    ]) {
      for (const name of Object.getOwnPropertyNames(
        controller.prototype,
      ).filter((n) => n !== 'constructor')) {
        const handler = (controller.prototype as Record<string, object>)[name];
        expect(
          Reflect.getMetadata(SECURITY_CAPABILITY_KEY, handler),
        ).toBeDefined();
        const ctx = {
          getHandler: () => handler,
          switchToHttp: () => ({
            getRequest: () => ({ user: { sub: GUARD, tenant_id: TENANT } }),
          }),
        } as unknown as ExecutionContext;
        await expect(guard.canActivate(ctx)).rejects.toMatchObject({
          code: 'SECURITY.CAPABILITY.REQUIRED',
        });
      }
    }
    const outage = securityOutagePresentation({
      connectivity: false,
      backendReachable: false,
    });
    expect(outage.mode).toBe('manual_procedure');
    expect(containsCompletionClaim(outage.text ?? '')).toBe(false);
  });

  it('BPA-SECURITY-OPERATIONS D5 BP-SECURITY-ROUND-AC-001: missing GPS, network or late sync cannot fabricate a completed round', async () => {
    const w = world();
    const captured = '2026-05-01T21:00:00.000Z';
    for (const [n, cp] of [
      [1, 'Gate A'],
      [2, 'Gate B'],
      [3, 'Gate C'],
      [1, 'Gate A'],
    ] as const) {
      await w.rounds.record(
        actorOf(GUARD),
        ROUND,
        {
          id: uuid(n),
          checkpoint: cp,
          captured_at: captured,
          location_present: false,
        },
        t1,
      );
    }
    expect(w.db.rows('security_round_observations')).toHaveLength(3);
    const view = await w.rounds.get(actorOf(GUARD), ROUND);
    expect(view.state).not.toBe('completed');
    expect(view.observations.every((o) => o.late && !o.location_present)).toBe(
      true,
    );
    expect(JSON.stringify(view)).not.toContain(GUARD);
  });

  it('BPA-SECURITY-OPERATIONS D5 BP-SECURITY-VISITOR-ENTRY-AC-001: visitor registration grants no access; expiry, departure and corrections keep minimum history', async () => {
    const w = world();
    const id = uuid(70);
    await w.visitors.register(
      actorOf(GUARD),
      { id, visitor_name: 'Ama', purpose: 'Meeting' },
      t0,
    );
    expect(w.db.writtenTables().sort()).toEqual([
      'audit_logs',
      'security_visitor_entries',
      'security_visitor_entry_events',
    ]);
    for (const table of [
      'profiles',
      'user_roles',
      'sessions',
      'invitations',
      'public_users',
    ]) {
      expect(w.db.writtenTables()).not.toContain(table);
    }
    await w.visitors.correct(
      actorOf(GUARD),
      id,
      { intent_id: uuid(71), reason: 'typo', purpose: 'Parent meeting' },
      t0,
    );
    const page = await w.visitors.list(actorOf(GUARD), {}, t1);
    expect(page.data[0]).toMatchObject({
      purpose: 'Parent meeting',
      state: 'expired_not_confirmed_departed',
      cleared: false,
    });
    expect(
      w.db.rows('security_visitor_entry_events').map((e) => e.event_type),
    ).toEqual(['registered', 'corrected', 'expired']);
  });
});
