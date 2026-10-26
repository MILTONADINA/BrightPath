import { Prisma } from '@prisma/client';
import { LibraryBooksService } from './library-books.service';
import { PrismaService } from '../prisma/prisma.service';

function deferred() {
  let resolve!: () => void;
  const promise = new Promise<void>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}

describe('LibraryBooksService delete/borrow serialization', () => {
  const BOOK = '11111111-1111-4111-8111-111111111111';
  const TENANT = '22222222-2222-4222-8222-222222222222';

  function statefulPrisma() {
    let bookExists = true;
    let bookLockHeld = false;
    let guardReads = 0;
    const borrowings: Array<{
      id: string;
      book_id: string;
      tenant_id: string;
      notes: string;
    }> = [];
    const guardsReadZero = deferred();
    const borrowCommitted = deferred();
    const lockReleased = deferred();

    const recordGuardRead = () => {
      guardReads += 1;
      if (guardReads === 6) guardsReadZero.resolve();
    };
    const queryText = (query: Prisma.Sql | TemplateStringsArray) =>
      Array.isArray(query)
        ? query.join('')
        : (query as Prisma.Sql).strings.join('');
    const isLockQuery = (query: Prisma.Sql | TemplateStringsArray) =>
      queryText(query).includes('FOR UPDATE');

    const prisma: any = {
      user_roles: {
        findMany: jest
          .fn()
          .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
      },
      library_books: {
        findFirst: jest.fn(async ({ where }: any) =>
          bookExists && where.id === BOOK && where.tenant_id === TENANT
            ? { id: BOOK, tenant_id: TENANT }
            : null,
        ),
        deleteMany: jest.fn(async ({ where }: any) => {
          if (!bookLockHeld) await borrowCommitted.promise;
          const count =
            bookExists && where.id === BOOK && where.tenant_id === TENANT
              ? 1
              : 0;
          if (count === 1) {
            bookExists = false;
            // Mirrors the real ON DELETE CASCADE that destroys the racing loan.
            borrowings.splice(0, borrowings.length);
          }
          return { count };
        }),
      },
      library_borrowings: {
        count: jest.fn(async () => {
          const count = borrowings.length;
          recordGuardRead();
          return count;
        }),
      },
      library_fines: {
        count: jest.fn(async () => {
          recordGuardRead();
          return 0;
        }),
      },
      library_reservations: {
        count: jest.fn(async () => {
          recordGuardRead();
          return 0;
        }),
      },
      library_titles: {
        count: jest.fn(async () => {
          recordGuardRead();
          return 0;
        }),
      },
      $queryRaw: jest.fn(async (query: Prisma.Sql | TemplateStringsArray) => {
        if (isLockQuery(query)) {
          bookLockHeld = true;
          return bookExists ? [{ id: BOOK, organization_id: 'org-1' }] : [];
        }
        recordGuardRead();
        return [{ n: BigInt(0) }];
      }),
      $transaction: jest.fn(async (callback: (tx: any) => Promise<unknown>) => {
        try {
          return await callback(prisma);
        } finally {
          bookLockHeld = false;
          lockReleased.resolve();
        }
      }),
    };

    const concurrentBorrow = async () => {
      // Writer B starts from the same visible parent while delete writer D has
      // already observed all dependent counts as zero.
      const sawBook = bookExists;
      await guardsReadZero.promise;
      if (bookLockHeld) await lockReleased.promise;
      if (!sawBook || !bookExists) {
        throw new Error('BOOK-DELETED-BEFORE-LIVE-LOAN');
      }
      const loan = {
        id: '33333333-3333-4333-8333-333333333333',
        book_id: BOOK,
        tenant_id: TENANT,
        notes: 'LIVE-LOAN-WRITER-B-AUDIT',
      };
      borrowings.push(loan);
      borrowCommitted.resolve();
      return loan;
    };

    return {
      prisma: prisma as PrismaService,
      concurrentBorrow,
      borrowings,
      bookExists: () => bookExists,
    };
  }

  it('never reports a live loan committed and then cascade-deletes its history', async () => {
    const db = statefulPrisma();
    const service = new LibraryBooksService(db.prisma);

    const [deleted, borrowed] = await Promise.allSettled([
      service.deleteBook(BOOK, TENANT, 'actor-1'),
      db.concurrentBorrow(),
    ]);

    expect(deleted).toMatchObject({
      status: 'fulfilled',
      value: { count: 1 },
    });
    expect(borrowed).toMatchObject({
      status: 'rejected',
      reason: expect.objectContaining({
        message: 'BOOK-DELETED-BEFORE-LIVE-LOAN',
      }),
    });
    expect(db.bookExists()).toBe(false);
    expect(db.borrowings).toHaveLength(0);
  });
});
