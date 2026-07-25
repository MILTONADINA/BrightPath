import { ConflictException } from '@nestjs/common';
import { assertNoActiveLibraryDependents } from './library-delete-guard';
import { PrismaService } from '../prisma/prisma.service';

/**
 * The guard fires four counts, in this Promise.all order:
 *   0: library_borrowings — active loans   (returned_date: null)
 *   1: library_fines      — pending fines  (status: 'pending')
 *   2: library_borrowings — ALL loan history
 *   3: library_fines      — ALL fine history (any status, incl. paid/waived)
 *
 * makePrisma() dispatches per-model by call order so a test can say "no open
 * obligations, but 3 paid fines exist" — the exact state that used to let a
 * hard delete cascade-wipe collected money.
 */
function makePrisma(counts: {
  activeLoans: number;
  pendingFines: number;
  loanHistory: number;
  fineHistory: number;
}) {
  const borrowingCalls: unknown[] = [];
  const fineCalls: unknown[] = [];
  const borrowingResults = [counts.activeLoans, counts.loanHistory];
  const fineResults = [counts.pendingFines, counts.fineHistory];
  const prisma = {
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

  it('allows the hard delete for a book that was never lent and has no fines', async () => {
    const { prisma } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
    });
    await expect(
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT),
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
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT),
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
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT),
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
      assertNoActiveLibraryDependents(makePrisma(settled).prisma, BOOK, TENANT),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      assertNoActiveLibraryDependents(makePrisma(settled).prisma, BOOK, TENANT),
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
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT),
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
      assertNoActiveLibraryDependents(prisma, BOOK, TENANT),
    ).rejects.toThrow(/is_active/);
  });

  it('counts the history queries tenant-scoped and unfiltered by fine status', async () => {
    const { prisma, borrowingCalls, fineCalls } = makePrisma({
      activeLoans: 0,
      pendingFines: 0,
      loanHistory: 0,
      fineHistory: 0,
    });
    await assertNoActiveLibraryDependents(prisma, BOOK, TENANT);

    // Open-obligation probes (unchanged contract).
    expect(borrowingCalls[0]).toEqual({
      where: { book_id: BOOK, tenant_id: TENANT, returned_date: null },
    });
    expect(fineCalls[0]).toEqual({
      where: {
        tenant_id: TENANT,
        status: 'pending',
        library_borrowings: { book_id: BOOK },
      },
    });

    // History probes: tenant-scoped (rule 4) and status-agnostic, so a paid,
    // waived or NULL-status fine still blocks.
    expect(borrowingCalls[1]).toEqual({
      where: { book_id: BOOK, tenant_id: TENANT },
    });
    expect(fineCalls[1]).toEqual({
      where: { tenant_id: TENANT, library_borrowings: { book_id: BOOK } },
    });
    expect(fineCalls[1]).not.toHaveProperty('where.status');
  });
});
