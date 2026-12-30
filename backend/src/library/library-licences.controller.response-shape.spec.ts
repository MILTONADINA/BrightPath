import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  forEachRowMode,
  schemaRow,
  shapeUuid,
  SHAPE_ORG,
  SHAPE_TENANT,
  type RowMode,
} from '../boarding/schema-row-prisma.spec-helper';
import { LibraryLicencesController } from './library-licences.controller';
import { LibraryLicencesService } from './library-licences.service';
import {
  LIBRARIAN,
  libraryShapeFake,
  replayLastIntent,
} from './library-shape.spec-helper';

/** INV-CONTRACT-023: licence register, change and list publish what their service returns. */
const LICENCE = shapeUuid('library_licences.id');

function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(LibraryLicencesController, handler, body),
  );
}

async function registerScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryLicencesService(fake.client);
  const data = {
    organization_id: SHAPE_ORG,
    intent_id: shapeUuid('licence-intent'),
    entitlement_ref: 'EBSCO-2026-001',
    concurrency_limit: 5,
    expires_at: '2027-01-01T00:00:00.000Z',
  };
  const first = await service.registerLicence(data, SHAPE_TENANT, LIBRARIAN);
  replayLastIntent(fake);
  fake.queue(
    'library_licences.findFirst',
    () => fake.created.library_licences[0],
  );
  const replay = await service.registerLicence(data, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_licences).toHaveLength(1);
  return mismatches('registerLicence', [first, replay]);
}

async function changeScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryLicencesService(fake.client);
  const data = {
    intent_id: shapeUuid('licence-change-intent'),
    expected_version: 2,
    concurrency_limit: 8,
  };
  const locked = schemaRow('library_licences', mode, {
    id: LICENCE,
    version: 2,
  });
  const changed = schemaRow('library_licences', mode, {
    id: LICENCE,
    version: 3,
  });
  fake.queue('library_licences.findFirst', locked, changed);
  const first = await service.changeLicence(
    LICENCE,
    SHAPE_TENANT,
    LIBRARIAN,
    data,
  );
  fake.queue('library_licences.findFirst', locked, changed);
  replayLastIntent(fake);
  const replay = await service.changeLicence(
    LICENCE,
    SHAPE_TENANT,
    LIBRARIAN,
    data,
  );
  expect(fake.created.library_intents).toHaveLength(1);
  return mismatches('changeLicence', [first, replay]);
}

async function listScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryLicencesService(fake.client);
  const licence = (n: number) =>
    schemaRow('library_licences', mode, {
      id: shapeUuid(`licence-${n}`),
      created_at: new Date(`2026-01-1${n}T08:00:00.000Z`),
    });
  fake.queue('library_licences.findMany', [licence(1), licence(2)]);
  fake.queue('library_licences.count', 2);
  fake.queue('library_licence_seats.groupBy', [
    { licence_id: shapeUuid('licence-1'), _count: { _all: 2 } },
  ]);
  const page = await service.listLicences(SHAPE_TENANT, LIBRARIAN, {
    limit: 1,
  });
  fake.queue('library_licences.findMany', [licence(2)]);
  fake.queue('library_licences.count', 2);
  const last = await service.listLicences(SHAPE_TENANT, LIBRARIAN, {
    limit: 1,
  });
  expect([page.data[0].active_seats, last.data[0].active_seats]).toEqual([
    2, 0,
  ]);
  return mismatches('listLicences', [page, last]);
}

describe('INV-CONTRACT-023 library licence responses match their published DTOs', () => {
  it('registerLicence: the registered licence and its intent replay', async () => {
    expect(await forEachRowMode(registerScenario)).toEqual([]);
  });

  it('changeLicence: the changed licence and its intent replay', async () => {
    expect(await forEachRowMode(changeScenario)).toEqual([]);
  });

  it('listLicences: rows with and without active seats, with and without a cursor', async () => {
    expect(await forEachRowMode(listScenario)).toEqual([]);
  });
});
