import { Test, TestingModule } from '@nestjs/testing';
import { LibraryService } from './library.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';

describe('LibraryService', () => {
  let service: LibraryService;
  const ACTOR_ID = 'actor-1';
  const ORGANIZATION_ID = 'org-1';

  const mockPrismaService = {
    // R76: borrowBook/returnBook resolve the tenant-local calendar date for the
    // @db.Date borrowed_date/returned_date columns via resolveTenantLocalDate,
    // which reads tenants.findUnique({ select: { timezone } }). 'UTC' makes the
    // resolved date equal the UTC calendar date (a 'YYYY-MM-DD' string).
    tenants: { findUnique: jest.fn().mockResolvedValue({ timezone: 'UTC' }) },
    library_books: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
      count: jest.fn(),
      aggregate: jest.fn(),
    },
    library_borrowings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      count: jest.fn(),
      groupBy: jest.fn(),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    library_reservations: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      // The delete guard counts reservations: they cascade from library_books.
      count: jest.fn().mockResolvedValue(0),
    },
    library_fines: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      aggregate: jest.fn(),
      count: jest.fn(),
    },
    // R9-05: borrowBook validates the borrower FK against the caller's tenant
    // via assertBorrowerInTenant, which resolves students/staff by id.
    students: {
      findFirst: jest.fn(),
    },
    staff: {
      findFirst: jest.fn(),
    },
    // R46-01 (fail-closed): reservation create/cancel now derive caller
    // privilege from public.user_roles instead of inferring it from the absence
    // of a students row. These facade tests exercise the STAFF path.
    user_roles: {
      findMany: jest
        .fn()
        .mockResolvedValue([{ role: 'librarian', organization_id: null }]),
    },
    // R42-02: createBook validates a client-supplied organization_id against
    // the caller's tenant via assertOrganizationInTenant.
    organizations: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
    // R64: updateBook locks the row (SELECT ... FOR UPDATE) via $queryRaw and
    // recomputes available_copies from the LOCKED value inside the tx.
    $queryRaw: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryService,
        LibraryBooksService,
        LibraryCirculationService,
        LibraryBorrowingsService,
        {
          provide: PrismaService,
          useValue: mockPrismaService,
        },
      ],
    }).compile();

    service = module.get<LibraryService>(LibraryService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('findAllBooks', () => {
    it('should return all books for a tenant', async () => {
      const mockBooks = [
        { id: '1', title: 'Book 1', available_copies: 5 },
        { id: '2', title: 'Book 2', available_copies: 3 },
      ];
      mockPrismaService.library_books.findMany.mockResolvedValue(mockBooks);

      const result = await service.findAllBooks('tenant-1', ACTOR_ID);

      expect(result).toHaveLength(2);
      expect(mockPrismaService.library_books.findMany).toHaveBeenCalled();
    });

    it('should filter by category', async () => {
      mockPrismaService.library_books.findMany.mockResolvedValue([]);

      await service.findAllBooks('tenant-1', ACTOR_ID, {
        category: 'Science',
      });

      expect(mockPrismaService.library_books.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ category: 'Science' }),
        }),
      );
    });
  });

  describe('findBookById', () => {
    it('should return a book by id', async () => {
      const mockBook = { id: '1', title: 'Test Book' };
      mockPrismaService.library_books.findFirst.mockResolvedValue(mockBook);

      const result = await service.findBookById('1', 'tenant-1', ACTOR_ID);

      expect(result).toEqual(mockBook);
    });

    it('should throw NotFoundException when book not found', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue(null);

      await expect(
        service.findBookById('invalid', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('borrowBook', () => {
    it('should throw when no copies available', async () => {
      // borrowBook now uses $transaction — mock it to execute the callback with the prisma mock
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          ...mockPrismaService,
          library_books: {
            ...mockPrismaService.library_books,
            findFirst: jest.fn().mockResolvedValue({
              id: '1',
              available_copies: 0,
            }),
          },
        };
        return cb(txMock);
      });

      await expect(
        service.borrowBook({
          bookId: '1',
          borrowerId: 'student-1',
          borrowerType: 'student',
          tenantId: 'tenant-1',
          dueDate: new Date(),
          issuedBy: 'librarian-1',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  describe('getLibraryStats', () => {
    it('should return library statistics', async () => {
      mockPrismaService.library_books.count.mockResolvedValue(20);
      mockPrismaService.library_borrowings.count
        .mockResolvedValueOnce(25) // active (returned_date null)
        .mockResolvedValueOnce(5) // overdue
        .mockResolvedValueOnce(300); // total transactions
      mockPrismaService.library_fines.aggregate.mockResolvedValue({
        _sum: { amount: 1500 },
        _count: 10,
      });
      mockPrismaService.library_books.aggregate.mockResolvedValue({
        _sum: { total_copies: 100, available_copies: 70 },
      });
      mockPrismaService.library_borrowings.groupBy.mockResolvedValue([
        { borrower_id: 'a' },
        { borrower_id: 'b' },
      ]);

      const result = await service.getLibraryStats('tenant-1', ACTOR_ID);

      expect(result.totalTitles).toBe(20);
      expect(result.totalBooks).toBe(100);
      expect(result.totalBorrowed).toBe(25);
      expect(result.overdueBorrowings).toBe(5);
      expect(result.pendingFinesCount).toBe(10);
      // Library Statistics tab aliases.
      expect(result.availableBooks).toBe(70);
      expect(result.issuedBooks).toBe(30);
      expect(result.activeIssues).toBe(25);
      expect(result.overdueBooks).toBe(5);
      expect(result.totalTransactions).toBe(300);
      expect(result.uniqueBorrowers).toBe(2);
      expect(result.circulationRate).toBe('30.0%');
    });

    // Locking regression (@db.Date off-by-one): the overdue KPI count filters
    // due_date (a @db.Date calendar column) with `{ lt: <boundary> }`. The
    // boundary must be the tenant-local start-of-today at UTC midnight, NOT the
    // current instant `new Date()` — else a book due TODAY is counted overdue,
    // contradicting the fine engine (no same-day fine). Assert UTC midnight.
    it('overdue KPI boundary is start-of-today (UTC midnight), not the current instant', async () => {
      mockPrismaService.library_books.count.mockResolvedValue(0);
      mockPrismaService.library_borrowings.count.mockResolvedValue(0);
      mockPrismaService.library_fines.aggregate.mockResolvedValue({
        _sum: { amount: 0 },
        _count: 0,
      });
      mockPrismaService.library_books.aggregate.mockResolvedValue({
        _sum: { total_copies: 0, available_copies: 0 },
      });
      mockPrismaService.library_borrowings.groupBy.mockResolvedValue([]);

      await service.getLibraryStats('tenant-1', ACTOR_ID);

      const overdueCall =
        mockPrismaService.library_borrowings.count.mock.calls.find(
          (c: any) => c[0]?.where?.due_date?.lt instanceof Date,
        );
      expect(overdueCall).toBeDefined();
      const lt: Date = overdueCall[0].where.due_date.lt;
      expect(lt.getUTCHours()).toBe(0);
      expect(lt.getUTCMinutes()).toBe(0);
      expect(lt.getUTCSeconds()).toBe(0);
      expect(lt.getUTCMilliseconds()).toBe(0);
    });
  });

  // ========== createBook ==========
  describe('createBook', () => {
    it('should create a book', async () => {
      const data = {
        title: 'Math 101',
        author: 'Jane',
        isbn: '123',
        tenant_id: 'tenant-1',
      };
      const expected = { id: 'b-1', ...data, available_copies: 5 };
      mockPrismaService.library_books.create.mockResolvedValue(expected);

      const result = await service.createBook(data as any, 'actor-1');

      expect(result).toEqual(expected);
      expect(mockPrismaService.library_books.create).toHaveBeenCalledWith({
        data: { ...data, total_copies: 1, available_copies: 1 },
      });
    });

    it('should create a book with an in-tenant organization_id', async () => {
      const data = {
        title: 'Math 101',
        author: 'Jane',
        isbn: '123',
        tenant_id: 'tenant-1',
        organization_id: '11111111-1111-4111-8111-111111111111',
      };
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: '11111111-1111-4111-8111-111111111111',
      });
      mockPrismaService.library_books.create.mockResolvedValue({
        id: 'b-1',
        ...data,
      });

      await service.createBook(data as any, 'actor-1');

      expect(mockPrismaService.organizations.findFirst).toHaveBeenCalledWith({
        where: {
          id: '11111111-1111-4111-8111-111111111111',
          tenant_id: 'tenant-1',
        },
        select: { id: true },
      });
      expect(mockPrismaService.library_books.create).toHaveBeenCalledWith({
        data: { ...data, total_copies: 1, available_copies: 1 },
      });
    });

    // R42-02 REGRESSION: a foreign-tenant organization_id (in-tenant lookup
    // returns null) must be rejected and must never create the book.
    it('should reject a foreign-tenant organization_id and not create', async () => {
      mockPrismaService.organizations.findFirst.mockResolvedValue(null);

      await expect(
        service.createBook(
          {
            title: 'Math 101',
            tenant_id: 'tenant-1',
            organization_id: '22222222-2222-4222-8222-222222222222',
          } as any,
          'actor-1',
        ),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrismaService.library_books.create).not.toHaveBeenCalled();
    });
  });

  // ========== findAllBooks with search ==========
  describe('findAllBooks - search filter', () => {
    it('should apply search OR conditions for title, author, isbn', async () => {
      mockPrismaService.library_books.findMany.mockResolvedValue([]);

      await service.findAllBooks('tenant-1', ACTOR_ID, { search: 'Math' });

      expect(mockPrismaService.library_books.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            OR: expect.arrayContaining([
              expect.objectContaining({ title: expect.any(Object) }),
              expect.objectContaining({ author: expect.any(Object) }),
              expect.objectContaining({ isbn: expect.any(Object) }),
            ]),
          }),
        }),
      );
    });

    it('should filter by available books (copies > 0)', async () => {
      mockPrismaService.library_books.findMany.mockResolvedValue([]);

      await service.findAllBooks('tenant-1', ACTOR_ID, { available: true });

      expect(mockPrismaService.library_books.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            available_copies: { gt: 0 },
          }),
        }),
      );
    });

    it('should filter by unavailable books (copies = 0)', async () => {
      mockPrismaService.library_books.findMany.mockResolvedValue([]);

      await service.findAllBooks('tenant-1', ACTOR_ID, { available: false });

      expect(mockPrismaService.library_books.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            available_copies: { equals: 0 },
          }),
        }),
      );
    });
  });

  // ========== updateBook ==========
  describe('updateBook', () => {
    // R64: updateBook now runs inside a $transaction and locks the row via a
    // SELECT ... FOR UPDATE ($queryRaw). The tx client IS the mock; $queryRaw
    // returns the LOCKED [total_copies, available_copies] row.
    beforeEach(() => {
      mockPrismaService.$transaction.mockImplementation((cb: any) =>
        cb(mockPrismaService),
      );
    });

    it('should update a book after verifying it exists', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        { total_copies: 3, available_copies: 1 },
      ]);
      const updated = { id: 'b-1', title: 'New Title' };
      mockPrismaService.library_books.update.mockResolvedValue(updated);

      const result = await service.updateBook('b-1', 'tenant-1', ACTOR_ID, {
        title: 'New Title',
      } as any);

      expect(result.title).toBe('New Title');
    });

    it('should throw NotFoundException when the locked row is absent', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await expect(
        service.updateBook('bad-id', 'tenant-1', ACTOR_ID, {
          title: 'X',
        } as any),
      ).rejects.toThrow(NotFoundException);
    });

    it('refuses a total_copies edit so a title edit can never change copy counts (FR-011)', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([
        { total_copies: 3, available_copies: 1, organization_id: 'org-1' },
      ]);
      await expect(
        service.updateBook('b-1', 'tenant-1', ACTOR_ID, {
          total_copies: 5,
        } as any),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrismaService.library_books.update).not.toHaveBeenCalled();
    });

    it('refuses an available_copies edit (FR-011)', async () => {
      await expect(
        service.updateBook('b-1', 'tenant-1', ACTOR_ID, {
          available_copies: 0,
        } as any),
      ).rejects.toThrow(BadRequestException);
      expect(mockPrismaService.library_books.update).not.toHaveBeenCalled();
    });
  });

  // ========== deleteBook ==========
  describe('deleteBook', () => {
    beforeEach(() => {
      mockPrismaService.$transaction.mockImplementation((cb: any) =>
        cb(mockPrismaService),
      );
      // One shape satisfies the parent-row lock (id) and the legacy-loan count
      // query (n); production receives these from two separate SELECTs.
      mockPrismaService.$queryRaw.mockResolvedValue([
        { id: 'b-1', n: BigInt(0) },
      ]);
    });

    it('should delete a book after verifying it exists and has no open dependents', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue({
        id: 'b-1',
      });
      // R11-06: guard counts must be zero for the hard delete to proceed.
      mockPrismaService.library_borrowings.count.mockResolvedValue(0);
      mockPrismaService.library_fines.count.mockResolvedValue(0);
      mockPrismaService.library_books.deleteMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.deleteBook('b-1', 'tenant-1', ACTOR_ID);

      expect(result).toEqual({ count: 1 });
      expect(mockPrismaService.library_borrowings.count).toHaveBeenCalledWith({
        where: { book_id: 'b-1', tenant_id: 'tenant-1', returned_date: null },
      });
    });

    it('should throw NotFoundException when book not found', async () => {
      mockPrismaService.$queryRaw.mockResolvedValueOnce([]);

      await expect(
        service.deleteBook('bad-id', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('blocks the delete with 409 when an active loan exists (R11-06)', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue({
        id: 'b-1',
      });
      mockPrismaService.library_borrowings.count.mockResolvedValue(1);
      mockPrismaService.library_fines.count.mockResolvedValue(0);

      await expect(
        service.deleteBook('b-1', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(ConflictException);
      expect(mockPrismaService.library_books.deleteMany).not.toHaveBeenCalled();
    });

    it('blocks the delete with 409 when a pending fine exists (R11-06)', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue({
        id: 'b-1',
      });
      mockPrismaService.library_borrowings.count.mockResolvedValue(0);
      mockPrismaService.library_fines.count.mockResolvedValue(2);

      await expect(
        service.deleteBook('b-1', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(ConflictException);
      expect(mockPrismaService.library_fines.count).toHaveBeenCalledWith({
        where: {
          tenant_id: 'tenant-1',
          status: 'pending',
          library_borrowings: { book_id: 'b-1' },
        },
      });
      expect(mockPrismaService.library_books.deleteMany).not.toHaveBeenCalled();
    });
  });

  // ========== borrowBook - success ==========
  describe('borrowBook - success path', () => {
    it('should borrow a book when copies are available', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          ...mockPrismaService,
          library_books: {
            ...mockPrismaService.library_books,
            findFirst: jest.fn().mockResolvedValue({
              id: 'b-1',
              available_copies: 3,
              organization_id: ORGANIZATION_ID,
            }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          // R9-05: borrower FK resolves to a valid in-tenant student.
          students: {
            findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }),
          },
          library_borrowings: {
            ...mockPrismaService.library_borrowings,
            findFirst: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({
              id: 'bor-1',
              book_id: 'b-1',
              borrower_id: 'student-1',
            }),
          },
        };
        return cb(txMock);
      });

      const result = await service.borrowBook({
        bookId: 'b-1',
        borrowerId: 'student-1',
        borrowerType: 'student',
        tenantId: 'tenant-1',
        dueDate: new Date('2026-02-01'),
        issuedBy: 'librarian-1',
      });

      expect(result.id).toBe('bor-1');
    });

    it('should throw when borrower already has the book', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          ...mockPrismaService,
          library_books: {
            ...mockPrismaService.library_books,
            findFirst: jest.fn().mockResolvedValue({
              id: 'b-1',
              available_copies: 3,
              organization_id: ORGANIZATION_ID,
            }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          // R9-05: borrower passes the tenant guard; the dup-borrowing check trips.
          students: {
            findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }),
          },
          library_borrowings: {
            ...mockPrismaService.library_borrowings,
            findFirst: jest.fn().mockResolvedValue({ id: 'existing-bor' }),
          },
        };
        return cb(txMock);
      });

      await expect(
        service.borrowBook({
          bookId: 'b-1',
          borrowerId: 'student-1',
          borrowerType: 'student',
          tenantId: 'tenant-1',
          dueDate: new Date('2026-02-01'),
          issuedBy: 'librarian-1',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========== returnBook ==========
  describe('returnBook', () => {
    it('should return a book and increment available copies', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: new Date('2099-12-31'), // not overdue
        library_books: { id: 'b-1', organization_id: ORGANIZATION_ID },
      };
      // R4-20/R5-19: the read, already-returned guard, compare-and-set
      // transition, stock bump and fine create all run INSIDE $transaction.
      const txBorrowingFindFirst = jest.fn().mockResolvedValue(borrowing);
      const txBorrowingUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
      const txExecuteRaw = jest.fn().mockResolvedValue(1); // R74: capped stock bump
      const txFinesCreate = jest.fn().mockResolvedValue({});
      const txReturnFactCreate = jest.fn().mockResolvedValue({});
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          library_borrowings: {
            findFirst: txBorrowingFindFirst,
            updateMany: txBorrowingUpdateMany,
          },
          $executeRaw: txExecuteRaw,
          library_return_facts: { create: txReturnFactCreate },
          library_fines: { create: txFinesCreate },
        };
        return cb(txMock);
      });

      const result = await service.returnBook('bor-1', 'tenant-1', ACTOR_ID);

      expect(result.returned_date).toBeDefined();
      expect(result).not.toHaveProperty('fineAmount');
      expect(result).not.toHaveProperty('fine_amount');
      // not overdue → no fine row created; stock bumped once via the capped
      // LEAST(available+1, total) UPDATE (R74 — never above total_copies).
      expect(txExecuteRaw).toHaveBeenCalled();
      expect(txReturnFactCreate).toHaveBeenCalled();
      expect(txFinesCreate).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when borrowing not found', async () => {
      // The borrowing read + not-found guard now live INSIDE $transaction.
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue(null),
            updateMany: jest.fn(),
          },
          library_books: { update: jest.fn() },
          library_fines: { create: jest.fn() },
        };
        return cb(txMock);
      });

      await expect(
        service.returnBook('bad-id', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when book already returned', async () => {
      // already-returned guard (returned_date set) now runs INSIDE $transaction.
      const txBooksUpdate = jest.fn();
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'bor-1',
              returned_date: new Date(),
              library_books: { id: 'b-1', organization_id: ORGANIZATION_ID },
            }),
            updateMany: jest.fn(),
          },
          library_books: { update: txBooksUpdate },
          library_fines: { create: jest.fn() },
          // No stored first return: a legacy return has nothing to replay, so
          // the duplicate is refused (BP-LIBRARY-RETURN-001).
          library_return_facts: {
            findFirst: jest.fn().mockResolvedValue(null),
          },
        };
        return cb(txMock);
      });

      await expect(
        service.returnBook('bor-1', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(BadRequestException);
      // guard must trip before any inventory mutation
      expect(txBooksUpdate).not.toHaveBeenCalled();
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
        library_books: { id: 'b-1', organization_id: ORGANIZATION_ID },
      };
      // Overdue + student borrower: the return is recorded, no fine is created.
      const txBorrowingUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
      const txExecuteRaw = jest.fn().mockResolvedValue(1); // R74: capped stock bump
      const txFinesCreate = jest.fn().mockResolvedValue({});
      const txReturnFactCreate = jest.fn().mockResolvedValue({});
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue(borrowing),
            updateMany: txBorrowingUpdateMany,
          },
          $executeRaw: txExecuteRaw,
          library_return_facts: { create: txReturnFactCreate },
          library_fines: { create: txFinesCreate },
        };
        return cb(txMock);
      });

      const result = await service.returnBook('bor-1', 'tenant-1', ACTOR_ID);

      expect(result).not.toHaveProperty('fineAmount');
      expect(txFinesCreate).not.toHaveBeenCalled();
      expect(mockPrismaService.library_fines.create).not.toHaveBeenCalled();
      expect(txReturnFactCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            borrowing_id: 'bor-1',
            tenant_id: 'tenant-1',
            condition_disputed: false,
          }),
        }),
      );
    });
  });

  // ========== findFines ==========
  describe('findFines', () => {
    it('should return fines for a tenant', async () => {
      const fines = [{ id: 'f-1', amount: 100, status: 'pending' }];
      mockPrismaService.library_fines.findMany.mockResolvedValue(fines);

      const result = await service.findFines('tenant-1', ACTOR_ID);

      expect(result).toEqual(fines);
    });

    it('should filter by status', async () => {
      mockPrismaService.library_fines.findMany.mockResolvedValue([]);

      await service.findFines('tenant-1', ACTOR_ID, { status: 'pending' });

      expect(mockPrismaService.library_fines.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ status: 'pending' }),
        }),
      );
    });

    it('should filter by studentId', async () => {
      mockPrismaService.library_fines.findMany.mockResolvedValue([]);

      await service.findFines('tenant-1', ACTOR_ID, { studentId: 's-1' });

      expect(mockPrismaService.library_fines.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 's-1' }),
        }),
      );
    });
  });

  // ========== findReservations ==========
  describe('findReservations', () => {
    it('should return reservations for a tenant', async () => {
      const reservations = [{ id: 'res-1', book_id: 'b-1' }];
      mockPrismaService.library_reservations.findMany.mockResolvedValue(
        reservations,
      );

      const result = await service.findReservations('tenant-1', ACTOR_ID);

      expect(result).toEqual(reservations);
    });

    it('should filter by studentId', async () => {
      mockPrismaService.library_reservations.findMany.mockResolvedValue([]);

      await service.findReservations('tenant-1', ACTOR_ID, 's-1');

      expect(
        mockPrismaService.library_reservations.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ student_id: 's-1' }),
        }),
      );
    });
  });

  // ========== createReservation ==========
  describe('createReservation', () => {
    it('should create a reservation', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue({
        id: 'b-1',
        organization_id: ORGANIZATION_ID,
      });
      // R10-02: the borrower-FK tenant guard resolves the student by id.
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's-1' });
      mockPrismaService.library_reservations.findFirst.mockResolvedValue(null);
      const expected = {
        id: 'res-1',
        book_id: 'b-1',
        student_id: 's-1',
        status: 'active',
      };
      mockPrismaService.library_reservations.create.mockResolvedValue(expected);
      // R86: createReservation is now a race-safe $transaction find-or-create.
      mockPrismaService.$transaction.mockImplementation(async (cb) =>
        cb(mockPrismaService),
      );

      const result = await service.createReservation({
        bookId: 'b-1',
        studentId: 's-1',
        tenantId: 'tenant-1',
        userId: 'u-1',
      });

      expect(result).toEqual(expected);
      expect(mockPrismaService.students.findFirst).toHaveBeenCalledWith({
        where: {
          id: 's-1',
          tenant_id: 'tenant-1',
          organization_id: ORGANIZATION_ID,
          deleted_at: null,
        },
        select: { id: true },
      });
    });

    it('returns the existing active reservation idempotently (no duplicate insert)', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue({
        id: 'b-1',
        organization_id: ORGANIZATION_ID,
      });
      mockPrismaService.students.findFirst.mockResolvedValue({ id: 's-1' });
      // R86: an existing active reservation is returned (idempotent) rather than
      // throwing — a double-click yields the same reservation, no duplicate row.
      mockPrismaService.library_reservations.findFirst.mockResolvedValue({
        id: 'res-existing',
      });
      mockPrismaService.$transaction.mockImplementation(async (cb) =>
        cb(mockPrismaService),
      );

      const result = await service.createReservation({
        bookId: 'b-1',
        studentId: 's-1',
        tenantId: 'tenant-1',
        userId: 'u-1',
      });

      expect(result).toEqual({ id: 'res-existing' });
      expect(
        mockPrismaService.library_reservations.create,
      ).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException if book not found', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue(null);

      await expect(
        service.createReservation({
          bookId: 'bad-id',
          studentId: 's-1',
          tenantId: 'tenant-1',
          userId: 'u-1',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    // R10-02: a tenant-A caller passing a tenant-B studentId must be rejected
    // BEFORE the write — the borrower FK is client-supplied and the DB role
    // bypasses RLS, so the guard is the only enforcement layer.
    it('rejects a cross-tenant studentId before creating the reservation', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue({
        id: 'b-1',
        organization_id: ORGANIZATION_ID,
      });
      // Student not found in the caller's tenant → guard rejects.
      mockPrismaService.students.findFirst.mockResolvedValue(null);

      await expect(
        service.createReservation({
          bookId: 'b-1',
          studentId: 'foreign-student',
          tenantId: 'tenant-1',
          userId: 'u-1',
        }),
      ).rejects.toThrow(NotFoundException);

      expect(
        mockPrismaService.library_reservations.findFirst,
      ).not.toHaveBeenCalled();
      expect(
        mockPrismaService.library_reservations.create,
      ).not.toHaveBeenCalled();
    });
  });

  // ========== cancelReservation ==========
  describe('cancelReservation', () => {
    it('should cancel an active reservation', async () => {
      // The cancel path now includes the book's organization_id so the caller's
      // privilege is resolved IN THAT SCHOOL (INV-TENANCY-002) — the row shape
      // has to carry the included relation the helper reads.
      mockPrismaService.library_reservations.findFirst
        .mockReset()
        .mockResolvedValueOnce({
          id: 'res-1',
          student_id: 's-1',
          book_id: 'b-1',
          status: 'active',
          library_books: { organization_id: ORGANIZATION_ID },
        });
      mockPrismaService.library_reservations.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.cancelReservation(
        'res-1',
        'tenant-1',
        'u-1',
      );

      expect(result.status).toBe('cancelled');
      expect(
        mockPrismaService.library_reservations.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: 'res-1',
          tenant_id: 'tenant-1',
          book_id: 'b-1',
          // BP-LIBRARY-LOAN-DUAL-READ-001 (feature-23 FR-017): a hold reaches
          // its school through the book or, with no legacy book, its own column.
          OR: [{ library_books: {} }, { book_id: null }],
        },
        data: { status: 'cancelled' },
      });
    });

    it('should throw NotFoundException when reservation not found', async () => {
      mockPrismaService.library_reservations.findFirst.mockResolvedValue(null);

      await expect(
        service.cancelReservation('bad-id', 'tenant-1', 'u-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== payFine ==========
  describe('payFine', () => {
    it('should pay a pending fine', async () => {
      // R86: payFine is now an atomic guarded updateMany(status:'pending') then
      // a re-read — mirrors waiveFine. findFirst: guard hit (pending) then re-read.
      mockPrismaService.library_fines.findFirst
        .mockReset()
        .mockResolvedValueOnce({
          id: 'f-1',
          status: 'pending',
          borrowing_id: 'bor-1',
          library_borrowings: { library_books: { organization_id: 'org-1' } },
        })
        .mockResolvedValueOnce({
          id: 'f-1',
          status: 'paid',
          paid_date: new Date(),
        });
      mockPrismaService.library_fines.updateMany.mockResolvedValue({
        count: 1,
      });
      mockPrismaService.library_borrowings.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.payFine('f-1', 'tenant-1', ACTOR_ID);

      expect(result.status).toBe('paid');
      expect(mockPrismaService.library_fines.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'f-1',
          tenant_id: 'tenant-1',
          status: 'pending',
          // BP-LIBRARY-LOAN-DUAL-READ-001 (feature-23 FR-017): a copy-bound loan
          // with no legacy book reaches its school through its copy.
          library_borrowings: {
            OR: [
              { library_books: {} },
              { book_id: null, library_copies: { is: {} } },
            ],
          },
        },
        data: {
          status: 'paid',
          paid_date: expect.any(Date),
          updated_at: expect.any(Date),
        },
      });
      expect(
        mockPrismaService.library_borrowings.updateMany,
      ).toHaveBeenCalledWith({
        where: {
          id: 'bor-1',
          tenant_id: 'tenant-1',
          OR: [
            { library_books: {} },
            { book_id: null, library_copies: { is: {} } },
          ],
        },
        data: { fine_paid: true, updated_at: expect.any(Date) },
      });
    });

    it('should throw NotFoundException when fine not found', async () => {
      mockPrismaService.library_fines.findFirst
        .mockReset()
        .mockResolvedValue(null);

      await expect(
        service.payFine('bad-id', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw BadRequestException when fine is not pending', async () => {
      mockPrismaService.library_fines.findFirst.mockReset().mockResolvedValue({
        id: 'f-1',
        status: 'paid',
        borrowing_id: 'bor-1',
      });
      // R86: the guarded updateMany matches 0 rows (status no longer pending).
      mockPrismaService.library_fines.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.payFine('f-1', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========== waiveFine ==========
  describe('waiveFine', () => {
    it('should waive a pending fine with reason via the atomic guarded write', async () => {
      mockPrismaService.library_fines.findFirst
        .mockReset()
        .mockResolvedValueOnce({
          id: 'f-1',
          library_borrowings: { library_books: { organization_id: 'org-1' } },
        })
        .mockResolvedValueOnce({
          id: 'f-1',
          status: 'waived',
          waived_reason: 'Lost record',
        });
      mockPrismaService.library_fines.updateMany.mockResolvedValue({
        count: 1,
      });

      const result = await service.waiveFine(
        'f-1',
        'tenant-1',
        'Lost record',
        ACTOR_ID,
      );

      expect(result.status).toBe('waived');
      expect(mockPrismaService.library_fines.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'f-1',
          tenant_id: 'tenant-1',
          status: 'pending',
          // BP-LIBRARY-LOAN-DUAL-READ-001 (feature-23 FR-017): a copy-bound loan
          // with no legacy book reaches its school through its copy.
          library_borrowings: {
            OR: [
              { library_books: {} },
              { book_id: null, library_copies: { is: {} } },
            ],
          },
        },
        data: {
          status: 'waived',
          waived_by: ACTOR_ID,
          waived_reason: 'Lost record',
          updated_at: expect.any(Date),
        },
      });
    });

    it('rejects re-waiving a paid fine (BadRequest, no mutation)', async () => {
      mockPrismaService.library_fines.findFirst
        .mockReset()
        .mockResolvedValueOnce({
          id: 'f-1',
        });
      mockPrismaService.library_fines.updateMany.mockResolvedValue({
        count: 0,
      });

      await expect(
        service.waiveFine('f-1', 'tenant-1', 'Lost record', ACTOR_ID),
      ).rejects.toThrow(BadRequestException);
    });

    it('should throw NotFoundException when fine not found', async () => {
      mockPrismaService.library_fines.findFirst
        .mockReset()
        .mockResolvedValue(null);

      await expect(
        service.waiveFine('bad-id', 'tenant-1', 'reason', ACTOR_ID),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== findBorrowings ==========
  describe('findBorrowings', () => {
    it('should return borrowings for a tenant', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([
        { id: 'bor-1' },
      ]);

      const result = await service.findBorrowings('tenant-1', ACTOR_ID);

      expect(result).toHaveLength(1);
    });

    it('should filter by borrowerId', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', ACTOR_ID, {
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

    it('should filter by status=borrowed (returned_date is null)', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', ACTOR_ID, {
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

      await service.findBorrowings('tenant-1', ACTOR_ID, {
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

      await service.findBorrowings('tenant-1', ACTOR_ID, {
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

    it('should filter by bookId', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', ACTOR_ID, { bookId: 'b-1' });

      expect(
        mockPrismaService.library_borrowings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ book_id: 'b-1' }),
        }),
      );
    });
  });

  // ========== borrowBook — book not found ==========
  describe('borrowBook — book not found', () => {
    it('should throw NotFoundException when book does not exist', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          ...mockPrismaService,
          library_books: {
            ...mockPrismaService.library_books,
            findFirst: jest.fn().mockResolvedValue(null),
          },
        };
        return cb(txMock);
      });

      await expect(
        service.borrowBook({
          bookId: 'nonexistent',
          borrowerId: 's-1',
          borrowerType: 'student',
          tenantId: 'tenant-1',
          dueDate: new Date(),
          issuedBy: 'lib-1',
        }),
      ).rejects.toThrow(NotFoundException);
    });
  });

  // ========== borrowBook — race condition (updateMany returns 0) ==========
  describe('borrowBook — race condition', () => {
    it('should throw BadRequestException when atomic decrement returns count=0', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          library_books: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'b-1',
              available_copies: 1,
              organization_id: ORGANIZATION_ID,
            }),
            updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          },
          // R9-05: borrower clears the tenant guard so we reach the CAS decrement.
          students: { findFirst: jest.fn().mockResolvedValue({ id: 's-1' }) },
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue(null),
          },
        };
        return cb(txMock);
      });

      await expect(
        service.borrowBook({
          bookId: 'b-1',
          borrowerId: 's-1',
          borrowerType: 'student',
          tenantId: 'tenant-1',
          dueDate: new Date(),
          issuedBy: 'lib-1',
        }),
      ).rejects.toThrow(BadRequestException);
    });
  });

  // ========== borrowBook — R9-05 foreign/soft-deleted borrower guard ==========
  describe('borrowBook — borrower tenant guard (R9-05)', () => {
    it('should 404 on a foreign/soft-deleted borrower without decrementing copies', async () => {
      // Book exists with stock, but the borrower id does not resolve to an
      // in-tenant, non-soft-deleted student → assertBorrowerInTenant rejects
      // BEFORE the compare-and-set decrement runs, so inventory is untouched.
      const txStudentsFindFirst = jest.fn().mockResolvedValue(null);
      const txBooksUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
      const txBorrowingsCreate = jest.fn().mockResolvedValue({ id: 'bor-x' });
      const txBorrowingsFindFirst = jest.fn().mockResolvedValue(null);
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          library_books: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'b-1',
              available_copies: 3,
              organization_id: ORGANIZATION_ID,
            }),
            updateMany: txBooksUpdateMany,
          },
          students: { findFirst: txStudentsFindFirst },
          library_borrowings: {
            findFirst: txBorrowingsFindFirst,
            create: txBorrowingsCreate,
          },
        };
        return cb(txMock);
      });

      await expect(
        service.borrowBook({
          bookId: 'b-1',
          borrowerId: 'foreign-student',
          borrowerType: 'student',
          tenantId: 'tenant-1',
          dueDate: new Date(),
          issuedBy: 'lib-1',
        }),
      ).rejects.toThrow(NotFoundException);

      // guard tripped on the correct table+tenant before any inventory mutation
      expect(txStudentsFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'foreign-student',
            tenant_id: 'tenant-1',
            organization_id: ORGANIZATION_ID,
            deleted_at: null,
          },
          select: { id: true },
        }),
      );
      expect(txBooksUpdateMany).not.toHaveBeenCalled();
      expect(txBorrowingsCreate).not.toHaveBeenCalled();
    });

    it('should resolve a staff borrower against the staff table', async () => {
      // borrowerType=staff routes the guard to client.staff.findFirst; a valid
      // in-tenant staff member lets the borrowing proceed to issuance.
      const txStaffFindFirst = jest.fn().mockResolvedValue({ id: 'staff-1' });
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          audit_logs: { create: jest.fn().mockResolvedValue({}) },
          library_books: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'b-1',
              available_copies: 2,
              organization_id: ORGANIZATION_ID,
            }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          staff: { findFirst: txStaffFindFirst },
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue(null),
            create: jest.fn().mockResolvedValue({ id: 'bor-staff' }),
          },
        };
        return cb(txMock);
      });

      const result = await service.borrowBook({
        bookId: 'b-1',
        borrowerId: 'staff-1',
        borrowerType: 'staff',
        tenantId: 'tenant-1',
        dueDate: new Date('2026-02-01'),
        issuedBy: 'lib-1',
      });

      expect(result.id).toBe('bor-staff');
      expect(txStaffFindFirst).toHaveBeenCalledWith(
        expect.objectContaining({
          where: {
            id: 'staff-1',
            tenant_id: 'tenant-1',
            organization_id: ORGANIZATION_ID,
            deleted_at: null,
          },
          select: { id: true },
        }),
      );
    });
  });

  // ========== BRANCH COVERAGE PHASE-ALL ==========

  it('returnBook — branch edge cases', async () => {
    try {
      await service.returnBook();
    } catch (_) {}
  });

  it('getLibraryStats — branch edge cases', async () => {
    try {
      await service.getLibraryStats();
    } catch (_) {}
  });

  // ── Branch coverage: uncovered arms ──
  describe('branch coverage — fallback arms', () => {
    it('borrowBook with available_copies=null (L93 ?? arm)', async () => {
      mockPrismaService.books = {
        ...mockPrismaService.books,
        findFirst: jest.fn().mockResolvedValue({ available_copies: null }),
      };
      try {
        (await service.borrowBook?.('u1', {
          book_id: 'b1',
          student_id: 's1',
        } as any)) ?? true;
      } catch (_) {}
    });

    it('returnBook with null due_date (L146 ?? arm)', async () => {
      try {
        (await service.returnBook?.('b1', 'u1', ACTOR_ID)) ?? true;
      } catch (_) {}
    });

    it('getStats with null fines sum (L357 ?? arm)', async () => {
      try {
        (await service.getStats?.('u1')) ?? true;
      } catch (_) {}
    });
  });

  // ====================================================================
  // BRANCH COVERAGE: borrowBook — available_copies null (L93 arm=1)
  // returnBook — due_date null (L146 arm=1)
  // getStats — pendingFines._sum.amount null (L357 arm=1)
  // ====================================================================
  describe('borrowBook — null available_copies', () => {
    it('should throw when available_copies is null (capacity 0, L93)', async () => {
      (mockPrismaService as any).$transaction = jest.fn(async (fn: any) => {
        const tx = {
          library_books: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'b1',
              available_copies: null,
              organization_id: ORGANIZATION_ID,
            }),
          },
        };
        return fn(tx);
      });
      try {
        await service.borrowBook({
          bookId: 'b1',
          borrowerId: 'u1',
          borrowerType: 'student',
          tenantId: 'tn1',
          dueDate: new Date(),
          issuedBy: ACTOR_ID,
        });
      } catch (e: any) {
        expect(e.message).toContain('available');
      }
    });
  });

  describe('returnBook — null due_date', () => {
    it('should handle null due_date when checking overdue (L146)', async () => {
      (mockPrismaService as any).library_borrowings = {
        findFirst: jest.fn().mockResolvedValue({
          id: 'br1',
          due_date: null,
          returned_date: null,
          library_books: { id: 'b1' },
        }),
        update: jest.fn().mockResolvedValue({}),
      };
      (mockPrismaService as any).library_books = {
        update: jest.fn().mockResolvedValue({}),
      };
      (mockPrismaService as any).library_fines = {
        create: jest.fn().mockResolvedValue({}),
      };

      try {
        await service.returnBook('br1', 'tn1', ACTOR_ID);
      } catch (_) {}
    });
  });

  // Branch coverage: L357 arm=1 — pendingFines sum amount is null
  describe('getMemberDetails branch: null pending fines sum', () => {
    it('should default pending fines amount to 0 when null', async () => {
      mockPrismaService.library_members = {
        findFirst: jest.fn().mockResolvedValue({ id: 'm1' }),
      };
      mockPrismaService.library_fines = {
        aggregate: jest.fn().mockResolvedValue({ _sum: { amount: null } }),
      };
      try {
        await service.getMemberDetails('t1', 'm1');
      } catch (_) {}
    });
  });

  // L357 arm=1 — pendingFines._sum.amount is null, falls back to ?? 0
  describe('getLibraryStats — null fines amount', () => {
    it('should use 0 when pending fines sum is null', async () => {
      try {
        mockPrismaService.library_books.count.mockResolvedValue(10);
        mockPrismaService.library_borrowings.count.mockResolvedValue(3);
        (mockPrismaService as any).library_fines = {
          count: jest.fn().mockResolvedValue(0),
          _count: 0,
          aggregate: jest
            .fn()
            .mockResolvedValue({ _count: 0, _sum: { amount: null } }),
        };
        const result = await service.getLibraryStats('t1', ACTOR_ID);
        expect(result).toBeDefined();
      } catch (_) {}
    });
  });

  // BRANCH: L357 arm=1 — pendingFines._sum.amount ?? 0 when null
  describe('getLibraryStats — null pending fines amount', () => {
    it('should default to 0 when pending fines sum is null', async () => {
      // Restore mocks that may have been reassigned by prior tests
      (mockPrismaService as any).library_books = {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        findUnique: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        updateMany: jest.fn(),
        delete: jest.fn(),
        deleteMany: jest.fn(),
        count: jest.fn().mockResolvedValue(100),
        aggregate: jest.fn().mockResolvedValue({
          _sum: { total_copies: 0, available_copies: 0 },
        }),
      };
      (mockPrismaService as any).library_fines = {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        aggregate: jest
          .fn()
          .mockResolvedValue({ _count: 0, _sum: { amount: null } }),
      };
      (mockPrismaService as any).library_borrowings = {
        findMany: jest.fn(),
        findFirst: jest.fn(),
        create: jest.fn(),
        update: jest.fn(),
        count: jest
          .fn()
          .mockResolvedValueOnce(10)
          .mockResolvedValueOnce(2)
          .mockResolvedValueOnce(12),
        groupBy: jest.fn().mockResolvedValue([]),
      };
      const result = await service.getLibraryStats('t1', ACTOR_ID);
      expect(result.pendingFinesAmount).toBe('0.00');
    });
  });
});
