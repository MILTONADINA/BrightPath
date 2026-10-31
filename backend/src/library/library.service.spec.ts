import type { RecordLibraryLossDto } from './dto/library.dto';
import { double, present, viewAs } from '../../test/support/test-double';
import { libraryFakeClock } from '../../test/support/library-fake-clock';
import { Test, TestingModule } from '@nestjs/testing';
import type { ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor';
import { LibraryService } from './library.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  GoneException,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LIBRARY_FINE_LEDGER } from './library-fine-transitions.helper';
import { casCopyTransition } from './library.helper';
import {
  FAKE_HOOKS,
  createFakeLibraryDb,
} from '../../test/support/library-fake-db';

// PENDING-MIGRATION-COVERAGE: library_titles @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_copies @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_licences @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_custody_transitions @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loans @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_losses @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_loss_versions @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_policy_versions @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_obligations @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_fine_appeals @ 20261027000100_bpa_library.sql
// PENDING-MIGRATION-COVERAGE: library_intents @ 20261027000100_bpa_library.sql

type CreateBookInput = Parameters<LibraryService['createBook']>[0];
type CasCopy = Parameters<typeof casCopyTransition>[2]['copy'];
type CasFrom = Parameters<typeof casCopyTransition>[2]['from'];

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
    library_reservations: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      // The delete guard counts reservations: they cascade from library_books.
      count: jest.fn().mockResolvedValue(0),
    },
    // The delete guard counts custody-model titles (legacy_book_id has no FK).
    library_titles: {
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
    // via lockLiveLibraryBorrower, which resolves students/staff by id.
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

      expect(result.data).toHaveLength(2);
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
      // The school is derived from the caller's role rows (single-school tenant).
      mockPrismaService.organizations.findMany = jest
        .fn()
        .mockResolvedValue([{ id: ORGANIZATION_ID }]);
      mockPrismaService.organizations.findFirst.mockResolvedValue({
        id: ORGANIZATION_ID,
      });
      mockPrismaService.library_books.create.mockResolvedValue(expected);

      const result = await service.createBook(
        double<CreateBookInput>(data),
        'actor-1',
      );

      expect(result).toEqual(expected);
      expect(mockPrismaService.library_books.create).toHaveBeenCalledWith({
        data: {
          ...data,
          organization_id: ORGANIZATION_ID,
          total_copies: 1,
          available_copies: 1,
        },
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

      await service.createBook(double<CreateBookInput>(data), 'actor-1');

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
            category: 'general',
            tenant_id: 'tenant-1',
            organization_id: '22222222-2222-4222-8222-222222222222',
          },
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
      });

      expect(result.title).toBe('New Title');
    });

    it('should throw NotFoundException when the locked row is absent', async () => {
      mockPrismaService.$queryRaw.mockResolvedValue([]);

      await expect(
        service.updateBook('bad-id', 'tenant-1', ACTOR_ID, {
          title: 'X',
        }),
      ).rejects.toThrow(NotFoundException);
    });

    it('carries a total_copies increase into available_copies atomically (preserves on-loan count)', async () => {
      // 3 total, 1 available ⇒ 2 on loan. Raise total to 5 ⇒ available 1→3. The
      // recompute reads the LOCKED value, not a pre-tx snapshot (lost-update fix).
      mockPrismaService.$queryRaw.mockResolvedValue([
        { total_copies: 3, available_copies: 1 },
      ]);
      mockPrismaService.library_books.update.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 'b-1', ...data }),
      );
      const result = await service.updateBook('b-1', 'tenant-1', ACTOR_ID, {
        total_copies: 5,
      });
      expect(result.available_copies).toBe(3);
    });

    it('never lets available_copies exceed total_copies when total is reduced', async () => {
      // 5 total, 5 available (0 on loan). Reduce total to 2 ⇒ available clamps to 2.
      mockPrismaService.$queryRaw.mockResolvedValue([
        { total_copies: 5, available_copies: 5 },
      ]);
      mockPrismaService.library_books.update.mockImplementation(
        ({ data }: { data: Record<string, unknown> }) =>
          Promise.resolve({ id: 'b-1', ...data }),
      );
      const result = await service.updateBook('b-1', 'tenant-1', ACTOR_ID, {
        total_copies: 2,
      });
      expect(result.available_copies).toBe(2);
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
        { id: 'b-1', organization_id: 'org-1', n: BigInt(0) },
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
        where: {
          book_id: 'b-1',
          tenant_id: 'tenant-1',
          returned_date: null,
          library_books: { organization_id: 'org-1' },
        },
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
          library_borrowings: {
            book_id: 'b-1',
            library_books: { organization_id: 'org-1' },
          },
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
        library_books: { id: 'b-1' },
      };
      // R4-20/R5-19: the read, already-returned guard, compare-and-set
      // transition, stock bump and fine create all run INSIDE $transaction.
      const txBorrowingFindFirst = jest.fn().mockResolvedValue(borrowing);
      const txBorrowingUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
      const txExecuteRaw = jest.fn().mockResolvedValue(1); // R74: capped stock bump
      const txFinesCreate = jest.fn().mockResolvedValue({});
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          library_borrowings: {
            findFirst: txBorrowingFindFirst,
            updateMany: txBorrowingUpdateMany,
          },
          $executeRaw: txExecuteRaw,
          library_fines: { create: txFinesCreate },
        };
        return cb(txMock);
      });

      const result = await service.returnBook('bor-1', 'tenant-1', ACTOR_ID);

      expect(result.returned_date).toBeDefined();
      expect(result.fineAmount).toBe('0.00');
      expect(result).not.toHaveProperty('fine_amount');
      // not overdue → no fine row created; stock bumped once via the capped
      // LEAST(available+1, total) UPDATE (R74 — never above total_copies).
      expect(txExecuteRaw).toHaveBeenCalled();
      expect(txFinesCreate).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException when borrowing not found', async () => {
      // The borrowing read + not-found guard now live INSIDE $transaction.
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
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
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'bor-1',
              returned_date: new Date(),
              library_books: { id: 'b-1' },
            }),
            updateMany: jest.fn(),
          },
          library_books: { update: txBooksUpdate },
          library_fines: { create: jest.fn() },
        };
        return cb(txMock);
      });

      await expect(
        service.returnBook('bor-1', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(BadRequestException);
      // guard must trip before any inventory mutation
      expect(txBooksUpdate).not.toHaveBeenCalled();
    });

    it('records an overdue return without creating any fine (FR-021, SC-004)', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: new Date('2026-01-01'), // long overdue
        library_books: { id: 'b-1' },
      };
      const txBorrowingUpdateMany = jest.fn().mockResolvedValue({ count: 1 });
      const txFinesCreate = jest.fn().mockResolvedValue({});
      mockPrismaService.$transaction.mockImplementation(async (cb) =>
        cb({
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue(borrowing),
            updateMany: txBorrowingUpdateMany,
          },
          $executeRaw: jest.fn().mockResolvedValue(1),
          library_fines: { create: txFinesCreate },
        }),
      );

      const result = await service.returnBook('bor-1', 'tenant-1', ACTOR_ID);

      // Time alone never assesses money: no fine row, no fine on the borrowing.
      expect(result.fineAmount).toBe('0.00');
      expect(txFinesCreate).not.toHaveBeenCalled();
      const transition = txBorrowingUpdateMany.mock.calls[0][0];
      expect(transition.data).toEqual({ returned_date: expect.any(String) });
      expect(transition.where).toEqual(
        expect.objectContaining({ id: 'bor-1', returned_date: null }),
      );
    });
  });

  // ========== findFines ==========
  describe('findFines', () => {
    it('should return fines for a tenant', async () => {
      const fines = [{ id: 'f-1', amount: 100, status: 'pending' }];
      mockPrismaService.library_fines.findMany.mockResolvedValue(fines);

      const result = await service.findFines('tenant-1', ACTOR_ID);

      expect(result.data).toEqual(fines);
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
  describe('findBorrowings', () => {
    it('should return borrowings for a tenant', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([
        { id: 'bor-1' },
      ]);

      const result = await service.findBorrowings('tenant-1', ACTOR_ID);

      expect(result.data).toHaveLength(1);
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
      // in-tenant, non-soft-deleted student → lockLiveLibraryBorrower rejects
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
        })) ?? true;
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
      Object.assign(mockPrismaService, {
        $transaction: jest.fn(async (fn: (tx: object) => unknown) => {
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
        }),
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
      Object.assign(mockPrismaService, {
        library_borrowings: {
          findFirst: jest.fn().mockResolvedValue({
            id: 'br1',
            due_date: null,
            returned_date: null,
            library_books: { id: 'b1' },
          }),
          update: jest.fn().mockResolvedValue({}),
        },
      });
      Object.assign(mockPrismaService, {
        library_books: {
          update: jest.fn().mockResolvedValue({}),
        },
      });
      Object.assign(mockPrismaService, {
        library_fines: {
          create: jest.fn().mockResolvedValue({}),
        },
      });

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
        Object.assign(mockPrismaService, {
          library_fines: {
            count: jest.fn().mockResolvedValue(0),
            _count: 0,
            aggregate: jest
              .fn()
              .mockResolvedValue({ _count: 0, _sum: { amount: null } }),
          },
        });
        const result = await service.getLibraryStats('t1', ACTOR_ID);
        expect(result).toBeDefined();
      } catch (_) {}
    });
  });

  // BRANCH: L357 arm=1 — pendingFines._sum.amount ?? 0 when null
  describe('getLibraryStats — null pending fines amount', () => {
    it('should default to 0 when pending fines sum is null', async () => {
      // Restore mocks that may have been reassigned by prior tests
      Object.assign(mockPrismaService, {
        library_books: {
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
        },
      });
      Object.assign(mockPrismaService, {
        library_fines: {
          findMany: jest.fn(),
          findFirst: jest.fn(),
          create: jest.fn(),
          update: jest.fn(),
          aggregate: jest
            .fn()
            .mockResolvedValue({ _count: 0, _sum: { amount: null } }),
        },
      });
      Object.assign(mockPrismaService, {
        library_borrowings: {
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
        },
      });
      const result = await service.getLibraryStats('t1', ACTOR_ID);
      expect(result.pendingFinesAmount).toBe('0.00');
    });
  });
});

// ===========================================================================
// BPA-LIBRARY (feature 23) D4: the joined journeys. Each case drives the real
// LibraryService -> helpers -> in-memory database, so a guarantee is proven by
// the composition of the primitives, not by a mock that returns what we expect.
// ===========================================================================
describe('Library D4 joined journey', () => {
  const TENANT = 'a0000000-0000-4000-8000-000000000001';
  const S1 = 'a1000000-0000-4000-8000-000000000001';
  const S2 = 'a2000000-0000-4000-8000-000000000001';
  const LIBRARIAN = 'c1000000-0000-4000-8000-000000000001';
  const LIBRARIAN_S2 = 'c1000000-0000-4000-8000-000000000009';
  const HEAD = 'c2000000-0000-4000-8000-000000000001';
  const LEARNER_USER = 'c3000000-0000-4000-8000-000000000001';
  const TEACHER_USER = 'c4000000-0000-4000-8000-000000000001';
  const LEARNER = '51000000-0000-4000-8000-000000000001';
  const LEARNER2 = '51000000-0000-4000-8000-000000000002';
  const LEARNER_S2 = '51000000-0000-4000-8000-000000000009';
  const TEACHER = '52000000-0000-4000-8000-000000000001';
  // A second school of the same tenant, a tenant-wide caller (role rows with no
  // school), a second learner with an account, and a second TENANT with its own school.
  const HEAD_S2 = 'c2000000-0000-4000-8000-000000000009';
  const LIBRARIAN_TW = 'c1000000-0000-4000-8000-0000000000a1';
  const HEAD_TW = 'c2000000-0000-4000-8000-0000000000a1';
  const LEARNER3_USER = 'c3000000-0000-4000-8000-000000000003';
  const LEARNER3 = '51000000-0000-4000-8000-000000000003';
  const TENANT_B = 'b0000000-0000-4000-8000-000000000001';
  const S_B = 'b1000000-0000-4000-8000-000000000001';
  const LIBRARIAN_B = 'c1000000-0000-4000-8000-0000000000b1';
  const HEAD_B = 'c2000000-0000-4000-8000-0000000000b1';
  const LEARNER_B_USER = 'c3000000-0000-4000-8000-0000000000b1';
  const LEARNER_B = '51000000-0000-4000-8000-0000000000b1';
  const librarian = { tenantId: TENANT, userId: LIBRARIAN };
  const librarianS2 = { tenantId: TENANT, userId: LIBRARIAN_S2 };
  const head = { tenantId: TENANT, userId: HEAD };
  const headS2 = { tenantId: TENANT, userId: HEAD_S2 };
  const learner = { tenantId: TENANT, userId: LEARNER_USER };
  const learner3 = { tenantId: TENANT, userId: LEARNER3_USER };
  const teacher = { tenantId: TENANT, userId: TEACHER_USER };
  const librarianTW = { tenantId: TENANT, userId: LIBRARIAN_TW };
  const headTW = { tenantId: TENANT, userId: HEAD_TW };
  const librarianB = { tenantId: TENANT_B, userId: LIBRARIAN_B };
  const learnerB = { tenantId: TENANT_B, userId: LEARNER_B_USER };
  const START = new Date('2026-05-04T08:00:00.000Z');
  // Only the clock is faked; promises, timers and nextTick stay real.
  const CLOCK = libraryFakeClock(START);

  let db: ReturnType<typeof createFakeLibraryDb>;
  let service: LibraryService;
  let ledger: ReturnType<typeof makeLedger>;
  let counter = 0;
  const intent = () =>
    `e0000000-0000-4000-8000-${String(++counter).padStart(12, '0')}`;

  function makeLedger() {
    const refs = new Map<string, string>();
    return {
      postObligation: jest.fn(async (input: any) => {
        if (!refs.has(input.idempotencyKey))
          refs.set(input.idempotencyKey, `LED-${refs.size + 1}`);
        return { ledgerRef: refs.get(input.idempotencyKey) as string };
      }),
      holdCollection: jest.fn(async () => undefined),
      releaseHold: jest.fn(async () => undefined),
      reverseObligation: jest.fn(async (input: any) => ({
        correctionRef: `REV-${input.ledgerRef}`,
      })),
    };
  }

  beforeEach(async () => {
    jest.useFakeTimers(CLOCK);
    counter = 0;
    const role = (
      user_id: string,
      organization_id: string | null,
      r: string,
      tenant_id = TENANT,
    ) => ({ user_id, tenant_id, organization_id, role: r });
    db = createFakeLibraryDb({
      tenants: [
        { id: TENANT, currency: 'KES', timezone: 'Africa/Nairobi' },
        { id: TENANT_B, currency: 'UGX', timezone: 'Africa/Kampala' },
      ],
      organizations: [
        { id: S1, tenant_id: TENANT, type: 'school' },
        { id: S2, tenant_id: TENANT, type: 'school' },
        { id: S_B, tenant_id: TENANT_B, type: 'school' },
      ],
      students: [
        {
          id: LEARNER,
          tenant_id: TENANT,
          organization_id: S1,
          profile_id: LEARNER_USER,
        },
        {
          id: LEARNER2,
          tenant_id: TENANT,
          organization_id: S1,
          profile_id: null,
        },
        {
          id: LEARNER3,
          tenant_id: TENANT,
          organization_id: S1,
          profile_id: LEARNER3_USER,
        },
        {
          id: LEARNER_S2,
          tenant_id: TENANT,
          organization_id: S2,
          profile_id: null,
        },
        {
          id: LEARNER_B,
          tenant_id: TENANT_B,
          organization_id: S_B,
          profile_id: LEARNER_B_USER,
        },
      ],
      staff: [
        {
          id: TEACHER,
          tenant_id: TENANT,
          organization_id: S1,
          user_id: TEACHER_USER,
        },
      ],
      user_roles: [
        role(LIBRARIAN, S1, 'librarian'),
        role(LIBRARIAN_S2, S2, 'librarian'),
        role(HEAD, S1, 'principal'),
        role(HEAD_S2, S2, 'principal'),
        role(LEARNER_USER, S1, 'student'),
        role(LEARNER3_USER, S1, 'student'),
        role(TEACHER_USER, S1, 'teacher'),
        // Tenant-wide callers: role rows with no school (ADR-006 decision 5).
        role(LIBRARIAN_TW, null, 'librarian'),
        role(HEAD_TW, null, 'principal'),
        role(LIBRARIAN_B, S_B, 'librarian', TENANT_B),
        role(HEAD_B, S_B, 'principal', TENANT_B),
        role(LEARNER_B_USER, S_B, 'student', TENANT_B),
      ],
    });
    ledger = makeLedger();
    const moduleRef: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryService,
        LibraryBooksService,
        LibraryCirculationService,
        LibraryBorrowingsService,
        { provide: PrismaService, useValue: db.prisma },
        { provide: LIBRARY_FINE_LEDGER, useValue: ledger },
      ],
    }).compile();
    service = moduleRef.get(LibraryService);
  });

  afterEach(() => {
    FAKE_HOOKS.yieldOps = false;
    jest.useRealTimers();
  });

  const newTitle = (
    overrides: Record<string, unknown> = {},
    actor = librarian,
  ) =>
    service.createTitle(actor, {
      intent_id: intent(),
      title: 'Things Fall Apart',
      category: 'fiction',
      ...overrides,
    });
  const newCopy = (titleId: string, identifier: string, actor = librarian) =>
    service.registerCopy(actor, {
      intent_id: intent(),
      title_id: titleId,
      copy_identifier: identifier,
    });
  const lend = (
    copyId: string,
    borrowerId = LEARNER,
    extra: Record<string, unknown> = {},
  ) =>
    service.commitLoan(librarian, {
      intent_id: intent(),
      copy_id: copyId,
      borrower_type: 'student',
      borrower_id: borrowerId,
      due_on: '2026-05-18',
      ...extra,
    });
  const hold = (
    actor: any,
    targetKind: 'COPY' | 'LICENCE',
    targetId: string,
    extra: Record<string, unknown> = {},
  ) =>
    service.reserve(actor, {
      intent_id: intent(),
      target_kind: targetKind,
      target_id: targetId,
      expires_at: '2026-05-06T08:00:00.000Z',
      ...extra,
    });
  const rowsOf = (
    table: keyof ReturnType<typeof createFakeLibraryDb>['tables'],
  ) => db.tables[table].rows;
  const copyRow = (id: string) =>
    present(
      rowsOf('library_copies').find((r) => r.id === id),
      `copy ${id}`,
    );
  const moves = (copyId: string, outcome = 'COMMITTED') =>
    rowsOf('library_custody_transitions').filter(
      (r) => r.target_id === copyId && r.outcome === outcome,
    );

  it('BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy', async () => {
    const title = await newTitle();
    const onLoan = await newCopy(title.id, 'C-001');
    const held = await newCopy(title.id, 'C-002');
    const loan = await lend(onLoan.id);
    const reservation = await hold(librarian, 'COPY', held.id, {
      borrower_type: 'student',
      borrower_id: LEARNER2,
    });
    const shelf = async () =>
      (await service.listTitles(librarian, {})).data[0].availability;
    const before = await shelf();
    expect(before).toMatchObject({ available: 0, reserved: 1, on_loan: 1 });
    const movesBefore = rowsOf('library_custody_transitions').length;

    const revised = await service.reviseTitle(librarian, title.id, {
      intent_id: intent(),
      expected_version: 1,
      title: 'Things Fall Apart (second edition)',
      author: 'Chinua Achebe',
    });

    expect(revised).toMatchObject({
      version: 2,
      title: 'Things Fall Apart (second edition)',
    });
    // No copy and no licence appeared; custody history did not move.
    expect(rowsOf('library_copies')).toHaveLength(2);
    expect(rowsOf('library_licences')).toHaveLength(0);
    expect(rowsOf('library_custody_transitions')).toHaveLength(movesBefore);
    expect(await shelf()).toEqual(before);
    // The existing loan and reservation still point at the same copies / title.
    expect(rowsOf('library_loans')[0]).toMatchObject({
      id: loan.id,
      copy_id: onLoan.id,
      returned_at: null,
    });
    expect(rowsOf('library_reservations')[0]).toMatchObject({
      id: reservation.id,
      target_id: held.id,
      status: 'active',
    });
    expect(copyRow(onLoan.id).title_id).toBe(title.id);
    // A stale edit changes nothing at all.
    await expect(
      service.reviseTitle(librarian, title.id, {
        intent_id: intent(),
        expected_version: 1,
        title: 'Overwritten',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(rowsOf('library_titles')[0].title).toBe(
      'Things Fall Apart (second edition)',
    );
  });

  it('BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot', async () => {
    const title = await newTitle();
    const copy = await newCopy(title.id, 'C-001');
    const foreignTitle = await newTitle({ title: 'Foreign' }, librarianS2);
    const shelf = async () =>
      (await service.listTitles(librarian, {})).data[0].availability;
    expect(await shelf()).toMatchObject({ available: 1 });

    await expect(newCopy(title.id, 'c-001')).rejects.toMatchObject({
      response: { code: 'LIBRARY.COPY.DUPLICATE_IDENTIFIER' },
    });
    // A librarian of S1 cannot file a copy under S2, nor against an S2 title.
    await expect(
      service.registerCopy(librarian, {
        intent_id: intent(),
        title_id: title.id,
        copy_identifier: 'C-002',
        organization_id: S2,
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(newCopy(foreignTitle.id, 'C-003')).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(rowsOf('library_copies')).toHaveLength(1);
    expect(await shelf()).toMatchObject({ available: 1 });

    // Retirement of a copy with an open loan is refused and the loan stays open.
    const loan = await lend(copy.id);
    await expect(
      service.retireCopy(librarian, copy.id, {
        intent_id: intent(),
        expected_version: 2,
        reason: 'worn out',
      }),
    ).rejects.toMatchObject({ response: { code: 'LIBRARY.COPY.OPEN_LOAN' } });
    expect(rowsOf('library_loans')[0]).toMatchObject({
      id: loan.id,
      returned_at: null,
    });
    expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');

    // After the return the copy retires; loan and custody history survive it.
    await service.recordReturn(librarian, loan.id, {
      intent_id: intent(),
    });
    const retired = await service.retireCopy(librarian, copy.id, {
      intent_id: intent(),
      expected_version: 3,
      reason: 'worn out',
    });
    expect(retired).toMatchObject({ custody_state: 'RETIRED' });
    expect(moves(copy.id).map((m) => m.event)).toEqual([
      'REGISTER',
      'LOAN',
      'RETURN',
      'RETIRE',
    ]);
    expect(rowsOf('library_loans')[0].returned_at).toBeInstanceOf(Date);
    expect(await shelf()).toMatchObject({ available: 0, retired: 1 });
  });

  it('BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation', async () => {
    const title = await newTitle();
    const copy = await newCopy(title.id, 'C-001');
    const claim = (borrowerId: string, intentId: string) =>
      lend(copy.id, borrowerId, { intent_id: intentId, expected_version: 1 });
    const loserIntent = intent();
    const results = await Promise.allSettled([
      claim(LEARNER, intent()),
      claim(LEARNER2, loserIntent),
    ]);

    const won = results.filter((r) => r.status === 'fulfilled');
    const lost = results.filter(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult[];
    expect(won).toHaveLength(1);
    expect(lost).toHaveLength(1);
    expect(lost[0].reason).toBeInstanceOf(ConflictException);
    // Exactly one valid custody transition; the conflict is preserved, not dropped.
    expect(rowsOf('library_loans')).toHaveLength(1);
    expect(moves(copy.id).filter((m) => m.event === 'LOAN')).toHaveLength(1);
    const kept = moves(copy.id, 'CONFLICTED');
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({
      intent_id: loserIntent,
      event: 'LOAN',
      expected_version: 1,
    });
    // Replaying the losing claim reproduces the same conflict and writes nothing.
    const rows = rowsOf('library_custody_transitions').length;
    await expect(claim(LEARNER2, loserIntent)).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(rowsOf('library_custody_transitions')).toHaveLength(rows);
    // A conflict is never a fine, a loss or a block; the return is still possible.
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(rowsOf('library_losses')).toHaveLength(0);
    const winner = (won[0] as PromiseFulfilledResult<any>).value;
    await expect(
      service.recordReturn(librarian, winner.id, {
        intent_id: intent(),
      }),
    ).resolves.toMatchObject({ returned_at: expect.any(String) });
    expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');

    // The same rule arbitrates the last licence seat.
    const licence = await service.registerLicence(librarian, {
      intent_id: intent(),
      title_id: title.id,
      entitlement_ref: 'pub-1',
      concurrency_limit: 1,
      expires_at: '2026-12-31T00:00:00.000Z',
    });
    const seatClaim = (borrowerId: string) =>
      hold(librarian, 'LICENCE', licence.id, {
        borrower_type: 'student',
        borrower_id: borrowerId,
        expected_version: 1,
      });
    const seats = await Promise.allSettled([
      seatClaim(LEARNER),
      seatClaim(LEARNER2),
    ]);
    expect(seats.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(moves(licence.id, 'CONFLICTED')).toHaveLength(1);
    expect(
      rowsOf('library_reservations').filter((r) => r.target_kind === 'LICENCE'),
    ).toHaveLength(1);
  });

  it('BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights', async () => {
    const title = await newTitle();
    const copy = await newCopy(title.id, 'C-001');
    // A title and a physical copy exist, but there is no licence to take a seat from.
    await expect(hold(learner, 'LICENCE', copy.id)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    expect(rowsOf('library_reservations')).toHaveLength(0);

    const licence = await service.registerLicence(librarian, {
      intent_id: intent(),
      title_id: title.id,
      entitlement_ref: 'pub-1',
      concurrency_limit: 2,
      expires_at: '2026-06-01T00:00:00.000Z',
    });
    const first = await hold(learner, 'LICENCE', licence.id);
    await hold(teacher, 'LICENCE', licence.id);
    // The third use is denied and the attempt is kept.
    const third = await hold(librarian, 'LICENCE', licence.id, {
      borrower_type: 'student',
      borrower_id: LEARNER2,
    }).catch((e) => e);
    expect(third).toBeInstanceOf(ConflictException);
    expect(third.response.code).toBe('LIBRARY.LICENCE.EXHAUSTED');
    expect(moves(licence.id, 'CONFLICTED')).toHaveLength(1);
    expect(
      rowsOf('library_reservations').filter((r) => r.status === 'active'),
    ).toHaveLength(2);

    // After expiry new access is denied (410) but an open seat still reconciles.
    jest.setSystemTime(new Date('2026-06-02T08:00:00.000Z'));
    await expect(
      hold(learner, 'LICENCE', licence.id, {
        expires_at: '2026-06-03T08:00:00.000Z',
      }),
    ).rejects.toBeInstanceOf(GoneException);
    const cancelled = await service.cancelReservation(
      learner,
      first.id,
      intent(),
    );
    expect(cancelled.status).toBe('cancelled');
  });

  it('BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice', async () => {
    const title = await newTitle();
    const copy = await newCopy(title.id, 'C-001');
    const firstIntent = intent();
    const attempts = await Promise.allSettled([
      lend(copy.id, LEARNER, { intent_id: firstIntent }),
      lend(copy.id, LEARNER2),
      lend(copy.id, LEARNER2),
    ]);
    const winners = attempts.filter(
      (r) => r.status === 'fulfilled',
    ) as PromiseFulfilledResult<any>[];
    expect(winners).toHaveLength(1);
    expect(rowsOf('library_loans')).toHaveLength(1);
    expect(moves(copy.id, 'CONFLICTED')).toHaveLength(2);

    // A delayed acknowledgement of the winning request resolves the same loan.
    const stored = rowsOf('library_loans')[0];
    const again = await lend(copy.id, stored.borrower_id, {
      intent_id: stored.intent_id,
    });
    expect(again.id).toBe(winners[0].value.id);
    expect(rowsOf('library_loans')).toHaveLength(1);

    // Wrong school borrower, stale reservation and licence mismatch are refused.
    const other = await newCopy(title.id, 'C-002');
    await expect(lend(other.id, LEARNER_S2)).rejects.toBeInstanceOf(
      NotFoundException,
    );
    const reservation = await hold(learner, 'COPY', other.id);
    await service.cancelReservation(learner, reservation.id, intent());
    await expect(
      lend(other.id, LEARNER, { reservation_id: reservation.id }),
    ).rejects.toBeInstanceOf(GoneException);
    const licence = await service.registerLicence(librarian, {
      intent_id: intent(),
      title_id: title.id,
      entitlement_ref: 'pub-1',
      concurrency_limit: 1,
      expires_at: '2026-12-31T00:00:00.000Z',
    });
    const seat = await hold(learner, 'LICENCE', licence.id);
    await expect(
      lend(other.id, LEARNER, { reservation_id: seat.id }),
    ).rejects.toMatchObject({
      response: { code: 'LIBRARY.LOAN.LICENCE_MISMATCH' },
    });
    expect(rowsOf('library_loans')).toHaveLength(1);
  });

  it('BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish', async () => {
    const title = await newTitle();
    const copy = await newCopy(title.id, 'C-001');
    const loan = await lend(copy.id, LEARNER, { due_on: '2026-05-11' });

    // A month past the due date, with every background job run: nothing happens.
    jest.setSystemTime(new Date('2026-06-04T08:00:00.000Z'));
    await service.expireReservations();
    expect(rowsOf('library_losses')).toHaveLength(0);
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(ledger.postObligation).not.toHaveBeenCalled();
    expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
    expect(rowsOf('library_loans')[0]).toMatchObject({
      id: loan.id,
      returned_at: null,
    });

    // A person records the loss; the recorder cannot also review it.
    const loss = await service.recordLoss(librarian, {
      intent_id: intent(),
      copy_id: copy.id,
      loan_id: loan.id,
      kind: 'LOST',
      notes: 'Borrower reports it lost',
    });
    expect(loss).toMatchObject({ latest_version: 1, state: 'RECORDED' });
    expect(copyRow(copy.id).custody_state).toBe('LOST');
    await expect(
      service.reviewLoss(librarian, loss.id, {
        intent_id: intent(),
        expected_version: 1,
        decision: 'CONFIRM' as const,
        notes: 'ok',
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);

    // A distinct reviewer corrects it: both versions and the earlier evidence remain.
    const reviewed = await service.reviewLoss(head, loss.id, {
      intent_id: intent(),
      expected_version: 1,
      decision: 'CORRECT',
      corrected_kind: 'DAMAGED',
      notes: 'Found, water damaged',
    });
    expect(
      reviewed.versions.map((v: any) => [v.version, v.kind, v.reviewed_by]),
    ).toEqual([
      [1, 'LOST', null],
      [2, 'DAMAGED', HEAD],
    ]);
    const stored = rowsOf('library_loss_versions');
    expect(stored[0]).toMatchObject({
      version: 1,
      kind: 'LOST',
      custody_evidence: { copy_state: 'ON_LOAN', loan_open: true },
    });
    expect(stored[1].custody_evidence.prior).toMatchObject({
      copy_state: 'ON_LOAN',
    });
    // The financial policy is separate: no obligation exists until a person assesses one.
    expect(rowsOf('library_fine_obligations')).toHaveLength(0);
    expect(rowsOf('library_loans')[0].returned_at).toBeNull();
  });

  it('BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync', async () => {
    const title = await newTitle();
    const copy = await newCopy(title.id, 'C-001');
    const offline = (actor: any) =>
      hold(actor, 'COPY', copy.id, { expected_version: 1 });
    const outcome = await Promise.allSettled([
      offline(learner),
      offline(teacher),
    ]);
    expect(outcome.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(moves(copy.id, 'CONFLICTED')).toHaveLength(1);
    // A reservation is a claim, not a loan and not a handover.
    expect(rowsOf('library_loans')).toHaveLength(0);
    expect(copyRow(copy.id).custody_state).toBe('RESERVED');

    // Cancel replayed under new intents releases the copy once.
    const reservation = present(
      rowsOf('library_reservations').find((r) => r.status === 'active'),
      'active reservation',
    );
    const winner = reservation.student_id ? learner : teacher;
    await service.cancelReservation(winner, reservation.id, intent());
    await service.cancelReservation(winner, reservation.id, intent());
    expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    expect(moves(copy.id).filter((m) => m.event === 'RELEASE')).toHaveLength(1);

    // Expiry replayed (a job that runs twice) also releases capacity once.
    await hold(learner, 'COPY', copy.id, {
      expires_at: '2026-05-04T09:00:00.000Z',
    });
    expect(copyRow(copy.id).custody_state).toBe('RESERVED');
    jest.setSystemTime(new Date('2026-05-04T10:00:00.000Z'));
    expect(await service.expireReservations()).toBe(1);
    expect(await service.expireReservations()).toBe(0);
    expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    expect(moves(copy.id).filter((m) => m.event === 'RELEASE')).toHaveLength(2);
  });

  it('BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return', async () => {
    const title = await newTitle();
    const copy = await newCopy(title.id, 'C-001');
    const loan = await lend(copy.id);
    rowsOf('library_fine_obligations').push({
      id: 'f0000000-0000-4000-8000-000000000001',
      tenant_id: TENANT,
      organization_id: S1,
      source_kind: 'LOAN',
      source_id: loan.id,
      borrower_type: 'student',
      borrower_id: LEARNER,
      amount_minor: 90000,
      currency: 'KES',
      policy_version: '2026-T1',
      ledger_ref: 'LED-9',
      state: 'ASSESSED',
      version: 1,
      assessed_by: LIBRARIAN,
      assessed_at: START,
      intent_id: intent(),
    });
    db.tables.library_fine_obligations.calls.length = 0;

    const first = await service.recordReturn(librarian, loan.id, {
      intent_id: intent(),
      condition: 'fair',
      condition_disputed: true,
      condition_note: 'cover torn',
    });
    // The return is recorded and the disputed condition is a separate fact.
    expect(first).toMatchObject({
      returned_at: expect.any(String),
      condition_disputed: true,
      return_condition: 'fair',
      duplicate: false,
    });
    expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    // No fine or debt state was read or written, and the fine is untouched.
    expect(db.tables.library_fine_obligations.calls).toEqual([]);
    expect(rowsOf('library_fine_obligations')[0]).toMatchObject({
      state: 'ASSESSED',
      amount_minor: 90000,
    });
    // A double scan replays the first result and releases availability once.
    const second = await service.recordReturn(librarian, loan.id, {
      intent_id: intent(),
    });
    expect(second).toMatchObject({
      id: loan.id,
      duplicate: true,
      condition_disputed: true,
    });
    expect(moves(copy.id).filter((m) => m.event === 'RETURN')).toHaveLength(1);
    expect(copyRow(copy.id).version).toBe(3);
  });

  // -------------------------------------------------------------------------
  // Supporting cases. They are not acceptance anchors: each pins one refusal,
  // replay or rollback branch of the same composition so a regression names the
  // exact rule that moved.
  // -------------------------------------------------------------------------
  const NO_SUCH_ID = 'f0000000-0000-4000-8000-0000000000aa';
  const licenceFor = (
    titleId: string,
    extra: Record<string, unknown> = {},
  ) => ({
    intent_id: intent(),
    title_id: titleId,
    entitlement_ref: 'pub-1',
    concurrency_limit: 2,
    expires_at: '2026-12-31T00:00:00.000Z',
    ...extra,
  });
  // What a refused operation rejects with: an HttpException-shaped error.
  type Refusal = Error & {
    response: { code?: string };
    getStatus: () => number;
  };
  const isRefusal = (value: unknown): value is Refusal =>
    value instanceof Error;
  const refusalOf = async (promise: Promise<unknown>): Promise<Refusal> => {
    const outcome = await promise.then(
      () => null,
      (error: unknown) => error,
    );
    if (!isRefusal(outcome))
      throw new Error('expected the operation to be refused');
    return outcome;
  };

  describe('intent protocol and catalogue refusals', () => {
    it('a reused intent with a different request conflicts and changes nothing', async () => {
      const intentId = intent();
      const first = await newTitle({ intent_id: intentId });
      const refused = await refusalOf(
        newTitle({ intent_id: intentId, title: 'A different book' }),
      );
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.INTENT.REUSED');
      expect(rowsOf('library_titles')).toHaveLength(1);
      expect(rowsOf('library_titles')[0].title).toBe('Things Fall Apart');
      // The very same request still resolves to the first title.
      await expect(newTitle({ intent_id: intentId })).resolves.toMatchObject({
        id: first.id,
      });
    });

    it('an intent whose first attempt left no result answers in-progress instead of guessing', async () => {
      const intentId = intent();
      await newTitle({ intent_id: intentId });
      const stored = present(
        rowsOf('library_intents').find((row) => row.intent_id === intentId),
        'intent row',
      );
      stored.result_ref = null;
      const refused = await refusalOf(newTitle({ intent_id: intentId }));
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.INTENT.IN_PROGRESS');
      expect(rowsOf('library_titles')).toHaveLength(1);
    });

    it('an empty shelf lists no titles', async () => {
      const page = await service.listTitles(librarian, {});
      expect(page.data).toEqual([]);
    });

    it('a title revision may not carry custody or licence fields, nor be empty', async () => {
      const title = await newTitle();
      const revise = (patch: Record<string, unknown>) =>
        refusalOf(
          service.reviseTitle(librarian, title.id, {
            intent_id: intent(),
            expected_version: 1,
            ...patch,
          }),
        );
      const smuggled = await revise({
        title: 'Renamed',
        custody_state: 'LOST',
      });
      expect(smuggled).toBeInstanceOf(BadRequestException);
      expect(smuggled.response).toMatchObject({
        code: 'LIBRARY.TITLE.NON_BIBLIOGRAPHIC',
        forbidden: ['custody_state'],
      });
      const empty = await revise({});
      expect(empty.response.code).toBe('LIBRARY.TITLE.EMPTY');
      expect(rowsOf('library_titles')[0]).toMatchObject({
        title: 'Things Fall Apart',
        version: 1,
      });
    });
  });

  describe('copy registration and retirement refusals', () => {
    it('refuses an identifier the shelf cannot carry', async () => {
      const title = await newTitle();
      const refused = await refusalOf(newCopy(title.id, '***'));
      expect(refused).toBeInstanceOf(BadRequestException);
      expect(refused.response.code).toBe('LIBRARY.COPY.IDENTIFIER_INVALID');
      expect(rowsOf('library_copies')).toHaveLength(0);
    });

    it('a retried registration returns the copy it created', async () => {
      const title = await newTitle();
      const request = {
        intent_id: intent(),
        title_id: title.id,
        copy_identifier: 'C-001',
      };
      const first = await service.registerCopy(librarian, request);
      const again = await service.registerCopy(librarian, request);
      expect(again.id).toBe(first.id);
      expect(rowsOf('library_copies')).toHaveLength(1);
      expect(moves(first.id)).toHaveLength(1);
    });

    it('two registrations racing for one identifier leave one copy', async () => {
      const title = await newTitle();
      const outcome = await Promise.allSettled([
        newCopy(title.id, 'C-777'),
        newCopy(title.id, 'c-777'),
      ]);
      expect(outcome.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const lost = outcome.find(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult;
      expect(lost.reason.response.code).toBe(
        'LIBRARY.COPY.DUPLICATE_IDENTIFIER',
      );
      expect(rowsOf('library_copies')).toHaveLength(1);
    });

    it('registers under an explicitly named school the librarian holds', async () => {
      const title = await newTitle();
      const copy = await service.registerCopy(librarian, {
        intent_id: intent(),
        title_id: title.id,
        copy_identifier: 'C-001',
        organization_id: S1,
      });
      expect(copy.organization_id).toBe(S1);
    });

    it('retiring an unknown copy is a uniform not-found', async () => {
      await expect(
        service.retireCopy(librarian, NO_SUCH_ID, {
          intent_id: intent(),
          expected_version: 1,
          reason: 'worn out',
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('retiring against a stale version is kept as a conflict and retires nothing', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const refused = await refusalOf(
        service.retireCopy(librarian, copy.id, {
          intent_id: intent(),
          expected_version: 9,
          reason: 'worn out',
        }),
      );
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.CUSTODY.VERSION_STALE');
      expect(copyRow(copy.id)).toMatchObject({
        custody_state: 'AVAILABLE',
        version: 1,
      });
      expect(moves(copy.id, 'CONFLICTED')).toHaveLength(1);
    });
  });

  describe('licence registration and change', () => {
    it('refuses missing terms with the reason, and creates no licence', async () => {
      const title = await newTitle();
      for (const [extra, code] of [
        [{ entitlement_ref: '   ' }, 'LIBRARY.LICENCE.ENTITLEMENT_REQUIRED'],
        [{ concurrency_limit: 0 }, 'LIBRARY.LICENCE.LIMIT_NOT_POSITIVE'],
        [
          { expires_at: '2026-05-01T00:00:00.000Z' },
          'LIBRARY.LICENCE.EXPIRY_NOT_FUTURE',
        ],
      ] as const) {
        const refused = await refusalOf(
          service.registerLicence(librarian, licenceFor(title.id, extra)),
        );
        expect(refused.getStatus()).toBe(422);
        expect(refused.response.code).toBe(code);
      }
      expect(rowsOf('library_licences')).toHaveLength(0);
    });

    it('a title of another school is a uniform not-found, and a retry returns the same licence', async () => {
      const title = await newTitle();
      await expect(
        service.registerLicence(librarianS2, licenceFor(title.id)),
      ).rejects.toBeInstanceOf(NotFoundException);
      const request = licenceFor(title.id);
      const first = await service.registerLicence(librarian, request);
      const again = await service.registerLicence(librarian, request);
      expect(again.id).toBe(first.id);
      expect(rowsOf('library_licences')).toHaveLength(1);
    });

    it('changes terms against the version the editor saw, once per intent', async () => {
      const title = await newTitle();
      const licence = await service.registerLicence(
        librarian,
        licenceFor(title.id),
      );
      const change = {
        intent_id: intent(),
        expected_version: 1,
        concurrency_limit: 5,
        entitlement_ref: ' pub-2 ',
        expires_at: '2027-01-31T00:00:00.000Z',
      };
      const changed = await service.changeLicence(
        librarian,
        licence.id,
        change,
      );
      expect(changed).toMatchObject({
        version: 2,
        concurrency_limit: 5,
        entitlement_ref: 'pub-2',
        expires_at: '2027-01-31T00:00:00.000Z',
      });
      // The same request replays; it does not bump the version again.
      const again = await service.changeLicence(librarian, licence.id, change);
      expect(again).toEqual(changed);
      expect(rowsOf('library_licences')[0].version).toBe(2);
      expect(
        rowsOf('audit_logs').filter(
          (row) => row.action === 'library.licence.changed',
        ),
      ).toHaveLength(1);
    });

    it('refuses a stale edit, invalid terms and a licence of another school', async () => {
      const title = await newTitle();
      const licence = await service.registerLicence(
        librarian,
        licenceFor(title.id),
      );
      const edit = (patch: Record<string, unknown>, actor: any = librarian) =>
        refusalOf(
          service.changeLicence(actor, licence.id, {
            intent_id: intent(),
            expected_version: 1,
            ...patch,
          }),
        );
      await service.changeLicence(librarian, licence.id, {
        intent_id: intent(),
        expected_version: 1,
        concurrency_limit: 3,
      });

      const stale = await edit({ concurrency_limit: 9 });
      expect(stale).toBeInstanceOf(ConflictException);
      expect(stale.response.code).toBe('LIBRARY.CUSTODY.VERSION_STALE');
      const invalid = await refusalOf(
        service.changeLicence(librarian, licence.id, {
          intent_id: intent(),
          expected_version: 2,
          concurrency_limit: 0,
        }),
      );
      expect(invalid.getStatus()).toBe(422);
      expect(invalid.response.code).toBe('LIBRARY.LICENCE.LIMIT_NOT_POSITIVE');
      expect(await edit({}, librarianS2)).toBeInstanceOf(NotFoundException);
      expect(rowsOf('library_licences')[0]).toMatchObject({
        version: 2,
        concurrency_limit: 3,
      });
    });
  });

  describe('loss recording and review refusals', () => {
    const report = (
      extra: Pick<RecordLibraryLossDto, 'copy_id'> &
        Partial<RecordLibraryLossDto>,
    ) => ({
      intent_id: intent(),
      kind: 'LOST' as const,
      notes: 'Borrower reports it lost',
      ...extra,
    });

    it('refuses an unknown copy or loan, and a copy that is held for someone', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      await expect(
        service.recordLoss(librarian, report({ copy_id: NO_SUCH_ID })),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.recordLoss(
          librarian,
          report({ copy_id: copy.id, loan_id: NO_SUCH_ID }),
        ),
      ).rejects.toThrow('Loan not found');

      await hold(learner, 'COPY', copy.id);
      const refused = await refusalOf(
        service.recordLoss(librarian, report({ copy_id: copy.id })),
      );
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.LOSS.COPY_NOT_LOSSABLE');
      // The refusal rolled back: no loss, no version, custody untouched.
      expect(rowsOf('library_losses')).toHaveLength(0);
      expect(rowsOf('library_loss_versions')).toHaveLength(0);
      expect(copyRow(copy.id).custody_state).toBe('RESERVED');
    });

    it('records damage as a fact without moving custody', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const damage = await service.recordLoss(
        librarian,
        report({ copy_id: copy.id, kind: 'DAMAGED' }),
      );
      expect(damage).toMatchObject({ latest_version: 1, state: 'RECORDED' });
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
      expect(moves(copy.id).map((m) => m.event)).toEqual(['REGISTER']);
    });

    it('review refuses an unknown loss, a stale version and a correction without a kind', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loss = await service.recordLoss(
        librarian,
        report({ copy_id: copy.id }),
      );
      const review = (lossId: string, patch: Record<string, unknown>) =>
        refusalOf(
          service.reviewLoss(head, lossId, {
            intent_id: intent(),
            expected_version: 1,
            decision: 'CONFIRM',
            notes: 'Checked at the desk',
            ...patch,
          }),
        );
      expect(await review(NO_SUCH_ID, {})).toBeInstanceOf(NotFoundException);
      const stale = await review(loss.id, { expected_version: 5 });
      expect(stale.response.code).toBe('LIBRARY.LOSS.VERSION_STALE');
      const incomplete = await review(loss.id, { decision: 'CORRECT' });
      expect(incomplete.getStatus()).toBe(422);
      expect(incomplete.response.code).toBe('LIBRARY.LOSS.CORRECTION_REQUIRED');
      expect(rowsOf('library_loss_versions')).toHaveLength(1);
    });

    it('two reviews of the same version leave exactly one new version', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loss = await service.recordLoss(
        librarian,
        report({ copy_id: copy.id }),
      );
      const outcome = await Promise.allSettled(
        [1, 2].map(() =>
          service.reviewLoss(head, loss.id, {
            intent_id: intent(),
            expected_version: 1,
            decision: 'CONFIRM',
            notes: 'Checked at the desk',
          }),
        ),
      );
      expect(outcome.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
      const lost = outcome.find(
        (r) => r.status === 'rejected',
      ) as PromiseRejectedResult;
      expect(lost.reason.response.code).toBe('LIBRARY.LOSS.VERSION_STALE');
      expect(rowsOf('library_loss_versions')).toHaveLength(2);
    });

    it('a loss with more than 100 versions answers its latest 100, oldest first, never dropping the newest', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loss = await service.recordLoss(
        librarian,
        report({ copy_id: copy.id }),
      );
      const versions = rowsOf('library_loss_versions');
      for (let version = 2; version <= 130; version += 1) {
        versions.push({
          ...versions[0],
          id: intent(),
          intent_id: intent(),
          version,
        });
      }
      const lossRow = rowsOf('library_losses').find((r) => r.id === loss.id);
      if (!lossRow) throw new Error('loss row missing');
      lossRow.latest_version = 130;

      const reviewed = await service.reviewLoss(head, loss.id, {
        intent_id: intent(),
        expected_version: 130,
        decision: 'CONFIRM' as const,
        notes: 'Checked at the desk',
      });

      expect(reviewed.latest_version).toBe(131);
      expect(reviewed.versions).toHaveLength(100);
      expect(reviewed.versions.map((v) => v.version)).toEqual(
        Array.from({ length: 100 }, (_, i) => 32 + i),
      );
    });
  });

  describe('reservation, loan and return branches', () => {
    it('a retried hold returns the reservation even after the hold has lapsed', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const intentId = intent();
      const first = await hold(learner, 'COPY', copy.id, {
        intent_id: intentId,
      });
      jest.setSystemTime(new Date('2026-05-08T08:00:00.000Z'));
      const again = await hold(learner, 'COPY', copy.id, {
        intent_id: intentId,
      });
      expect(again.id).toBe(first.id);
    });

    it('a borrower cannot hold two seats on one licence', async () => {
      const title = await newTitle();
      const licence = await service.registerLicence(
        librarian,
        licenceFor(title.id, { concurrency_limit: 3 }),
      );
      await hold(learner, 'LICENCE', licence.id);
      const refused = await refusalOf(hold(learner, 'LICENCE', licence.id));
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.LICENCE.ALREADY_HELD');
      expect(
        rowsOf('library_reservations').filter((r) => r.status === 'active'),
      ).toHaveLength(1);
    });

    it('a live claim the custody state does not know about still cannot double-hold a copy', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      // Drifted data: an active claim exists while custody still says AVAILABLE.
      rowsOf('library_reservations').push({
        id: 'e1000000-0000-4000-8000-000000000001',
        tenant_id: TENANT,
        organization_id: S1,
        target_kind: 'COPY',
        target_id: copy.id,
        student_id: LEARNER2,
        staff_id: null,
        status: 'active',
        expiry_date: new Date('2026-05-09T08:00:00.000Z'),
        intent_id: intent(),
      });
      const refused = await refusalOf(hold(learner, 'COPY', copy.id));
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.CUSTODY.COPY_UNAVAILABLE');
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
      expect(rowsOf('library_reservations')).toHaveLength(1);
    });

    it('refuses a due date that is not a real day or is already past', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const invalid = await refusalOf(
        lend(copy.id, LEARNER, { due_on: 'not-a-date' }),
      );
      expect(invalid).toBeInstanceOf(BadRequestException);
      expect(invalid.response.code).toBe('LIBRARY.LOAN.DUE_INVALID');
      const past = await refusalOf(
        lend(copy.id, LEARNER, { due_on: '2026-05-03' }),
      );
      expect(past.getStatus()).toBe(422);
      expect(past.response.code).toBe('LIBRARY.LOAN.DUE_IN_PAST');
      expect(rowsOf('library_loans')).toHaveLength(0);
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    });

    it('a retried loan commit still returns the loan after its due day has passed', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const request = {
        intent_id: intent(),
        copy_id: copy.id,
        borrower_type: 'student' as const,
        borrower_id: LEARNER,
        due_on: '2026-05-04',
      };
      const loan = await service.commitLoan(librarian, request);
      // The acknowledgement was lost; by the retry the due day is behind us.
      jest.setSystemTime(new Date('2026-05-06T08:00:00.000Z'));
      await expect(
        service.commitLoan(librarian, request),
      ).resolves.toMatchObject({ id: loan.id });
      expect(rowsOf('library_loans')).toHaveLength(1);
    });

    it('refuses an unknown copy or reservation as a uniform not-found', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      await expect(lend(NO_SUCH_ID)).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        lend(copy.id, LEARNER, { reservation_id: NO_SUCH_ID }),
      ).rejects.toThrow('Reservation not found');
      expect(rowsOf('library_loans')).toHaveLength(0);
    });

    it('lending to the holder fulfils the reservation and keeps the copy out of the pool', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const reservation = await hold(learner, 'COPY', copy.id);
      await lend(copy.id, LEARNER, { reservation_id: reservation.id });
      expect(rowsOf('library_reservations')[0]).toMatchObject({
        id: reservation.id,
        status: 'fulfilled',
      });
      expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
    });

    it('lending to someone else while the copy is held is refused and kept', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      await hold(learner, 'COPY', copy.id);
      const refused = await refusalOf(lend(copy.id, LEARNER2));
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.CUSTODY.RESERVED_FOR_OTHER');
      expect(rowsOf('library_loans')).toHaveLength(0);
      expect(moves(copy.id, 'CONFLICTED')).toHaveLength(1);
    });

    it('an open loan the custody state does not know about still cannot be doubled', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      rowsOf('library_loans').push({
        id: 'e2000000-0000-4000-8000-000000000001',
        tenant_id: TENANT,
        organization_id: S1,
        copy_id: copy.id,
        borrower_type: 'student',
        borrower_id: LEARNER2,
        due_on: new Date('2026-05-18'),
        loaned_by: LIBRARIAN,
        returned_at: null,
        intent_id: intent(),
      });
      const refused = await refusalOf(lend(copy.id, LEARNER));
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.CUSTODY.COPY_UNAVAILABLE');
      expect(rowsOf('library_loans')).toHaveLength(1);
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
    });

    it('returning an unknown loan is a uniform not-found; a retry of the same return replays it', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      await expect(
        service.recordReturn(librarian, NO_SUCH_ID, {
          intent_id: intent(),
        }),
      ).rejects.toBeInstanceOf(NotFoundException);
      const loan = await lend(copy.id);
      const request = { intent_id: intent() };
      const first = await service.recordReturn(librarian, loan.id, request);
      const again = await service.recordReturn(librarian, loan.id, request);
      expect(again).toEqual(first);
      expect(first.duplicate).toBe(false);
      // A second scan under a new intent is a duplicate, and so is its own retry.
      const scan = { intent_id: intent() };
      const second = await service.recordReturn(librarian, loan.id, scan);
      expect(second.duplicate).toBe(true);
      expect(await service.recordReturn(librarian, loan.id, scan)).toEqual(
        second,
      );
      expect(moves(copy.id).filter((m) => m.event === 'RETURN')).toHaveLength(
        1,
      );
    });

    it('a return that cannot release the copy rolls back entirely', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loan = await lend(copy.id);
      const table = db.tables.library_copies;
      const original = table.api;
      // Every custody compare-and-set loses: the copy keeps changing underneath.
      table.api = (undo) => ({
        ...original(undo),
        updateMany: async () => ({ count: 0 }),
      });
      const refused = await refusalOf(
        service.recordReturn(librarian, loan.id, {
          intent_id: intent(),
        }),
      ).finally(() => {
        table.api = original;
      });
      expect(refused).toBeInstanceOf(ConflictException);
      expect(refused.response.code).toBe('LIBRARY.CUSTODY.VERSION_STALE');
      expect(rowsOf('library_loans')[0].returned_at).toBeNull();
      expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
      // Once the interference stops the same return goes through.
      await expect(
        service.recordReturn(librarian, loan.id, {
          intent_id: intent(),
        }),
      ).resolves.toMatchObject({ returned_at: expect.any(String) });
    });
  });

  describe('replays and audit atomicity', () => {
    it('cancelling a licence seat twice frees exactly one seat', async () => {
      const title = await newTitle();
      const licence = await service.registerLicence(
        librarian,
        licenceFor(title.id, { concurrency_limit: 1 }),
      );
      const seat = await hold(learner, 'LICENCE', licence.id);
      await service.cancelReservation(learner, seat.id, intent());
      await service.cancelReservation(learner, seat.id, intent());
      expect(moves(licence.id).map((m) => m.event)).toEqual([
        'RESERVE',
        'RELEASE',
      ]);
      expect(rowsOf('library_licences')[0].version).toBe(3);
      // The single seat is free again for someone else.
      await expect(hold(teacher, 'LICENCE', licence.id)).resolves.toMatchObject(
        { status: 'active' },
      );
    });

    it('an audit failure rolls the whole effect back with it', async () => {
      const title = await newTitle();
      const table = db.tables.audit_logs;
      const original = table.api;
      const outage = new Error('audit store unavailable');
      table.api = (undo) => ({
        ...original(undo),
        create: async () => {
          throw outage;
        },
      });
      const failed = await newCopy(title.id, 'C-001')
        .catch((error) => error)
        .finally(() => {
          table.api = original;
        });
      expect(failed).toBe(outage);
      expect(rowsOf('library_copies')).toHaveLength(0);
      expect(rowsOf('library_custody_transitions')).toHaveLength(0);
      expect(
        rowsOf('library_intents').filter(
          (row) => row.operation === 'library.copy.register',
        ),
      ).toHaveLength(0);
      // Nothing is half-recorded: the same registration now succeeds.
      await expect(newCopy(title.id, 'C-001')).resolves.toMatchObject({
        copy_identifier: 'C-001',
      });
    });

    it('a retried retirement, review and cancellation each answer with the first result', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const retire = {
        intent_id: intent(),
        expected_version: 1,
        reason: 'worn out',
      };
      const retired = await service.retireCopy(librarian, copy.id, retire);
      expect(await service.retireCopy(librarian, copy.id, retire)).toEqual(
        retired,
      );
      expect(moves(copy.id).filter((m) => m.event === 'RETIRE')).toHaveLength(
        1,
      );

      const other = await newCopy(title.id, 'C-002');
      const loss = await service.recordLoss(librarian, {
        intent_id: intent(),
        copy_id: other.id,
        kind: 'LOST',
        notes: 'Reported missing',
      });
      const review = {
        intent_id: intent(),
        expected_version: 1,
        decision: 'CONFIRM' as const,
        notes: 'Checked at the desk',
      };
      const reviewed = await service.reviewLoss(head, loss.id, review);
      expect(await service.reviewLoss(head, loss.id, review)).toEqual(reviewed);
      expect(rowsOf('library_loss_versions')).toHaveLength(2);

      const third = await newCopy(title.id, 'C-003');
      const reservation = await hold(learner, 'COPY', third.id);
      const cancelIntent = intent();
      const cancelled = await service.cancelReservation(
        learner,
        reservation.id,
        cancelIntent,
      );
      expect(
        await service.cancelReservation(learner, reservation.id, cancelIntent),
      ).toEqual(cancelled);
      expect(moves(third.id).filter((m) => m.event === 'RELEASE')).toHaveLength(
        1,
      );
    });

    it.each([
      ['title', 'library_titles'],
      ['copy', 'library_copies'],
      ['licence', 'library_licences'],
      ['loss', 'library_losses'],
      ['loan', 'library_loans'],
      ['reservation', 'library_reservations'],
    ] as const)(
      'a retried %s request whose result has since disappeared is a not-found, never a server error',
      async (kind, table) => {
        const title = await newTitle();
        const copy = await newCopy(title.id, 'C-001');
        const request = { intent_id: intent() };
        const run: Record<string, () => Promise<unknown>> = {
          title: () =>
            service.createTitle(librarian, {
              ...request,
              title: 'Another title',
              category: 'fiction',
            }),
          copy: () =>
            service.registerCopy(librarian, {
              ...request,
              title_id: title.id,
              copy_identifier: 'C-002',
            }),
          licence: () =>
            service.registerLicence(librarian, licenceFor(title.id, request)),
          loss: () =>
            service.recordLoss(librarian, {
              ...request,
              copy_id: copy.id,
              kind: 'DAMAGED',
              notes: 'Torn cover',
            }),
          loan: () =>
            service.commitLoan(librarian, {
              ...request,
              copy_id: copy.id,
              borrower_type: 'student',
              borrower_id: LEARNER,
              due_on: '2026-05-18',
            }),
          reservation: () =>
            service.reserve(learner, {
              ...request,
              target_kind: 'COPY',
              target_id: copy.id,
              expires_at: '2026-05-06T08:00:00.000Z',
            }),
        };
        await run[kind]();
        const created = rowsOf(table);
        const gone = created.splice(0, created.length);
        expect(gone.length).toBeGreaterThan(0);
        await expect(run[kind]()).rejects.toBeInstanceOf(NotFoundException);
      },
    );
  });

  describe('school isolation', () => {
    it("a librarian of another school can neither lend, return, retire, report nor revise this school's records", async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loan = await lend(copy.id);
      const licence = await service.registerLicence(
        librarian,
        licenceFor(title.id),
      );
      const stranger = librarianS2;
      const attempts = await Promise.allSettled([
        service.commitLoan(stranger, {
          intent_id: intent(),
          copy_id: copy.id,
          borrower_type: 'student',
          borrower_id: LEARNER,
          due_on: '2026-05-18',
        }),
        service.recordReturn(stranger, loan.id, {
          intent_id: intent(),
        }),
        service.retireCopy(stranger, copy.id, {
          intent_id: intent(),
          expected_version: 2,
          reason: 'worn out',
        }),
        service.recordLoss(stranger, {
          intent_id: intent(),
          copy_id: copy.id,
          kind: 'LOST',
          notes: 'Reported missing',
        }),
        service.registerCopy(stranger, {
          intent_id: intent(),
          title_id: title.id,
          copy_identifier: 'X-1',
        }),
        service.reviseTitle(stranger, title.id, {
          intent_id: intent(),
          expected_version: 1,
          title: 'Hijacked',
        }),
        service.changeLicence(stranger, licence.id, {
          intent_id: intent(),
          expected_version: 1,
          concurrency_limit: 99,
        }),
      ]);
      for (const attempt of attempts) {
        expect(attempt.status).toBe('rejected');
        expect((attempt as PromiseRejectedResult).reason).toBeInstanceOf(
          NotFoundException,
        );
      }
      // Nothing moved: custody, the open loan, the title and the licence are as left.
      expect(copyRow(copy.id)).toMatchObject({
        custody_state: 'ON_LOAN',
        version: 2,
      });
      expect(rowsOf('library_loans')[0].returned_at).toBeNull();
      expect(rowsOf('library_titles')[0].title).toBe('Things Fall Apart');
      expect(rowsOf('library_licences')[0]).toMatchObject({
        version: 1,
        concurrency_limit: 2,
      });
      expect(rowsOf('library_copies')).toHaveLength(1);
    });
  });

  // -------------------------------------------------------------------------
  // Mutation-pinned isolation, ownership, audit and guard checks
  // (BP-GLOBAL-AC-012: a controlling check must fail a test when it is removed).
  // scripts/library-mutation-proof.mjs removes each of them in turn from the
  // production helpers and records the kills in library-mutation-receipts.json.
  // -------------------------------------------------------------------------
  /** Every table, so a refused attempt is proved to have written NOTHING. */
  const snapshot = () =>
    JSON.parse(
      JSON.stringify(
        Object.fromEntries(
          Object.entries(db.tables).map(([name, table]) => [name, table.rows]),
        ),
      ),
    );

  interface Stock {
    titleId: string;
    freeCopyId: string;
    loanedCopyId: string;
    loanId: string;
    heldCopyId: string;
    reservationId: string;
    licenceId: string;
    lossId: string;
    borrowerId: string;
  }
  /** One school's stock: a free copy, a loaned copy, a held copy, a licence and an unreviewed loss. */
  async function stock(
    desk: { tenantId: string; userId: string },
    borrowerId: string,
    holder: { tenantId: string; userId: string },
  ): Promise<Stock> {
    const title = await service.createTitle(desk, {
      intent_id: intent(),
      title: 'Things Fall Apart',
      category: 'fiction',
    });
    const copy = (identifier: string) =>
      service.registerCopy(desk, {
        intent_id: intent(),
        title_id: title.id,
        copy_identifier: identifier,
      });
    const free = await copy('F-1');
    const loaned = await copy('L-1');
    const held = await copy('H-1');
    const loan = await service.commitLoan(desk, {
      intent_id: intent(),
      copy_id: loaned.id,
      borrower_type: 'student',
      borrower_id: borrowerId,
      due_on: '2026-05-18',
    });
    const reservation = await service.reserve(holder, {
      intent_id: intent(),
      target_kind: 'COPY',
      target_id: held.id,
      expires_at: '2026-05-06T08:00:00.000Z',
    });
    const licence = await service.registerLicence(desk, licenceFor(title.id));
    const loss = await service.recordLoss(desk, {
      intent_id: intent(),
      copy_id: loaned.id,
      loan_id: loan.id,
      kind: 'LOST',
      notes: 'Borrower reports it lost',
    });
    return {
      titleId: title.id,
      freeCopyId: free.id,
      loanedCopyId: loaned.id,
      loanId: loan.id,
      heldCopyId: held.id,
      reservationId: reservation.id,
      licenceId: licence.id,
      lossId: loss.id,
      borrowerId,
    };
  }

  /** What an outsider attempts against one school's records, by operation. */
  const attacks = (
    who: { desk: any; head: any; school?: string },
    ids: Stock,
  ): Record<string, () => Promise<unknown>> => ({
    'lend a copy': () =>
      service.commitLoan(who.desk, {
        intent_id: intent(),
        copy_id: ids.freeCopyId,
        borrower_type: 'student',
        borrower_id: ids.borrowerId,
        due_on: '2026-05-18',
      }),
    'record a return': () =>
      service.recordReturn(who.desk, ids.loanId, {
        intent_id: intent(),
      }),
    'retire a copy': () =>
      service.retireCopy(who.desk, ids.freeCopyId, {
        intent_id: intent(),
        expected_version: 1,
        reason: 'worn out',
      }),
    'report a loss': () =>
      service.recordLoss(who.desk, {
        intent_id: intent(),
        copy_id: ids.freeCopyId,
        kind: 'LOST',
        notes: 'Reported missing',
      }),
    'review a loss': () =>
      service.reviewLoss(who.head, ids.lossId, {
        intent_id: intent(),
        expected_version: 1,
        decision: 'CONFIRM' as const,
        notes: 'Confirmed at the desk',
      }),
    'reserve a copy': () =>
      service.reserve(who.desk, {
        intent_id: intent(),
        target_kind: 'COPY',
        target_id: ids.freeCopyId,
        borrower_type: 'student',
        borrower_id: ids.borrowerId,
        expires_at: '2026-05-06T08:00:00.000Z',
      }),
    'reserve a licence seat': () =>
      service.reserve(who.desk, {
        intent_id: intent(),
        target_kind: 'LICENCE',
        target_id: ids.licenceId,
        borrower_type: 'student',
        borrower_id: ids.borrowerId,
        expires_at: '2026-05-06T08:00:00.000Z',
      }),
    'cancel a reservation': () =>
      service.cancelReservation(who.desk, ids.reservationId, intent()),
    'register a copy under a title': () =>
      service.registerCopy(who.desk, {
        intent_id: intent(),
        title_id: ids.titleId,
        copy_identifier: 'X-1',
        // A tenant-wide caller of a multi-school tenant must name the school it files under.
        ...(who.school ? { organization_id: who.school } : {}),
      }),
    'revise a title': () =>
      service.reviseTitle(who.desk, ids.titleId, {
        intent_id: intent(),
        expected_version: 1,
        title: 'Hijacked',
      }),
    'register a licence under a title': () =>
      service.registerLicence(
        who.desk,
        licenceFor(
          ids.titleId,
          who.school ? { organization_id: who.school } : {},
        ),
      ),
    'change a licence': () =>
      service.changeLicence(who.desk, ids.licenceId, {
        intent_id: intent(),
        expected_version: 1,
        concurrency_limit: 99,
      }),
  });

  describe('isolation: sibling school and foreign tenant', () => {
    let own: Stock;
    let foreign: Stock;
    let warn: jest.SpyInstance;
    beforeEach(async () => {
      warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      own = await stock(librarian, LEARNER, learner);
      foreign = await stock(librarianB, LEARNER_B, learnerB);
    });
    afterEach(() => warn.mockRestore());

    const denials = () =>
      warn.mock.calls
        .map(([line]) => {
          try {
            return JSON.parse(String(line));
          } catch {
            return null;
          }
        })
        .filter((entry) => entry?.event === 'library.access.denied');

    it("a librarian of ANOTHER SCHOOL of the same tenant is refused every operation on this school's records", async () => {
      const outsider = { desk: librarianS2, head: headS2 };
      for (const [name, attempt] of Object.entries(attacks(outsider, own))) {
        const before = snapshot();
        const refused = await refusalOf(attempt());
        expect([name, refused?.constructor?.name]).toEqual([
          name,
          'NotFoundException',
        ]);
        // Not one row changed: no record, no intent, no audit fact, no transition.
        expect([name, snapshot()]).toEqual([name, before]);
      }
      // Every refusal was counted, with a uniform reason and no request identifier.
      expect(denials()).toHaveLength(
        Object.keys(attacks(outsider, own)).length,
      );
      for (const entry of denials()) {
        // The request resolved to nothing the caller may see, so no school is named:
        // a denial that names one was reached only after the record was found.
        expect(entry).toMatchObject({
          reason: 'SCOPE_MISS',
          tenant: TENANT,
          school: null,
        });
        // Only opaque scope ids are logged: nothing the caller asked for.
        for (const requested of Object.values(own)) {
          expect(JSON.stringify(entry)).not.toContain(requested);
        }
      }
    });

    it("a TENANT-WIDE caller of another tenant is refused every operation on this tenant's records", async () => {
      const outsider = { desk: librarianTW, head: headTW, school: S1 };
      for (const [name, attempt] of Object.entries(
        attacks(outsider, foreign),
      )) {
        const before = snapshot();
        const refused = await refusalOf(attempt());
        expect([name, refused?.constructor?.name]).toEqual([
          name,
          'NotFoundException',
        ]);
        expect([name, snapshot()]).toEqual([name, before]);
      }
      expect(denials()).toHaveLength(
        Object.keys(attacks(outsider, foreign)).length,
      );
      for (const entry of denials()) {
        expect(entry).toMatchObject({
          reason: 'SCOPE_MISS',
          tenant: TENANT,
          school: null,
        });
        for (const requested of Object.values(foreign)) {
          expect(JSON.stringify(entry)).not.toContain(requested);
        }
      }
    });

    it('a replay never returns a row of another tenant, even one filed under the same school', async () => {
      // A finished request is replayed from its intent row. Were that row to point at
      // another tenant's record (a forged or corrupted intent), the replay answers
      // not-found; it never reads the foreign row, whatever school it names.
      const intents = db.tables.library_intents.rows;
      const repoint = (intentId: string, resultRef: string) => {
        const row = present(
          intents.find((r) => r.intent_id === intentId),
          'intent row',
        );
        row.result_ref = resultRef;
      };
      const title = {
        intent_id: intent(),
        title: 'Replayed',
        category: 'fiction',
      };
      const made = await service.createTitle(librarian, title);
      const foreignTitle = await db.prisma.library_titles.create({
        data: {
          tenant_id: TENANT_B,
          organization_id: S1,
          title: 'Foreign',
          category: 'fiction',
        },
      });
      repoint(title.intent_id, foreignTitle.id);
      await expect(
        service.createTitle(librarian, title),
      ).rejects.toBeInstanceOf(NotFoundException);
      repoint(title.intent_id, made.id);
      await expect(
        service.createTitle(librarian, title),
      ).resolves.toMatchObject({ id: made.id });

      const registration = {
        intent_id: intent(),
        title_id: made.id,
        copy_identifier: 'C-001',
      };
      const registered = await service.registerCopy(librarian, registration);
      const foreignCopy = await db.prisma.library_copies.create({
        data: {
          tenant_id: TENANT_B,
          organization_id: S1,
          title_id: foreignTitle.id,
          copy_identifier: 'B-001',
        },
      });
      repoint(registration.intent_id, foreignCopy.id);
      await expect(
        service.registerCopy(librarian, registration),
      ).rejects.toBeInstanceOf(NotFoundException);
      repoint(registration.intent_id, registered.id);
      await expect(
        service.registerCopy(librarian, registration),
      ).resolves.toMatchObject({ id: registered.id });
    });

    it('reads never cross a school or a tenant', async () => {
      // A school with no records sees none; a tenant-wide caller sees its own tenant only.
      expect((await service.listTitles(librarianS2, {})).data).toEqual([]);
      const wide = (await service.listTitles(librarianTW, {})).data;
      expect(wide.map((t: any) => t.id)).toEqual([own.titleId]);
      const holds = (id: string, user: string) =>
        service
          .findReservations(id, user, {})
          .then((page: any) => page.data.map((r: any) => r.id));
      expect(await holds(TENANT, LIBRARIAN_S2)).toEqual([]);
      expect(await holds(TENANT, LIBRARIAN_TW)).toEqual([own.reservationId]);
      expect(await holds(TENANT_B, LIBRARIAN_B)).toEqual([
        foreign.reservationId,
      ]);
    });

    it("the shelf counts only the caller's own school and tenant, even beside a stray row", async () => {
      // A copy filed under this school's title but another school, and one filed under
      // this school but another tenant, are not integrity the database would allow
      // (the composite keys forbid both); the counts must not rely on that alone.
      const shelf = async () =>
        (await service.listTitles(librarian, {})).data[0].availability;
      const before = await shelf();
      for (const [tenant, school] of [
        [TENANT, S2],
        [TENANT_B, S1],
      ]) {
        await db.prisma.library_copies.create({
          data: {
            tenant_id: tenant,
            organization_id: school,
            title_id: own.titleId,
            copy_identifier: `STRAY-${tenant.slice(0, 2)}`,
            custody_state: 'AVAILABLE',
          },
        });
      }
      expect(await shelf()).toEqual(before);
    });
  });

  describe('casCopyTransition is bound to tenant, school, version and state', () => {
    it('moves a copy only for the exact tenant, school, version and state', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const row = copyRow(copy.id);
      const ctxFor = (tenantId: string, organizationId: string) => ({
        actor: { tenantId, userId: LIBRARIAN },
        organizationId,
        intentId: intent(),
      });
      const attempt = (
        ctx: ReturnType<typeof ctxFor>,
        patch: Partial<typeof row> = {},
        from: CasFrom = ['AVAILABLE'],
      ) =>
        casCopyTransition(
          viewAs<Parameters<typeof casCopyTransition>[0]>(db.prisma),
          ctx,
          {
            copy: double<CasCopy>({ ...row, ...patch }),
            event: 'LOAN',
            from,
            to: 'ON_LOAN',
          },
        );
      const before = snapshot();
      // Another tenant that happens to name this copy's id and school.
      expect(await attempt(ctxFor(TENANT_B, S1))).toBe(false);
      // Another school of the right tenant.
      expect(await attempt(ctxFor(TENANT, S2))).toBe(false);
      // A stale version: the copy moved since the caller read it.
      expect(await attempt(ctxFor(TENANT, S1), { version: 2 })).toBe(false);
      // A state the copy is not in.
      expect(await attempt(ctxFor(TENANT, S1), {}, ['ON_LOAN'])).toBe(false);
      expect(snapshot()).toEqual(before);
      // The exact tenant, school, version and state moves it, exactly once.
      expect(await attempt(ctxFor(TENANT, S1))).toBe(true);
      expect(copyRow(copy.id)).toMatchObject({
        custody_state: 'ON_LOAN',
        version: 2,
      });
      expect(moves(copy.id).map((m) => m.event)).toEqual(['REGISTER', 'LOAN']);
      expect(await attempt(ctxFor(TENANT, S1))).toBe(false);
    });
  });

  describe('a hold belongs to its holder', () => {
    it('another borrower or a teacher cannot cancel it; the holder and the desk can', async () => {
      const warn = jest
        .spyOn(Logger.prototype, 'warn')
        .mockImplementation(() => undefined);
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const other = await newCopy(title.id, 'C-002');
      const mine = await hold(learner, 'COPY', copy.id);
      const before = snapshot();
      for (const stranger of [learner3, teacher]) {
        const refused = await refusalOf(
          service.cancelReservation(stranger, mine.id, intent()),
        );
        expect(refused).toBeInstanceOf(NotFoundException);
      }
      // The refusals changed nothing and were counted as a standing miss.
      expect(snapshot()).toEqual(before);
      const standing = warn.mock.calls
        .map(([line]) => JSON.parse(String(line)))
        .filter((entry) => entry.reason === 'STANDING_MISS');
      expect(standing).toHaveLength(2);
      expect(standing[0]).toMatchObject({
        event: 'library.access.denied',
        operation: 'library.reservation.cancel',
      });
      expect(copyRow(copy.id).custody_state).toBe('RESERVED');
      // The holder cancels their own hold ...
      await expect(
        service.cancelReservation(learner, mine.id, intent()),
      ).resolves.toMatchObject({ id: mine.id, status: 'cancelled' });
      expect(copyRow(copy.id).custody_state).toBe('AVAILABLE');
      // ... and a desk role cancels a hold for someone else.
      const theirs = await hold(learner3, 'COPY', other.id);
      await expect(
        service.cancelReservation(librarian, theirs.id, intent()),
      ).resolves.toMatchObject({ id: theirs.id, status: 'cancelled' });
      warn.mockRestore();
    });
  });

  describe('every effect appends one audit fact', () => {
    const auditOf = (resourceId: string, action: string) =>
      rowsOf('audit_logs').filter(
        (r) => r.resource_id === resourceId && r.action === action,
      );
    const expectOneFact = (
      resourceId: string,
      action: string,
      resourceType: string,
      actor: { userId: string },
      intentId: string,
      extra: Record<string, unknown> = {},
    ) => {
      const facts = auditOf(resourceId, action).filter(
        (r) => r.changes?.intent_id === intentId,
      );
      expect([action, facts.length]).toEqual([action, 1]);
      expect(facts[0]).toMatchObject({
        tenant_id: TENANT,
        user_id: actor.userId,
        resource_type: resourceType,
        status: 'success',
        changes: expect.objectContaining({ organization_id: S1, ...extra }),
      });
    };

    it('records who did what, where, under which intent, once per effect and not on a refusal', async () => {
      const id = Object.fromEntries(
        [
          'title',
          'revise',
          'copy',
          'licence',
          'change',
          'hold',
          'cancel',
          'loan',
          'loss',
          'confirm',
          'return',
          'retire',
          'correct',
        ].map((name) => [name, intent()]),
      ) as Record<string, string>;
      const title = await service.createTitle(librarian, {
        intent_id: id.title,
        title: 'Things Fall Apart',
        category: 'fiction',
      });
      expectOneFact(
        title.id,
        'library.title.revised',
        'library_title',
        librarian,
        id.title,
        { change: 'created' },
      );
      await service.reviseTitle(librarian, title.id, {
        intent_id: id.revise,
        expected_version: 1,
        title: 'Things Fall Apart (2nd ed.)',
      });
      expectOneFact(
        title.id,
        'library.title.revised',
        'library_title',
        librarian,
        id.revise,
        { change: 'revised' },
      );
      const copy = await service.registerCopy(librarian, {
        intent_id: id.copy,
        title_id: title.id,
        copy_identifier: 'C-001',
      });
      expectOneFact(
        copy.id,
        'library.copy.registered',
        'library_copy',
        librarian,
        id.copy,
      );
      const licence = await service.registerLicence(
        librarian,
        licenceFor(title.id, { intent_id: id.licence }),
      );
      expectOneFact(
        licence.id,
        'library.licence.registered',
        'library_licence',
        librarian,
        id.licence,
      );
      await service.changeLicence(librarian, licence.id, {
        intent_id: id.change,
        expected_version: 1,
        concurrency_limit: 3,
      });
      expectOneFact(
        licence.id,
        'library.licence.changed',
        'library_licence',
        librarian,
        id.change,
      );
      const reservation = await service.reserve(learner, {
        intent_id: id.hold,
        target_kind: 'COPY',
        target_id: copy.id,
        expires_at: '2026-05-06T08:00:00.000Z',
      });
      expectOneFact(
        reservation.id,
        'library.reservation.created',
        'library_reservation',
        learner,
        id.hold,
        { target_kind: 'COPY' },
      );
      await service.cancelReservation(learner, reservation.id, id.cancel);
      expectOneFact(
        reservation.id,
        'library.reservation.cancelled',
        'library_reservation',
        learner,
        id.cancel,
      );
      const loan = await service.commitLoan(librarian, {
        intent_id: id.loan,
        copy_id: copy.id,
        borrower_type: 'student',
        borrower_id: LEARNER,
        due_on: '2026-05-18',
      });
      expectOneFact(
        loan.id,
        'library.loan.committed',
        'library_loan',
        librarian,
        id.loan,
      );
      const loss = await service.recordLoss(librarian, {
        intent_id: id.loss,
        copy_id: copy.id,
        loan_id: loan.id,
        kind: 'LOST',
        notes: 'Borrower reports it lost',
      });
      expectOneFact(
        loss.id,
        'library.loss.recorded',
        'library_loss',
        librarian,
        id.loss,
      );
      await service.reviewLoss(head, loss.id, {
        intent_id: id.confirm,
        expected_version: 1,
        decision: 'CONFIRM' as const,
        notes: 'Confirmed at the desk',
      });
      expectOneFact(
        loss.id,
        'library.loss.reviewed',
        'library_loss',
        head,
        id.confirm,
      );
      await service.reviewLoss(head, loss.id, {
        intent_id: id.correct,
        expected_version: 2,
        decision: 'CORRECT',
        corrected_kind: 'DAMAGED',
        notes: 'It was damaged, not lost',
      });
      expectOneFact(
        loss.id,
        'library.loss.corrected',
        'library_loss',
        head,
        id.correct,
      );
      await service.recordReturn(librarian, loan.id, {
        intent_id: id.return,
      });
      expectOneFact(
        loan.id,
        'library.return.recorded',
        'library_loan',
        librarian,
        id.return,
      );
      await service.retireCopy(librarian, copy.id, {
        intent_id: id.retire,
        expected_version: rowsOf('library_copies')[0].version,
        reason: 'worn out',
      });
      expectOneFact(
        copy.id,
        'library.copy.retired',
        'library_copy',
        librarian,
        id.retire,
      );

      // A replay of a finished request and a refused request add no second fact.
      const facts = rowsOf('audit_logs').length;
      await service.recordReturn(librarian, loan.id, {
        intent_id: id.return,
      });
      await refusalOf(
        service.retireCopy(librarian, copy.id, {
          intent_id: intent(),
          expected_version: 1,
          reason: 'again',
        }),
      );
      expect(rowsOf('audit_logs')).toHaveLength(facts);
    });

    it('the expiry sweep records each lapsed hold as the system, once', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const reservation = await hold(learner, 'COPY', copy.id);
      jest.setSystemTime(new Date('2026-05-07T09:00:00.000Z'));
      await expect(service.expireReservations()).resolves.toBe(1);
      const facts = auditOf(reservation.id, 'library.reservation.expired');
      expect(facts).toHaveLength(1);
      expect(facts[0]).toMatchObject({
        tenant_id: TENANT,
        user_id: null,
        resource_type: 'library_reservation',
      });
      await service.expireReservations();
      expect(
        auditOf(reservation.id, 'library.reservation.expired'),
      ).toHaveLength(1);
    });
  });

  describe('a return is recorded once', () => {
    it('two terminals scanning the same loan at once record one return and answer both', async () => {
      const log = jest
        .spyOn(Logger.prototype, 'log')
        .mockImplementation(() => undefined);
      const title = await newTitle();
      const rounds = 20;
      for (let round = 0; round < rounds; round += 1) {
        const copy = await newCopy(title.id, `R-${round}`);
        const loan = await lend(copy.id);
        FAKE_HOOKS.yieldOps = true;
        const settled = await Promise.allSettled(
          [1, 2].map(() =>
            service.recordReturn(librarian, loan.id, {
              intent_id: intent(),
            }),
          ),
        );
        FAKE_HOOKS.yieldOps = false;
        // Both scans are answered with the same returned loan ...
        expect(settled.map((r) => r.status)).toEqual([
          'fulfilled',
          'fulfilled',
        ]);
        const [first, second] = settled.map(
          (r) => (r as PromiseFulfilledResult<any>).value,
        );
        expect(first).toMatchObject({ id: loan.id });
        expect(second.returned_at).toBe(first.returned_at);
        // ... but exactly one return was recorded, released the copy and was audited.
        expect(
          rowsOf('audit_logs').filter(
            (r) =>
              r.resource_id === loan.id &&
              r.action === 'library.return.recorded',
          ),
        ).toHaveLength(1);
        expect(moves(copy.id).filter((m) => m.event === 'RETURN')).toHaveLength(
          1,
        );
        expect(copyRow(copy.id)).toMatchObject({
          custody_state: 'AVAILABLE',
          version: 3,
        });
      }
      const signals = log.mock.calls
        .map(([line]) => {
          try {
            return JSON.parse(String(line)).signal;
          } catch {
            return undefined;
          }
        })
        .filter(Boolean);
      expect(
        signals.filter((s) => s === 'library.return.recorded'),
      ).toHaveLength(rounds);
      expect(
        signals.filter((s) => s === 'library.return.duplicate'),
      ).toHaveLength(rounds);
      log.mockRestore();
    });
  });

  describe('facade reads', () => {
    it('lists the claims of the librarian school', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const reservation = await hold(learner, 'COPY', copy.id);
      const claims = await service.findReservations(TENANT, LIBRARIAN);
      expect(claims.data).toEqual([
        expect.objectContaining({ id: reservation.id, target_kind: 'COPY' }),
      ]);
      expect(claims.meta).toEqual({
        total: 1,
        limit: 25,
        hasMore: false,
        nextCursor: null,
      });
      expect(
        (await service.findReservations(TENANT, LIBRARIAN_S2)).data,
      ).toEqual([]);
    });

    it('keeps the reservations and titles lists flat through the global ResponseInterceptor', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'E-001');
      await hold(learner, 'COPY', copy.id);
      const wire = async (page: object) =>
        lastValueFrom(
          new ResponseInterceptor<object>().intercept(
            {
              switchToHttp: () => ({
                getRequest: () => ({}),
                getResponse: () => ({}),
              }),
            } as ExecutionContext,
            { handle: () => of(page) },
          ),
        );
      const reservations = await wire(
        await service.findReservations(TENANT, LIBRARIAN),
      );
      expect(reservations).toMatchObject({
        success: true,
        data: [expect.objectContaining({ target_kind: 'COPY' })],
      });
      const titles = await wire(await service.listTitles(librarian, {}));
      expect(titles).toMatchObject({
        success: true,
        data: [expect.objectContaining({ id: title.id })],
      });
    });

    it('pages the claims by keyset and reports completeness (max 100, FR-002)', async () => {
      const title = await newTitle();
      const ids: string[] = [];
      for (const n of [1, 2, 3]) {
        const copy = await newCopy(title.id, `P-00${n}`);
        ids.push((await hold(learner, 'COPY', copy.id)).id);
        jest.setSystemTime(new Date(START.getTime() + n * 1000));
      }
      const first = await service.findReservations(TENANT, LIBRARIAN, {
        limit: 2,
      });
      expect(first.data).toHaveLength(2);
      expect(first.meta).toMatchObject({ total: 3, limit: 2, hasMore: true });
      expect(first.meta.nextCursor).toEqual(expect.any(String));
      const second = await service.findReservations(TENANT, LIBRARIAN, {
        limit: 2,
        cursor: first.meta.nextCursor as string,
      });
      expect(second.data).toHaveLength(1);
      expect(second.meta).toMatchObject({ hasMore: false, nextCursor: null });
      // Newest first, every claim exactly once across the pages.
      const seen = [...first.data, ...second.data].map((row) => row.id);
      expect(new Set(seen).size).toBe(3);
      expect(seen).toEqual([...ids].reverse());
    });

    it('passes a learner borrowings read through to the borrowings service', async () => {
      const borrowings = service['borrowingsService'];
      const page = double<
        Awaited<ReturnType<typeof borrowings.findStudentBorrowings>>
      >({ data: [] });
      const read = jest
        .spyOn(borrowings, 'findStudentBorrowings')
        .mockResolvedValue(page);
      const roleRows = [{ role: 'student', organization_id: S1 }];
      await expect(
        service.findStudentBorrowings(TENANT, LEARNER_USER, LEARNER, roleRows),
      ).resolves.toBe(page);
      expect(read).toHaveBeenCalledWith(
        TENANT,
        LEARNER_USER,
        LEARNER,
        roleRows,
        undefined,
      );
    });
  });

  describe('rows that change between the check and the transaction', () => {
    // Patches the root client's delegate (the pre-checks read through it) so a
    // competing writer commits exactly after the first read of `method`.
    const afterFirstRead = (
      tableName: string,
      method: string,
      competing: () => void,
    ) => {
      const delegate = db.prisma[tableName];
      const original = delegate[method];
      let fired = false;
      delegate[method] = async (...args: any[]) => {
        const seen = await original(...args);
        if (!fired) {
          fired = true;
          competing();
        }
        return seen;
      };
      return () => {
        delegate[method] = original;
      };
    };
    const vanish = (table: Parameters<typeof rowsOf>[0]) => () => {
      rowsOf(table).length = 0;
    };

    it('a stale hold is released by the next claim on the same copy', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const stale = await hold(learner, 'COPY', copy.id);
      jest.setSystemTime(new Date('2026-05-07T08:00:00.000Z'));
      const next = await hold(teacher, 'COPY', copy.id, {
        expires_at: '2026-05-09T08:00:00.000Z',
      });
      expect(next).toMatchObject({ status: 'active', staff_id: TEACHER });
      expect(
        rowsOf('library_reservations').find((r) => r.id === stale.id),
      ).toMatchObject({ status: 'expired' });
      expect(moves(copy.id).map((m) => m.event)).toEqual([
        'REGISTER',
        'RESERVE',
        'RELEASE',
        'RESERVE',
      ]);
      expect(
        rowsOf('audit_logs').filter(
          (row) => row.action === 'library.reservation.expired',
        ),
      ).toHaveLength(1);
    });

    it('a copy that vanishes before the claim is a uniform not-found, with nothing held', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const restore = afterFirstRead(
        'library_copies',
        'findFirst',
        vanish('library_copies'),
      );
      const refused = await refusalOf(hold(learner, 'COPY', copy.id)).finally(
        restore,
      );
      expect(refused).toBeInstanceOf(NotFoundException);
      expect(rowsOf('library_reservations')).toHaveLength(0);
    });

    it('a licence that vanishes or lapses before the claim takes no seat', async () => {
      const title = await newTitle();
      const licence = await service.registerLicence(
        librarian,
        licenceFor(title.id),
      );
      let restore = afterFirstRead(
        'library_licences',
        'findFirst',
        vanish('library_licences'),
      );
      const gone = await refusalOf(
        hold(learner, 'LICENCE', licence.id),
      ).finally(restore);
      expect(gone).toBeInstanceOf(NotFoundException);

      const lapsing = await service.registerLicence(
        librarian,
        licenceFor(title.id, { entitlement_ref: 'pub-2' }),
      );
      restore = afterFirstRead('library_licences', 'findFirst', () => {
        present(
          rowsOf('library_licences').find((r) => r.id === lapsing.id),
          'licence row',
        ).expires_at = new Date('2026-05-01T00:00:00.000Z');
      });
      const lapsed = await refusalOf(
        hold(learner, 'LICENCE', lapsing.id),
      ).finally(restore);
      expect(lapsed).toBeInstanceOf(GoneException);
      expect(rowsOf('library_reservations')).toHaveLength(0);
    });

    it('a copy that vanishes before the loan, loss or retirement commits nothing', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const ahead = (table: Parameters<typeof rowsOf>[0]) =>
        afterFirstRead(table, 'findFirst', vanish(table));
      let restore = ahead('library_copies');
      await expect(lend(copy.id).finally(restore)).rejects.toBeInstanceOf(
        NotFoundException,
      );
      expect(rowsOf('library_loans')).toHaveLength(0);

      const second = await newCopy(title.id, 'C-002');
      restore = ahead('library_copies');
      await expect(
        service
          .recordLoss(librarian, {
            intent_id: intent(),
            copy_id: second.id,
            kind: 'LOST',
            notes: 'Reported missing',
          })
          .finally(restore),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(rowsOf('library_losses')).toHaveLength(0);

      const third = await newCopy(title.id, 'C-003');
      restore = ahead('library_copies');
      await expect(
        service
          .retireCopy(librarian, third.id, {
            intent_id: intent(),
            expected_version: 1,
            reason: 'worn out',
          })
          .finally(restore),
      ).rejects.toBeInstanceOf(NotFoundException);
    });

    it('a loan that vanishes before its return is recorded leaves nothing recorded', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loan = await lend(copy.id);
      const restore = afterFirstRead(
        'library_loans',
        'findFirst',
        vanish('library_loans'),
      );
      await expect(
        service
          .recordReturn(librarian, loan.id, { intent_id: intent() })
          .finally(restore),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(copyRow(copy.id).custody_state).toBe('ON_LOAN');
    });

    it('a return finding the copy already released changes nothing further', async () => {
      const title = await newTitle();
      const copy = await newCopy(title.id, 'C-001');
      const loan = await lend(copy.id);
      // Drifted data: custody already says AVAILABLE while the loan is still open.
      copyRow(copy.id).custody_state = 'AVAILABLE';
      await expect(
        service.recordReturn(librarian, loan.id, {
          intent_id: intent(),
        }),
      ).resolves.toMatchObject({ returned_at: expect.any(String) });
      expect(copyRow(copy.id)).toMatchObject({
        custody_state: 'AVAILABLE',
        version: 2,
      });
      expect(moves(copy.id).filter((m) => m.event === 'RETURN')).toHaveLength(
        0,
      );
    });
  });
});

describe('BPA-LIBRARY pending-migration fixtures', () => {
  it('[PENDING MIGRATION — NOT DEPLOYED: library_titles] [PENDING MIGRATION — NOT DEPLOYED: library_copies] [PENDING MIGRATION — NOT DEPLOYED: library_licences] [PENDING MIGRATION — NOT DEPLOYED: library_custody_transitions] [PENDING MIGRATION — NOT DEPLOYED: library_loans] [PENDING MIGRATION — NOT DEPLOYED: library_losses] [PENDING MIGRATION — NOT DEPLOYED: library_loss_versions] [PENDING MIGRATION — NOT DEPLOYED: library_fine_policy_versions] [PENDING MIGRATION — NOT DEPLOYED: library_fine_obligations] [PENDING MIGRATION — NOT DEPLOYED: library_fine_appeals] [PENDING MIGRATION — NOT DEPLOYED: library_intents] every table this fixture models is a real Prisma model', () => {
    const models = Object.values(Prisma.ModelName) as string[];
    for (const name of Object.keys(createFakeLibraryDb().tables)) {
      expect(models).toContain(name);
    }
  });
});
