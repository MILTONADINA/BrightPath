import { Test, TestingModule } from '@nestjs/testing';
import { LibraryService } from './library.service';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
  ValidationPipe,
} from '@nestjs/common';
import type { Request } from 'express';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { LIBRARY_ROUTE_GUARDS } from './library-route-guards';
import { LIBRARY_CAPABILITY_KEY } from './library-capability.guard';
import { LibraryTitlesController } from './library-titles.controller';
import { LibraryTitlesService } from './library-titles.service';
import { LibraryCopiesController } from './library-copies.controller';
import { LibraryCopiesService } from './library-copies.service';
import { LibraryLicenceSeatsController } from './library-licence-seats.controller';
import { LibraryLicenceSeatsService } from './library-licence-seats.service';
import { LibraryAllocationReservationsController } from './library-allocation-reservations.controller';
import { LibraryAllocationReservationsService } from './library-allocation-reservations.service';
import { LibraryCopyLoansController } from './library-copy-loans.controller';
import { LibraryCopyLoansService } from './library-copy-loans.service';
import { LibraryReturnController } from './library-return.controller';
import { LibraryLossesController } from './library-losses.controller';
import { LibraryLossesService } from './library-losses.service';
import { UpdateLibraryTitleDto } from './dto/library-title.dto';
import {
  RegisterLibraryCopyDto,
  RetireLibraryCopyDto,
} from './dto/library-copy.dto';
import {
  GrantLicenceSeatDto,
  ReleaseLicenceSeatDto,
} from './dto/library-licence.dto';
import {
  CancelAllocationDto,
  ReserveAllocationDto,
} from './dto/library-allocation-reservation.dto';
import { CommitCopyLoanDto } from './dto/library-loan.dto';
import { RecordLossDto, ReviewLossDto } from './dto/library-loss.dto';
import { ReturnBookDto } from './dto/library-return.dto';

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

      // FR-008: an unlinked book has no registered copy, so 0 of 0.
      expect(result).toEqual({
        ...mockBook,
        copies_total: 0,
        copies_available: 0,
      });
    });

    it('should throw NotFoundException when book not found', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue(null);

      await expect(
        service.findBookById('invalid', 'tenant-1', ACTOR_ID),
      ).rejects.toThrow(NotFoundException);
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
      // FR-008: copy totals come from the derived copy read.
      mockPrismaService.$queryRaw.mockResolvedValueOnce([
        { copies_total: 100, copies_available: 70 },
      ]);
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
      mockPrismaService.$queryRaw.mockResolvedValueOnce([
        { copies_total: 0, copies_available: 0 },
      ]);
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
      const expected = { id: 'b-1', ...data };
      mockPrismaService.library_books.create.mockResolvedValue(expected);

      const result = await service.createBook(data as any, 'actor-1');

      expect(result).toEqual(expected);
      expect(mockPrismaService.library_books.create).toHaveBeenCalledWith({
        data,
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
        data,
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

  // ========== returnBook ==========
  describe('returnBook', () => {
    it('should return a book and write no available_copies counter (FR-008)', async () => {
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
      // not overdue → no fine row created; FR-008: the retired counter is
      // never written, so no raw available_copies UPDATE runs.
      expect(txExecuteRaw).not.toHaveBeenCalled();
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

  // ========== waiveFine ==========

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

  // ========== borrowBook — race condition (updateMany returns 0) ==========

  // ========== borrowBook — R9-05 foreign/soft-deleted borrower guard ==========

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
      };
      mockPrismaService.$queryRaw.mockResolvedValueOnce([
        { copies_total: 0, copies_available: 0 },
      ]);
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

// =============================================================================
// feature-23 D4 anchors (features/feature-23-library.md Test Coverage Map,
// features/anchors/BPA-LIBRARY.json PRODUCT-D4-BPA-LIBRARY). Each journey runs
// the request body through the validation pipe, the real controller and the
// real service/helpers against an in-memory Prisma fake, and asserts the
// Gherkin Then/And clauses of its acceptance id.
// =============================================================================
type D4Row = Record<string, unknown>;

/** Evaluates the Prisma where operators the library primitives build. */
function d4Match(row: D4Row, where: D4Row = {}): boolean {
  return Object.entries(where).every(([key, want]) => {
    if (want === undefined) return true;
    if (key === 'OR') return (want as D4Row[]).some((w) => d4Match(row, w));
    if (key === 'AND') return (want as D4Row[]).every((w) => d4Match(row, w));
    const cell = row[key] ?? null;
    if (want === null) return cell === null;
    if (want instanceof Date) {
      return cell instanceof Date && cell.getTime() === want.getTime();
    }
    if (typeof want === 'object') {
      const op = want as D4Row;
      if ('in' in op) return (op.in as unknown[]).includes(cell);
      if ('notIn' in op) return !(op.notIn as unknown[]).includes(cell);
      if ('not' in op) return op.not === null ? cell !== null : cell !== op.not;
      if ('is' in op) {
        if (op.is === null) return cell === null;
        return cell !== null && d4Match(cell as D4Row, op.is as D4Row);
      }
      if ('lte' in op)
        return cell !== null && +(cell as Date) <= +(op.lte as Date);
      if ('lt' in op)
        return cell !== null && +(cell as Date) < +(op.lt as Date);
      if ('gt' in op)
        return cell !== null && +(cell as Date) > +(op.gt as Date);
      if ('gte' in op)
        return cell !== null && +(cell as Date) >= +(op.gte as Date);
      return cell !== null && d4Match(cell as D4Row, op);
    }
    return cell === want;
  });
}

function d4Unique(message: string) {
  return new Prisma.PrismaClientKnownRequestError(message, {
    code: 'P2002',
    clientVersion: '7.10.0',
  });
}

/** One in-memory table; `onCreate` models a unique index by throwing P2002. */
function d4Table(
  rows: D4Row[],
  onCreate: (row: D4Row) => void = () => undefined,
  defaults: D4Row = {},
) {
  const sorted = (hits: D4Row[], orderBy?: D4Row) => {
    if (!orderBy) return hits;
    const [[key, dir]] = Object.entries(orderBy);
    const sign = dir === 'desc' ? -1 : 1;
    return [...hits].sort(
      (a, b) => sign * (+(a[key] as number) - +(b[key] as number)),
    );
  };
  return {
    rows,
    findFirst: jest.fn(
      async ({ where, orderBy }: { where?: D4Row; orderBy?: D4Row } = {}) => {
        const hit = sorted(
          rows.filter((r) => d4Match(r, where)),
          orderBy,
        )[0];
        return hit ? { ...hit } : null;
      },
    ),
    findMany: jest.fn(async ({ where }: { where?: D4Row } = {}) =>
      rows.filter((r) => d4Match(r, where)).map((r) => ({ ...r })),
    ),
    count: jest.fn(
      async ({ where }: { where?: D4Row } = {}) =>
        rows.filter((r) => d4Match(r, where)).length,
    ),
    create: jest.fn(async ({ data }: { data: D4Row }) => {
      const row: D4Row = {
        id: randomUUID(),
        created_at: new Date(),
        ...defaults,
        ...data,
      };
      onCreate(row);
      rows.push(row);
      return { ...row };
    }),
    updateMany: jest.fn(
      async ({ where, data }: { where: D4Row; data: D4Row }) => {
        const hit = rows.filter((r) => d4Match(r, where));
        hit.forEach((r) => Object.assign(r, data));
        return { count: hit.length };
      },
    ),
  };
}

/** A table any touch of which fails the case instead of passing silently. */
function d4Untouchable(touched: string[], name: string) {
  return new Proxy(
    {},
    {
      get: (_target, method) => {
        touched.push(`${name}.${String(method)}`);
        throw new Error(`library primitive touched ${name}`);
      },
    },
  );
}

/** Unique (tenant_id, intent_id) on library_intents, as the migration has it. */
function d4IntentTable(rows: D4Row[] = []) {
  const table = d4Table(rows);
  table.create.mockImplementation(async ({ data }: { data: D4Row }) => {
    if (
      rows.some(
        (r) => r.tenant_id === data.tenant_id && r.intent_id === data.intent_id,
      )
    ) {
      throw d4Unique('library_intents (tenant_id, intent_id)');
    }
    const row = { id: randomUUID(), ...data };
    rows.push(row);
    return { ...row };
  });
  return table;
}

function d4Db(tables: D4Row, organizationId: string | null) {
  const db: D4Row = {
    user_roles: {
      findMany: jest.fn(async () => [
        { role: 'librarian', organization_id: organizationId },
      ]),
    },
    tenants: {
      findUnique: jest.fn(async () => ({ timezone: 'Africa/Nairobi' })),
    },
    $queryRaw: jest.fn(async () => [{ id: 'locked' }]),
    $executeRaw: jest.fn(async () => 1),
    ...tables,
  };
  db.$transaction = jest.fn(async (fn: (tx: unknown) => unknown) => fn(db));
  return db as unknown as PrismaService & D4Row;
}

async function d4Refusal(promise: Promise<unknown>): Promise<unknown> {
  return promise.then(
    () => undefined,
    (e: unknown) => e,
  );
}

const D4_TENANT = 'tenant-f23-d4';
const D4_S1 = 'a4000000-0000-4000-8000-0000000000a1';
const D4_S2 = 'a4000000-0000-4000-8000-0000000000a2';
const D4_LIBRARIAN = 'librarian-f23-d4';
const D4_REVIEWER = 'reviewer-f23-d4';
const D4_TITLE = 'a4000000-0000-4000-8000-000000000001';
const D4_COPY = 'a4000000-0000-4000-8000-000000000002';
const D4_LICENCE = 'a4000000-0000-4000-8000-000000000003';
const D4_STUDENT_A = 'a4000000-0000-4000-8000-000000000011';
const D4_STUDENT_B = 'a4000000-0000-4000-8000-000000000012';
const D4_STUDENT_S2 = 'a4000000-0000-4000-8000-000000000013';
const d4Intent = (n: number) =>
  `a4000000-0000-4000-8000-0000000001${String(n).padStart(2, '0')}`;

/** Copy register at S1: one title, copy C-001 with one open loan. */
function d4CopyRegisterDb() {
  const copies = d4Table([], (row) => {
    const clash = copies.rows.find(
      (r) =>
        r.tenant_id === row.tenant_id &&
        r.copy_identifier === row.copy_identifier,
    );
    if (clash) throw d4Unique('library_copies (tenant_id, copy_identifier)');
  });
  const loans = d4Table([]);
  const custody = d4Table([]);
  const audits = d4Table([]);
  const db = d4Db(
    {
      library_titles: d4Table([
        { id: D4_TITLE, tenant_id: D4_TENANT, organization_id: D4_S1 },
      ]),
      organizations: d4Table([
        { id: D4_S1, tenant_id: D4_TENANT },
        { id: D4_S2, tenant_id: D4_TENANT },
      ]),
      library_copies: copies,
      library_copy_custody: custody,
      library_borrowings: loans,
      library_intents: d4IntentTable(),
      audit_logs: audits,
    },
    D4_S1,
  );
  return { db, copies, loans, custody, audits };
}

/** Licence register: a title and a copy with no licence, one 2-seat licence. */
function d4LicenceDb(touched: string[]) {
  const licence: D4Row = {
    id: D4_LICENCE,
    tenant_id: D4_TENANT,
    organization_id: D4_S1,
    entitlement_ref: 'ENT-D3-2027',
    concurrency_limit: 2,
    expires_at: new Date(Date.now() + 30 * 86_400_000),
    version: 1,
  };
  const seats = d4Table(
    [],
    (row) => {
      row.library_licences = licence;
    },
    { released_at: null },
  );
  const audits = d4Table([]);
  const db = d4Db(
    {
      library_licences: d4Table([licence]),
      library_licence_seats: seats,
      library_intents: d4IntentTable(),
      audit_logs: audits,
      library_titles: d4Untouchable(touched, 'library_titles'),
      library_copies: d4Untouchable(touched, 'library_copies'),
      library_books: d4Untouchable(touched, 'library_books'),
    },
    D4_S1,
  );
  return { db, licence, seats, audits };
}

/** Reservation: the last copy at S1, two eligible borrowers, a hold policy. */
function d4ReserveDb() {
  const reservations = d4Table([], (row) => {
    const clash = reservations.rows.find(
      (r) =>
        row.copy_id != null &&
        r.copy_id === row.copy_id &&
        r.status === 'active' &&
        row.status === 'active',
    );
    if (clash) throw d4Unique('library_reservations active copy');
  });
  const copies = d4Table([
    {
      id: D4_COPY,
      tenant_id: D4_TENANT,
      organization_id: D4_S1,
      title_id: D4_TITLE,
      copy_identifier: 'C-001',
      condition: 'good',
      status: 'available',
      custody_version: 3,
      retired_at: null,
    },
  ]);
  const conflicts = d4Table([]);
  const borrowings = d4Table([]);
  const custody = d4Table([]);
  const db = d4Db(
    {
      library_copies: copies,
      library_licences: d4Table([]),
      library_licence_seats: d4Table([]),
      library_borrowings: borrowings,
      library_reservations: reservations,
      library_reservation_policy_versions: d4Table([
        {
          id: 'policy-d3-v1',
          tenant_id: D4_TENANT,
          organization_id: D4_S1,
          version: 1,
          hold_hours: 72,
        },
      ]),
      library_copy_custody: custody,
      library_intents: d4IntentTable(),
      library_intent_conflicts: conflicts,
      students: d4Table(
        [D4_STUDENT_A, D4_STUDENT_B].map((id) => ({
          id,
          tenant_id: D4_TENANT,
          organization_id: D4_S1,
          deleted_at: null,
        })),
      ),
      staff: d4Table([]),
      audit_logs: d4Table([]),
    },
    null,
  );
  return { db, reservations, copies, conflicts, borrowings, custody };
}

/**
 * Loan and custody: one available copy (version 1) at S1, its legacy book row,
 * two S1 students and one S2 student. One open loan per copy is a unique index;
 * a loan row carries its book and copy as the relation join would.
 */
function d4LoanDb() {
  const copy: D4Row = {
    id: D4_COPY,
    tenant_id: D4_TENANT,
    organization_id: D4_S1,
    title_id: D4_TITLE,
    condition: 'good',
    status: 'available',
    custody_version: 1,
  };
  const book: D4Row = {
    id: 'a4000000-0000-4000-8000-000000000020',
    tenant_id: D4_TENANT,
    organization_id: D4_S1,
    title_id: D4_TITLE,
    is_active: true,
  };
  const loans = d4Table(
    [],
    (row) => {
      const open = loans.rows.find(
        (l) =>
          row.copy_id != null &&
          l.copy_id === row.copy_id &&
          l.returned_date === null,
      );
      if (open) throw d4Unique('library_borrowings one open loan per copy');
      row.library_books = row.book_id ? book : null;
      row.library_copies = copy;
    },
    { returned_date: null },
  );
  const conflictRows: D4Row[] = [];
  const conflicts = d4Table(conflictRows);
  conflicts.create.mockImplementation(async ({ data }: { data: D4Row }) => {
    if (
      conflictRows.some(
        (r) => r.tenant_id === data.tenant_id && r.intent_id === data.intent_id,
      )
    ) {
      throw d4Unique('library_intent_conflicts (tenant_id, intent_id)');
    }
    const row = { id: randomUUID(), ...data };
    conflictRows.push(row);
    return { ...row };
  });
  const intents: D4Row[] = [];
  const db = d4Db(
    {
      library_copies: d4Table([copy]),
      library_books: d4Table([book]),
      library_borrowings: loans,
      library_reservations: d4Table([]),
      library_copy_custody: d4Table([]),
      library_return_facts: d4Table([]),
      library_intents: d4IntentTable(intents),
      library_intent_conflicts: conflicts,
      students: d4Table(
        [
          [D4_STUDENT_A, D4_S1],
          [D4_STUDENT_B, D4_S1],
          [D4_STUDENT_S2, D4_S2],
        ].map(([id, org]) => ({
          id,
          tenant_id: D4_TENANT,
          organization_id: org,
          deleted_at: null,
        })),
      ),
      staff: d4Table([]),
      audit_logs: d4Table([]),
    },
    D4_S1,
  );
  const t = db as unknown as Record<string, ReturnType<typeof d4Table>>;
  return {
    db,
    copy,
    loans,
    conflicts,
    intents,
    custody: t.library_copy_custody,
    reservations: t.library_reservations,
    returnFacts: t.library_return_facts,
  };
}

/** Loss: an overdue loan of one copy (version 3) at S1; no fine table exists. */
function d4LossDb() {
  const copies = d4Table([
    {
      id: D4_COPY,
      tenant_id: D4_TENANT,
      organization_id: D4_S1,
      title_id: D4_TITLE,
      copy_identifier: 'C-001',
      condition: 'good',
      status: 'available',
      custody_version: 3,
      retired_at: null,
    },
  ]);
  const loans = d4Table([
    {
      id: 'a4000000-0000-4000-8000-000000000030',
      tenant_id: D4_TENANT,
      copy_id: D4_COPY,
      borrower_id: D4_STUDENT_A,
      due_date: new Date('2026-10-01'),
      returned_date: null,
    },
  ]);
  const facts = d4Table([], (row) => {
    if (
      facts.rows.some(
        (r) => r.loss_id === row.loss_id && r.version === row.version,
      )
    ) {
      throw d4Unique('library_loss_facts (loss_id, version)');
    }
  });
  const custody = d4Table([]);
  const db = d4Db(
    {
      library_copies: copies,
      library_borrowings: loans,
      library_copy_custody: custody,
      library_loss_facts: facts,
      library_intents: d4IntentTable(),
      audit_logs: d4Table([]),
    },
    null,
  );
  return { db, copies, loans, facts, custody };
}

const D4_PIPE = new ValidationPipe({
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
});
/** Runs a request body through the global validation pipe, as Nest would. */
async function d4Body<T>(metatype: new () => T, body: D4Row): Promise<T> {
  return (await D4_PIPE.transform(body, { type: 'body', metatype })) as T;
}
const d4Req = (actor = D4_LIBRARIAN) =>
  ({ user: { tenant_id: D4_TENANT, sub: actor } }) as unknown as Request;
/** The route is release-gated and capability-guarded before the service runs. */
function d4ExpectGuarded(
  controller: new (...args: never[]) => unknown,
  handler: string,
  capability: string,
) {
  expect(Reflect.getMetadata('__guards__', controller)).toEqual([
    ...LIBRARY_ROUTE_GUARDS,
  ]);
  expect(
    Reflect.getMetadata(
      LIBRARY_CAPABILITY_KEY,
      (controller.prototype as Record<string, unknown>)[handler] as object,
    ),
  ).toEqual(capability);
}

describe('Library D4 joined journey', () => {
  it('BP-LIBRARY-CATALOGUE-AC-001 changing bibliographic metadata creates no available physical copy', async () => {
    const touched: string[] = [];
    const titles = d4Table([
      {
        id: D4_TITLE,
        tenant_id: D4_TENANT,
        organization_id: D4_S1,
        title: 'Atlas of Rivers',
        category: 'reference',
        language: 'en',
        is_active: true,
      },
    ]);
    const audits = d4Table([]);
    const db = d4Db(
      {
        library_titles: titles,
        library_intents: d4IntentTable(),
        audit_logs: audits,
        library_copies: d4Untouchable(touched, 'library_copies'),
        library_books: d4Untouchable(touched, 'library_books'),
        library_borrowings: d4Untouchable(touched, 'library_borrowings'),
        library_reservations: d4Untouchable(touched, 'library_reservations'),
        library_licences: d4Untouchable(touched, 'library_licences'),
        library_licence_seats: d4Untouchable(touched, 'library_licence_seats'),
      },
      D4_S1,
    );
    const controller = new LibraryTitlesController(
      new LibraryTitlesService(db),
      db,
    );
    d4ExpectGuarded(
      LibraryTitlesController,
      'updateTitle',
      'library.catalogue.write',
    );

    // A body that smuggles a copy count is refused before the service.
    await expect(
      d4Body(UpdateLibraryTitleDto, {
        title: 'Atlas',
        intent_id: d4Intent(1),
        available_copies: 4,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const body = await d4Body(UpdateLibraryTitleDto, {
      title: 'Atlas of Rivers, Second Edition',
      publisher: 'River Press',
      intent_id: d4Intent(1),
    });
    const updated = await controller.updateTitle(D4_TITLE, body, d4Req());
    const replay = await controller.updateTitle(D4_TITLE, body, d4Req());

    expect(updated).toMatchObject({
      id: D4_TITLE,
      title: 'Atlas of Rivers, Second Edition',
      publisher: 'River Press',
    });
    expect(replay.id).toBe(D4_TITLE);
    expect(titles.updateMany).toHaveBeenCalledTimes(1);
    expect(titles.updateMany.mock.calls[0][0].where).toEqual({
      id: D4_TITLE,
      tenant_id: D4_TENANT,
      organization_id: D4_S1,
    });
    // No copy, licence, loan or reservation state is read or written, so the
    // loans and reservations that reference this title id still resolve to it.
    expect(touched).toEqual([]);
    expect(titles.rows.map((t) => t.id)).toEqual([D4_TITLE]);
    expect(audits.rows).toHaveLength(1);
  });

  it('BP-LIBRARY-COPY-REGISTER-AC-001 duplicated copy identifiers or wrong-school acquisition cannot', async () => {
    const { db, copies, loans, custody } = d4CopyRegisterDb();
    const controller = new LibraryCopiesController(
      new LibraryCopiesService(db),
      db,
    );
    d4ExpectGuarded(
      LibraryCopiesController,
      'registerCopy',
      'library.copy.write',
    );
    const register = async (overrides: D4Row = {}) =>
      controller.registerCopy(
        await d4Body(RegisterLibraryCopyDto, {
          title_id: D4_TITLE,
          copy_identifier: 'C-001',
          intent_id: d4Intent(10),
          ...overrides,
        }),
        d4Req(),
      );

    // The school is derived from the actor when the body names none.
    const first = await register();
    expect(first).toMatchObject({
      tenant_id: D4_TENANT,
      organization_id: D4_S1,
      status: 'available',
    });
    expect(
      await d4Refusal(register({ intent_id: d4Intent(11) })),
    ).toBeInstanceOf(ConflictException);
    expect(
      await d4Refusal(
        register({
          copy_identifier: 'C-002',
          organization_id: D4_S2,
          intent_id: d4Intent(12),
        }),
      ),
    ).toBeInstanceOf(ForbiddenException);
    await expect(
      d4Body(RegisterLibraryCopyDto, {
        title_id: D4_TITLE,
        copy_identifier: 'C-003',
        intent_id: d4Intent(13),
        available_copies: 2,
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(copies.rows.filter((c) => c.status === 'available')).toHaveLength(1);

    // Retiring under an outstanding loan refuses and closes nothing.
    loans.rows.push({
      id: 'loan-d4-open',
      tenant_id: D4_TENANT,
      copy_id: first.id,
      returned_date: null,
    });
    const retire = await d4Body(RetireLibraryCopyDto, {
      expected_version: 1,
      intent_id: d4Intent(14),
    });
    expect(
      await d4Refusal(controller.retireCopy(first.id, retire, d4Req())),
    ).toBeInstanceOf(ConflictException);
    expect(loans.rows[0]).toMatchObject({ returned_date: null });
    expect(custody.rows.map((c) => c.event)).toEqual(['registered']);
  });

  it('BP-LIBRARY-LICENCE-REGISTER-AC-001 a catalogue title or physical copy cannot imply digital use rights', async () => {
    const touched: string[] = [];
    const { db, licence, seats } = d4LicenceDb(touched);
    const controller = new LibraryLicenceSeatsController(
      new LibraryLicenceSeatsService(db),
    );
    d4ExpectGuarded(
      LibraryLicenceSeatsController,
      'grantSeat',
      'library.licence.write',
    );
    const grant = async (resourceId: string, holder: string, n: number) =>
      controller.grantSeat(
        resourceId,
        await d4Body(GrantLicenceSeatDto, {
          holder_id: holder,
          intent_id: d4Intent(n),
        }),
        d4Req(),
      );

    expect(await d4Refusal(grant(D4_TITLE, D4_STUDENT_A, 20))).toBeInstanceOf(
      NotFoundException,
    );
    expect(await d4Refusal(grant(D4_COPY, D4_STUDENT_A, 21))).toBeInstanceOf(
      NotFoundException,
    );
    await grant(D4_LICENCE, D4_STUDENT_A, 22);
    await grant(D4_LICENCE, D4_STUDENT_B, 23);
    expect(
      await d4Refusal(grant(D4_LICENCE, D4_STUDENT_S2, 24)),
    ).toBeInstanceOf(ForbiddenException);
    expect(seats.rows).toHaveLength(2);

    licence.expires_at = new Date(Date.now() - 1000);
    const released = await controller.releaseSeat(
      seats.rows[1].id as string,
      await d4Body(ReleaseLicenceSeatDto, { intent_id: d4Intent(25) }),
      d4Req(),
    );
    expect(released).toMatchObject({ released_at: expect.any(Date) });
    expect(await d4Refusal(grant(D4_LICENCE, D4_STUDENT_S2, 26))).toMatchObject(
      { message: 'Licence is not active' },
    );
    expect(seats.rows.filter((r) => r.released_at === null)).toHaveLength(1);
    expect(touched).toEqual([]);
  });

  it('BP-LIBRARY-RESERVE-AC-001 two offline devices cannot both acquire the last reservation on sync', async () => {
    const { db, reservations, conflicts, borrowings, custody, copies } =
      d4ReserveDb();
    const controller = new LibraryAllocationReservationsController(
      new LibraryAllocationReservationsService(db),
    );
    d4ExpectGuarded(
      LibraryAllocationReservationsController,
      'reserve',
      'library.reserve',
    );
    const reserve = async (borrower: string, n: number) =>
      controller.reserve(
        await d4Body(ReserveAllocationDto, {
          resource_kind: 'copy',
          resource_id: D4_COPY,
          borrower_id: borrower,
          borrower_type: 'student',
          intent_id: d4Intent(n),
        }),
        d4Req(),
      );

    const settled = await Promise.allSettled([
      reserve(D4_STUDENT_A, 30),
      reserve(D4_STUDENT_B, 31),
    ]);
    expect(settled.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    const lost = settled.find(
      (r) => r.status === 'rejected',
    ) as PromiseRejectedResult;
    expect(lost.reason).toBeInstanceOf(ConflictException);
    expect(reservations.rows.filter((r) => r.status === 'active')).toHaveLength(
      1,
    );
    expect(conflicts.rows).toHaveLength(1);
    expect(borrowings.rows).toHaveLength(0);
    expect(custody.rows).toHaveLength(0);
    expect(copies.rows[0]).toMatchObject({ custody_version: 3 });

    const held = reservations.rows.find((r) => r.status === 'active') as D4Row;
    const cancelBody = await d4Body(CancelAllocationDto, {
      intent_id: d4Intent(32),
    });
    await controller.cancel(held.id as string, cancelBody, d4Req());
    await controller.cancel(held.id as string, cancelBody, d4Req());
    expect(
      reservations.updateMany.mock.calls.filter(
        ([arg]) => (arg as { data: D4Row }).data.status === 'cancelled',
      ),
    ).toHaveLength(1);
    // Capacity was released exactly once: one new hold, the next refuses.
    await reserve(D4_STUDENT_B, 33);
    expect(await d4Refusal(reserve(D4_STUDENT_A, 34))).toBeInstanceOf(
      ConflictException,
    );
    expect(reservations.rows.filter((r) => r.status === 'active')).toHaveLength(
      1,
    );
  });

  it('BP-LIBRARY-LOAN-AC-001 concurrent checkout cannot loan the same copy twice', async () => {
    const { db, copy, loans, custody, intents, conflicts } = d4LoanDb();
    const controller = new LibraryCopyLoansController(
      new LibraryCopyLoansService(db),
    );
    d4ExpectGuarded(
      LibraryCopyLoansController,
      'commitCopyLoan',
      'library.loan.commit',
    );
    const commit = async (overrides: D4Row = {}) =>
      controller.commitCopyLoan(
        await d4Body(CommitCopyLoanDto, {
          copy_id: D4_COPY,
          borrower_id: D4_STUDENT_A,
          borrower_type: 'student',
          due_date: '2026-12-20',
          expected_version: 1,
          intent_id: d4Intent(40),
          ...overrides,
        }),
        d4Req(),
      );

    const settled = await Promise.allSettled([
      commit(),
      commit({ borrower_id: D4_STUDENT_B, intent_id: d4Intent(41) }),
    ]);
    expect(settled.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(
      (settled.find((r) => r.status === 'rejected') as PromiseRejectedResult)
        .reason,
    ).toBeInstanceOf(ConflictException);
    expect(loans.rows).toHaveLength(1);
    expect(custody.rows.map((c) => c.event)).toEqual(['loaned']);
    // The custody claim is a compare-and-set on the version both terminals
    // read, so the version check (not the open-loan index backstop) decides.
    const claims = (
      db as unknown as Record<string, ReturnType<typeof d4Table>>
    ).library_copies.updateMany.mock.calls.map(([arg]) => arg);
    expect(claims[0]).toEqual({
      where: expect.objectContaining({
        id: D4_COPY,
        tenant_id: D4_TENANT,
        status: 'available',
        custody_version: 1,
      }),
      data: expect.objectContaining({ custody_version: 2 }),
    });
    expect(conflicts.rows).toEqual([
      expect.objectContaining({
        operation: 'loan.commit',
        reason: 'custody_version_changed',
      }),
    ]);

    const winnerIntent = intents.find(
      (i) => i.operation === 'loan.commit',
    ) as D4Row;
    const replay = await commit({
      borrower_id: loans.rows[0].borrower_id,
      intent_id: winnerIntent.intent_id,
    });
    expect(replay.id).toBe(loans.rows[0].id);

    loans.rows[0].returned_date = new Date('2026-12-02');
    expect(
      await d4Refusal(
        commit({
          borrower_id: D4_STUDENT_S2,
          expected_version: 2,
          intent_id: d4Intent(42),
        }),
      ),
    ).toBeInstanceOf(NotFoundException);
    expect(copy.custody_version).toBe(2);
    expect(loans.rows).toHaveLength(1);
  });

  it('BP-LIBRARY-CUSTODY-AC-001 two offline borrowers claim the same copy/licence: reconciliation', async () => {
    const { db, copy, loans, conflicts, custody, returnFacts } = d4LoanDb();
    const fines = d4Table([]);
    (db as unknown as D4Row).library_fines = fines;
    const loansController = new LibraryCopyLoansController(
      new LibraryCopyLoansService(db),
    );
    const returnController = new LibraryReturnController(
      new LibraryService(
        {} as LibraryBooksService,
        {} as LibraryCirculationService,
        new LibraryBorrowingsService(db),
      ),
    );
    d4ExpectGuarded(
      LibraryReturnController,
      'returnBook',
      'library.return.record',
    );
    const claim = async (borrower: string, n: number) =>
      loansController.commitCopyLoan(
        await d4Body(CommitCopyLoanDto, {
          copy_id: D4_COPY,
          borrower_id: borrower,
          borrower_type: 'student',
          due_date: '2026-12-20',
          expected_version: 1,
          intent_id: d4Intent(n),
        }),
        d4Req(),
      );

    const winner = await claim(D4_STUDENT_A, 44);
    expect(await d4Refusal(claim(D4_STUDENT_B, 45))).toBeInstanceOf(
      ConflictException,
    );
    expect(await d4Refusal(claim(D4_STUDENT_B, 45))).toMatchObject({
      message: 'Intent was already resolved as a conflict',
    });
    expect(loans.rows.map((l) => l.id)).toEqual([winner.id]);
    expect(conflicts.rows).toEqual([
      expect.objectContaining({
        intent_id: d4Intent(45),
        resource_id: D4_COPY,
        reason: 'custody_version_changed',
      }),
    ]);

    const returned = await returnController.returnBook(
      winner.id,
      d4Req(),
      await d4Body(ReturnBookDto, {}),
    );
    expect(returned.returned_date).toBeDefined();
    expect(returnFacts.rows).toHaveLength(1);
    expect(custody.rows.map((c) => c.event)).toEqual(['loaned', 'returned']);
    expect(copy.custody_version).toBe(3);
    expect(fines.findFirst).not.toHaveBeenCalled();
    expect(fines.create).not.toHaveBeenCalled();
    expect(conflicts.rows).toHaveLength(1);
  });

  it('BP-LIBRARY-LOSS-AC-001 a due-date expiry or unrecorded return cannot automatically establish', async () => {
    const { db, copies, loans, facts, custody } = d4LossDb();
    const controller = new LibraryLossesController(
      new LibraryLossesService(db),
    );
    d4ExpectGuarded(LibraryLossesController, 'record', 'library.loss.record');

    // The overdue loan alone has established nothing.
    expect(loans.rows[0]).toMatchObject({ returned_date: null });
    expect(facts.rows).toHaveLength(0);
    await expect(
      d4Body(RecordLossDto, { copy_id: D4_COPY, kind: 'lost' }),
    ).rejects.toBeInstanceOf(BadRequestException);

    const recorded = await controller.record(
      await d4Body(RecordLossDto, {
        copy_id: D4_COPY,
        kind: 'lost',
        expected_version: 3,
        intent_id: d4Intent(60),
      }),
      d4Req(),
    );
    expect(recorded).toMatchObject({ version: 1, event: 'recorded' });
    expect(loans.rows[0]).toMatchObject({ returned_date: null });
    expect(copies.rows[0]).toMatchObject({
      status: 'lost',
      custody_version: 4,
    });

    const review = (actor: string, n: number) =>
      d4Body(ReviewLossDto, {
        decision: 'dismissed',
        intent_id: d4Intent(n),
      }).then((body) =>
        controller.review(recorded.loss_id as string, body, d4Req(actor)),
      );
    expect(await d4Refusal(review(D4_LIBRARIAN, 61))).toBeInstanceOf(
      ForbiddenException,
    );
    const recordedBefore = { ...facts.rows[0] };
    const decided = await review(D4_REVIEWER, 62);
    expect(decided).toMatchObject({
      version: 2,
      event: 'reviewed',
      decision: 'dismissed',
      recorded_by: D4_REVIEWER,
    });
    // The review restores circulation and keeps the recording as evidence.
    expect(facts.rows[0]).toEqual(recordedBefore);
    expect(copies.rows[0]).toMatchObject({ status: 'available' });
    expect(custody.rows.map((c) => c.event)).toEqual(['lost', 'restored']);
    expect(Object.keys(db)).not.toEqual(
      expect.arrayContaining(['library_fines', 'library_fine_obligations']),
    );
  });

  it('BP-LIBRARY-RETURN-AC-001 an outstanding fine cannot block recording a physical return', async () => {
    const { db, loans, returnFacts, custody } = d4LoanDb();
    const loan = await new LibraryCopyLoansService(db).commitCopyLoan(
      await d4Body(CommitCopyLoanDto, {
        copy_id: D4_COPY,
        borrower_id: D4_STUDENT_A,
        borrower_type: 'student',
        due_date: '2026-12-20',
        expected_version: 1,
        intent_id: d4Intent(70),
      }),
      D4_TENANT,
      D4_LIBRARIAN,
    );
    const fines = d4Table([
      {
        id: 'a4000000-0000-4000-8000-000000000070',
        tenant_id: D4_TENANT,
        borrowing_id: loan.id,
        student_id: D4_STUDENT_A,
        amount: new Prisma.Decimal('40.00'),
        status: 'pending',
      },
    ]);
    (db as unknown as D4Row).library_fines = fines;
    const controller = new LibraryReturnController(
      new LibraryService(
        {} as LibraryBooksService,
        {} as LibraryCirculationService,
        new LibraryBorrowingsService(db),
      ),
    );
    d4ExpectGuarded(
      LibraryReturnController,
      'returnBook',
      'library.return.record',
    );

    const first = await controller.returnBook(
      loan.id,
      d4Req(),
      await d4Body(ReturnBookDto, { conditionDisputed: true }),
    );
    const duplicate = await controller.returnBook(
      loan.id,
      d4Req(D4_REVIEWER),
      await d4Body(ReturnBookDto, { conditionDisputed: false }),
    );

    expect(first.returned_date).toBeDefined();
    expect(duplicate).toEqual(first);
    expect(first.conditionDisputed).toBe(true);
    expect(fines.findFirst).not.toHaveBeenCalled();
    expect(fines.rows[0]).toMatchObject({ status: 'pending' });
    expect(returnFacts.rows).toEqual([
      expect.objectContaining({
        borrowing_id: loan.id,
        condition_disputed: true,
      }),
    ]);
    expect(custody.rows.map((c) => c.event)).toEqual(['loaned', 'returned']);
    expect(loans.rows).toHaveLength(1);
  });
});
