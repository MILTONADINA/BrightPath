import type { Prisma } from '@prisma/client';
import { readCompleteSet } from '../common/complete-read.helper';

type Leaf = { tenant_id: string; organization_id: string };

/**
 * INV-TRUTH-004 — registration, waitlist and section decisions need EVERY row
 * of the set they read. A bare `take` would silently decide on page one, so
 * these reads walk the id keyset to exhaustion and throw at the ceiling.
 */
export const UNIVERSITY_COMPLETE_READ = {
  pageSize: 500,
  ceiling: 20_000,
} as const;

/** Cursor args for a keyset walk (the id tail is unique, so the cursor is total). */
export function idCursorArgs(cursorId: string | null): {
  cursor?: { id: string };
  skip?: number;
} {
  return cursorId ? { cursor: { id: cursorId }, skip: 1 } : {};
}

/** Every waiting position of an offering, in rank order (offer/eligibility decisions). */
export function readWaitlistPositions(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  offeringId: string,
) {
  return readCompleteSet(
    'the waitlist positions of the offering',
    (take, cursorId) =>
      tx.tertiary_waitlist_positions.findMany({
        where: { ...leaf, offering_id: offeringId },
        orderBy: [{ rank: 'asc' }, { id: 'asc' }],
        take,
        ...idCursorArgs(cursorId),
      }),
    UNIVERSITY_COMPLETE_READ,
  );
}

/** Every waitlist offer of an offering, optionally narrowed to one release. */
export function readWaitlistOffers(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  offeringId: string,
  releaseId?: string,
) {
  return readCompleteSet(
    'the waitlist offers of the offering',
    (take, cursorId) =>
      tx.tertiary_waitlist_offers.findMany({
        where: {
          ...leaf,
          offering_id: offeringId,
          ...(releaseId ? { release_id: releaseId } : {}),
        },
        orderBy: { id: 'asc' },
        take,
        ...idCursorArgs(cursorId),
      }),
    UNIVERSITY_COMPLETE_READ,
  );
}

/** Students currently holding a reserved seat in the offering. */
export function readReservedHolders(
  tx: Prisma.TransactionClient,
  tenantId: string,
  offeringId: string,
) {
  return readCompleteSet(
    'the reserved seats of the offering',
    (take, cursorId) =>
      tx.tertiary_course_reservations.findMany({
        where: {
          tenant_id: tenantId,
          offering_id: offeringId,
          outcome: 'reserved',
        },
        select: { id: true, student_id: true },
        orderBy: { id: 'asc' },
        take,
        ...idCursorArgs(cursorId),
      }),
    UNIVERSITY_COMPLETE_READ,
  );
}

/** Every section of an offering (placement decisions). */
export function readOfferingSections(
  tx: Prisma.TransactionClient,
  leaf: Leaf,
  offeringId: string,
) {
  return readCompleteSet(
    'the sections of the offering',
    (take, cursorId) =>
      tx.tertiary_offering_sections.findMany({
        where: { ...leaf, offering_id: offeringId },
        orderBy: { id: 'asc' },
        take,
        ...idCursorArgs(cursorId),
      }),
    UNIVERSITY_COMPLETE_READ,
  );
}
