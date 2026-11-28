import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  forEachRowMode,
  schemaRow,
  shapeUuid,
  SHAPE_ORG,
  type RowMode,
} from '../boarding/schema-row-prisma.spec-helper';
import {
  LIBRARIAN,
  libraryShapeFake,
  replayLastIntent,
} from './library-shape.spec-helper';
import { LibraryTitlesController } from './library-titles.controller';
import { LibraryTitlesService } from './library-titles.service';

/** INV-CONTRACT-023: title create and the title list publish what the service returns. */
const TENANT = '0f0e0d0c-0b0a-4908-8706-050403020100';

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(LibraryTitlesController, handler, body),
  );
}

async function createScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryTitlesService(fake.client);
  const data = {
    organization_id: SHAPE_ORG,
    intent_id: shapeUuid('title-intent'),
    title: 'Things Fall Apart',
    category: 'fiction',
    ...(mode === 'filled' ? { author: 'Chinua Achebe', language: 'en' } : {}),
  };
  const first = await service.createTitle(data, TENANT, LIBRARIAN);
  replayLastIntent(fake);
  fake.queue('library_titles.findFirst', () => fake.created.library_titles[0]);
  const replay = await service.createTitle(data, TENANT, LIBRARIAN);
  expect(fake.created.library_titles).toHaveLength(1);
  return mismatches('createTitle', [first, replay]);
}

async function listScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryTitlesService(fake.client);
  const title = (n: number) =>
    schemaRow('library_titles', mode, {
      id: shapeUuid(`title-${n}`),
      created_at: new Date(`2026-01-1${n}T08:00:00.000Z`),
    });
  // Title 1 has copies; title 2 has none (the derived zero counts).
  fake.queue('library_titles.findMany', [title(1), title(2), title(3)]);
  fake.queue('library_titles.count', 3);
  fake.queue('$queryRaw', [
    { title_id: shapeUuid('title-1'), copies_total: 2, copies_available: 1 },
  ]);
  const page = await service.listTitles(TENANT, LIBRARIAN, { limit: 2 });
  fake.queue('library_titles.findMany', [title(3)]);
  fake.queue('library_titles.count', 3);
  fake.queue('$queryRaw', []);
  const last = await service.listTitles(TENANT, LIBRARIAN, { limit: 2 });
  expect([page.meta.hasMore, last.meta.hasMore]).toEqual([true, false]);
  return mismatches('listTitles', [page, last]);
}

describe('INV-CONTRACT-023 library title responses match their published DTOs', () => {
  it('createTitle: the created title and its intent replay', async () => {
    expect(await forEachRowMode(createScenario)).toEqual([]);
  });

  it('listTitles: a page with derived availability and the last page', async () => {
    expect(await forEachRowMode(listScenario)).toEqual([]);
  });
});
