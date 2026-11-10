import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import {
  assertBorrowerInBookOrganization,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { lockLiveLibraryBorrower } from './library.helpers';
import { createAuditedLibraryLoan } from './library-audit.helper';
import { libraryIntentDigest } from './library-intent.helper';
import {
  LibraryCustodyConflictException,
  recordLibraryIntentConflict,
  runLibraryCustodyIntent,
  type LibraryConflictContext,
} from './library-intent-conflict.helper';
import { claimLoanReservation } from './library-loan-reservation.helper';

/**
 * FR-017 / BP-LIBRARY-LOAN-001. A loan binds one copy and one borrower at the
 * copy's current custody version, inside one transaction:
 *  - the copy is claimed by a compare-and-set on custody_version, so a stale
 *    read or a concurrent checkout of the same copy loses with 409;
 *  - the borrower must belong to the copy's school (a sibling school reads as
 *    absent) and is locked live before the claim;
 *  - the loan row, its custody event and its audit row commit with the claim.
 *    A partial unique index allows at most one open loan per copy, so a race that
 *    slips past the version check still ends as 409, never a second loan.
 * A copy-bound loan writes no legacy availability counter (US-23.5): the copy's
 * custody version is the availability state, and its return appends a returned
 * custody event instead of releasing a counter unit.
 */
export async function commitLibraryCopyLoan(
  prisma: PrismaService,
  args: {
    copyId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    dueDate: Date;
    borrowedDate: Date | string;
    expectedVersion: number;
    intentId: string;
    reservationId?: string;
    tenantId: string;
    actorUserId: string;
  },
) {
  const { copyId, borrowerId, borrowerType, tenantId, actorUserId } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    'admin',
    'librarian',
  ]);
  const digest = libraryIntentDigest('loan.commit', {
    copy_id: copyId,
    borrower_id: borrowerId,
    borrower_type: borrowerType,
    due_date: args.dueDate.toISOString(),
    expected_version: args.expectedVersion,
    // Present only when a reservation is named, so a loan without one keeps
    // the digest of an intent recorded before the field existed.
    ...(args.reservationId ? { reservation_id: args.reservationId } : {}),
  });
  let conflict: LibraryConflictContext | undefined;
  return prisma
    .$transaction(async (tx) => {
      const copy = await tx.library_copies.findFirst({
        where: {
          id: copyId,
          tenant_id: tenantId,
          ...requiredOrganizationRecordScopeWhere(scope),
        },
      });
      if (!copy) throw new NotFoundException('Copy not found');
      const intentScope = {
        tenantId,
        organizationId: copy.organization_id,
        operation: 'loan.commit',
        intentId: args.intentId,
      };
      conflict = { scope: intentScope, digest, resourceId: copyId };
      return runLibraryCustodyIntent(
        tx,
        intentScope,
        digest,
        async () => {
          if (copy.status !== 'available') {
            throw new LibraryCustodyConflictException(
              'copy_unavailable',
              'Copy is not available for loan',
            );
          }
          if (copy.custody_version !== args.expectedVersion) {
            throw new LibraryCustodyConflictException(
              'custody_version_changed',
              'Copy custody changed; reload and retry',
            );
          }
          // BP-LIBRARY-LOAN-DUAL-READ-001: the copy is the loanable unit and its
          // title is derived through title_id. A legacy book row is linked when one
          // circulates for the title, for dual-read; it is not required.
          const book = await tx.library_books.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: copy.organization_id,
              title_id: copy.title_id,
              is_active: true,
            },
            select: { id: true },
          });
          await assertBorrowerInBookOrganization(
            tx,
            borrowerId,
            tenantId,
            borrowerType,
            copy.organization_id,
          );
          await lockLiveLibraryBorrower(
            tx,
            borrowerId,
            tenantId,
            borrowerType,
            copy.organization_id,
          );
          if (args.reservationId) {
            await claimLoanReservation(tx, {
              reservationId: args.reservationId,
              copy,
              tenantId,
              borrowerId,
              borrowerType,
              now: new Date(),
            });
          }
          const nextVersion = args.expectedVersion + 1;
          const claimed = await tx.library_copies.updateMany({
            where: {
              id: copyId,
              tenant_id: tenantId,
              organization_id: copy.organization_id,
              status: 'available',
              custody_version: args.expectedVersion,
            },
            data: { custody_version: nextVersion, updated_at: new Date() },
          });
          if (claimed.count !== 1) {
            throw new LibraryCustodyConflictException(
              'custody_version_changed',
              'Copy custody changed; reload and retry',
            );
          }
          const loan = await createAuditedLibraryLoan(
            tx,
            {
              book_id: book?.id ?? null,
              borrower_id: borrowerId,
              borrower_type: borrowerType,
              borrowed_date: args.borrowedDate,
              due_date: args.dueDate,
              tenant_id: tenantId,
              issued_by: actorUserId,
              copy_id: copyId,
            },
            copy.organization_id,
          );
          await tx.library_copy_custody.create({
            data: {
              tenant_id: tenantId,
              copy_id: copyId,
              version: nextVersion,
              event: 'loaned',
              condition: copy.condition,
              recorded_by: actorUserId,
            },
          });
          return loan;
        },
        (resourceId) =>
          tx.library_borrowings.findFirst({
            where: { id: resourceId, tenant_id: tenantId },
          }),
      );
    })
    .catch(async (err: unknown) => {
      // The partial unique index on open loans decides a race that passed the
      // version read; the loser is a conflict, not a 500, and is stored as a
      // CONFLICTED intent (FR-013).
      const failure =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
          ? new LibraryCustodyConflictException(
              'copy_on_loan',
              'Copy is already on loan; reload and retry',
            )
          : err;
      await recordLibraryIntentConflict(prisma, conflict, failure);
      throw failure;
    });
}
