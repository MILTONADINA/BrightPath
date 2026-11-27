import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { libraryBorrowingOrganizationWhere } from './library-organization-scope.helper';
import { auditLibraryMutation } from './library-audit.helper';

type BorrowingRow = {
  id: string;
  book_id: string | null;
  copy_id?: string | null;
  returned_date: Date | string | null;
  fine_amount?: unknown;
};

/**
 * BP-LIBRARY-RETURN-001 (US-23.6 / FR-020). A return never reads or creates
 * fine, debt or payment state. The first successful return compare-and-sets
 * the borrowing and writes one return fact; it writes no stock counter (FR-008). A duplicate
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
      include: { library_books: true, library_copies: true },
    });
    if (!borrowing) throw new NotFoundException('Borrowing record not found');
    // A copy-bound loan with no legacy book row reaches its school through its copy.
    const organizationId =
      borrowing.library_books?.organization_id ??
      borrowing.library_copies?.organization_id;
    if (!organizationId) {
      throw new NotFoundException('Borrowing record not found');
    }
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

    if (borrowing.copy_id) {
      // US-23.5: a copy-bound return appends the returned custody event; it
      // releases no legacy counter unit (the loan wrote none).
      await appendCopyReturnCustody(
        tx,
        borrowing.copy_id,
        tenantId,
        organizationId,
        actorUserId,
      );
    }
    // FR-008: a book-bound legacy return writes no available_copies counter.
    // Availability is derived from copies, open loans and reservations, so the
    // closed loan (returned_date) and the return fact are the whole release.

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
      schoolId: organizationId,
      action: 'UPDATE',
      resourceType: 'LibraryBorrowing',
      resourceId: borrowingId,
      changes: { operation: 'return', conditionDisputed },
    });
    return toReturnResult(borrowing, returnedDate, conditionDisputed);
  });
}

/**
 * Claims the copy's next custody version by compare-and-set and appends its
 * `returned` event in the caller's transaction, so the return and its custody
 * version commit together. A copy changed by a concurrent transition loses 409.
 */
async function appendCopyReturnCustody(
  tx: Prisma.TransactionClient,
  copyId: string,
  tenantId: string,
  organizationId: string,
  actorUserId: string,
) {
  const copy = await tx.library_copies.findFirst({
    where: { id: copyId, tenant_id: tenantId, organization_id: organizationId },
  });
  if (!copy) throw new NotFoundException('Copy not found');
  const nextVersion = copy.custody_version + 1;
  const claimed = await tx.library_copies.updateMany({
    where: {
      id: copyId,
      tenant_id: tenantId,
      organization_id: organizationId,
      custody_version: copy.custody_version,
    },
    data: { custody_version: nextVersion, updated_at: new Date() },
  });
  if (claimed.count !== 1) {
    throw new ConflictException('Copy custody changed; reload and retry');
  }
  await tx.library_copy_custody.create({
    data: {
      tenant_id: tenantId,
      copy_id: copyId,
      version: nextVersion,
      event: 'returned',
      condition: copy.condition,
      recorded_by: actorUserId,
    },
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

/** What a return answers on the wire: the closed loan row (no fine_amount) and the dispute fact. */
export type LibraryReturnResult = Awaited<ReturnType<typeof returnLibraryBook>>;
