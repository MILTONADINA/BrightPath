import { ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

/**
 * Cascade guard for library book hard-deletes.
 *
 * The `library_books` model has NO deleted_at column (verified against
 * backend/prisma/schema.prisma model library_books, lines 2951-2985): it carries
 * an `is_active` boolean instead, which is an accepted field on both
 * CreateBookDto and UpdateBookDto (dto/library.dto.ts:156, :274). Retiring a
 * book is therefore `PATCH /library/books/:id { is_active: false }` — a
 * supported configuration, not a workaround.
 *
 * Two of the book's child FKs are onDelete: Cascade — and they chain:
 *   library_borrowings.book_id  -> library_books.id       (Cascade)
 *   library_fines.borrowing_id  -> library_borrowings.id  (Cascade)
 * So a bare deleteMany on the book row makes Postgres cascade-delete every
 * borrowing for that book and, transitively, every fine hanging off those
 * borrowings.
 *
 * The original guard only blocked OPEN obligations (unreturned loans / pending
 * fines). That left the far worse case wide open: once every copy was returned
 * and every fine settled, the delete was allowed — and the cascade took the
 * SETTLED records with it. Fines with status='paid' (money actually collected,
 * with its paid_date) and status='waived' (a write-off someone authorised, with
 * waived_by/waived_reason) were destroyed, along with the entire borrowing
 * history. The ledger silently lost revenue that had really been banked and the
 * audit trail for every write-off. Nothing in the API can reconstruct it.
 *
 * This codebase retains financial and academic history BY DESIGN — see
 * students/student-soft-delete.helper.ts, whose soft delete cuts only ACTIVE
 * memberships and deliberately keeps money/grade records. This guard now
 * follows that same shape: a book that has ever been lent, or that carries any
 * fine in any status, can no longer be hard-deleted at all. It must be retired
 * with is_active=false, which keeps the row the borrowings and fines point at.
 *
 * A book with no circulation history whatsoever is still hard-deletable — that
 * is the data-entry-mistake path: a title catalogued in error with NO borrowing,
 * fine, legacy book_loans or reservation attached to it. Anything else cascades,
 * so anything else blocks.
 *
 * The two open-obligation counts are kept as their own queries so the 409 can
 * tell the librarian which situation they are in: an OPEN obligation is
 * actionable (take the copy back, settle the fine), whereas settled history is
 * not — retirement is the only correct move there.
 *
 * Extracted as a typedef-DI helper to keep library-books.service.ts under the
 * 200-line backend-service god-file limit.
 */
export async function assertNoActiveLibraryDependents(
  prisma: Prisma.TransactionClient,
  bookId: string,
  tenantId: string,
  organizationId: string,
): Promise<void> {
  // Every dependent table below hangs off the book, and library_borrowings,
  // library_fines and book_loans carry no organization_id of their own, so the
  // school predicate is the parent book's school.
  const bookSchool = { library_books: { organization_id: organizationId } };
  const [
    activeLoans,
    pendingFines,
    loanHistory,
    fineHistory,
    legacyLoans,
    reservations,
    titles,
  ] = await Promise.all([
    // A copy is still physically out (loan not yet returned).
    prisma.library_borrowings.count({
      where: {
        book_id: bookId,
        tenant_id: tenantId,
        returned_date: null,
        ...bookSchool,
      },
    }),
    // Collectible overdue revenue: pending fines on any borrowing of this book.
    prisma.library_fines.count({
      where: {
        tenant_id: tenantId,
        status: 'pending',
        library_borrowings: { book_id: bookId, ...bookSchool },
      },
    }),
    // EVERY borrowing ever recorded for this book — returned ones included.
    // These are the audit trail of who held the book and when.
    prisma.library_borrowings.count({
      where: { book_id: bookId, tenant_id: tenantId, ...bookSchool },
    }),
    // EVERY fine ever raised against this book in ANY status. status is a
    // nullable VARCHAR(50) with no CHECK constraint (baseline.sql:3465) whose
    // live values are 'pending' | 'paid' | 'waived' (library-circulation
    // .service.ts:159, :179), so this deliberately filters on NOTHING but the
    // tenant and the book — a NULL or future status must still block.
    prisma.library_fines.count({
      where: {
        tenant_id: tenantId,
        library_borrowings: { book_id: bookId, ...bookSchool },
      },
    }),
    // `book_loans` is a SECOND loan table that exists in the database with
    //   book_id -> library_books.id ON DELETE CASCADE   (baseline.sql:11124)
    //   fine_amount DECIMAL(10,2)                        (baseline.sql:954)
    // but has NO model in schema.prisma, so Prisma cannot see it and every
    // count above misses it. Deleting a book therefore still cascade-destroyed
    // its book_loans rows — loan history AND collected fine amounts — silently,
    // which is exactly the destruction this guard exists to prevent.
    // Raw count until the model is introspected (tenant-scoped; the table is
    // invisible to the typed client).
    prisma.$queryRaw<Array<{ n: bigint }>>`
        SELECT COUNT(*)::bigint AS n
        FROM public.book_loans
        WHERE book_id = ${bookId}::uuid AND tenant_id = ${tenantId}::uuid
          AND EXISTS (
            SELECT 1 FROM public.library_books b
            WHERE b.id = book_loans.book_id
              AND b.tenant_id = ${tenantId}::uuid
              AND b.organization_id = ${organizationId}::uuid
          )
      `,
    // library_reservations ALSO cascades from library_books
    // (schema.prisma: onDelete: Cascade; baseline.sql:12306), and unlike
    // book_loans it is fully visible to Prisma — the previous sweep simply
    // did not count it. A reservation needs no borrowing, fine or book_loans
    // row to exist (a legacy hold is written from a bookId + studentId
    // alone, and backfilled rows keep that shape), so a book that was reserved but
    // never lent read as "never lent" and its holds were cascade-deleted.
    // Counts EVERY status: `status` is a nullable VARCHAR(50) with no CHECK
    // constraint, so a NULL or future value must still block — the same
    // reasoning the fineHistory count already applies.
    prisma.library_reservations.count({
      where: { book_id: bookId, tenant_id: tenantId, ...bookSchool },
    }),
    // The copy-level custody model (library_titles / library_copies /
    // library_loans) points back at the book through library_titles.legacy_book_id,
    // a plain UUID with NO foreign key (20261018030000_bpa_library.sql:59). A
    // book that has only custody-model loans has no borrowing, fine, book_loans
    // or reservation row, so every count above reads it as unused; deleting it
    // would leave the title, its copies and their loans orphaned. Any title
    // minted from the book blocks the delete: retire the book instead.
    prisma.library_titles.count({
      where: {
        legacy_book_id: bookId,
        tenant_id: tenantId,
        organization_id: organizationId,
      },
    }),
  ]);

  if (activeLoans + pendingFines > 0) {
    throw new ConflictException(
      `Cannot delete book: ${activeLoans} active loan(s) and ${pendingFines} ` +
        `pending fine(s) reference it. Return the outstanding copies and clear ` +
        `the fines first, or set the book inactive instead of deleting it.`,
    );
  }

  if (titles > 0) {
    throw new ConflictException(
      `Cannot delete book: ${titles} catalogue title(s) with copy-level ` +
        `custody records were created from it and carry no foreign key back ` +
        `to it. Retire the book instead by setting is_active to false.`,
    );
  }

  const legacyLoanCount = Number(legacyLoans[0]?.n ?? 0);
  if (loanHistory + fineHistory + legacyLoanCount + reservations > 0) {
    throw new ConflictException(
      `Cannot delete book: it has ${loanHistory + legacyLoanCount} borrowing ` +
        `record(s), ${fineHistory} fine record(s) and ${reservations} ` +
        `reservation(s). Deleting the book would ` +
        `cascade-delete them, destroying settled (paid/waived) fines and the ` +
        `lending audit trail. Retire the book instead by setting is_active to ` +
        `false; its history stays intact.`,
    );
  }
}
