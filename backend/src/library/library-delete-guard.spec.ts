import { ConflictException } from '@nestjs/common';
import { assertNoActiveLibraryDependents } from './library-delete-guard';
import { PrismaService } from '../prisma/prisma.service';

/**
 * The guard fires five counts, in this Promise.all order:
 *   0: library_borrowings — active loans   (returned_date: null)
 *   1: library_fines      — pending fines  (status: 'pending')
 *   2: library_borrowings — ALL loan history
 *   3: library_fines      — ALL fine history (any status, incl. paid/waived)
 *   4: book_loans via $queryRaw — a SECOND loan table with a CASCADE FK to
 *      library_books and a fine_amount column, which has NO Prisma model, so
 *      the typed counts above cannot see it at all.
 *   5: library_reservations — ALSO cascades from library_books, and unlike
 *      book_loans is fully Prisma-visible; it was simply never counted.
 *
 * makePrisma() dispatches per-model by call order so a test can say "no open
 * obligations, but 3 paid fines exist" — the exact state that used to let a
 * hard delete cascade-wipe collected money.
 */
function makePrisma(counts: {
  activeLoans: number;
  pendingFines: number; // justified: Prisma row count for pending fine records, never a fine amount.
  loanHistory: number;
  fineHistory: number; // justified: Prisma row count for historical fine records, never money.
  legacyLoans?: number;
  reservations?: number;
  titles?: number;
}) {
  const borrowingCalls: unknown[] = [];
  const fineCalls: unknown[] = [];
  const borrowingResults = [counts.activeLoans, counts.loanHistory];
  const fineResults = [counts.pendingFines, counts.fineHistory];
  const prisma = {
    library_reservations: {
      count: jest.fn().mockResolvedValue(counts.reservations ?? 0),
    },
    library_titles: {
      count: jest.fn().mockResolvedValue(counts.titles ?? 0),
    },
    $queryRaw: jest
      .fn()
      .mockResolvedValue([{ n: BigInt(counts.legacyLoans ?? 0) }]),
    library_borrowings: {
      count: jest.fn((args: unknown) => {
        borrowingCalls.push(args);
        return Promise.resolve(borrowingResults.shift() ?? 0);
      }),
    },
    library_fines: {
      count: jest.fn((args: unknown) => {
        fineCalls.push(args);
        return Promise.resolve(fineResults.shift() ?? 0);
      }),
    },
  };
  return {
    prisma: prisma as unknown as PrismaService,
    borrowingCalls,
    fineCalls,
  };
}

describe('assertNoActiveLibraryDependents', () => {
  const BOOK = 'book-1';
  const TENANT = 'tenant-1';
  const SCHOOL = 'org-1';

  it('blocks a book that has a custody-model title (library_titles.legacy_book_id has no foreign key, so nothing else counts it)', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
      titles: 1,
    });
    await expect(
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT, SCHOOL),
    ).rejects.toThrow(ConflictException);
    expect(
      (prisma as unknown as { library_titles: { count: jest.Mock } })
        .library_titles.count,
    ).toHaveBeenCalledWith({
      where: {
        legacy_book_id: BOOK,
        tenant_id: TENANT,
        organization_id: SCHOOL,
      },
    });
  });

  it('allows the hard delete for a book that was never lent and has no fines', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
    });
    await expect(
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT, SCHOOL),
    ).resolves.toBeUndefined();
  });

  it('blocks when a copy is still out (open obligation message)', async () => {
    const { prisma } = makePrisma({
      activeLoans: 1,
      pendingFines: 0,
      loanHistory: 4,
      fineHistory: 0,
    });
    await expect(
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT, SCHOOL),
    ).rejects.toThrow(/1 active loan\(s\)/);
  });

  it('blocks when a pending fine is outstanding (open obligation message)', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 2,
      loanHistory: 3,
      fineHistory: 2,
    });
    await expect(
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT, SCHOOL),
    ).rejects.toThrow(/2 pending fine\(s\)/);
  });

  // ---- THE REGRESSION THIS GUARD EXISTS FOR -------------------------------
  // Every copy returned, every fine settled. The OLD guard passed here and the
  // book was hard-deleted, cascade-destroying the paid/waived fine rows.
  it('blocks the hard delete when SETTLED (paid/waived) fines exist, even with zero open obligations', async () => {
    const settled = {
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 6,
      fineHistory: 3,
    };
    // Fresh prisma per assertion: makePrisma() drains its queued counts.
    await expect(
      assertNoActiveLibraryDependents(
        makePrisma(settled).prisma,
        BOOK,
        TENANT,
        SCHOOL,
      ),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      assertNoActiveLibraryDependents(
        makePrisma(settled).prisma,
        BOOK,
        TENANT,
        SCHOOL,
      ),
    ).rejects.toThrow(/3 fine record\(s\)/);
  });

  it('blocks the hard delete when only returned-loan history exists (no fines at all)', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 6,
      fineHistory: 0,
    });
    await expect(
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT, SCHOOL),
    ).rejects.toThrow(/6 borrowing record\(s\)/);
  });

  it('points the caller at is_active retirement rather than deletion', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 1,
      fineHistory: 1,
    });
    await expect(
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT, SCHOOL),
    ).rejects.toThrow(/is_active/);
  });

  it('counts the history queries tenant-scoped and unfiltered by fine status', async () => {
    const { prisma, borrowingCalls, fineCalls } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
    });
    await assertNoActiveLibraryDependents(prisma, BOOK, TENANT, SCHOOL);

    // Open-obligation probes (unchanged contract).
    expect(borrowingCalls[0]).toEqual({
      where: {
        book_id: BOOK,
        tenant_id: TENANT,
        returned_date: null,
        library_books: { organization_id: SCHOOL },
      },
    });
    expect(fineCalls[0]).toEqual({
      where: {
        tenant_id: TENANT,
        status: 'pending',
        library_borrowings: {
          book_id: BOOK,
          library_books: { organization_id: SCHOOL },
        },
      },
    });

    // History probes: tenant-scoped (rule 4) and status-agnostic, so a paid,
    // waived or NULL-status fine still blocks.
    expect(borrowingCalls[1]).toEqual({
      where: {
        book_id: BOOK,
        tenant_id: TENANT,
        library_books: { organization_id: SCHOOL },
      },
    });
    expect(fineCalls[1]).toEqual({
      where: {
        tenant_id: TENANT,
        library_borrowings: {
          book_id: BOOK,
          library_books: { organization_id: SCHOOL },
        },
      },
    });
    expect(fineCalls[1]).not.toHaveProperty('where.status');
  });
});

/**
 * book_loans is invisible to Prisma (no model in schema.prisma) yet carries
 *   book_id -> library_books.id ON DELETE CASCADE   (baseline.sql:11124)
 *   fine_amount DECIMAL(10,2)                        (baseline.sql:954)
 * so a book with ONLY book_loans history looked completely clean to every typed
 * count in this guard, and deleting it cascade-destroyed that history — loan
 * records and collected fine amounts — silently. That is precisely the
 * destruction the guard was written to prevent, reaching it through a table the
 * ORM cannot see.
 */
describe('assertNoActiveLibraryDependents — the invisible book_loans table', () => {
  it('blocks a delete when ONLY legacy book_loans history exists', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
      legacyLoans: 4,
    });

    await expect(
      assertNoActiveLibraryDependents(
        prisma as unknown as PrismaService,
        'book-1',
        'tenant-1',
        'org-1',
      ),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('counts legacy loans toward the history figure the operator is shown', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 2,
      fineHistory: 0,
      legacyLoans: 3,
    });

    await expect(
      assertNoActiveLibraryDependents(
        prisma as unknown as PrismaService,
        'book-1',
        'tenant-1',
        'org-1',
      ),
    ).rejects.toThrow('5 borrowing record(s)');
  });

  it('scopes the raw count by BOTH book and tenant (service_role bypasses RLS)', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
      legacyLoans: 0,
    });

    await assertNoActiveLibraryDependents(
      prisma as unknown as PrismaService,
      'book-1',
      'tenant-1',
      'org-1',
    );

    const call = (prisma as unknown as { $queryRaw: jest.Mock }).$queryRaw.mock
      .calls[0];
    expect(call).toBeDefined();
    // Tagged-template call: the values array carries the bound parameters.
    // The SQL text itself must bind the parent book's school.
    expect((call[0] as string[]).join('?')).toMatch(
      /b\.organization_id = \?::uuid/,
    );
    expect(call.slice(1)).toEqual(['book-1', 'tenant-1', 'tenant-1', 'org-1']);
  });
});

/**
 * library_reservations cascades from library_books too
 * (schema.prisma: onDelete: Cascade; baseline.sql:12306) — and unlike
 * book_loans it is fully Prisma-visible; the previous sweep simply never
 * counted it. A reservation requires no borrowing, fine or book_loans row to
 * exist (a legacy hold is written from a bookId + studentId alone, and
 * backfilled rows keep that shape), so a book that was RESERVED but never LENT read as "never lent" and
 * its holds were cascade-deleted with no record they existed.
 */
describe('assertNoActiveLibraryDependents — reservations also cascade', () => {
  it('blocks a delete when ONLY reservations exist (never lent, never fined)', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
      legacyLoans: 0,
      reservations: 2,
    });

    await expect(
      assertNoActiveLibraryDependents(
        prisma as unknown as PrismaService,
        'book-1',
        'tenant-1',
        'org-1',
      ),
    ).rejects.toThrow('2 reservation(s)');
  });

  // `status` is a nullable VARCHAR(50) with no CHECK constraint, so filtering on
  // status:'active' would let a NULL or future value through — the same
  // reasoning the fineHistory count already applies.
  it('counts EVERY reservation status, not just active ones', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
      legacyLoans: 0,
      reservations: 0,
    });

    await assertNoActiveLibraryDependents(
      prisma as unknown as PrismaService,
      'book-1',
      'tenant-1',
      'org-1',
    );

    const call = (
      prisma as unknown as { library_reservations: { count: jest.Mock } }
    ).library_reservations.count.mock.calls[0][0];
    expect(call.where).toEqual({
      book_id: 'book-1',
      tenant_id: 'tenant-1',
      library_books: { organization_id: 'org-1' },
    });
    expect(call.where.status).toBeUndefined();
  });
});
