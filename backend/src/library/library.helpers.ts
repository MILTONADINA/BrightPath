import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { assertLibraryBookOrganization } from './library-organization-scope.helper';

/**
 * Minimal Prisma surface needed to resolve a borrower against a tenant. Both the
 * top-level PrismaService and a $transaction client satisfy this, so callers can
 * validate inside or outside a transaction.
 */
export type BorrowerClient = Pick<
  Prisma.TransactionClient,
  'students' | 'staff'
>;

export type BorrowingAllocationClient = Pick<
  Prisma.TransactionClient,
  'library_books' | 'library_borrowings'
>;

/**
 * Lock and re-check the polymorphic borrower immediately before allocation.
 *
 * library_borrowings.borrower_id has no student/staff FK. A plain live-row read
 * can therefore pass, then soft-delete/offboarding can commit before the loan
 * or hold INSERT, leaving an active allocation for a withdrawn person. The
 * matching lifecycle update also locks this row, so FOR UPDATE linearizes the
 * two outcomes: withdrawal wins and this rejects, or allocation commits first.
 */
export async function lockLiveLibraryBorrower(
  client: Pick<Prisma.TransactionClient, '$queryRaw'>,
  borrowerId: string,
  tenantId: string,
  borrowerType: 'student' | 'staff',
  organizationId: string,
): Promise<void> {
  const rows =
    borrowerType === 'staff'
      ? await client.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM public.staff
          WHERE id = ${borrowerId}::uuid
            AND tenant_id = ${tenantId}::uuid
            AND organization_id = ${organizationId}::uuid
            AND deleted_at IS NULL
          FOR UPDATE
        `)
      : await client.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT id FROM public.students
          WHERE id = ${borrowerId}::uuid
            AND tenant_id = ${tenantId}::uuid
            AND organization_id = ${organizationId}::uuid
            AND deleted_at IS NULL
          FOR UPDATE
        `);
  if (rows.length === 0) throw new NotFoundException('Borrower not found');
}

/**
 * Normalize a new title's denormalized stock counters.
 *
 * PostgreSQL defaults available_copies to 1 independently of total_copies. A
 * create request that supplied total_copies=20 but omitted available_copies
 * therefore exposed only one copy for lending; a request that supplied
 * available_copies > total_copies exposed phantom copies and allowed the same
 * physical stock to be over-allocated. New stock starts at the requested
 * availability, defaulting to the full total, bounded to [0, total].
 */
export function normalizeBookStockOnCreate(
  data: Prisma.library_booksUncheckedCreateInput,
): Prisma.library_booksUncheckedCreateInput {
  const total = data.total_copies ?? 1;
  const requestedAvailable = data.available_copies ?? total;
  return {
    ...data,
    total_copies: total,
    available_copies: Math.max(0, Math.min(total, requestedAvailable)),
  };
}

/**
 * Apply a locked title edit and retire its live holds in the same transaction.
 *
 * An active reservation otherwise survives `is_active=false` forever even
 * though the title can no longer be borrowed. Cancelling before the book write
 * is safe because both changes roll back together, and the caller already holds
 * the same title-row lock that reservation creation takes.
 */
export async function applyBookUpdate(
  client: Prisma.TransactionClient,
  id: string,
  tenantId: string,
  organizationId: string,
  data: Prisma.library_booksUncheckedUpdateInput,
) {
  if (data.is_active === false) {
    const now = new Date();
    await client.library_reservations.updateMany({
      where: {
        book_id: id,
        tenant_id: tenantId,
        organization_id: organizationId,
        status: 'active',
      },
      data: { status: 'cancelled', updated_at: now },
    });
  }
  return client.library_books.update({
    where: { id, tenant_id: tenantId, organization_id: organizationId },
    data,
  });
}

/**
 * R9-05: Tenant guard for the client-supplied library borrower FK.
 *
 * The DB role bypasses RLS and a bare FK only needs the row to exist in SOME
 * tenant, so a tenant-A librarian could otherwise record a borrowing/reservation
 * against a tenant-B student/staff id — the row would be stamped tenant_id=A yet
 * reference a foreign borrower (cross-tenant referential corruption / dangling
 * FK). Confirm the borrower belongs to the caller's tenant (404 on miss) BEFORE
 * the write, resolving against the correct table for the borrower_type, mirroring
 * boarding-exeat's assertStudentInTenant pattern.
 */
export async function assertBorrowerInTenant(
  client: BorrowerClient,
  borrowerId: string,
  tenantId: string,
  borrowerType: 'student' | 'staff',
): Promise<void> {
  const borrower =
    borrowerType === 'staff'
      ? await client.staff.findFirst({
          where: { id: borrowerId, tenant_id: tenantId, deleted_at: null },
          select: { id: true },
        })
      : await client.students.findFirst({
          where: { id: borrowerId, tenant_id: tenantId, deleted_at: null },
          select: { id: true },
        });
  if (!borrower) throw new NotFoundException('Borrower not found');
}

/**
 * Atomically claim one title copy before checking for a duplicate open loan.
 *
 * Allocate stock BEFORE the duplicate-loan check. The guarded decrement locks
 * this title row, so a concurrent request for the same borrower waits; after
 * the first commits, its duplicate borrowing is visible and this transaction
 * rolls its decrement back instead of issuing copy #2.
 */
export async function allocateLibraryBookCopy(
  client: BorrowingAllocationClient,
  bookId: string,
  borrowerId: string,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  const updated = await client.library_books.updateMany({
    where: {
      id: bookId,
      tenant_id: tenantId,
      organization_id: organizationId,
      is_active: true,
      available_copies: { gt: 0 },
    },
    data: { available_copies: { decrement: 1 } },
  });
  if (updated.count === 0) {
    throw new BadRequestException('No copies available for borrowing');
  }

  const existingBorrowing = await client.library_borrowings.findFirst({
    where: {
      book_id: bookId,
      borrower_id: borrowerId,
      returned_date: null,
      tenant_id: tenantId,
    },
  });
  if (existingBorrowing) {
    throw new BadRequestException('Borrower already has this book');
  }
}

/**
 * A book that has ever circulated cannot be hard-deleted — the cascade would
 * take its paid/waived fines and full loan history with it — so the delete
 * guard directs operators to withdraw it with `is_active: false` instead. That
 * remedy is only real if a retired title actually stops circulating; otherwise
 * "retiring" a lost or damaged book changes nothing observable.
 */
export function assertBookBorrowable(
  book: { is_active?: boolean | null; available_copies?: number | null } | null,
): asserts book is {
  is_active?: boolean | null;
  available_copies?: number | null;
} {
  if (!book) throw new NotFoundException('Book not found');
  if (book.is_active === false) {
    throw new BadRequestException(
      'This title has been retired and is no longer available for borrowing',
    );
  }
  if ((book.available_copies ?? 0) <= 0) {
    throw new BadRequestException('No copies available for borrowing');
  }
}

/**
 * Apply a legacy title edit with its denormalised stock counters kept
 * consistent (moved verbatim from LibraryBooksService.updateBook so the service
 * stays under its line cap). The BPA-LIBRARY copy model never reads or writes
 * these counters; they exist only for the dual-read period.
 */
export async function updateLibraryBookWithStock(
  prisma: PrismaService,
  id: string,
  tenantId: string,
  scope: ActorOrganizationScope,
  data: Prisma.library_booksUncheckedUpdateInput,
) {
  const patch: Prisma.library_booksUncheckedUpdateInput = {
    ...data,
    updated_at: new Date(),
  };
  // Keep the denormalized available_copies consistent with total_copies:
  // available must never exceed total (else the library lends copies it no
  // longer has), and a total_copies edit must carry its delta into available
  // (added copies become available; removed copies reduce it) so the on-loan
  // count (total - available) is preserved — clamped to [0, total].
  const newTotal =
    typeof data.total_copies === 'number' ? data.total_copies : undefined;
  const explicitAvail =
    typeof data.available_copies === 'number'
      ? data.available_copies
      : undefined;
  // R64: available_copies is a denormalized counter that borrow/return mutate
  // with atomic {inc/dec}. A plain read-modify-write here would clobber a
  // concurrent borrow/return that commits between the read and the write.
  // Lock the row (SELECT ... FOR UPDATE) and recompute from the LOCKED value,
  // which serializes this edit against those atomic mutations.
  return prisma.$transaction(async (tx) => {
    const locked = await tx.$queryRaw<
      Array<{
        total_copies: number | null;
        available_copies: number | null;
        organization_id: string;
      }>
    >(Prisma.sql`
      SELECT total_copies, available_copies, organization_id
      FROM public.library_books
      WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
      FOR UPDATE
    `);
    if (!locked.length) throw new NotFoundException('Book not found');
    const row = locked[0];
    assertLibraryBookOrganization(scope, row.organization_id);
    if (newTotal !== undefined) {
      const oldTotal = Number(row.total_copies ?? 0);
      const base =
        explicitAvail ??
        Number(row.available_copies ?? 0) + (newTotal - oldTotal);
      patch.available_copies = Math.max(0, Math.min(newTotal, base));
    } else if (explicitAvail !== undefined) {
      patch.available_copies = Math.max(
        0,
        Math.min(Number(row.total_copies ?? 0), explicitAvail),
      );
    }
    return applyBookUpdate(tx, id, tenantId, row.organization_id, patch);
  });
}
