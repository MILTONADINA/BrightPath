import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import { BoardingRollCallController } from './boarding-roll-call.controller';
import {
  getRollCall,
  openRollCall,
  submitRollCall,
} from './boarding-roll-call.helper';
import {
  forEachRowMode,
  schemaPrismaFake,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: roll-call open, submit and read publish what their helpers return. */
const SCOPE = TENANT_WIDE_BOARDING_SCOPE;
const WARDEN = shapeUuid('warden');
const ROLL = shapeUuid('boarding_roll_calls.id');
const LEARNER = shapeUuid('learner-1');

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(BoardingRollCallController, handler, body),
  );
}

async function openScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const dto = {
    dormitory_id: shapeUuid('dormitories.id'),
    roll_date: '2026-01-15',
  };
  const open = () =>
    openRollCall(fake.client, SHAPE_TENANT, SCOPE, WARDEN, dto);
  fake.queue('boarding_roll_calls.findFirst', null);
  const first = await open();
  // A second open for the same dormitory and day returns the first roll.
  fake.queue(
    'boarding_roll_calls.findFirst',
    () => fake.created.boarding_roll_calls[0],
  );
  const again = await open();
  expect(fake.created.boarding_roll_calls).toHaveLength(1);
  return mismatches('open', [first, again]);
}

async function submitScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const dto = {
    base_version: 1,
    entries: [{ learner_id: LEARNER, status: 'PRESENT_OBSERVED' as const }],
    intent_id: shapeUuid('submission-intent'),
  };
  const submit = () =>
    submitRollCall(fake.client, SHAPE_TENANT, SCOPE, WARDEN, ROLL, dto);
  fake.queue('boarding_roll_call_submissions.findFirst', null);
  fake.queue('boarding_roll_call_entries.count', 1);
  const first = await submit();
  fake.queue(
    'boarding_roll_call_submissions.findFirst',
    () => fake.created.boarding_roll_call_submissions[0],
  );
  const replay = await submit();
  expect(fake.created.boarding_roll_call_submissions).toHaveLength(1);
  return mismatches('submit', [first, replay]);
}

async function readScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const entry = (n: number) =>
    schemaRow('boarding_roll_call_entries', mode, {
      student_id: shapeUuid(`learner-${n}`),
      status: 'PRESENT_OBSERVED',
    });
  const read = (limit: number) =>
    getRollCall(fake.client, SHAPE_TENANT, SCOPE, ROLL, { limit });
  fake.queue('boarding_roll_call_entries.findMany', [entry(1), entry(2)]);
  fake.queue('boarding_roll_call_submissions.findMany', [
    schemaRow('boarding_roll_call_submissions', mode, {
      outcome: 'STALE',
      entries: [{ learner_id: LEARNER, status: 'NOT_SEEN' }],
    }),
  ]);
  const page = await read(1);
  fake.queue('boarding_roll_call_entries.findMany', [entry(2)]);
  const last = await read(1);
  expect([page.next_after === null, last.next_after]).toEqual([false, null]);
  return mismatches('read', [page, last]);
}

describe('INV-CONTRACT-023 boarding roll-call responses match their published DTOs', () => {
  it('open: the new roll and the same roll opened again', async () => {
    expect(await forEachRowMode(openScenario)).toEqual([]);
  });

  it('submit: the applied submission and its replay', async () => {
    expect(await forEachRowMode(submitScenario)).toEqual([]);
  });

  it('read: an entry page with a next cursor, the last page and a kept conflict', async () => {
    expect(await forEachRowMode(readScenario)).toEqual([]);
  });
});
