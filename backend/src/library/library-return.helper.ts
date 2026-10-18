/**
 * Circulation: loans and returns.
 *
 * BPA-LIBRARY (feature 23) loans and returns are custody transitions on a copy
 * (BP-LIBRARY-LOAN-001, BP-LIBRARY-RETURN-001). The legacy borrowing return at
 * the bottom stays for the dual-read period but no longer creates a fine: a fine
 * exists only as a policy-versioned obligation assessed by a person (FR-021).
 */
import { randomUUID } from 'crypto';
import {
  BadRequestException,
  GoneException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
} from '../common/tenant-timezone.util';
import {
  decideCustodyTransition,
  planLoanCommit,
  planReturn,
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
  libraryBorrowingOrganizationWhere,
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
} from './library-organization-scope.helper';
import { lockLiveLibraryBorrower } from './library.helpers';
import {
  lockLibraryReservation,
  releaseExpiredFor,
} from './library-reservation-cancel.helper';
import type {
  CommitLibraryLoanDto,
  RecordLibraryReturnDto,
} from './dto/library.dto';

export function viewLibraryLoan(
  row: {
    id: string;
    organization_id: string;
    copy_id: string;
    borrower_type: string;
    borrower_id: string;
    due_on: Date;
    loaned_at: Date;
    returned_at: Date | null;
    return_condition: string | null;
    condition_disputed: boolean;
  },
  duplicate?: boolean,
) {
  return {
    id: row.id,
    organization_id: row.organization_id,
    copy_id: row.copy_id,
    borrower_type: row.borrower_type,
    borrower_id: row.borrower_id,
    due_on: row.due_on.toISOString().slice(0, 10),
    loaned_at: row.loaned_at.toISOString(),
    returned_at: row.returned_at ? row.returned_at.toISOString() : null,
    return_condition: row.return_condition,
    condition_disputed: row.condition_disputed,
    ...(duplicate === undefined ? {} : { duplicate }),
  };
}

/**
 * `duplicate` is set when the caller knows it (the first run of a return); a
 * `{ replayOf }` reproduces it for a retry: the return that recorded the loan
 * holds its own intent, every other intent saw an already-returned loan.
 */
function readLoan(
  client: LibraryClient,
  tenantId: string,
  organizationId: string,
  id: string,
  duplicate?: boolean | { replayOf: string },
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    const row = await client.library_loans.findFirst({
      where: { id, tenant_id: tenantId, organization_id: organizationId },
    });
    if (!row) throw new NotFoundException('Loan not found');
    return viewLibraryLoan(
      row,
      typeof duplicate === 'object'
        ? row.return_intent_id !== duplicate.replayOf
        : duplicate,
    );
  });
}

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

/**
 * Record a physical return. It reads no fine, debt or payment state: a borrower
 * who owes a fine returns exactly like any other (FR-020). A duplicate return
 * (a double scan, or a retry under a new intent) finds the loan already returned,
 * releases nothing and answers with the first result.
 */
export function recordLibraryReturn(
  prisma: PrismaService,
  actor: LibraryActor,
  loanId: string,
  dto: RecordLibraryReturnDto,
) {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    assertLibraryActor(actor);
    const scope = await resolveLibraryCapabilityScope(
      prisma,
      actor.tenantId,
      actor.userId,
      'library.return.record',
    );
    const found = await prisma.library_loans.findFirst({
      where: {
        id: loanId,
        tenant_id: actor.tenantId,
        ...libraryRecordScopeWhere<Prisma.library_loansWhereInput>(scope),
      },
      select: { organization_id: true },
    });
    if (!found) {
      throw libraryNotFound('library.return.record', actor, 'Loan not found');
    }
    const organizationId = found.organization_id;
    const ctx = { actor, organizationId, intentId: dto.intent_id };
    return runLibraryIntent(
      prisma,
      {
        ...ctx,
        operation: 'library.return.record',
        input: {
          loanId,
          condition: dto.condition,
          disputed: dto.condition_disputed === true,
          note: dto.condition_note,
        },
      },
      async (tx) => {
        const loan = await tx.library_loans.findFirst({
          where: {
            id: loanId,
            tenant_id: actor.tenantId,
            organization_id: organizationId,
          },
        });
        if (!loan) {
          throw libraryNotFound(
            'library.return.record',
            actor,
            'Loan not found',
            'SCOPE_MISS',
            organizationId,
          );
        }
        const plan = planReturn({
          loanReturnedAt: loan.returned_at,
          conditionDisputed: dto.condition_disputed,
        });
        const now = new Date();
        const moved =
          plan.action === 'RECORD'
            ? await tx.library_loans.updateMany({
                where: {
                  id: loanId,
                  tenant_id: actor.tenantId,
                  organization_id: organizationId,
                  returned_at: null,
                },
                data: {
                  returned_at: now,
                  returned_by: actor.userId,
                  return_intent_id: dto.intent_id,
                  return_condition: dto.condition ?? null,
                  condition_disputed: plan.conditionDispute === 'SEPARATE_FACT',
                  condition_note: dto.condition_note ?? null,
                  updated_at: now,
                },
              })
            : { count: 0 };
        if (moved.count === 0) {
          // A double scan finds the loan already returned: nothing is released
          // and the first result is replayed (counted as a duplicate, after commit).
          return libraryOk(
            await readLoan(tx, actor.tenantId, organizationId, loanId, true),
            loanId,
            'duplicate',
          );
        }
        await releaseCopyOnReturn(tx, ctx, loan.copy_id, loanId);
        await appendLibraryAudit(
          tx,
          ctx,
          'library.return.recorded',
          'library_loan',
          loanId,
          {
            condition_disputed: plan.conditionDispute === 'SEPARATE_FACT',
          },
        );
        return libraryOk(
          await readLoan(tx, actor.tenantId, organizationId, loanId, false),
          loanId,
        );
      },
      (client, id) =>
        readLoan(client, actor.tenantId, organizationId, id, {
          replayOf: dto.intent_id,
        }),
    );
  });
}

/** Availability is released by the same compare-and-set every transition uses. */
function releaseCopyOnReturn(
  tx: LibraryTx,
  ctx: LibraryCtx,
  copyId: string,
  loanId: string,
): Promise<void> {
  return requireAppliedSchema(LIBRARY_FEATURE, LIBRARY_MIGRATION, async () => {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const copy = await tx.library_copies.findFirst({
        where: {
          id: copyId,
          tenant_id: ctx.actor.tenantId,
          organization_id: ctx.organizationId,
        },
      });
      if (!copy || !['ON_LOAN', 'LOST'].includes(copy.custody_state)) return;
      const released = await casCopyTransition(tx, ctx, {
        copy,
        event: 'RETURN',
        from: ['ON_LOAN', 'LOST'],
        to: 'AVAILABLE',
        reference: { kind: 'LOAN', id: loanId },
      });
      if (released) return;
    }
    // The whole return rolls back rather than leave a returned loan holding a copy.
    throw libraryConflict(
      'LIBRARY.CUSTODY.VERSION_STALE',
      'The copy changed while the return was recorded. Try the return again.',
    );
  });
}

/**
 * LEGACY borrowing return (kept for the dual-read period). It no longer assesses
 * a fine: the daily fine constant is gone (FR-021, SC-004), so a late return
 * creates no money fact. `fineAmount` stays in the response as exact zero so the
 * published contract does not change.
 */
export async function returnLibraryBook(
  prisma: PrismaService,
  borrowingId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const returnedDate = await resolveTenantLocalDate(prisma, tenantId);
  const updatedBorrowing = await prisma.$transaction(async (tx) => {
    const borrowing = await tx.library_borrowings.findFirst({
      where: {
        id: borrowingId,
        tenant_id: tenantId,
        ...libraryBorrowingOrganizationWhere(scope),
      },
      include: { library_books: true },
    });
    if (!borrowing) throw new NotFoundException('Borrowing record not found');
    if (borrowing.returned_date) {
      throw new BadRequestException('Book already returned');
    }
    const transitioned = await tx.library_borrowings.updateMany({
      where: {
        id: borrowingId,
        tenant_id: tenantId,
        book_id: borrowing.book_id,
        library_books: {
          organization_id: borrowing.library_books.organization_id,
        },
        returned_date: null,
      },
      data: { returned_date: returnedDate },
    });
    if (transitioned.count === 0) {
      throw new BadRequestException('Book already returned');
    }
    // Legacy stock counter; BPA-LIBRARY availability is derived from copies.
    await tx.$executeRaw`
      UPDATE library_books
      SET available_copies = LEAST(available_copies + 1, total_copies),
          updated_at = now()
      WHERE id = ${borrowing.book_id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND organization_id = ${borrowing.library_books.organization_id}::uuid`;
    return { ...borrowing, returned_date: returnedDate, fine_amount: null };
  });
  // One canonical response field for the (now always zero) assessed fine.
  const { fine_amount: storedFineAmount, ...returnedBorrowing } =
    updatedBorrowing;
  void storedFineAmount;
  return { ...returnedBorrowing, fineAmount: '0.00' };
}
