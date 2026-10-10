/**
 * BPA-LIBRARY reservation lifecycle (BP-LIBRARY-RESERVE-001).
 *
 * A reservation is a claim on one copy or one licence seat. It is never a loan
 * and never a physical handover. A copy claim moves the copy AVAILABLE ->
 * RESERVED by compare-and-set; a licence seat is claimed by moving the licence
 * version while the live seat count (a count of active, unexpired claims, never
 * a stored counter) is below the concurrency limit. Cancel and expiry release
 * that capacity exactly once: the reservation status is itself a
 * compare-and-set, so a replay finds it already released and changes nothing.
 */
import { createHash, randomUUID } from 'crypto';
import {
  ForbiddenException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  decideCustodyTransition,
  deriveLicenceSeats,
  planReservationTerms,
  type LibraryCustodyState,
  type LibraryTargetKind,
} from '../common/graph-library-policy-helper';
import {
  assertLibraryActor,
  casCopyTransition,
  casLicenceVersion,
  appendLibraryAudit,
  COPY_UNAVAILABLE_MESSAGE,
  isUniqueViolation,
  LIBRARY_SYSTEM_ACTOR_ID,
  libraryConflict,
  libraryIntent,
  libraryLost,
  libraryOk,
  libraryUnprocessable,
  recordCustodyConflict,
  runLibraryIntent,
  type LibraryActor,
  type LibraryClient,
  type LibraryCtx,
  type LibraryTx,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';
import {
  assertBorrowerInBookOrganization,
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
} from './library-organization-scope.helper';
import {
  resolveLibraryBorrowerActor,
  type LibraryBorrowerRef,
} from './library-reservation-authz.guard';
import { lockLiveLibraryBorrower } from './library.helpers';
import type { CreateReservationDto } from './dto/library.dto';

const SEAT_BATCH = 50;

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
    organization_id: row.organization_id as string,
    target_kind: row.target_kind as string,
    target_id: row.target_id as string,
    student_id: row.student_id,
    staff_id: row.staff_id,
    expiry_date: row.expiry_date.toISOString(),
    status: row.status as string,
  };
}

function readReservation(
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
function derivedIntentId(...parts: string[]): string {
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
    const organizationId = reservation.organization_id as string;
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

/** Release holds on one target whose time has passed, so they cannot block a claim. */
function releaseExpiredFor(
  tx: LibraryTx,
  ctx: LibraryCtx,
  target: { kind: LibraryTargetKind; id: string },
  now: Date,
): Promise<void> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const stale = await tx.library_reservations.findMany({
      where: {
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
        target_kind: target.kind,
        target_id: target.id,
        status: 'active',
        expiry_date: { lte: now },
      },
      orderBy: { expiry_date: 'asc' },
      take: SEAT_BATCH,
    });
    const system = {
      ...ctx,
      actor: { ...ctx.actor, userId: LIBRARY_SYSTEM_ACTOR_ID },
    };
    for (const reservation of stale) {
      const released = await releaseReservation(
        tx,
        system,
        reservation,
        'expired',
        derivedIntentId(reservation.id, 'expire'),
      );
      if (released) {
        await appendLibraryAudit(
          tx,
          system,
          'library.reservation.expired',
          'library_reservation',
          reservation.id,
        );
      }
    }
  });
}

/**
 * Bounded, idempotent expiry sweep for a scheduler (OWNER job wiring is a
 * deployment concern). Each reservation is released in its own transaction by
 * its status compare-and-set, so running it twice, or concurrently, releases
 * capacity once.
 */
export function expireLibraryReservations(
  prisma: PrismaService,
  now: Date = new Date(),
  limit = SEAT_BATCH,
): Promise<number> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const due = await prisma.library_reservations.findMany({
      where: {
        target_kind: { not: null },
        status: 'active',
        expiry_date: { lte: now },
      },
      orderBy: { expiry_date: 'asc' },
      take: Math.min(Math.max(limit, 1), 100),
    });
    let released = 0;
    for (const reservation of due) {
      const ctx = {
        actor: {
          tenantId: reservation.tenant_id,
          userId: LIBRARY_SYSTEM_ACTOR_ID,
        },
        organizationId: reservation.organization_id as string,
        intentId: derivedIntentId(reservation.id, 'expire'),
      };
      const done = await prisma.$transaction(async (tx) => {
        const ok = await releaseReservation(tx, ctx, reservation, 'expired');
        if (ok) {
          await appendLibraryAudit(
            tx,
            ctx,
            'library.reservation.expired',
            'library_reservation',
            reservation.id,
          );
        }
        return ok;
      });
      if (done) released += 1;
    }
    return released;
  });
}

async function borrowerForReservation(
  prisma: PrismaService,
  actor: LibraryActor,
  organizationId: string,
  dto: CreateReservationDto,
): Promise<LibraryBorrowerRef> {
  const who = await resolveLibraryBorrowerActor(prisma, actor, organizationId);
  if (who.delegated && dto.borrower_id) {
    const borrower = {
      type: dto.borrower_type ?? 'student',
      id: dto.borrower_id,
    };
    await assertBorrowerInBookOrganization(
      prisma,
      borrower.id,
      actor.tenantId,
      borrower.type,
      organizationId,
    );
    return borrower;
  }
  if (!who.own) {
    throw new ForbiddenException('No borrower record for this account');
  }
  // Self-service is pinned to the verified caller; a named borrower that is
  // not the caller is indistinguishable from a missing one.
  if (dto.borrower_id && dto.borrower_id !== who.own.id) {
    throw new NotFoundException('Borrower not found');
  }
  return who.own;
}

export function reserveLibraryTarget(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: CreateReservationDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.reserve',
    );
    const scoped = { id: dto.target_id, tenant_id: actor.tenantId };
    const target =
      dto.target_kind === 'COPY'
        ? await prisma.library_copies.findFirst({
            where: {
              ...scoped,
              ...libraryRecordScopeWhere<Prisma.library_copiesWhereInput>(
                scope,
              ),
            },
            select: { organization_id: true },
          })
        : await prisma.library_licences.findFirst({
            where: {
              ...scoped,
              ...libraryRecordScopeWhere<Prisma.library_licencesWhereInput>(
                scope,
              ),
            },
            select: { organization_id: true, expires_at: true },
          });
    if (!target) throw new NotFoundException('Reservation target not found');
    const organizationId = target.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.reservation.create',
        input: {
          target_kind: dto.target_kind,
          target_id: dto.target_id,
          borrower_type: dto.borrower_type,
          borrower_id: dto.borrower_id,
          expires_at: dto.expires_at,
          expected_version: dto.expected_version,
        },
      },
      (client, id) =>
        readReservation(client, actor.tenantId, organizationId, id),
    );
    // A retry returns the reservation it made even after the hold has lapsed.
    const first = await intent.replay();
    if (first !== null) return first;
    const borrower = await borrowerForReservation(
      prisma,
      actor,
      organizationId,
      dto,
    );
    const terms = planReservationTerms({
      kind: dto.target_kind,
      expiresAt: new Date(dto.expires_at),
      licenceExpiresAt:
        'expires_at' in target ? (target.expires_at as Date) : undefined,
      now: new Date(),
    });
    if (!terms.ok) {
      if (terms.reason === 'LICENCE_EXPIRED') throw licenceExpired();
      throw libraryUnprocessable(
        'LIBRARY.RESERVATION.EXPIRY_NOT_FUTURE',
        'A reservation must end in the future.',
      );
    }
    try {
      return await intent.run(async (tx) => {
        await lockLiveLibraryBorrower(
          tx,
          borrower.id,
          actor.tenantId,
          borrower.type,
          organizationId,
        );
        const now = new Date();
        await releaseExpiredFor(
          tx,
          ctx,
          { kind: dto.target_kind, id: dto.target_id },
          now,
        );
        const reservationId = randomUUID();
        const claimed =
          dto.target_kind === 'COPY'
            ? await claimCopy(tx, ctx, dto, reservationId)
            : await claimLicence(tx, ctx, dto, borrower, reservationId, now);
        if (claimed !== null) return claimed;
        await tx.library_reservations.create({
          data: {
            id: reservationId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
            target_kind: dto.target_kind,
            target_id: dto.target_id,
            student_id: borrower.type === 'student' ? borrower.id : null,
            staff_id: borrower.type === 'staff' ? borrower.id : null,
            expiry_date: terms.effectiveExpiresAt,
            status: 'active',
            intent_id: dto.intent_id,
          },
        });
        await appendLibraryAudit(
          tx,
          ctx,
          'library.reservation.created',
          'library_reservation',
          reservationId,
          { target_kind: dto.target_kind },
        );
        return libraryOk(
          await readReservation(
            tx,
            actor.tenantId,
            organizationId,
            reservationId,
          ),
          reservationId,
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw libraryConflict(
          'LIBRARY.CUSTODY.COPY_UNAVAILABLE',
          COPY_UNAVAILABLE_MESSAGE,
        );
      }
      throw error;
    }
  });
}

const licenceExpired = () =>
  new GoneException({
    code: 'LIBRARY.LICENCE.EXPIRED',
    message: 'This licence has expired, so no new access can be granted.',
  });

/** Returns a lost-race result, or null when the copy is now RESERVED for this claim. */
function claimCopy(
  tx: LibraryTx,
  ctx: LibraryCtx,
  dto: CreateReservationDto,
  reservationId: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const copy = await tx.library_copies.findFirst({
      where: {
        id: dto.target_id,
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
      },
    });
    if (!copy) throw new NotFoundException('Reservation target not found');
    const decision = decideCustodyTransition(
      {
        state: copy.custody_state as LibraryCustodyState,
        version: copy.version,
      },
      {
        event: 'RESERVE',
        expectedVersion: dto.expected_version ?? copy.version,
      },
    );
    const applied =
      decision.outcome === 'APPLY' &&
      (await casCopyTransition(tx, ctx, {
        copy,
        event: 'RESERVE',
        from: ['AVAILABLE'],
        to: 'RESERVED',
        reference: { kind: 'RESERVATION', id: reservationId },
      }));
    if (applied) return null;
    await recordCustodyConflict(tx, ctx, {
      targetKind: 'COPY',
      targetId: copy.id,
      event: 'RESERVE',
      seenState: copy.custody_state,
      wantedState: 'RESERVED',
      expectedVersion: dto.expected_version ?? copy.version,
      reason:
        decision.outcome === 'CONFLICT'
          ? decision.reason
          : 'COPY_NO_LONGER_AVAILABLE',
    });
    return libraryLost(
      'LIBRARY.CUSTODY.COPY_UNAVAILABLE',
      COPY_UNAVAILABLE_MESSAGE,
    );
  });
}

function claimLicence(
  tx: LibraryTx,
  ctx: LibraryCtx,
  dto: CreateReservationDto,
  borrower: LibraryBorrowerRef,
  reservationId: string,
  now: Date,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const licence = await tx.library_licences.findFirst({
      where: {
        id: dto.target_id,
        tenant_id: ctx.actor.tenantId,
        organization_id: ctx.organizationId,
      },
    });
    if (!licence) throw new NotFoundException('Reservation target not found');
    if (licence.expires_at.getTime() <= now.getTime()) {
      throw licenceExpired();
    }
    const live = {
      tenant_id: ctx.actor.tenantId,
      organization_id: ctx.organizationId,
      target_kind: 'LICENCE',
      target_id: licence.id,
      status: 'active',
      expiry_date: { gt: now },
    };
    const held = await tx.library_reservations.findFirst({
      where: {
        ...live,
        ...(borrower.type === 'student'
          ? { student_id: borrower.id }
          : { staff_id: borrower.id }),
      },
      select: { id: true },
    });
    if (held) {
      return libraryLost(
        'LIBRARY.LICENCE.ALREADY_HELD',
        'You already hold a seat on this licence.',
      );
    }
    const seats = deriveLicenceSeats({
      concurrencyLimit: licence.concurrency_limit,
      activeSeats: await tx.library_reservations.count({ where: live }),
      expiresAt: licence.expires_at,
      now,
    });
    const claimVersion = dto.expected_version ?? licence.version;
    const stale = claimVersion !== licence.version;
    const moved =
      seats.newAccessAllowed &&
      !stale &&
      (await casLicenceVersion(tx, ctx, {
        licence,
        event: 'RESERVE',
        reference: { kind: 'RESERVATION', id: reservationId },
      }));
    if (moved) return null;
    await recordCustodyConflict(tx, ctx, {
      targetKind: 'LICENCE',
      targetId: licence.id,
      event: 'RESERVE',
      seenState: seats.exhausted ? 'RESERVED' : 'AVAILABLE',
      wantedState: 'RESERVED',
      expectedVersion: claimVersion,
      reason: stale
        ? 'VERSION_STALE'
        : seats.exhausted
          ? 'LICENCE_EXHAUSTED'
          : 'SEAT_NO_LONGER_AVAILABLE',
    });
    return libraryLost(
      'LIBRARY.LICENCE.EXHAUSTED',
      'Every seat on this licence is in use. We kept your request so a librarian can help.',
    );
  });
}

/**
 * Cancel a reservation. A replay (another cancel, or a cancel after expiry)
 * finds the reservation already released and returns its current state without
 * releasing capacity a second time.
 */
export function cancelLibraryReservation(
  prisma: PrismaService,
  actor: LibraryActor,
  reservationId: string,
  intentId: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.reserve',
    );
    const reservation = await prisma.library_reservations.findFirst({
      where: {
        id: reservationId,
        tenant_id: actor.tenantId,
        target_kind: { not: null },
        ...libraryRecordScopeWhere<Prisma.library_reservationsWhereInput>(
          scope,
        ),
      },
    });
    if (!reservation) throw new NotFoundException('Reservation not found');
    const organizationId = reservation.organization_id as string;
    const who = await resolveLibraryBorrowerActor(
      prisma,
      actor,
      organizationId,
    );
    const ownsIt =
      who.own !== null &&
      (who.own.type === 'student'
        ? reservation.student_id === who.own.id
        : reservation.staff_id === who.own.id);
    if (!who.delegated && !ownsIt) {
      throw new NotFoundException('Reservation not found');
    }
    const ctx = { actor, organizationId, intentId };
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.reservation.cancel',
        input: { reservationId },
      },
      async (tx) => {
        const released = await releaseReservation(
          tx,
          ctx,
          reservation,
          'cancelled',
        );
        if (released) {
          await appendLibraryAudit(
            tx,
            ctx,
            'library.reservation.cancelled',
            'library_reservation',
            reservationId,
          );
        }
        return libraryOk(
          await readReservation(
            tx,
            actor.tenantId,
            organizationId,
            reservationId,
          ),
          reservationId,
        );
      },
      (client, id) =>
        readReservation(client, actor.tenantId, organizationId, id),
    );
  });
}
