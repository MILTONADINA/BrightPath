import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  forEachRowMode,
  schemaRow,
  shapeUuid,
  SHAPE_ORG,
  SHAPE_TENANT,
  type RowMode,
} from '../boarding/schema-row-prisma.spec-helper';
import { LibraryCopiesController } from './library-copies.controller';
import { LibraryCopiesService } from './library-copies.service';
import {
  LIBRARIAN,
  libraryShapeFake,
  replayLastIntent,
} from './library-shape.spec-helper';

/** INV-CONTRACT-023: copy register, retire and the copy list publish the whole library_copies row. */
function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(LibraryCopiesController, handler, body),
  );
}

async function registerScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryCopiesService(fake.client);
  const data = {
    organization_id: SHAPE_ORG,
    intent_id: shapeUuid('copy-intent'),
    title_id: shapeUuid('library_titles.id'),
    copy_identifier: 'ACC-0001',
  };
  fake.queue('library_copies.findFirst', null);
  const first = await service.registerCopy(data, SHAPE_TENANT, LIBRARIAN);
  replayLastIntent(fake);
  fake.queue('library_copies.findFirst', () => fake.created.library_copies[0]);
  const replay = await service.registerCopy(data, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_copies).toHaveLength(1);
  return mismatches('registerCopy', [first, replay]);
}

async function listScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryCopiesService(fake.client);
  const copy = (n: number) =>
    schemaRow('library_copies', mode, {
      id: shapeUuid(`copy-${n}`),
      created_at: new Date(`2026-01-1${n}T08:00:00.000Z`),
    });
  fake.queue('library_copies.findMany', [copy(1), copy(2)]);
  fake.queue('library_copies.count', 2);
  const page = await service.listCopies(SHAPE_TENANT, LIBRARIAN, { limit: 1 });
  fake.queue('library_copies.findMany', [copy(2)]);
  fake.queue('library_copies.count', 2);
  const last = await service.listCopies(SHAPE_TENANT, LIBRARIAN, { limit: 1 });
  expect([page.meta.hasMore, last.meta.hasMore]).toEqual([true, false]);
  return mismatches('listCopies', [page, last]);
}

async function retireScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryCopiesService(fake.client);
  const id = shapeUuid('library_copies.id');
  const intent = shapeUuid('retire-intent');
  const current = schemaRow('library_copies', mode, {
    id,
    status: 'available',
    custody_version: 3,
  });
  // The scoped read, then (no open loan) the whole retired row re-read.
  fake.queue('library_copies.findFirst', current);
  const first = await service.retireCopy(
    id,
    3,
    SHAPE_TENANT,
    LIBRARIAN,
    intent,
  );
  fake.queue('library_copies.findFirst', current);
  replayLastIntent(fake);
  const replay = await service.retireCopy(
    id,
    3,
    SHAPE_TENANT,
    LIBRARIAN,
    intent,
  );
  expect(fake.created.library_copy_custody).toHaveLength(1);
  return mismatches('retireCopy', [first, replay]);
}

describe('INV-CONTRACT-023 library copy responses match their published DTOs', () => {
  it('registerCopy: the registered copy and its intent replay', async () => {
    expect(await forEachRowMode(registerScenario)).toEqual([]);
  });

  it('listCopies: a page with a next cursor and the last page', async () => {
    expect(await forEachRowMode(listScenario)).toEqual([]);
  });

  it('retireCopy: the retired copy and its intent replay', async () => {
    expect(await forEachRowMode(retireScenario)).toEqual([]);
  });
});
