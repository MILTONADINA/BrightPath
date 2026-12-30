import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { createExeatRequest } from './boarding-exeat-create.helper';
import { BoardingExeatMessController } from './boarding-exeat-mess.controller';
import { listExeatRequests } from './boarding-operational-list.helper';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import {
  forEachRowMode,
  schemaPrismaFake,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: leave-request create and list publish what their helpers return. */
const STUDENT = shapeUuid('student_id');
const ACTOR = shapeUuid('actor');
const SCOPE = TENANT_WIDE_BOARDING_SCOPE;

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(BoardingExeatMessController, handler, body),
  );
}

async function createScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const data = {
    tenant_id: SHAPE_TENANT,
    student_id: STUDENT,
    requested_by: ACTOR,
    leave_start: '2026-02-01T08:00:00.000Z',
    leave_end: '2026-02-03T18:00:00.000Z',
    reason: 'Family visit',
  };
  const create = () =>
    createExeatRequest(fake.client, data, ACTOR, ['admin'], SCOPE);
  fake.queue('exeat_requests.findFirst', null);
  const first = await create();
  // A double-submit returns the pending request already filed.
  fake.queue('exeat_requests.findFirst', () => fake.created.exeat_requests[0]);
  const duplicate = await create();
  expect(fake.created.exeat_requests).toHaveLength(1);
  return mismatches('createExeat', [first, duplicate]);
}

function listedRow(mode: RowMode, n: number) {
  return {
    ...schemaRow('exeat_requests', mode, {
      id: shapeUuid(`leave-${n}`),
      created_at: new Date(`2026-01-1${n}T08:00:00.000Z`),
    }),
    students: {
      id: STUDENT,
      first_name: 'Amina',
      last_name: 'Okafor',
      admission_number: 'ADM-001',
      profiles: mode === 'filled' ? { full_name: 'Amina Okafor' } : null,
    },
  };
}

async function listScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const list = (limit: number) =>
    listExeatRequests(fake.client, SHAPE_TENANT, { limit }, SCOPE);
  fake.queue('exeat_requests.findMany', [
    listedRow(mode, 1),
    listedRow(mode, 2),
  ]);
  fake.queue('exeat_requests.count', 2);
  const firstPage = await list(1);
  fake.queue('exeat_requests.findMany', [listedRow(mode, 3)]);
  fake.queue('exeat_requests.count', 1);
  const lastPage = await list(5);
  expect([
    firstPage.meta.nextCursor === null,
    lastPage.meta.nextCursor,
  ]).toEqual([false, null]);
  return mismatches('findExeats', [firstPage, lastPage]);
}

describe('INV-CONTRACT-023 boarding leave-request responses match their published DTOs', () => {
  it('createExeat: the filed request and the double-submit that returns it', async () => {
    expect(await forEachRowMode(createScenario)).toEqual([]);
  });

  it('findExeats: a page with a next cursor and the last page', async () => {
    expect(await forEachRowMode(listScenario)).toEqual([]);
  });
});
