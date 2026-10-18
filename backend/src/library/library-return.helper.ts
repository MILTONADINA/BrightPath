/**
 * Circulation: loans and returns.
 *
 * BPA-LIBRARY (feature 23) loans and returns are custody transitions on a copy
 * (BP-LIBRARY-LOAN-001, BP-LIBRARY-RETURN-001). The legacy borrowing return at
 * the bottom stays for the dual-read period but no longer creates a fine: a fine
 * exists only as a policy-versioned obligation assessed by a person (FR-021).
 */
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { requireAppliedSchema } from '../common/pending-schema.helper';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { planReturn } from '../common/graph-library-policy-helper';
import {
  appendLibraryAudit,
  assertLibraryActor,
  casCopyTransition,
  libraryConflict,
  libraryNotFound,
  libraryOk,
  runLibraryIntent,
  type LibraryActor,
  type LibraryCtx,
  type LibraryTx,
  LIBRARY_FEATURE,
  LIBRARY_MIGRATION,
} from './library.helper';
import {
  libraryBorrowingOrganizationWhere,
  libraryRecordScopeWhere,
  resolveLibraryCapabilityScope,
} from './library-organization-scope.helper';
import type { RecordLibraryReturnDto } from './dto/library.dto';
import { readLoan } from './library-loan-view.helper';

export { viewLibraryLoan } from './library-loan-view.helper';
export { commitLibraryLoan } from './library-loan-commit.helper';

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
