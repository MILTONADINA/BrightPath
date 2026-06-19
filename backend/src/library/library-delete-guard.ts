import { ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/**
 * R11-06 cascade guard for library book hard-deletes.
 *
 * The `library_books` model has no deleted_at column (it carries an `is_active`
 * flag instead, which findAllBooks already treats as the soft-disable path).
 * Two of its child FKs are onDelete: Cascade — and they chain:
 *   library_borrowings.book_id      -> library_books.id   (Cascade)
 *   library_fines.borrowing_id      -> library_borrowings.id (Cascade)
 * So a bare deleteMany on the book row makes Postgres cascade-delete every
 * borrowing for that book — including ACTIVE loans (returned_date IS NULL, a
 * student is still physically holding a copy) — and, transitively, every fine
 * hanging off those borrowings, including status='pending' overdue fines, which
 * are collectible revenue. Both the loan audit trail and the money are lost
 * irreversibly and silently.
 *
 * Mirrors academic-delete-guard (R9-10) / alumni-delete-guard (R10-08): count
 * tenant-scoped dependents and block the delete with a 409 when any exist, so
 * the caller must return/close the loans (and clear the fines) first, or
 * soft-disable the book via is_active=false instead. Returned loans with no
 * outstanding fines are intentionally NOT blockers — they are closed history
 * the librarian may legitimately want to purge with the book; the guard only
 * protects open obligations (a book still out, or money still owed).
 *
 * Extracted as a typedef-DI helper to keep library-books.service.ts under the
 * 200-line backend-service god-file limit.
 */
export async function assertNoActiveLibraryDependents(
  prisma: PrismaService,
  bookId: string,
  tenantId: string,
): Promise<void> {
  const [activeLoans, pendingFines] = await Promise.all([
    // A copy is still physically out (loan not yet returned).
    prisma.library_borrowings.count({
      where: { book_id: bookId, tenant_id: tenantId, returned_date: null },
    }),
    // Collectible overdue revenue: pending fines on any borrowing of this book.
    prisma.library_fines.count({
      where: {
        tenant_id: tenantId,
        status: 'pending',
        library_borrowings: { book_id: bookId },
      },
    }),
  ]);

  const total = activeLoans + pendingFines;
  if (total > 0) {
    throw new ConflictException(
      `Cannot delete book: ${activeLoans} active loan(s) and ${pendingFines} ` +
        `pending fine(s) reference it. Return the outstanding copies and clear ` +
        `the fines first, or set the book inactive instead of deleting it.`,
    );
  }
}
