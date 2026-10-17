import { Test } from '@nestjs/testing';
import { LibraryBooksService } from './library-books.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';
import { readAllLibraryBooks } from './library-complete-reads.helper';
import { DomainException } from '../common/errors/domain.exception';
import { LIBRARY_BOOK_READ_BUDGET } from './library-complete-reads.helper';

/**
 * INV-TRUTH-004 — the portal Library tab derives tenant-wide figures from
 * these two arrays:
 *   Total Books / Available = Σ total_copies, Σ available_copies over the
 *   catalogue; Issued = the difference; Overdue = a COUNT over the circulation
 *   list. With `take: 100` every one of those was a figure for page one only,
 *   and the circulation cap landed BEFORE the overdue predicate under
 *   `borrowed_date desc`, dropping exactly the oldest — most overdue — loans.
 */

/** Keyset page source: the cursor is the only way forward. */
function pagedFindMany<T extends { id: string }>(rows: T[]) {
  return jest.fn(
    (args: {
      take: number;
      cursor?: { id: string };
      skip?: number;
    }): Promise<T[]> => {
      const from = args.cursor
        ? rows.findIndex((r) => r.id === args.cursor!.id) + (args.skip ?? 0)
        : (args.skip ?? 0);
      return Promise.resolve(rows.slice(from, from + args.take));
    },
  );
}

describe('LibraryBooksService.findAllBooks — completeness', () => {
  const CATALOGUE = 2_500;
  const books = Array.from({ length: CATALOGUE }, (_, i) => ({
    id: `book-${String(i).padStart(5, '0')}`,
    title: `Title ${String(i).padStart(5, '0')}`,
    total_copies: 3,
    available_copies: 1,
    is_active: true,
  }));

  let service: LibraryBooksService;
  let prisma: PrismaService;
  let findMany: ReturnType<typeof pagedFindMany>;

  beforeEach(async () => {
    findMany = pagedFindMany(books);
    const module = await Test.createTestingModule({
      providers: [
        LibraryBooksService,
        {
          provide: PrismaService,
          useValue: {
            library_books: { findMany },
            user_roles: {
              findMany: jest
                .fn()
                .mockResolvedValue([
                  { role: 'librarian', organization_id: null },
                ]),
            },
          },
        },
      ],
    }).compile();
    service = module.get(LibraryBooksService);
    prisma = module.get(PrismaService);
  });

  it('REGRESSION: sums computed off this array cover the WHOLE catalogue', async () => {
    const rows = [];
    for (let page = 1; ; page++) {
      const result = await service.findAllBooks('tenant-1', 'actor-1', {
        page,
        limit: 100,
      });
      rows.push(...result.data);
      if (!result.meta.hasMore) break;
    }

    expect(rows).toHaveLength(CATALOGUE);
    // The three tiles the tab renders, computed exactly as it computes them.
    const totalBooks = rows.reduce((s, b) => s + b.total_copies, 0);
    const available = rows.reduce((s, b) => s + b.available_copies, 0);
    expect(totalBooks).toBe(CATALOGUE * 3);
    expect(available).toBe(CATALOGUE);
    expect(totalBooks - available).toBe(CATALOGUE * 2);
  });

  it('orders equal titles by a unique tail and advances the page', async () => {
    await service.findAllBooks('tenant-1', 'actor-1', { page: 1, limit: 100 });
    await service.findAllBooks('tenant-1', 'actor-1', { page: 2, limit: 100 });
    const first = findMany.mock.calls[0][0];
    expect(first.cursor).toBeUndefined();
    expect(first.orderBy).toEqual([{ title: 'asc' }, { id: 'asc' }]);
    expect(findMany.mock.calls[1][0]).toMatchObject({
      skip: 100,
      take: 101,
    });
  });

  it('keeps the retirement + caller filters on every page of the walk', async () => {
    for (let page = 1; page <= 3; page++) {
      await service.findAllBooks('tenant-1', 'actor-1', {
        category: 'fiction',
        page,
        limit: 100,
      });
    }
    expect(findMany).toHaveBeenCalledTimes(3);
    for (const [args] of findMany.mock.calls) {
      expect(args.where).toMatchObject({
        tenant_id: 'tenant-1',
        is_active: true,
        category: 'fiction',
      });
    }
  });

  it('refuses to answer at all past the ceiling (never a silent page one)', async () => {
    const huge = Array.from(
      { length: LIBRARY_BOOK_READ_BUDGET.ceiling + 1 },
      (_, i) => ({
        id: `book-${String(i).padStart(6, '0')}`,
        title: `T${i}`,
        total_copies: 1,
        available_copies: 1,
        is_active: true,
      }),
    );
    findMany.mockImplementation(pagedFindMany(huge));
    await expect(
      readAllLibraryBooks(prisma, { tenant_id: 'tenant-1', is_active: true }),
    ).rejects.toBeInstanceOf(DomainException);
  });
});

describe('LibraryBorrowingsService.findBorrowings — completeness', () => {
  const LIFETIME = 1_200;
  // Newest first, exactly as the endpoint orders them: the OLDEST loans (the
  // overdue ones) live past the old 100-row cap.
  const loans = Array.from({ length: LIFETIME }, (_, i) => ({
    id: `loan-${String(i).padStart(5, '0')}`,
    borrowed_date: new Date(Date.now() - i * 86_400_000),
    due_date: new Date(Date.now() - i * 86_400_000 + 7 * 86_400_000),
    returned_date: null,
    library_books: { id: 'book-1', title: 'T' },
  }));
  const OVERDUE_CUTOFF = 300; // loans older than this are past due
  const isOverdue = (i: number) => i >= OVERDUE_CUTOFF;

  let service: LibraryBorrowingsService;
  let findMany: ReturnType<typeof pagedFindMany>;

  beforeEach(async () => {
    findMany = pagedFindMany(loans);
    const module = await Test.createTestingModule({
      providers: [
        LibraryBorrowingsService,
        {
          provide: PrismaService,
          useValue: {
            library_borrowings: { findMany },
            tenants: {
              findUnique: jest
                .fn()
                .mockResolvedValue({ timezone: 'Africa/Nairobi' }),
            },
            user_roles: {
              findMany: jest
                .fn()
                .mockResolvedValue([
                  { role: 'librarian', organization_id: null },
                ]),
            },
          },
        },
      ],
    }).compile();
    service = module.get(LibraryBorrowingsService);
  });

  it('REGRESSION: the overdue count sees the OLDEST loans, not the newest page', async () => {
    const rows = [];
    for (let page = 1; ; page++) {
      const result = await service.findBorrowings('tenant-1', 'actor-1', {
        page,
        limit: 100,
      });
      rows.push(...result.data);
      if (!result.meta.hasMore) break;
    }

    expect(rows).toHaveLength(LIFETIME);
    const overdue = rows.filter((_, i) => isOverdue(i)).length;
    expect(overdue).toBe(LIFETIME - OVERDUE_CUTOFF);
    // The defect in one line: page one contained none of them.
    expect(rows.slice(0, 100).filter((_, i) => isOverdue(i))).toHaveLength(0);
  });

  it('walks numbered pages and keeps the tenant scope on every page', async () => {
    await service.findBorrowings('tenant-1', 'actor-1', {
      page: 1,
      limit: 100,
    });
    await service.findBorrowings('tenant-1', 'actor-1', {
      page: 2,
      limit: 100,
    });
    expect(findMany.mock.calls.length).toBeGreaterThan(1);
    for (const [args] of findMany.mock.calls) {
      expect(args.where).toMatchObject({ tenant_id: 'tenant-1' });
      expect(args.include).toEqual({ library_books: true });
      expect(args.take).toBe(101);
    }
    expect(findMany.mock.calls[1][0]).toMatchObject({
      skip: 100,
      take: 101,
    });
  });
});
