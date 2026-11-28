import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  forEachRowMode,
  schemaRow,
  shapeUuid,
  SHAPE_TENANT,
  type RowMode,
} from '../boarding/schema-row-prisma.spec-helper';
import { LibraryLicenceSeatsController } from './library-licence-seats.controller';
import { LibraryLicenceSeatsService } from './library-licence-seats.service';
import {
  LIBRARIAN,
  libraryShapeFake,
  replayLastIntent,
} from './library-shape.spec-helper';

/** INV-CONTRACT-023: a seat grant returns the whole library_licence_seats row. */
const LICENCE = shapeUuid('library_licences.id');
const FUTURE = new Date('2099-01-01T00:00:00.000Z');

async function grantScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryLicenceSeatsService(fake.client);
  const licence = schemaRow('library_licences', mode, {
    id: LICENCE,
    expires_at: FUTURE,
    concurrency_limit: 3,
  });
  const grant = () =>
    service.grantSeat(
      LICENCE,
      shapeUuid('holder'),
      SHAPE_TENANT,
      LIBRARIAN,
      shapeUuid('seat-intent'),
    );
  fake.queue('library_licences.findFirst', licence);
  const first = await grant();
  fake.queue('library_licences.findFirst', licence);
  replayLastIntent(fake);
  fake.queue(
    'library_licence_seats.findFirst',
    () => fake.created.library_licence_seats[0],
  );
  const replay = await grant();
  expect(fake.created.library_licence_seats).toHaveLength(1);
  return [first, replay].flatMap((body) =>
    routeResponseMismatches(LibraryLicenceSeatsController, 'grantSeat', body),
  );
}

describe('INV-CONTRACT-023 library licence-seat response matches its published DTO', () => {
  it('grantSeat: the granted seat and its intent replay', async () => {
    expect(await forEachRowMode(grantScenario)).toEqual([]);
  });
});
