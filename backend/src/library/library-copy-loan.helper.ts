import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PrismaService } from '../prisma/prisma.service';
import { requiredOrganizationRecordScopeWhere } from '../common/organization-scope.helper';
import {
  assertBorrowerInBookOrganization,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import {
  allocateLibraryBookCopy,
  lockLiveLibraryBorrower,
} from './library.helpers';
import { createAuditedLibraryLoan } from './library-audit.helper';
import { libraryIntentDigest, runLibraryIntent } from './library-intent.helper';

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
 * The title's availability counter is decremented through the same allocation
 * the prototype loan uses, so the legacy counter stays consistent until step 5.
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
    tenantId: string;
    actorUserId: string;
  },
) {
  const { copyId, borrowerId, borrowerType, tenantId, actorUserId } = args;
  const scope = await resolveLibraryActorScope(prisma, tenantId, actorUserId, [
    'admin',
    'librarian',
  ]);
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
      return runLibraryIntent(
        tx,
        {
          tenantId,
          organizationId: copy.organization_id,
          operation: 'loan.commit',
          intentId: args.intentId,
        },
        libraryIntentDigest('loan.commit', {
          copy_id: copyId,
          borrower_id: borrowerId,
          borrower_type: borrowerType,
          due_date: args.dueDate.toISOString(),
          expected_version: args.expectedVersion,
        }),
        async () => {
          if (copy.status !== 'available') {
            throw new ConflictException('Copy is not available for loan');
          }
          if (copy.custody_version !== args.expectedVersion) {
            throw new ConflictException(
              'Copy custody changed; reload and retry',
            );
          }
          const book = await tx.library_books.findFirst({
            where: {
              tenant_id: tenantId,
              organization_id: copy.organization_id,
              title_id: copy.title_id,
              is_active: true,
            },
            select: { id: true },
          });
          if (!book) {
            throw new NotFoundException('No circulating title for this copy');
          }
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
            throw new ConflictException(
              'Copy custody changed; reload and retry',
            );
          }
          await allocateLibraryBookCopy(
            tx,
            book.id,
            borrowerId,
            tenantId,
            copy.organization_id,
          );
          const loan = await createAuditedLibraryLoan(
            tx,
            {
              book_id: book.id,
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
    .catch((err: unknown) => {
      // The partial unique index on open loans decides a race that passed the
      // version read; the loser is a conflict, not a 500.
      if (
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === 'P2002'
      ) {
        throw new ConflictException(
          'Copy is already on loan; reload and retry',
        );
      }
      throw err;
    });
}
