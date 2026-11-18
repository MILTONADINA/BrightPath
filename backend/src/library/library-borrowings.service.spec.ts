import { Test, TestingModule } from '@nestjs/testing';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('LibraryBorrowingsService', () => {
  let service: LibraryBorrowingsService;

  const mockPrismaService = {
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
    },
    library_books: {
      findFirst: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    library_borrowings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    library_fines: {
      create: jest.fn(),
    },
    // resolveTenantLocalDate -> resolveTenantTimezone reads tenants.timezone on
    // the ROOT client (outside $transaction) for the @db.Date day-boundary fix
    // (borrowed_date / returned_date).
    tenants: {
      findUnique: jest.fn().mockResolvedValue({ timezone: 'Africa/Nairobi' }),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryBorrowingsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<LibraryBorrowingsService>(LibraryBorrowingsService);
    mockPrismaService.tenants.findUnique.mockResolvedValue({
      timezone: 'Africa/Nairobi',
    });
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('returnBook', () => {
    // R5-19 + R4-20: returnBook now runs EVERYTHING inside one interactive
    // ($transaction(cb)) transaction — the borrowing read, the already-returned
    // guard, the compare-and-set mark-returned (updateMany WHERE returned_date
    // IS NULL), the stock bump AND the overdue fine all share one tx so the
    // double-return race cannot double-increment stock and a fine-create
    // failure rolls the whole thing back. This helper drives the callback with
    // a tx mock and exposes each tx-scoped handle for assertions.
    function mockReturnTransaction(
      borrowing: any,
      opts?: {
        transitionCount?: number;
        firstReturn?: {
          returned_date: Date | string;
          condition_disputed: boolean;
        };
      },
    ) {
      const txFindFirst = jest.fn().mockResolvedValue(borrowing);
      const txUpdateMany = jest
        .fn()
        .mockResolvedValue({ count: opts?.transitionCount ?? 1 });
      const txBookUpdate = jest.fn().mockResolvedValue({});
      // R74: the available_copies bump is now a raw LEAST(...) UPDATE (capped at
      // total_copies), issued via tx.$executeRaw instead of library_books.update.
      const txExecuteRaw = jest.fn().mockResolvedValue(1);
      // BP-LIBRARY-RETURN-001: the first return is a stored fact; a duplicate
      // return replays it. library_fines.create is kept only as a tripwire that
      // no return path may reach.
      const txFineCreate = jest.fn().mockResolvedValue({ id: 'f-1' });
      const txFactFindFirst = jest
        .fn()
        .mockResolvedValue(opts?.firstReturn ?? null);
      const txFactCreate = jest.fn().mockResolvedValue({ id: 'rf-1' });
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          library_borrowings: {
            findFirst: txFindFirst,
            updateMany: txUpdateMany,
          },
          library_return_facts: {
            findFirst: txFactFindFirst,
            create: txFactCreate,
          },
          library_books: {
            update: txBookUpdate,
          },
          library_fines: {
            create: txFineCreate,
          },
          $executeRaw: txExecuteRaw,
        };
        return cb(txMock);
      });
      return {
        txFindFirst,
        txUpdateMany,
        txBookUpdate,
        txExecuteRaw,
        txFineCreate,
        txFactFindFirst,
        txFactCreate,
      };
    }

    it('should return a book and write no available_copies counter (not overdue, FR-008)', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: new Date('2099-12-31'),
        library_books: { id: 'b-1', organization_id: 'org-1' },
      };
      const { txBookUpdate, txExecuteRaw } = mockReturnTransaction(borrowing);

      const result = await service.returnBook(
        'bor-1',
        'tenant-1',
        'librarian-1',
      );

      expect(result.returned_date).toBeDefined();
      expect(result.conditionDisputed).toBe(false);
      expect(result).not.toHaveProperty('fineAmount');
      expect(result).not.toHaveProperty('fine_amount');
      // FR-008: availability is derived; the return writes no counter at all.
      expect(txExecuteRaw).not.toHaveBeenCalled();
      expect(txBookUpdate).not.toHaveBeenCalled();
    });

    // R76 finding #6: returned_date is a @db.Date column. The transition write
    // (and the echoed-back row) must store the tenant-local calendar date, not
    // the raw `new Date()` instant which truncates to the UTC day near local
    // midnight. At 2026-06-15T23:30Z Africa/Nairobi (UTC+3) is 2026-06-16.
    it('R76#6: stamps returned_date as the tenant-local @db.Date (not the UTC day)', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00Z'));
      try {
        const borrowing = {
          id: 'bor-1',
          book_id: 'b-1',
          borrower_id: 'student-1',
          borrower_type: 'student',
          returned_date: null,
          due_date: new Date('2099-12-31'),
          library_books: { id: 'b-1', organization_id: 'org-1' },
        };
        const { txUpdateMany } = mockReturnTransaction(borrowing);

        const result = await service.returnBook(
          'bor-1',
          'tenant-1',
          'librarian-1',
        );

        expect(mockPrismaService.tenants.findUnique).toHaveBeenCalledWith({
          where: { id: 'tenant-1' },
          select: { timezone: true },
        });
        // The compare-and-set write persists the EAT calendar date string.
        const updateArg = txUpdateMany.mock.calls[0][0];
        expect(updateArg.data.returned_date).toBe('2026-06-16');
        // ...and the echoed-back row carries the same tenant-local date.
        expect(result.returned_date).toBe('2026-06-16');
      } finally {
        jest.useRealTimers();
      }
    });

    it('should throw NotFoundException when borrowing not found', async () => {
      mockReturnTransaction(null);

      await expect(
        service.returnBook('bad-id', 'tenant-1', 'librarian-1'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when book already returned', async () => {
      mockReturnTransaction({
        id: 'bor-1',
        returned_date: new Date(),
        library_books: { id: 'b-1', organization_id: 'org-1' },
      });

      await expect(
        service.returnBook('bor-1', 'tenant-1', 'librarian-1'),
      ).rejects.toThrow(BadRequestException);
    });

    // R5-19 regression: the mark-returned transition is a compare-and-set
    // (updateMany WHERE returned_date IS NULL). When a CONCURRENT return has
    // already won the race the row is no longer un-returned, so updateMany
    // returns count===0. This call must then REJECT and — critically — must
    // NOT increment available_copies (no double-increment of physical stock).
    it('should replay the first return and NOT bump stock when a concurrent return won the CAS (count=0)', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: new Date('2099-12-31'),
        library_books: { id: 'b-1', organization_id: 'org-1' },
      };
      const { txBookUpdate, txFineCreate, txFactCreate, txExecuteRaw } =
        mockReturnTransaction(borrowing, {
          transitionCount: 0,
          firstReturn: {
            returned_date: '2026-06-16',
            condition_disputed: false,
          },
        });

      const result = await service.returnBook(
        'bor-1',
        'tenant-1',
        'librarian-1',
      );

      // BP-LIBRARY-RETURN-001 (US-23.6): the loser replays the stored first
      // result instead of a 400; it must not touch inventory, fines or facts.
      expect(result.returned_date).toBe('2026-06-16');
      expect(result.conditionDisputed).toBe(false);
      expect(txBookUpdate).not.toHaveBeenCalled();
      expect(txExecuteRaw).not.toHaveBeenCalled();
      expect(txFactCreate).not.toHaveBeenCalled();
      expect(txFineCreate).not.toHaveBeenCalled();
    });

    // R5-19 regression: the compare-and-set transition AND the row read both
    // happen on the tx-scoped handle (inside $transaction), never on the root
    // prisma client — otherwise the read/guard is racy again. updateMany must
    // be scoped by id + tenant_id + returned_date: null.
    it('should read and transition the borrowing INSIDE the transaction (no racy root-client read)', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: new Date('2099-12-31'),
        library_books: { id: 'b-1', organization_id: 'org-1' },
      };
      const { txFindFirst, txUpdateMany } = mockReturnTransaction(borrowing);

      await service.returnBook('bor-1', 'tenant-1', 'librarian-1');

      expect(txFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'bor-1',
            tenant_id: 'tenant-1',
            OR: [
              { library_books: {} },
              { book_id: null, library_copies: { is: {} } },
            ],
          }),
        }),
      );
      expect(txUpdateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'bor-1',
            tenant_id: 'tenant-1',
            book_id: 'b-1',
            returned_date: null,
          },
        }),
      );
      // No racy read on the non-transactional root prisma client.
      expect(
        mockPrismaService.library_borrowings.findFirst,
      ).not.toHaveBeenCalled();
    });

    it('should not create a fine for an overdue return (BP-LIBRARY-RETURN-001)', async () => {
      const pastDue = new Date('2026-01-01');
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: pastDue,
        library_books: { id: 'b-1', organization_id: 'org-1' },
      };
      const { txFineCreate, txFactCreate } = mockReturnTransaction(borrowing);

      const result = await service.returnBook(
        'bor-1',
        'tenant-1',
        'librarian-1',
      );

      // The return is recorded independently of any fine: no fine field on the
      // response, no fine row, and the return fact carries no money.
      expect(result).not.toHaveProperty('fineAmount');
      expect(txFineCreate).not.toHaveBeenCalled();
      expect(mockPrismaService.library_fines.create).not.toHaveBeenCalled();
      expect(txFactCreate).toHaveBeenCalledWith({
        data: expect.not.objectContaining({ amount: expect.anything() }),
      });
    });

    // R4-20 regression: the overdue fine MUST be created on the same tx handle
    // passed to $transaction(cb) — never on the root prisma client outside the
    // transaction. Before the fix the fine was created after/outside the
    // atomic return, so a fine-create failure silently lost revenue. This test
    // fails if the fine is ever moved back onto the non-transactional client.
    it('should record the return fact INSIDE the same transaction (atomic)', async () => {
      const pastDue = new Date('2026-01-01');
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: pastDue,
        library_books: { id: 'b-1', organization_id: 'org-1' },
      };
      const { txFactCreate } = mockReturnTransaction(borrowing);

      await service.returnBook('bor-1', 'tenant-1', 'librarian-1', true);

      // The return fact is written via the tx-scoped handle, with the disputed
      // condition recorded as its own boolean...
      expect(txFactCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            tenant_id: 'tenant-1',
            borrowing_id: 'bor-1',
            condition_disputed: true,
            recorded_by: 'librarian-1',
          }),
        }),
      );
      // ...and never via the non-transactional root prisma client.
      expect(mockPrismaService.library_fines.create).not.toHaveBeenCalled();
    });

    it('should roll back the return when the return fact write fails', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: new Date('2026-01-01'),
        library_books: { id: 'b-1', organization_id: 'org-1' },
      };
      // The fact write throws inside the tx; because it shares the transaction,
      // the whole return must reject (and thus roll back) rather than commit a
      // returned book with no recorded return fact.
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue(borrowing),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          library_books: {
            update: jest.fn().mockResolvedValue({}),
          },
          $executeRaw: jest.fn().mockResolvedValue(1), // R74 stock cap (LEAST)
          library_return_facts: {
            findFirst: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockRejectedValue(new Error('constraint')),
          },
        };
        return cb(txMock);
      });

      await expect(
        service.returnBook('bor-1', 'tenant-1', 'librarian-1'),
      ).rejects.toThrow('constraint');
    });

    it('should handle null due_date when checking overdue (?? arm)', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'staff',
        returned_date: null,
        due_date: null,
        library_books: { id: 'b-1', organization_id: 'org-1' },
      };
      const { txFineCreate } = mockReturnTransaction(borrowing);

      const result = await service.returnBook(
        'bor-1',
        'tenant-1',
        'librarian-1',
      );

      expect(result).not.toHaveProperty('fineAmount');
      expect(result.conditionDisputed).toBe(false);
      expect(txFineCreate).not.toHaveBeenCalled();
      expect(mockPrismaService.library_fines.create).not.toHaveBeenCalled();
    });

    // Branch: line 125 `fine > 0 && borrower_type === 'student'` — a STAFF
    // borrower who returns late accrues a fine amount on the borrowing row
    // (fine > 0) but the fine ROW is only persisted for students, so the
    // second && arm is false and no library_fines.create runs. This exercises
    // the false arm of the borrower_type check while fine > 0 is true.
    it('records no fine for a STAFF borrower returning late; no counter is written (BP-LIBRARY-RETURN-001, FR-008)', async () => {
      const pastDue = new Date('2026-01-01');
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'staff-1',
        borrower_type: 'staff',
        returned_date: null,
        due_date: pastDue,
        library_books: { id: 'b-1', organization_id: 'org-1' },
      };
      const { txFineCreate, txExecuteRaw } = mockReturnTransaction(borrowing);

      const result = await service.returnBook(
        'bor-1',
        'tenant-1',
        'librarian-1',
      );

      // A late return is not a fine: no fine amount on the response...
      expect(result).not.toHaveProperty('fineAmount');
      // ...and no fine row for a staff borrower or any other borrower.
      expect(txFineCreate).not.toHaveBeenCalled();
      // FR-008: no available_copies counter is written on return.
      expect(txExecuteRaw).not.toHaveBeenCalled();
    });
  });

  describe('findBorrowings', () => {
    it('should return borrowings for a tenant', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([
        { id: 'bor-1' },
      ]);

      const result = await service.findBorrowings('tenant-1', 'librarian-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by borrowerId', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', 'librarian-1', {
        borrowerId: 'b-1',
      });

      expect(
        mockPrismaService.library_borrowings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ borrower_id: 'b-1' }),
        }),
      );
    });

    it('should filter by bookId', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', 'librarian-1', {
        bookId: 'b-1',
      });

      expect(
        mockPrismaService.library_borrowings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ book_id: 'b-1' }),
        }),
      );
    });

    // Regression: the Borrower Type filter (student/staff) must reach the
    // where clause — it was silently dropped before the end-to-end wiring.
    it('should filter by borrowerType', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', 'librarian-1', {
        borrowerType: 'staff',
      });

      expect(
        mockPrismaService.library_borrowings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ borrower_type: 'staff' }),
        }),
      );
    });

    it('should filter by status=borrowed (returned_date is null)', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', 'librarian-1', {
        status: 'borrowed',
      });

      expect(
        mockPrismaService.library_borrowings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ returned_date: null }),
        }),
      );
    });

    it('should filter by status=returned (returned_date is not null)', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', 'librarian-1', {
        status: 'returned',
      });

      expect(
        mockPrismaService.library_borrowings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ returned_date: { not: null } }),
        }),
      );
    });

    it('should filter by status=overdue', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', 'librarian-1', {
        status: 'overdue',
      });

      expect(
        mockPrismaService.library_borrowings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            returned_date: null,
            due_date: expect.objectContaining({ lt: expect.any(Date) }),
          }),
        }),
      );
    });

    // Locking regression (@db.Date off-by-one): due_date is a calendar date at
    // UTC midnight, so the overdue boundary must be the tenant-local
    // start-of-today (UTC-midnight), NOT the current instant `new Date()`. With
    // the old code the boundary carried a wall-clock time-of-day, wrongly
    // flagging a book due TODAY as overdue. Assert the boundary sits exactly at
    // UTC midnight.
    it('overdue boundary is start-of-today (UTC midnight), not the current instant', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', 'librarian-1', {
        status: 'overdue',
      });

      const arg =
        mockPrismaService.library_borrowings.findMany.mock.calls[0][0];
      const lt: Date = arg.where.due_date.lt;
      expect(lt).toBeInstanceOf(Date);
      expect(lt.getUTCHours()).toBe(0);
      expect(lt.getUTCMinutes()).toBe(0);
      expect(lt.getUTCSeconds()).toBe(0);
      expect(lt.getUTCMilliseconds()).toBe(0);
    });
  });
});
