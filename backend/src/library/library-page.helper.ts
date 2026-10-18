import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { attachLibraryBorrowerIdentities } from './library-borrower-identity.helper';
import type { LibraryPageQueryDto } from './dto/library-list-query.dto';

/** Fetch one lookahead row; only the requested rows leave the API. */
export function libraryPageArgs(query: LibraryPageQueryDto = {}) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 25;
  return { skip: (page - 1) * limit, take: limit + 1 };
}

export function toLibraryPage<T>(rows: T[], query: LibraryPageQueryDto = {}) {
  const page = query.page ?? 1;
  const limit = query.limit ?? 25;
  // `success` keeps the global ResponseInterceptor from re-wrapping the page
  // (which would nest it as data.data / data.meta on the wire).
  return {
    success: true as const,
    data: rows.slice(0, limit),
    meta: { page, limit, hasMore: rows.length > limit },
  };
}

/** Shared ordering and page-scoped identity hydration for both borrowing lists. */
export async function readLibraryBorrowingPage(
  prisma: PrismaService,
  tenantId: string,
  where: Prisma.library_borrowingsWhereInput,
  query: LibraryPageQueryDto = {},
) {
  const { skip, take } = libraryPageArgs(query);
  const rows = await prisma.library_borrowings.findMany({
    where,
    include: { library_books: true },
    orderBy: [{ borrowed_date: 'desc' }, { id: 'desc' }],
    skip,
    take,
  });
  const result = toLibraryPage(rows, query);
  return {
    ...result,
    data: await attachLibraryBorrowerIdentities(prisma, tenantId, result.data),
  };
}
