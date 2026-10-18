import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CompleteReadBudget,
  readCompleteSet,
} from '../common/complete-read.helper';

/**
 * INV-TRUTH-004 — the library list reads that feed DERIVED figures.
 *
 * Both endpoints return a bare array, and the portal Library tab reduces those
 * arrays into tenant-wide totals: `total_copies`/`available_copies` sums and
 * their difference ("Issued") from the catalogue, an overdue COUNT from the
 * circulation list. With `take: 100` the catalogue sums covered only the
 * alphabetically-first 100 titles, and — worse — the circulation cap was
 * applied BEFORE the overdue predicate under `borrowed_date desc`, so the rows
 * dropped were exactly the OLDEST loans, the population most likely to be
 * overdue. A 60-book overdue backlog rendered as "0".
 *
 * The response shape cannot carry `meta.hasMore`, so these reads are complete
 * (INV-TRUTH-006 ceiling included) rather than capped.
 */
export const LIBRARY_BOOK_READ_BUDGET: CompleteReadBudget = {
  pageSize: 1_000,
  ceiling: 20_000,
};

export const LIBRARY_BORROWING_READ_BUDGET: CompleteReadBudget = {
  pageSize: 1_000,
  ceiling: 25_000,
};

/** Every catalogue row matching `where`, ordered by title with a unique tail. */
export function readAllLibraryBooks(
  prisma: PrismaService,
  where: Prisma.library_booksWhereInput,
) {
  return readCompleteSet(
    'this catalogue',
    (take, cursorId) =>
      prisma.library_books.findMany({
        where,
        orderBy: [{ title: 'asc' }, { id: 'asc' }],
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    LIBRARY_BOOK_READ_BUDGET,
  );
}

/** Every borrowing matching `where`, newest first with a unique tail. */
export function readAllLibraryBorrowings(
  prisma: PrismaService,
  where: Prisma.library_borrowingsWhereInput,
) {
  return readCompleteSet(
    'this borrowing history',
    (take, cursorId) =>
      prisma.library_borrowings.findMany({
        where,
        include: { library_books: true },
        orderBy: [{ borrowed_date: 'desc' }, { id: 'desc' }],
        take,
        ...(cursorId ? { cursor: { id: cursorId }, skip: 1 } : {}),
      }),
    LIBRARY_BORROWING_READ_BUDGET,
  );
}
