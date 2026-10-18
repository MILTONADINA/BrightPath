/** Reservation core helpers split from library-reservation-cancel.helper.ts. */
import { createHash } from 'crypto';
import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { planReservationRelease } from '../common/graph-library-policy-helper';
import {
  casCopyTransition,
  casLicenceVersion,
  type LibraryClient,
  type LibraryCtx,
  type LibraryTx,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';

export const SEAT_BATCH = 50;

/**
 * The school a reservation belongs to. The column is nullable only for legacy
 * hold rows (no target); one reaching a school-bound path fails closed rather
 * than carrying a null into a `::uuid` parameter or a `where` clause.
 */
export function reservationOrganizationId(row: {
  organization_id: string | null;
}): string {
  if (!row.organization_id)
    throw new NotFoundException('Reservation not found');
  return row.organization_id;
}

export function viewLibraryReservation(row: {
  id: string;
  organization_id: string | null;
  target_kind: string | null;
  target_id: string | null;
  student_id: string | null;
  staff_id: string | null;
  expiry_date: Date;
  status: string | null;
}) {
  return {
    id: row.id,
    organization_id: reservationOrganizationId(row),
    target_kind: row.target_kind as string,
    target_id: row.target_id as string,
    student_id: row.student_id,
    staff_id: row.staff_id,
    expiry_date: row.expiry_date.toISOString(),
    status: row.status as string,
  };
}

export function readReservation(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_reservations.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        organization_id: organizationId,
        target_kind: { not: null },
      },
    });
    if (!row) throw new NotFoundException('Reservation not found');
    return viewLibraryReservation(row);
  });
}

/** A deterministic UUID for a transition caused by another operation. */
export function derivedIntentId(...parts: string[]): string {
  const hex = createHash('sha256').update(parts.join('|')).digest('hex');
  return [
    hex.slice(0, 8),
    hex.slice(8, 12),
    `4${hex.slice(13, 16)}`,
    `8${hex.slice(17, 20)}`,
    hex.slice(20, 32),
  ].join('-');
}

interface ReservationRow {
  id: string;
  organization_id: string | null;
  target_kind: string | null;
  target_id: string | null;
  status: string | null;
}

/**
 * Release one reservation and the capacity it holds, exactly once.
 *
 * The status compare-and-set is the gate: when it finds the reservation no
 * longer `active` (cancelled, expired, fulfilled or already released by a
 * replay) nothing else is touched. Returns whether this call released it.
 */
export function releaseReservation(
  tx: LibraryTx,
  ctx: LibraryCtx,
  reservation: ReservationRow,
  finalStatus: 'cancelled' | 'expired',
  releaseIntentId: string = ctx.intentId,
): Promise<boolean> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const organizationId = reservationOrganizationId(reservation);
    // The kernel decides whether a release applies; the status compare-and-set
    // below is what makes it atomic, so a stale read cannot release twice.
    if (!planReservationRelease({ state: reservation.status ?? '' }).apply) {
      return false;
    }
    const moved = await tx.library_reservations.updateMany({
      where: {
        id: reservation.id,
        tenant_id: ctx.actor.tenantId,
        organization_id: organizationId,
        status: 'active',
      },
      data: { status: finalStatus, updated_at: new Date() },
    });
    if (moved.count === 0) return false;
    const releaseCtx = { ...ctx, organizationId, intentId: releaseIntentId };
    const reference = { kind: 'RESERVATION', id: reservation.id };
    if (reservation.target_kind === 'COPY') {
      const copy = await tx.library_copies.findFirst({
        where: {
          id: reservation.target_id as string,
          tenant_id: ctx.actor.tenantId,
          organization_id: organizationId,
        },
      });
      // A copy that has since moved on (lost, retired) has nothing to release.
      if (copy && copy.custody_state === 'RESERVED') {
        await casCopyTransition(tx, releaseCtx, {
          copy,
          event: 'RELEASE',
          from: ['RESERVED'],
          to: 'AVAILABLE',
          reference,
        });
      }
    } else {
      const licence = await tx.library_licences.findFirst({
        where: {
          id: reservation.target_id as string,
          tenant_id: ctx.actor.tenantId,
          organization_id: organizationId,
        },
      });
      if (licence) {
        await casLicenceVersion(tx, releaseCtx, {
          licence,
          event: 'RELEASE',
          reference,
        });
      }
    }
    return true;
  });
}

/**
 * Lock one reservation row for the rest of the transaction. Every path that
 * touches a reservation AND its copy takes them in this order - reservation first,
 * then copy - so a cancel and a loan against the same hold cannot wait on each
 * other (the cancel's release locks the reservation then the copy; a loan used to
 * lock the copy then the reservation, which PostgreSQL broke as a deadlock).
 */
export function lockLibraryReservation(
  tx: LibraryTx,
  tenantId: string,
  organizationId: string,
  reservationId: string,
): Promise<void> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    await tx.$queryRaw(Prisma.sql`
      SELECT id FROM public.library_reservations
      WHERE id = ${reservationId}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND organization_id = ${organizationId}::uuid
      FOR UPDATE`);
  });
}
