import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SecurityOperationsController } from './security-operations.controller';
import { SecurityVisitorEntriesService } from './security-visitor-entries.service';
import { actorOf, SCHOOL_A, TENANT } from './security-ops-fake-db.spec-helper';
import { shapeDb, shapeUuid as uuid } from './security-ops-shape.spec-helper';

/** INV-CONTRACT-023: visitor-entry routes publish what their service returns. */
const OFFICER = '33333333-3333-4333-8333-333333333333';
const day1 = new Date('2026-05-01T09:00:00Z');
const day2 = new Date('2026-05-02T09:00:00Z');

const procedure = (version: number, required_fields: string[]) => ({
  tenant_id: TENANT,
  organization_id: SCHOOL_A,
  version,
  required_fields,
  retention_class: 'visitor_entry_lb08',
  day_boundary_minutes: 0,
});

function setup() {
  const { db, prisma } = shapeDb();
  db.seed('security_entry_procedures', procedure(1, ['phone']));
  return { db, service: new SecurityVisitorEntriesService(prisma) };
}

describe('INV-CONTRACT-023 visitor-entry responses match their published DTOs', () => {
  it('register (with and without optional identity), replay, correct, exit, expiry and list pages', async () => {
    const { db, service } = setup();
    const actor = actorOf(OFFICER);
    const withPhone = {
      id: uuid(1),
      visitor_name: 'Ama',
      purpose: 'Meeting',
      host_name: 'Kofi',
      phone: '+233200000000',
    };
    const bare = { id: uuid(2), visitor_name: 'Esi', purpose: 'Delivery' };
    const registered = await service.register(actor, withPhone, day1);
    const replay = await service.register(actor, withPhone, day1);
    db.seed('security_entry_procedures', procedure(2, []));
    const noHost = await service.register(actor, bare, day1);
    const corrected = await service.correct(
      actor,
      uuid(1),
      { intent_id: uuid(10), reason: 'typo', visitor_name: 'Ama K.' },
      day1,
    );
    const exited = await service.exit(
      actor,
      uuid(1),
      { intent_id: uuid(11) },
      day1,
    );
    const exitedAgain = await service.exit(
      actor,
      uuid(1),
      { intent_id: uuid(12) },
      day1,
    );
    const first = await service.list(actor, { limit: 1 }, day2);
    const second = await service.list(
      actor,
      { limit: 1, cursor: first.next_cursor ?? undefined },
      day2,
    );
    expect(registered).toHaveProperty('phone');
    expect(noHost).not.toHaveProperty('phone');
    expect(noHost).toHaveProperty('host_name', null);
    expect(exited.state).toBe('departed');
    expect([...first.data, ...second.data].map((v) => v.state)).toContain(
      'expired_not_confirmed_departed',
    );
    expect(second.next_cursor).toBeNull();
    const problems = [
      ...[registered, replay, noHost].map((body) =>
        routeResponseMismatches(SecurityOperationsController, 'register', body),
      ),
      routeResponseMismatches(
        SecurityOperationsController,
        'correct',
        corrected,
      ),
      ...[exited, exitedAgain].map((body) =>
        routeResponseMismatches(SecurityOperationsController, 'exit', body),
      ),
      ...[first, second].map((body) =>
        routeResponseMismatches(SecurityOperationsController, 'list', body),
      ),
    ];
    expect(problems).toEqual(Array.from({ length: 8 }, () => []));
  });
});
