import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import { BoardingWelfareEventController } from './boarding-welfare-event.controller';
import {
  listWelfareEvents,
  recordWelfareEvent,
} from './boarding-welfare-event.helper';
import {
  forEachRowMode,
  schemaPrismaFake,
  schemaRow,
  shapeUuid,
  SHAPE_ORG,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: welfare record and read publish the EVENT_SELECT projection. */
const SCOPE = TENANT_WIDE_BOARDING_SCOPE;
const LEARNER = shapeUuid('student_id');
const WARDEN = shapeUuid('warden');
const learner = { id: LEARNER, organization_id: SHAPE_ORG };

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(BoardingWelfareEventController, handler, body),
  );
}

async function recordScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const input = {
    learner_id: LEARNER,
    category: 'WELFARE_SUPPORT' as const,
    detail: 'Talked with the house mother after supper',
    intent_id: shapeUuid('welfare-intent'),
  };
  const record = () =>
    recordWelfareEvent(fake.client, SHAPE_TENANT, WARDEN, input, SCOPE);
  fake.queue('students.findFirst', learner);
  fake.queue('boarding_welfare_events.findFirst', null);
  const first = await record();
  fake.queue('students.findFirst', learner);
  fake.queue(
    'boarding_welfare_events.findFirst',
    () => fake.created.boarding_welfare_events[0],
  );
  const replay = await record();
  expect(fake.created.boarding_welfare_events).toHaveLength(1);
  return mismatches('recordWelfareEvent', [first, replay]);
}

async function listScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const event = (n: number) =>
    schemaRow('boarding_welfare_events', mode, {
      id: shapeUuid(`welfare-${n}`),
      student_id: LEARNER,
      created_at: new Date(`2026-01-1${n}T08:00:00.000Z`),
    });
  const list = (limit: number) =>
    listWelfareEvents(
      fake.client,
      SHAPE_TENANT,
      WARDEN,
      { learner_id: LEARNER, limit },
      SCOPE,
    );
  fake.queue('students.findFirst', learner);
  fake.queue('boarding_welfare_events.findMany', [event(1), event(2)]);
  fake.queue('boarding_welfare_events.count', 2);
  const page = await list(1);
  fake.queue('students.findFirst', learner);
  fake.queue('boarding_welfare_events.findMany', [event(2)]);
  fake.queue('boarding_welfare_events.count', 2);
  const last = await list(1);
  expect([page.meta.hasMore, last.meta.hasMore]).toEqual([true, false]);
  return mismatches('listWelfareEvents', [page, last]);
}

describe('INV-CONTRACT-023 boarding welfare responses match their published DTOs', () => {
  it('recordWelfareEvent: the recorded event and its replay', async () => {
    expect(await forEachRowMode(recordScenario)).toEqual([]);
  });

  it('listWelfareEvents: a page with a next cursor and the last page', async () => {
    expect(await forEachRowMode(listScenario)).toEqual([]);
  });
});
