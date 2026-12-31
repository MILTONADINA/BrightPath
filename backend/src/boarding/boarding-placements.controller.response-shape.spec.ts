import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import { BoardingAllocationsService } from './boarding-allocations.service';
import { TENANT_WIDE_BOARDING_SCOPE } from './boarding-organization-scope.helper';
import { BoardingPlacementsController } from './boarding-placements.controller';
import {
  forEachRowMode,
  schemaPrismaFake,
  schemaRow,
  shapeUuid,
  SHAPE_ORG,
  SHAPE_TENANT,
  type RowMode,
} from './schema-row-prisma.spec-helper';

/** INV-CONTRACT-023: placing and ending a placement return the whole bed_allocations row. */
const SCOPE = TENANT_WIDE_BOARDING_SCOPE;

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(BoardingPlacementsController, handler, body),
  );
}

async function placeScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const service = new BoardingAllocationsService(fake.client);
  const input = {
    studentId: shapeUuid('student_id'),
    roomId: shapeUuid('dormitory_rooms.id'),
    bedNumber: '2',
    startDate: new Date('2026-01-15T00:00:00.000Z'),
    placementReason: 'Term placement',
    safeguardingReviewNote: 'Reviewed with the matron',
    intentId: shapeUuid('placement-intent'),
    tenantId: SHAPE_TENANT,
    actorId: shapeUuid('placer'),
    organizationScope: SCOPE,
  };
  const room = {
    ...schemaRow('dormitory_rooms', mode, {
      id: input.roomId,
      capacity: 4,
      is_active: true,
    }),
    dormitories: { gender_restriction: 'mixed', organization_id: SHAPE_ORG },
  };
  fake.queue('students.findFirst', {
    id: input.studentId,
    organization_id: SHAPE_ORG,
  });
  // Outer replay and one-bed preflight, inner replay, one-bed recheck, bed taken.
  fake.queue('bed_allocations.findFirst', null, null, null, null, null);
  fake.queue('dormitory_rooms.findFirst', room);
  fake.queue('students.findFirst', {
    gender: 'female',
    organization_id: SHAPE_ORG,
  });
  const first = await service.allocateBed(input);
  fake.queue('students.findFirst', {
    id: input.studentId,
    organization_id: SHAPE_ORG,
  });
  fake.queue(
    'bed_allocations.findFirst',
    () => fake.created.bed_allocations[0],
  );
  const replay = await service.allocateBed(input);
  expect(fake.created.bed_allocations).toHaveLength(1);
  return mismatches('placeLearner', [first, replay]);
}

async function endScenario(mode: RowMode): Promise<string[]> {
  const fake = schemaPrismaFake(mode);
  const service = new BoardingAllocationsService(fake.client);
  fake.queue(
    'bed_allocations.findFirst',
    schemaRow('bed_allocations', mode, {
      status: 'vacated',
      deallocation_date: new Date('2026-03-31T00:00:00.000Z'),
    }),
  );
  const ended = await service.endBedAllocation(
    shapeUuid('bed_allocations.id'),
    SHAPE_TENANT,
    new Date('2026-03-31T00:00:00.000Z'),
    SCOPE,
    shapeUuid('placer'),
  );
  expect(ended).not.toBeNull();
  return mismatches('endPlacement', [ended]);
}

describe('INV-CONTRACT-023 boarding placement responses match their published DTOs', () => {
  it('placeLearner: the placement and its replay', async () => {
    expect(await forEachRowMode(placeScenario)).toEqual([]);
  });

  it('endPlacement: the ended placement row', async () => {
    expect(await forEachRowMode(endScenario)).toEqual([]);
  });
});
