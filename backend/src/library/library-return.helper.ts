import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { libraryBorrowingOrganizationWhere } from './library-organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';

type BorrowingRow = {
  id: string;
  book_id: string;
  returned_date: Date | string | null;
  fine_amount?: unknown;
};

/**
 * BP-LIBRARY-RETURN-001 (US-23.6 / FR-020). A return never reads or creates
 * fine, debt or payment state. The first successful return compare-and-sets
 * the borrowing, releases stock once and writes one return fact. A duplicate
 * return (sequential or lost in a race) replays that stored fact.
 */
export async function returnLibraryBook(
  prisma: PrismaService,
  borrowingId: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  actorUserId: string,
  conditionDisputed = false,
) {
  const returnedDate = await resolveTenantLocalDate(prisma, tenantId);
  return prisma.$transaction(async (tx) => {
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
      return replayFirstReturn(tx, borrowing, tenantId);
    }

    const transitioned = await tx.library_borrowings.updateMany({
      where: {
        id: borrowingId,
        tenant_id: tenantId,
        book_id: borrowing.book_id,
        returned_date: null,
      },
      data: { returned_date: returnedDate },
    });
    // A concurrent first return won the compare-and-set: replay its result.
    if (transitioned.count === 0) {
      return replayFirstReturn(tx, borrowing, tenantId);
    }

    await tx.$executeRaw`
      UPDATE library_books
      SET available_copies = LEAST(available_copies + 1, total_copies),
          updated_at = now()
      WHERE id = ${borrowing.book_id}::uuid
        AND tenant_id = ${tenantId}::uuid
        AND organization_id = ${borrowing.library_books.organization_id}::uuid`;

    await tx.library_return_facts.create({
      data: {
        tenant_id: tenantId,
        borrowing_id: borrowingId,
        returned_date: returnedDate,
        condition_disputed: conditionDisputed,
        recorded_by: actorUserId,
      },
    });
    await auditLibraryMutation(tx, {
      tenantId,
      actorUserId,
      schoolId: borrowing.library_books.organization_id,
      action: 'UPDATE',
      resourceType: 'LibraryBorrowing',
      resourceId: borrowingId,
      changes: { operation: 'return', conditionDisputed },
    });
    return toReturnResult(borrowing, returnedDate, conditionDisputed);
  });
}

async function replayFirstReturn(
  tx: Prisma.TransactionClient,
  borrowing: BorrowingRow,
  tenantId: string,
) {
  const fact = await tx.library_return_facts.findFirst({
    where: { tenant_id: tenantId, borrowing_id: borrowing.id },
  });
  // A return recorded before the return-fact table existed has no stored
  // first result to replay; refuse rather than invent one.
  if (!fact) throw new BadRequestException('Book already returned');
  return toReturnResult(
    borrowing,
    toDateOnly(fact.returned_date),
    fact.condition_disputed,
  );
}

function toDateOnly(value: Date | string): string {
  return typeof value === 'string' ? value : value.toISOString().slice(0, 10);
}

function toReturnResult<T extends BorrowingRow>(
  row: T,
  returnedDate: string,
  conditionDisputed: boolean,
) {
  // Legacy fine_amount storage is never part of the return response.
  const { fine_amount: storedFineAmount, ...returned } = row;
  void storedFineAmount;
  return { ...returned, returned_date: returnedDate, conditionDisputed };
}
