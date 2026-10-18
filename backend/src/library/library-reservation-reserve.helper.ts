/** Reservation reserve helpers split from library-reservation-cancel.helper.ts. */
import { randomUUID } from 'crypto';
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
  LIBRARY_HOLD_CEILING_DAYS,
  planReservationTerms,
  type LibraryCustodyState,
} from '../common/graph-library-policy-helper';
import {
  assertLibraryActor,
  casCopyTransition,
  casLicenceVersion,
  appendLibraryAudit,
  COPY_UNAVAILABLE_MESSAGE,
  isUniqueViolation,
  libraryConflict,
  libraryIntent,
  libraryLost,
  libraryNotFound,
  libraryOk,
  libraryUnprocessable,
  recordCustodyConflict,
  type LibraryActor,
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
import { readReservation } from './library-reservation-core.helper';
import { releaseExpiredFor } from './library-reservation-expiry.helper';

/**
 * Who the hold is for, and whether a desk role is acting for them. A borrower
 * reserving for themselves ("self-service") gets the tighter hold ceiling.
 */
async function borrowerForReservation(
  prisma: PrismaService,
  actor: LibraryActor,
  organizationId: string,
  dto: CreateReservationDto,
): Promise<{ borrower: LibraryBorrowerRef; selfService: boolean }> {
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
      'library.reservation.create',
    );
    return { borrower, selfService: false };
  }
  if (!who.own) {
    throw new ForbiddenException('No borrower record for this account');
  }
  // Self-service is pinned to the verified caller; a named borrower that is
  // not the caller is indistinguishable from a missing one.
  if (dto.borrower_id && dto.borrower_id !== who.own.id) {
    throw libraryNotFound(
      'library.reservation.create',
      actor,
      'Borrower not found',
      'STANDING_MISS',
    );
  }
  return { borrower: who.own, selfService: !who.delegated };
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
    if (!target) {
      throw libraryNotFound(
        'library.reservation.create',
        actor,
        'Reservation target not found',
      );
    }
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
    const { borrower, selfService } = await borrowerForReservation(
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
      maxHoldDays: selfService
        ? LIBRARY_HOLD_CEILING_DAYS.SELF_SERVICE
        : LIBRARY_HOLD_CEILING_DAYS.DESK,
    });
    if (!terms.ok) {
      if (terms.reason === 'LICENCE_EXPIRED') throw licenceExpired();
      if (terms.reason === 'EXPIRY_TOO_FAR') {
        throw libraryUnprocessable(
          'LIBRARY.RESERVATION.EXPIRY_TOO_FAR',
          'A hold cannot end that far ahead. Choose an earlier end date.',
        );
      }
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
