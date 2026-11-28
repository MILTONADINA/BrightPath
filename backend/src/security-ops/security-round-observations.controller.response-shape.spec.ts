import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { SecurityRoundObservationsController } from './security-round-observations.controller';
import { SecurityRoundObservationsService } from './security-round-observations.service';
import { actorOf, SCHOOL_A, TENANT } from './security-ops-fake-db.spec-helper';
import { shapeDb, shapeUuid as uuid } from './security-ops-shape.spec-helper';

/** INV-CONTRACT-023: round routes publish what their service returns. */
const OFFICER = '33333333-3333-4333-8333-333333333333';
const ROUND = '77777777-7777-4777-8777-777777777777';
const ROUND_2 = '88888888-8888-4888-8888-888888888888';
const windowStart = new Date('2026-05-01T20:00:00Z');
const windowEnd = new Date('2026-05-01T22:00:00Z');
const inWindow = '2026-05-01T21:00:00.000Z';
const during = new Date('2026-05-01T21:30:00Z');

function setup() {
  const { db, prisma } = shapeDb();
  for (const [n, round] of [
    [900, ROUND],
    [901, ROUND_2],
  ] as const) {
    db.seed('security_round_assignments', {
      id: uuid(n),
      tenant_id: TENANT,
      organization_id: SCHOOL_A,
      round_id: round,
      officer_id: OFFICER,
      window_start: windowStart,
      window_end: windowEnd,
      required_checkpoints: ['Gate A', 'Gate B'],
      completion_rule: {
        requireLocationFix: true,
        requireCaptureInWindow: true,
        allowLate: false,
      },
      created_at: n === 900 ? windowStart : windowEnd,
    });
  }
  return { service: new SecurityRoundObservationsService(prisma) };
}

describe('INV-CONTRACT-023 round responses match their published DTOs', () => {
  it('record (recorded and reconciled), round view (empty and observed) and own-assignment pages', async () => {
    const { service } = setup();
    const actor = actorOf(OFFICER);
    const empty = await service.get(actor, ROUND);
    const obs = {
      id: uuid(1),
      checkpoint: 'Gate A',
      captured_at: inWindow,
      location_present: true,
    };
    const recorded = await service.record(actor, ROUND, obs, during);
    const duplicate = await service.record(actor, ROUND, obs, during);
    const observed = await service.get(actor, ROUND);
    const first = await service.listOwnAssignments(actor, { limit: 1 });
    const second = await service.listOwnAssignments(actor, {
      limit: 1,
      cursor: first.next_cursor ?? undefined,
    });
    expect(duplicate.outcome).toBe('duplicate_reconciled');
    expect(observed.observations).toHaveLength(1);
    expect(second.next_cursor).toBeNull();
    const problems = [
      ...[recorded, duplicate].map((body) =>
        routeResponseMismatches(
          SecurityRoundObservationsController,
          'record',
          body,
        ),
      ),
      ...[empty, observed].map((body) =>
        routeResponseMismatches(
          SecurityRoundObservationsController,
          'get',
          body,
        ),
      ),
      ...[first, second].map((body) =>
        routeResponseMismatches(
          SecurityRoundObservationsController,
          'listOwn',
          body,
        ),
      ),
    ];
    expect(problems).toEqual(Array.from({ length: 6 }, () => []));
  });
});
