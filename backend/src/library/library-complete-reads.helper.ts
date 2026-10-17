import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  CompleteReadBudget,
  readCompleteSet,
} from '../common/complete-read.helper';

/**
 * Internal complete-read budgets retained for explicitly bounded materialization.
 * Public catalogue and borrowing routes use library-page.helper.ts; portal views
 * walk those pages and apply the same collection ceilings before deriving totals.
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
