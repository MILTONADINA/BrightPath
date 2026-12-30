import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { FacilityWorkOrdersController } from './facility-work-orders.controller';
import { FacilityWorkOrdersService } from './facility-work-orders.service';
import {
  actorOf,
  SCHOOL_A,
  seedProfile,
  TENANT,
} from './security-ops-fake-db.spec-helper';
import { shapeDb, shapeUuid as uuid } from './security-ops-shape.spec-helper';

/** INV-CONTRACT-023: work-order routes publish what their service returns. */
const COORDINATOR = '33333333-3333-4333-8333-333333333333';
const TECHNICIAN = '66666666-6666-4666-8666-666666666666';
const INCIDENT = '99999999-9999-4999-8999-999999999999';
const now = new Date('2026-05-01T09:00:00Z');
const later = new Date('2026-05-01T10:00:00Z');

function setup() {
  const { db, prisma } = shapeDb();
  for (const p of [COORDINATOR, TECHNICIAN]) seedProfile(db, p);
  db.seed('facility_work_order_types', {
    tenant_id: TENANT,
    organization_id: SCHOOL_A,
    type_code: 'lock_repair',
    version: 1,
    required_evidence_kinds: ['completion_note'],
  });
  return { db, orders: new FacilityWorkOrdersService(prisma) };
}

const create = (id: string, linked?: string) => ({
  id,
  type_code: 'lock_repair',
  title: 'Fix lock',
  location_label: 'Block C',
  ...(linked ? { linked_security_incident_id: linked } : {}),
});

describe('INV-CONTRACT-023 facility work-order responses match their published DTOs', () => {
  it('create, replay, get, list pages, assign and complete (with and without links, before and after close)', async () => {
    const { db, orders } = setup();
    const coordinator = actorOf(COORDINATOR);
    const created = await orders.create(coordinator, create(uuid(1)), now);
    const replay = await orders.create(coordinator, create(uuid(1)), now);
    const linked = await orders.create(
      coordinator,
      create(uuid(2), INCIDENT),
      later,
    );
    const assigned = await orders.assign(
      coordinator,
      uuid(1),
      { intent_id: uuid(10), assignee_id: TECHNICIAN },
      now,
    );
    const close = {
      intent_id: uuid(11),
      evidence: [{ kind: 'completion_note', reference: 'note-1' }],
    };
    const completed = await orders.complete(
      actorOf(TECHNICIAN),
      uuid(1),
      close,
      later,
    );
    const completedReplay = await orders.complete(
      actorOf(TECHNICIAN),
      uuid(1),
      close,
      later,
    );
    db.seed('facility_work_order_safety_decisions', {
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      work_order_id: uuid(1),
      decision: 'site_safe',
      recorded_at: later,
    });
    const read = await orders.get(coordinator, uuid(1));
    const first = await orders.list(coordinator, { limit: 1 });
    const second = await orders.list(coordinator, {
      limit: 1,
      cursor: first.next_cursor ?? undefined,
    });
    expect(completed.completed_at).toEqual(later);
    expect(read.site_safety).toBe('decided_safe');
    expect(first.next_cursor).not.toBeNull();
    expect(second.next_cursor).toBeNull();
    expect(linked.linked_security_incident_id).toBe(INCIDENT);
    const problems = [
      ...[created, replay, linked].map((body) =>
        routeResponseMismatches(FacilityWorkOrdersController, 'create', body),
      ),
      routeResponseMismatches(FacilityWorkOrdersController, 'assign', assigned),
      ...[completed, completedReplay].map((body) =>
        routeResponseMismatches(FacilityWorkOrdersController, 'complete', body),
      ),
      routeResponseMismatches(FacilityWorkOrdersController, 'get', read),
      ...[first, second].map((body) =>
        routeResponseMismatches(FacilityWorkOrdersController, 'list', body),
      ),
    ];
    expect(problems).toEqual(Array.from({ length: 9 }, () => []));
  });
});
