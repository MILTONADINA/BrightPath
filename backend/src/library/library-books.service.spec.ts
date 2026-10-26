import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { LibraryBooksService } from './library-books.service';
import { PrismaService } from '../prisma/prisma.service';

/**
 * deleteBook + cascade guard wiring.
 *
 * library-delete-guard.spec.ts unit-tests the guard in isolation; this file
 * proves the guard is genuinely ON the executed path of deleteBook — i.e. that
 * a book with settled-only history really cannot reach
 * prisma.library_books.deleteMany, which is the statement that triggers the
 * Postgres cascade into library_borrowings -> library_fines.
 */
describe('LibraryBooksService — deleteBook cascade guard', () => {
  let service: LibraryBooksService;
  let prisma: {
    library_books: { findFirst: jest.Mock; deleteMany: jest.Mock };
    library_borrowings: { count: jest.Mock };
    library_fines: { count: jest.Mock };
    library_reservations: { count: jest.Mock };
    library_titles: { count: jest.Mock };
    user_roles: { findMany: jest.Mock };
    $queryRaw: jest.Mock;
    $transaction: jest.Mock;
  };

  /** Queue per-model count results in the guard's Promise.all order. */
  const queueCounts = (c: {
    activeLoans: number;
    pendingFines: number; // justified: queued Prisma row count for the delete-guard test, never a fine amount.
    loanHistory: number;
    fineHistory: number; // justified: queued Prisma row count for historical fine records, never money.
  }) => {
    const borrowings = [c.activeLoans, c.loanHistory];
    const fines = [c.pendingFines, c.fineHistory];
    prisma.library_borrowings.count.mockImplementation(() =>
      Promise.resolve(borrowings.shift() ?? 0),
    );
    prisma.library_fines.count.mockImplementation(() =>
      Promise.resolve(fines.shift() ?? 0),
    );
  };

  beforeEach(async () => {
    prisma = {
      library_books: {
        findFirst: jest.fn().mockResolvedValue({ id: 'b-1' }),
        deleteMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      library_borrowings: { count: jest.fn() },
      library_fines: { count: jest.fn() },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
      },
      // book_loans is a SECOND loan table with a CASCADE FK to library_books and
      // no Prisma model, so the guard counts it with $queryRaw. Default: none.
      $queryRaw: jest
        .fn()
        .mockResolvedValueOnce([{ id: 'b-1', organization_id: 'org-1' }])
        .mockResolvedValue([{ n: BigInt(0) }]),
      // library_reservations cascades from library_books too; default none.
      library_reservations: { count: jest.fn().mockResolvedValue(0) },
      // custody-model titles point back at the book with no FK; default none.
      library_titles: { count: jest.fn().mockResolvedValue(0) },
      $transaction: jest.fn((callback: (tx: unknown) => unknown) =>
        callback(prisma),
      ),
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryBooksService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<LibraryBooksService>(LibraryBooksService);
  });

  it('hard-deletes a never-lent book (data-entry mistake path)', async () => {
    queueCounts({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
    });
    await expect(
      service.deleteBook('b-1', 'tenant-1', 'actor-1'),
    ).resolves.toEqual({
      count: 1,
    });
    expect(prisma.library_books.deleteMany).toHaveBeenCalledWith({
      where: {
        id: 'b-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
      },
    });
  });

  it('throws NotFound before touching the guard when the locked book is not in the tenant', async () => {
    prisma.$queryRaw.mockReset().mockResolvedValue([]);
    await expect(
      service.deleteBook('b-1', 'tenant-1', 'actor-1'),
    ).rejects.toThrow(NotFoundException);
    expect(prisma.library_borrowings.count).not.toHaveBeenCalled();
    expect(prisma.library_books.deleteMany).not.toHaveBeenCalled();
  });

  // ---- THE BUG ------------------------------------------------------------
  // All copies back on the shelf, all fines paid or waived. Before the fix the
  // guard saw 0 + 0 and let deleteMany run, cascading the paid/waived fine rows
  // and every borrowing record out of existence.
  it('does NOT reach deleteMany when only SETTLED fines and returned loans remain', async () => {
    queueCounts({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 12,
      fineHistory: 4,
    });
    await expect(
      service.deleteBook('b-1', 'tenant-1', 'actor-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.library_books.deleteMany).not.toHaveBeenCalled();
  });

  it('does NOT reach deleteMany when returned-loan history exists with no fines', async () => {
    queueCounts({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 1,
      fineHistory: 0,
    });
    await expect(
      service.deleteBook('b-1', 'tenant-1', 'actor-1'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.library_books.deleteMany).not.toHaveBeenCalled();
  });

  it('still blocks open obligations with the actionable message', async () => {
    queueCounts({
      activeLoans: 2,
      pendingFines: 1,
      loanHistory: 9,
      fineHistory: 5,
    });
    await expect(
      service.deleteBook('b-1', 'tenant-1', 'actor-1'),
    ).rejects.toThrow(/Return the outstanding copies/);
    expect(prisma.library_books.deleteMany).not.toHaveBeenCalled();
  });
});

/**
 * The delete guard refuses to hard-delete a circulated book (it would cascade
 * away paid/waived fines and the whole loan history) and directs the operator
 * to retire it with `is_active: false` instead. That remedy has to be REAL:
 * until these paths read the column, a "retired" book stayed listed, stayed in
 * the stats and stayed borrowable, so the offered alternative changed nothing.
 */
describe('LibraryBooksService — retirement (is_active) is an effective remedy', () => {
  let service: LibraryBooksService;
  let prisma: {
    library_books: { findMany: jest.Mock };
    user_roles: { findMany: jest.Mock };
  };

  beforeEach(async () => {
    prisma = {
      library_books: { findMany: jest.fn().mockResolvedValue([]) },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
      },
    };
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryBooksService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    service = module.get<LibraryBooksService>(LibraryBooksService);
  });

  it('hides retired titles from the catalogue listing', async () => {
    await service.findAllBooks('tenant-1', 'actor-1');

    expect(prisma.library_books.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          tenant_id: 'tenant-1',
          is_active: true,
        }),
      }),
    );
  });

  it('keeps the retirement filter alongside caller-supplied filters', async () => {
    await service.findAllBooks('tenant-1', 'actor-1', {
      category: 'fiction',
      search: 'dune',
    });

    const where = prisma.library_books.findMany.mock.calls[0][0].where;
    expect(where.is_active).toBe(true);
    expect(where.tenant_id).toBe('tenant-1');
    expect(where.category).toBe('fiction');
  });
});

describe('LibraryBooksService — create stock counters', () => {
  it('persists all declared copies as available when the client omits availability', async () => {
    const create = jest.fn().mockImplementation(({ data }) => data);
    const prisma = {
      organizations: {
        findFirst: jest.fn().mockResolvedValue({ id: 'org-1' }),
      },
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: 'org-1' }]),
      },
      library_books: { create },
    };
    const module = await Test.createTestingModule({
      providers: [
        LibraryBooksService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const service = module.get(LibraryBooksService);

    await service.createBook(
      {
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        title: 'A Grain of Wheat',
        category: 'fiction',
        total_copies: 8,
      },
      'actor-1',
    );

    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        total_copies: 8,
        available_copies: 8,
      }),
    });
  });
});

describe('LibraryBooksService — retirement cancels live holds', () => {
  it('cancels active reservations in the same locked transaction', async () => {
    const tx = {
      $queryRaw: jest.fn().mockResolvedValue([
        {
          total_copies: 3,
          available_copies: 3,
          organization_id: 'org-1',
        },
      ]),
      library_reservations: {
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      library_books: {
        update: jest.fn().mockResolvedValue({ id: 'book-1', is_active: false }),
      },
    };
    const prisma = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
      },
      $transaction: jest.fn(async (callback) => callback(tx)),
    };
    const module = await Test.createTestingModule({
      providers: [
        LibraryBooksService,
        { provide: PrismaService, useValue: prisma },
      ],
    }).compile();
    const service = module.get(LibraryBooksService);

    await service.updateBook('book-1', 'tenant-1', 'actor-1', {
      is_active: false,
    });

    expect(tx.library_reservations.updateMany).toHaveBeenCalledWith({
      where: {
        book_id: 'book-1',
        tenant_id: 'tenant-1',
        organization_id: 'org-1',
        status: 'active',
      },
      data: { status: 'cancelled', updated_at: expect.any(Date) },
    });
    expect(tx.library_books.update).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          id: 'book-1',
          tenant_id: 'tenant-1',
          organization_id: 'org-1',
        },
      }),
    );
    expect(
      tx.library_reservations.updateMany.mock.invocationCallOrder[0],
    ).toBeLessThan(tx.library_books.update.mock.invocationCallOrder[0]);
  });
});
