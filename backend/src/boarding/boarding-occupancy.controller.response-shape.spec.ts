import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { BoardingOccupancyController } from './boarding-occupancy.controller';
import { recordOccupancy } from './boarding-occupancy.helper';
import { listDormitoryOccupancy } from './boarding-occupancy-list.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import {
  forEachRowMode,
  schemaPrismaFake,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: occupancy record and dormitory occupancy publish what their helpers return. */
const SCOPE = TENANT_WIDE_BOARDING_SCOPE;
const OBSERVER = shapeUuid('observer');

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(BoardingOccupancyController, handler, body),
  );
}

async function recordScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const dto = {
    learner_id: shapeUuid('student_id'),
    location: 'Hall A, room 3',
    physical_state: 'PRESENT' as const,
    observed_at: '2026-01-14T21:00:00.000Z',
    intent_id: shapeUuid('occupancy-intent'),
  };
  const record = () =>
    recordOccupancy(fake.client, SHAPE_TENANT, SCOPE, OBSERVER, dto);
  fake.queue('boarding_occupancy_observations.findFirst', null, null);
  const first = await record();
  fake.queue(
    'boarding_occupancy_observations.findFirst',
    () => fake.created.boarding_occupancy_observations[0],
  );
  const replay = await record();
  expect(fake.created.boarding_occupancy_observations).toHaveLength(1);
  return mismatches('record', [first, replay]);
}

function placed(mode: RowMode, n: number) {
  return schemaRow('bed_allocations', mode, {
    id: shapeUuid(`placement-${n}`),
    student_id: shapeUuid(`learner-${n}`),
    created_at: new Date(`2026-01-1${n}T08:00:00.000Z`),
  });
}

async function listScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const list = (limit: number) =>
    listDormitoryOccupancy(
      fake.client,
      SHAPE_TENANT,
      shapeUuid('dormitories.id'),
      { limit },
      SCOPE,
    );
  // Learner 1 has a certain observation; learner 2 none (NOT_RECORDED);
  // learner 3 a later uncertain one; learner 4 is the next page's first row.
  const observation = (n: number, uncertain: boolean) =>
    schemaRow('boarding_occupancy_observations', mode, {
      student_id: shapeUuid(`learner-${n}`),
      physical_state: 'PRESENT',
      uncertain,
    });
  fake.queue(
    'bed_allocations.findMany',
    [1, 2, 3, 4].map((n) => placed(mode, n)),
  );
  fake.queue('bed_allocations.count', 4);
  fake.queue(
    'boarding_occupancy_observations.findMany',
    [observation(1, false)],
    [observation(3, true)],
  );
  const page = await list(3);
  fake.queue('bed_allocations.findMany', [placed(mode, 4)]);
  fake.queue('bed_allocations.count', 4);
  const last = await list(3);
  expect(page.data.map((row) => row.physical_state)).toEqual([
    'PRESENT',
    'NOT_RECORDED',
    'NOT_RECORDED',
  ]);
  return mismatches('occupancy', [page, last]);
}

describe('INV-CONTRACT-023 boarding occupancy responses match their published DTOs', () => {
  it('record: the observation row and its replay', async () => {
    expect(await forEachRowMode(recordScenario)).toEqual([]);
  });

  it('occupancy: observed, unrecorded and uncertain learners, with and without a cursor', async () => {
    expect(await forEachRowMode(listScenario)).toEqual([]);
  });
});
