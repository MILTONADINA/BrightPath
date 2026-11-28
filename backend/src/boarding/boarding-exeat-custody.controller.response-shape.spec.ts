import { createHash } from 'crypto';
import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { computeLeaveCustodyFingerprint } from './boarding-custody-fingerprint.helper';
import { recordDeparture } from './boarding-exeat-departure.helper';
import { recordExeatReturnTransition } from './boarding-exeat-return.helper';
import { BoardingExeatCustodyController } from './boarding-exeat-custody.controller';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import {
  forEachRowMode,
  schemaPrismaFake,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: departure and return publish what their helpers return. */
const LEAVE = shapeUuid('leave');
const STUDENT = shapeUuid('student_id');
const ACTOR = shapeUuid('actor');
const SCOPE = TENANT_WIDE_BOARDING_SCOPE;

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(BoardingExeatCustodyController, handler, body),
  );
}

async function departureScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const fingerprint = await computeLeaveCustodyFingerprint(
    fake.client,
    SHAPE_TENANT,
    STUDENT,
    SCOPE,
  );
  const approved = schemaRow('exeat_requests', mode, {
    student_id: STUDENT,
    status: 'approved',
    approved_at: new Date('2026-01-10T08:00:00.000Z'),
    custody_fingerprint: fingerprint,
  });
  const input = {
    intent_id: shapeUuid('departure-intent'),
    departed_at: '2026-01-12T08:00:00.000Z',
    recipient_name: 'Grace Achieng',
    recipient_relationship: 'aunt',
  };
  const depart = () =>
    recordDeparture(fake.client, LEAVE, SHAPE_TENANT, ACTOR, input, SCOPE);
  fake.queue('exeat_requests.findFirst', approved);
  fake.queue('boarding_departures.findFirst', null);
  const first = await depart();
  fake.queue('exeat_requests.findFirst', approved);
  fake.queue(
    'boarding_departures.findFirst',
    () => fake.created.boarding_departures[0],
  );
  const replay = await depart();
  expect(fake.created.boarding_departures).toHaveLength(1);
  return mismatches('recordDeparture', [first, replay]);
}

async function returnScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const input = {
    intent_id: shapeUuid('return-intent'),
    arrived_at: '2026-01-14T17:00:00.000Z',
  };
  const digest = createHash('sha256')
    .update(JSON.stringify([LEAVE, input.arrived_at]))
    .digest('hex');
  const departed = schemaRow('exeat_requests', mode, {
    student_id: STUDENT,
    status: 'departed',
    sign_out_time: new Date('2026-01-12T08:00:00.000Z'),
    leave_end: new Date('2026-01-14T18:00:00.000Z'),
  });
  const returned = schemaRow('exeat_requests', mode, {
    ...departed,
    status: 'returned',
    sign_in_time: new Date(input.arrived_at),
    return_intent_id: input.intent_id,
    return_intent_digest: digest,
  });
  const recordReturn = () =>
    recordExeatReturnTransition(
      fake.client,
      LEAVE,
      SHAPE_TENANT,
      ACTOR,
      input,
      SCOPE,
    );
  fake.queue('exeat_requests.findFirst', departed, departed, returned);
  const first = await recordReturn();
  fake.queue('exeat_requests.findFirst', returned, returned);
  const replay = await recordReturn();
  expect(fake.created.boarding_occupancy_observations).toHaveLength(1);
  return mismatches('recordExeatReturn', [first, replay]);
}

describe('INV-CONTRACT-023 boarding departure and return responses match their published DTOs', () => {
  it('recordDeparture: first write and replay, every optional column filled and null', async () => {
    expect(await forEachRowMode(departureScenario)).toEqual([]);
  });

  it('recordExeatReturn: the returned leave and its replay', async () => {
    expect(await forEachRowMode(returnScenario)).toEqual([]);
  });
});
