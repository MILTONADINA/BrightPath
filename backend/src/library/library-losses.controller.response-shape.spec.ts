import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  forEachRowMode,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from '../boarding/schema-row-prisma.spec-helper';
import { LibraryLossesController } from './library-losses.controller';
import { LibraryLossesService } from './library-losses.service';
import {
  LIBRARIAN,
  libraryShapeFake,
  replayLastIntent,
} from './library-shape.spec-helper';

/** INV-CONTRACT-023: loss record, review and correction return the whole library_loss_facts row they append. */
const COPY = shapeUuid('library_copies.id');
const LOSS = shapeUuid('loss');

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(LibraryLossesController, handler, body),
  );
}

async function recordScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryLossesService(fake.client);
  const data = {
    copy_id: COPY,
    kind: 'lost' as const,
    expected_version: 2,
    intent_id: shapeUuid('loss-intent'),
    ...(mode === 'filled' ? { note: 'Not found at stocktake' } : {}),
  };
  const copy = schemaRow('library_copies', mode, {
    id: COPY,
    status: 'available',
    custody_version: 2,
  });
  fake.queue('library_copies.findFirst', copy);
  const first = await service.record(data, SHAPE_TENANT, LIBRARIAN);
  fake.queue('library_copies.findFirst', copy);
  replayLastIntent(fake);
  fake.queue(
    'library_loss_facts.findFirst',
    () => fake.created.library_loss_facts[0],
  );
  const replay = await service.record(data, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_loss_facts).toHaveLength(1);
  return mismatches('record', [first, replay]);
}

async function correctScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryLossesService(fake.client);
  const data = {
    base_version: 2,
    kind: 'damaged' as const,
    reason: 'Found with water damage',
    intent_id: shapeUuid('loss-correction-intent'),
  };
  const recorded = schemaRow('library_loss_facts', mode, {
    loss_id: LOSS,
    version: 1,
    event: 'recorded',
    kind: 'lost',
    copy_id: COPY,
  });
  const latest = schemaRow('library_loss_facts', mode, {
    loss_id: LOSS,
    version: 2,
    event: 'reviewed',
    kind: 'lost',
    decision: 'confirmed',
  });
  fake.queue('library_loss_facts.findFirst', recorded, latest);
  fake.queue(
    'library_copies.findFirst',
    schemaRow('library_copies', mode, { id: COPY, status: 'lost' }),
  );
  const first = await service.correct(LOSS, data, SHAPE_TENANT, LIBRARIAN);
  replayLastIntent(fake);
  fake.queue(
    'library_loss_facts.findFirst',
    recorded,
    () => fake.created.library_loss_facts[0],
  );
  const replay = await service.correct(LOSS, data, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_loss_facts).toHaveLength(1);
  return mismatches('correct', [first, replay]);
}

async function reviewScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryLossesService(fake.client);
  const data = {
    decision: 'confirmed' as const,
    intent_id: shapeUuid('loss-review-intent'),
  };
  const recorded = schemaRow('library_loss_facts', mode, {
    loss_id: LOSS,
    version: 1,
    event: 'recorded',
    kind: 'lost',
    copy_id: COPY,
  });
  // The recorded fact, then no prior review; the locked copy is the default row.
  fake.queue('library_loss_facts.findFirst', recorded, null);
  const first = await service.review(LOSS, data, SHAPE_TENANT, LIBRARIAN);
  replayLastIntent(fake);
  fake.queue(
    'library_loss_facts.findFirst',
    recorded,
    () => fake.created.library_loss_facts[0],
  );
  const replay = await service.review(LOSS, data, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_loss_facts).toHaveLength(1);
  return mismatches('review', [first, replay]);
}

describe('INV-CONTRACT-023 library loss responses match their published DTOs', () => {
  it('record: the recorded loss fact and its intent replay', async () => {
    expect(await forEachRowMode(recordScenario)).toEqual([]);
  });

  it('correct: the correction fact and its intent replay', async () => {
    expect(await forEachRowMode(correctScenario)).toEqual([]);
  });

  it('review: the review fact and its intent replay', async () => {
    expect(await forEachRowMode(reviewScenario)).toEqual([]);
  });
});
