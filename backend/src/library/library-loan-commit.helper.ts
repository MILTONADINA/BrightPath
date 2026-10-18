/**
 * Committing a loan (BP-LIBRARY-LOAN-001): one custody transition on a copy.
 * Re-exported from `library-return.helper.ts`.
 */
import { randomUUID } from 'crypto';
import { BadRequestException, GoneException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';
import {
  decideCustodyTransition,
  planLoanCommit,
  type LibraryCustodyState,
} from '../common/graph-library-policy-helper';
import {
  appendLibraryAudit,
  assertLibraryActor,
  casCopyTransition,
  COPY_UNAVAILABLE_MESSAGE,
  isUniqueViolation,
  libraryConflict,
  libraryLost,
  libraryNotFound,
  libraryOk,
  libraryUnprocessable,
  libraryIntent,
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
import { lockLiveLibraryBorrower } from './library.helpers';
import {
  lockLibraryReservation,
  releaseExpiredFor,
} from './library-reservation-cancel.helper';
import type { CommitLibraryLoanDto } from './dto/library.dto';
import { readLoan } from './library-loan-view.helper';

async function dueDay(
  prisma: PrismaService,
  tenantId: string,
  value: string,
): Promise<Date> {
  let due: Date;
  try {
    due = await resolveTenantCalendarDateInput(prisma, tenantId, value);
  } catch {
    throw new BadRequestException({
      code: 'LIBRARY.LOAN.DUE_INVALID',
      message: 'The due date is not a real calendar day.',
    });
  }
  // Compared as school-local calendar days; the period itself is school policy
  // (LB-07) and is stated by the caller, never defaulted.
  const today = await resolveTenantLocalDate(prisma, tenantId);
  if (due.toISOString().slice(0, 10) < today) {
    throw libraryUnprocessable(
      'LIBRARY.LOAN.DUE_IN_PAST',
      'The due date cannot be before today.',
    );
  }
  return due;
}

/**
 * Commit one loan of one copy to one borrower of the same school, against the
 * copy's current custody version. At most one open loan exists per copy (the
 * partial unique index is the backstop); a replay with the same intent returns
 * the same loan; the loser of a race is kept as a CONFLICTED transition.
 */
export function commitLibraryLoan(
  prisma: PrismaService,
  actor: LibraryActor,
  dto: CommitLibraryLoanDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.loan.commit',
    );
    const found = await prisma.library_copies.findFirst({
      where: {
        id: dto.copy_id,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_copiesWhereInput>(scope),
      },
      select: { organization_id: true },
    });
    if (!found) {
      throw libraryNotFound('library.loan.commit', actor, 'Copy not found');
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    const borrowerRef = `${dto.borrower_type}:${dto.borrower_id}`;
    const intent = libraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.loan.commit',
        input: {
          copy_id: dto.copy_id,
          borrower: borrowerRef,
          due_on: dto.due_on,
          reservation_id: dto.reservation_id,
          expected_version: dto.expected_version,
        },
      },
      (client, id) => readLoan(client, actor.tenantId, organizationId, id),
    );
    // A delayed acknowledgement resolves the loan the first request made.
    const first = await intent.replay();
    if (first !== null) return first;
    // A borrower of another school or tenant is a uniform not-found.
    await assertBorrowerInBookOrganization(
      prisma,
      dto.borrower_id,
      actor.tenantId,
      dto.borrower_type,
      organizationId,
      'library.loan.commit',
    );
    const dueOn = await dueDay(prisma, actor.tenantId, dto.due_on);
    try {
      return await intent.run((tx) =>
        commitInTransaction(tx, ctx, dto, dueOn, borrowerRef),
      );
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

function commitInTransaction(
  tx: LibraryTx,
  ctx: LibraryCtx,
  dto: CommitLibraryLoanDto,
  dueOn: Date,
  borrowerRef: string,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const { actor, organizationId } = ctx;
    await lockLiveLibraryBorrower(
      tx,
      dto.borrower_id,
      actor.tenantId,
      dto.borrower_type,
      organizationId,
    );
    const now = new Date();
    // Lock order is reservation -> copy on every path (see lockLibraryReservation).
    if (dto.reservation_id) {
      await lockLibraryReservation(
        tx,
        actor.tenantId,
        organizationId,
        dto.reservation_id,
      );
    }
    // A hold whose time has passed has released its capacity (FR-019), whether or
    // not the sweep has recorded that yet: free the copy before it is judged, so a
    // lapsed hold neither blocks another borrower nor stays "reserved".
    await releaseExpiredFor(tx, ctx, { kind: 'COPY', id: dto.copy_id }, now);
    const copy = await tx.library_copies.findFirst({
      where: {
        id: dto.copy_id,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
      },
    });
    if (!copy) {
      throw libraryNotFound(
        'library.loan.commit',
        actor,
        'Copy not found',
        'SCOPE_MISS',
        organizationId,
      );
    }
    const reservation = dto.reservation_id
      ? await tx.library_reservations.findFirst({
          where: {
            id: dto.reservation_id,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
          },
        })
      : null;
    if (dto.reservation_id && !reservation) {
      throw libraryNotFound(
        'library.loan.commit',
        actor,
        'Reservation not found',
        'SCOPE_MISS',
        organizationId,
      );
    }
    // A legacy hold (no target or status) is not a claim on this copy.
    const claimState = reservation?.status ?? null;
    const claimTarget = reservation?.target_id ?? null;
    if (reservation && (!claimTarget || !claimState)) {
      throw libraryNotFound(
        'library.loan.commit',
        actor,
        'Reservation not found',
        'SCOPE_MISS',
        organizationId,
      );
    }
    const plan = planLoanCommit({
      callerOrganizationId: organizationId,
      copyOrganizationId: copy.organization_id,
      borrowerOrganizationId: organizationId,
      borrowerRef,
      copyId: copy.id,
      copyState: copy.custody_state as LibraryCustodyState,
      reservation:
        reservation && claimTarget && claimState
          ? {
              kind: (reservation.target_kind ?? 'COPY') as 'COPY' | 'LICENCE',
              state: claimState,
              holderRef: reservation.student_id
                ? `student:${reservation.student_id}`
                : `staff:${reservation.staff_id}`,
              expiresAt: reservation.expiry_date,
              targetId: claimTarget,
            }
          : null,
      now,
    });
    const seen = copy.custody_state;
    const lose = async (reason: string, code: string) => {
      await recordCustodyConflict(tx, ctx, {
        targetKind: 'COPY',
        targetId: copy.id,
        event: 'LOAN',
        seenState: seen,
        wantedState: 'ON_LOAN',
        expectedVersion: dto.expected_version ?? copy.version,
        reason,
      });
      return libraryLost(code, COPY_UNAVAILABLE_MESSAGE);
    };
    if (!plan.ok) {
      if (plan.reason === 'LICENCE_MISMATCH') {
        throw libraryUnprocessable(
          'LIBRARY.LOAN.LICENCE_MISMATCH',
          'A licence seat is not a physical loan.',
        );
      }
      if (plan.reason === 'STALE_RESERVATION') {
        throw new GoneException({
          code: 'LIBRARY.RESERVATION.STALE',
          message:
            'This reservation is no longer current. Check the copy and try again.',
        });
      }
      if (plan.reason === 'WRONG_SCHOOL') {
        throw libraryNotFound(
          'library.loan.commit',
          actor,
          'Copy not found',
          'SCOPE_MISS',
          organizationId,
        );
      }
      return lose(
        plan.reason === 'RESERVED_FOR_OTHER'
          ? 'RESERVED_FOR_OTHER'
          : 'COPY_NO_LONGER_AVAILABLE',
        plan.reason === 'RESERVED_FOR_OTHER'
          ? 'LIBRARY.CUSTODY.RESERVED_FOR_OTHER'
          : 'LIBRARY.CUSTODY.COPY_UNAVAILABLE',
      );
    }
    const decision = decideCustodyTransition(
      { state: seen as LibraryCustodyState, version: copy.version },
      {
        event: 'LOAN',
        expectedVersion: dto.expected_version ?? copy.version,
        claimant: borrowerRef,
        reservationHolder: plan.fulfilsReservation ? borrowerRef : null,
      },
    );
    const loanId = randomUUID();
    const applied =
      decision.outcome === 'APPLY' &&
      (await casCopyTransition(tx, ctx, {
        copy,
        event: 'LOAN',
        from: [plan.expectedState],
        to: 'ON_LOAN',
        reference: { kind: 'LOAN', id: loanId },
      }));
    if (!applied) {
      return lose(
        decision.outcome === 'CONFLICT'
          ? decision.reason
          : 'COPY_NO_LONGER_AVAILABLE',
        'LIBRARY.CUSTODY.COPY_UNAVAILABLE',
      );
    }
    await tx.library_loans.create({
      data: {
        id: loanId,
        tenant_id: actor.tenantId,
        organization_id: organizationId,
        copy_id: copy.id,
        borrower_type: dto.borrower_type,
        borrower_id: dto.borrower_id,
        due_on: dueOn,
        loaned_by: actor.userId,
        reservation_id: reservation?.id ?? null,
        intent_id: dto.intent_id,
      },
    });
    if (reservation) {
      await tx.library_reservations.updateMany({
        where: {
          id: reservation.id,
          tenant_id: actor.tenantId,
          organization_id: organizationId,
          status: 'active',
        },
        data: { status: 'fulfilled', fulfilled_date: now, updated_at: now },
      });
    }
    await appendLibraryAudit(
      tx,
      ctx,
      'library.loan.committed',
      'library_loan',
      loanId,
    );
    return libraryOk(
      await readLoan(tx, actor.tenantId, organizationId, loanId),
      loanId,
    );
  });
}
