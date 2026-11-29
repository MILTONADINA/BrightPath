import { routeResponseMismatches } from '../common/testing/response-shape.spec-helper';
import {
  forEachRowMode,
  schemaRow,
  shapeUuid,
  SHAPE_ORG,
  SHAPE_TENANT,
  type RowMode,
} from '../boarding/schema-row-prisma.spec-helper';
import { LibraryAllocationReservationsController } from './library-allocation-reservations.controller';
import { LibraryAllocationReservationsService } from './library-allocation-reservations.service';
import {
  LIBRARIAN,
  libraryShapeFake,
  replayLastIntent,
} from './library-shape.spec-helper';

/** INV-CONTRACT-023: reserve, cancel and reservation-policy publish return the row they write or re-read. */
function mismatches(handler: string, bodies: unknown[]): string[] {
  return bodies.flatMap((body) =>
    routeResponseMismatches(
      LibraryAllocationReservationsController,
      handler,
      body,
    ),
  );
}

async function reserveScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryAllocationReservationsService(fake.client);
  const copyHold = {
    resource_kind: 'copy' as const,
    resource_id: shapeUuid('library_copies.id'),
    borrower_id: shapeUuid('student_id'),
    borrower_type: 'student' as const,
    intent_id: shapeUuid('reserve-copy-intent'),
  };
  const licenceHold = {
    resource_kind: 'licence' as const,
    resource_id: shapeUuid('library_licences.id'),
    borrower_id: shapeUuid('staff_id'),
    borrower_type: 'staff' as const,
    intent_id: shapeUuid('reserve-licence-intent'),
  };
  // Copy: the locked copy, then its reservable state; no open loan.
  fake.queue('library_copies.findFirst', schemaRow('library_copies', mode), {
    status: 'available',
    retired_at: null,
  });
  fake.queue('library_borrowings.findFirst', null);
  const copy = await service.reserve(copyHold, SHAPE_TENANT, LIBRARIAN);
  fake.queue(
    'library_licences.findFirst',
    schemaRow('library_licences', mode, {
      expires_at: new Date('2099-01-01T00:00:00.000Z'),
      concurrency_limit: 5,
    }),
  );
  const licence = await service.reserve(licenceHold, SHAPE_TENANT, LIBRARIAN);
  fake.queue('library_licences.findFirst', schemaRow('library_licences', mode));
  replayLastIntent(fake);
  fake.queue(
    'library_reservations.findFirst',
    () => fake.created.library_reservations[1],
  );
  const replay = await service.reserve(licenceHold, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_reservations).toHaveLength(2);
  return mismatches('reserve', [copy, licence, replay]);
}

async function policyScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryAllocationReservationsService(fake.client);
  const data = {
    organization_id: SHAPE_ORG,
    hold_hours: 48,
    intent_id: shapeUuid('reservation-policy-intent'),
  };
  fake.queue('library_reservation_policy_versions.findFirst', null);
  const first = await service.publishPolicy(data, SHAPE_TENANT, LIBRARIAN);
  replayLastIntent(fake);
  fake.queue(
    'library_reservation_policy_versions.findFirst',
    () => fake.created.library_reservation_policy_versions[0],
  );
  const replay = await service.publishPolicy(data, SHAPE_TENANT, LIBRARIAN);
  expect(fake.created.library_reservation_policy_versions).toHaveLength(1);
  return mismatches('publishPolicy', [first, replay]);
}

async function cancelScenario(mode: RowMode): Promise<string[]> {
  const fake = libraryShapeFake(mode);
  const service = new LibraryAllocationReservationsService(fake.client);
  const reservationId = shapeUuid('library_reservations.id');
  const data = { intent_id: shapeUuid('cancel-intent') };
  // The scoped read needs a school; the re-read after the CAS is the whole row.
  const scoped = schemaRow('library_reservations', mode, {
    organization_id: SHAPE_ORG,
  });
  fake.queue('library_reservations.findFirst', scoped);
  const first = await service.cancel(
    reservationId,
    data,
    SHAPE_TENANT,
    LIBRARIAN,
  );
  fake.queue('library_reservations.findFirst', scoped);
  replayLastIntent(fake);
  const replay = await service.cancel(
    reservationId,
    data,
    SHAPE_TENANT,
    LIBRARIAN,
  );
  expect(fake.created.library_intents).toHaveLength(1);
  return mismatches('cancel', [first, replay]);
}

describe('INV-CONTRACT-023 library reservation responses match their published DTOs', () => {
  it('reserve: a copy hold, a licence hold and the licence hold replayed', async () => {
    expect(await forEachRowMode(reserveScenario)).toEqual([]);
  });

  it('publishPolicy: the published hold policy version and its intent replay', async () => {
    expect(await forEachRowMode(policyScenario)).toEqual([]);
  });

  it('cancel: the cancelled reservation and its intent replay', async () => {
    expect(await forEachRowMode(cancelScenario)).toEqual([]);
  });
});
