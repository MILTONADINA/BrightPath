import { Test, TestingModule } from '@nestjs/testing';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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

  describe('borrowBook', () => {
    it('should borrow a book when copies are available', async () => {
      const createBorrowing = jest.fn().mockResolvedValue({
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
      });
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          $queryRaw: jest.fn().mockResolvedValue([{ id: 'student-1' }]),
          library_books: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'b-1',
              available_copies: 3,
              organization_id: 'org-1',
            }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          students: {
            findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }),
          },
          staff: { findFirst: jest.fn() },
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue(null),
            create: createBorrowing,
          },
        };
        return cb(txMock);
      });

      const result = await service.borrowBook({
        bookId: 'b-1',
        borrowerId: 'student-1',
        borrowerType: 'student',
        tenantId: 'tenant-1',
        // This instant is Jan 31 in UTC but Feb 1 in Nairobi. The @db.Date
        // boundary must preserve the tenant's calendar label.
        dueDate: '2026-02-01T00:30:00+03:00',
        issuedBy: 'librarian-1',
      });

      expect(result.id).toBe('bor-1');
      expect(createBorrowing).toHaveBeenCalledWith({
        data: expect.objectContaining({
          due_date: new Date('2026-02-01T00:00:00.000Z'),
        }),
      });
    });

    // A book that cannot be hard-deleted (doing so would cascade away its
    // paid/waived fines and loan history) is meant to be withdrawn by setting
    // is_active=false. That remedy is only real if a retired title stops
    // circulating — otherwise the delete guard points operators at a no-op.
    it('refuses to lend a RETIRED (is_active:false) title', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          library_books: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'b-1',
              available_copies: 3,
              is_active: false,
            }),
            updateMany: jest.fn(),
          },
          students: { findFirst: jest.fn() },
          staff: { findFirst: jest.fn() },
          library_borrowings: { findFirst: jest.fn(), create: jest.fn() },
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
      ).rejects.toThrow('retired');
    });

    // R76 finding #6: borrowed_date is a @db.Date column. A `new Date()` instant
    // truncates to the UTC calendar date, off-by-one near tenant-local midnight.
    // At 2026-06-15T23:30Z the UTC date is 2026-06-15 but Africa/Nairobi (UTC+3)
    // is already 2026-06-16, so the stored value must be the EAT calendar date.
    it('R76#6: stamps borrowed_date as the tenant-local @db.Date (not the UTC day)', async () => {
      jest.useFakeTimers().setSystemTime(new Date('2026-06-15T23:30:00Z'));
      try {
        const txCreate = jest.fn().mockResolvedValue({ id: 'bor-1' });
        mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
          const txMock = {
            // The borrower tenant-guard takes a FOR UPDATE row lock inside the
            // transaction; without this the mock throws '$queryRaw is not a function'.
            $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
            $queryRaw: jest.fn().mockResolvedValue([{ id: 'student-1' }]),
            library_books: {
              findFirst: jest.fn().mockResolvedValue({
                id: 'b-1',
                available_copies: 3,
                organization_id: 'org-1',
              }),
              updateMany: jest.fn().mockResolvedValue({ count: 1 }),
            },
            students: {
              findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }),
            },
            staff: { findFirst: jest.fn() },
            library_borrowings: {
              findFirst: jest.fn().mockResolvedValue(null),
              create: txCreate,
            },
          };
          return cb(txMock);
        });

        await service.borrowBook({
          bookId: 'b-1',
          borrowerId: 'student-1',
          borrowerType: 'student',
          tenantId: 'tenant-1',
          dueDate: new Date('2026-07-01'),
          issuedBy: 'librarian-1',
        });

        expect(mockPrismaService.tenants.findUnique).toHaveBeenCalledWith({
          where: { id: 'tenant-1' },
          select: { timezone: true },
        });
        const arg = txCreate.mock.calls[0][0];
        // EAT date string, NOT the UTC '2026-06-15' instant.
        expect(arg.data.borrowed_date).toBe('2026-06-16');
      } finally {
        jest.useRealTimers();
      }
    });

    it('should throw NotFoundException when book does not exist', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          library_books: {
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

    it('should throw when no copies available', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          library_books: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ id: 'b-1', available_copies: 0 }),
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

    it('should throw when available_copies is null (?? 0 arm)', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          library_books: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'b-1',
              available_copies: null,
              organization_id: 'org-1',
            }),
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

    it('should throw when borrower already has the book', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          library_books: {
            findFirst: jest.fn().mockResolvedValue({
              id: 'b-1',
              available_copies: 3,
              organization_id: 'org-1',
            }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          students: {
            findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
          },
          staff: { findFirst: jest.fn() },
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue({ id: 'existing-bor' }),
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
              organization_id: 'org-1',
            }),
            updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          },
          students: {
            findFirst: jest.fn().mockResolvedValue({ id: 's-1' }),
          },
          staff: { findFirst: jest.fn() },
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

    describe('borrower FK tenant guard (R9-05)', () => {
      it('rejects when withdrawal wins after the plain borrower lookup', async () => {
        const txBookUpdateMany = jest.fn();
        const txBorrowingCreate = jest.fn();
        const txQueryRaw = jest.fn().mockResolvedValue([]);
        mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
          const txMock = {
            // The borrower tenant-guard takes a FOR UPDATE row lock inside the
            // transaction; without this the mock throws '$queryRaw is not a function'.
            $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
            $queryRaw: txQueryRaw,
            library_books: {
              findFirst: jest.fn().mockResolvedValue({
                id: 'b-1',
                available_copies: 3,
                organization_id: 'org-1',
              }),
              updateMany: txBookUpdateMany,
            },
            // Initial guard saw a live row; the later FOR UPDATE returns none,
            // modelling soft-delete committing in the TOCTOU window.
            students: {
              findFirst: jest.fn().mockResolvedValue({ id: 'student-1' }),
            },
            staff: { findFirst: jest.fn() },
            library_borrowings: {
              findFirst: jest.fn(),
              create: txBorrowingCreate,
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
            dueDate: new Date(),
            issuedBy: 'lib-1',
          }),
        ).rejects.toThrow('Borrower not found');

        expect(txQueryRaw).toHaveBeenCalledTimes(1);
        expect(txBookUpdateMany).not.toHaveBeenCalled();
        expect(txBorrowingCreate).not.toHaveBeenCalled();
      });

      it('rejects a student borrowerId that is not in the caller tenant', async () => {
        // The student belongs to another tenant (or is soft-deleted): the
        // tenant-scoped lookup returns null, so the borrow must 404 BEFORE the
        // existing-borrowing read, the stock decrement and the create — closing
        // the cross-tenant FK-on-create / referential-corruption gap.
        const txStudentFindFirst = jest.fn().mockResolvedValue(null);
        const txBorrowingFindFirst = jest.fn();
        const txBookUpdateMany = jest.fn();
        const txBorrowingCreate = jest.fn();
        mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
          const txMock = {
            // The borrower tenant-guard takes a FOR UPDATE row lock inside the
            // transaction; without this the mock throws '$queryRaw is not a function'.
            $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
            library_books: {
              findFirst: jest.fn().mockResolvedValue({
                id: 'b-1',
                available_copies: 3,
                organization_id: 'org-1',
              }),
              updateMany: txBookUpdateMany,
            },
            students: { findFirst: txStudentFindFirst },
            staff: { findFirst: jest.fn() },
            library_borrowings: {
              findFirst: txBorrowingFindFirst,
              create: txBorrowingCreate,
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

        expect(txStudentFindFirst).toHaveBeenCalledWith({
          where: {
            id: 'foreign-student',
            tenant_id: 'tenant-1',
            organization_id: 'org-1',
            deleted_at: null,
          },
          select: { id: true },
        });
        // The guard short-circuits before any borrowing read / stock / create.
        expect(txBorrowingFindFirst).not.toHaveBeenCalled();
        expect(txBookUpdateMany).not.toHaveBeenCalled();
        expect(txBorrowingCreate).not.toHaveBeenCalled();
      });

      it('resolves a staff borrowerId against the staff table', async () => {
        const txStaffFindFirst = jest.fn().mockResolvedValue(null);
        const txStudentFindFirst = jest.fn();
        mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
          const txMock = {
            // The borrower tenant-guard takes a FOR UPDATE row lock inside the
            // transaction; without this the mock throws '$queryRaw is not a function'.
            $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
            library_books: {
              findFirst: jest.fn().mockResolvedValue({
                id: 'b-1',
                available_copies: 3,
                organization_id: 'org-1',
              }),
              updateMany: jest.fn(),
            },
            students: { findFirst: txStudentFindFirst },
            staff: { findFirst: txStaffFindFirst },
            library_borrowings: {
              findFirst: jest.fn(),
              create: jest.fn(),
            },
          };
          return cb(txMock);
        });

        await expect(
          service.borrowBook({
            bookId: 'b-1',
            borrowerId: 'foreign-staff',
            borrowerType: 'staff',
            tenantId: 'tenant-1',
            dueDate: new Date(),
            issuedBy: 'lib-1',
          }),
        ).rejects.toThrow(NotFoundException);

        // A 'staff' borrower must be resolved against staff, never students.
        expect(txStaffFindFirst).toHaveBeenCalledWith({
          where: {
            id: 'foreign-staff',
            tenant_id: 'tenant-1',
            organization_id: 'org-1',
            deleted_at: null,
          },
          select: { id: true },
        });
        expect(txStudentFindFirst).not.toHaveBeenCalled();
      });
    });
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
      opts?: { transitionCount?: number },
    ) {
      const txFindFirst = jest.fn().mockResolvedValue(borrowing);
      const txUpdateMany = jest
        .fn()
        .mockResolvedValue({ count: opts?.transitionCount ?? 1 });
      const txBookUpdate = jest.fn().mockResolvedValue({});
      // R74: the available_copies bump is now a raw LEAST(...) UPDATE (capped at
      // total_copies), issued via tx.$executeRaw instead of library_books.update.
      const txExecuteRaw = jest.fn().mockResolvedValue(1);
      const txFineCreate = jest.fn().mockResolvedValue({ id: 'f-1' });
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          library_borrowings: {
            findFirst: txFindFirst,
            updateMany: txUpdateMany,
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
      };
    }

    it('should return a book and increment available copies (not overdue)', async () => {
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
      expect(result.fineAmount).toBe('0.00');
      expect(result).not.toHaveProperty('fine_amount');
      // R74: the stock bump is a raw LEAST(available+1, total) UPDATE, not the
      // old unbounded library_books.update({ increment: 1 }).
      expect(txExecuteRaw).toHaveBeenCalled();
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
    it('should reject a concurrent double-return and NOT bump stock when the row already transitioned (count=0)', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: new Date('2099-12-31'),
        library_books: { id: 'b-1', organization_id: 'org-1' },
      };
      const { txBookUpdate, txFineCreate } = mockReturnTransaction(borrowing, {
        transitionCount: 0,
      });

      await expect(
        service.returnBook('bor-1', 'tenant-1', 'librarian-1'),
      ).rejects.toThrow(BadRequestException);
      // The loser of the race must not touch inventory or fines.
      expect(txBookUpdate).not.toHaveBeenCalled();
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
            library_books: {},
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

    it('should calculate fine for overdue return and create a fine', async () => {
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
      const { txFineCreate } = mockReturnTransaction(borrowing);

      const result = await service.returnBook(
        'bor-1',
        'tenant-1',
        'librarian-1',
      );

      expect(new Prisma.Decimal(result.fineAmount).isPositive()).toBe(true);
      expect(txFineCreate).toHaveBeenCalled();
      const fineData = txFineCreate.mock.calls[0][0].data;
      expect(fineData.amount).toBeInstanceOf(Prisma.Decimal);
      expect(fineData.amount.toFixed(2)).toBe(result.fineAmount);
      expect(Number.isInteger(fineData.days_overdue)).toBe(true);
    });

    // R4-20 regression: the overdue fine MUST be created on the same tx handle
    // passed to $transaction(cb) — never on the root prisma client outside the
    // transaction. Before the fix the fine was created after/outside the
    // atomic return, so a fine-create failure silently lost revenue. This test
    // fails if the fine is ever moved back onto the non-transactional client.
    it('should create the overdue fine INSIDE the same transaction (atomic)', async () => {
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
      const { txFineCreate } = mockReturnTransaction(borrowing);

      await service.returnBook('bor-1', 'tenant-1', 'librarian-1');

      // Fine created via the tx-scoped handle...
      expect(txFineCreate).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            borrowing_id: 'bor-1',
            student_id: 'student-1',
            fine_type: 'overdue',
            status: 'pending',
            tenant_id: 'tenant-1',
          }),
        }),
      );
      // ...and NEVER via the non-transactional root prisma client.
      expect(mockPrismaService.library_fines.create).not.toHaveBeenCalled();
    });

    it('should roll back the return when the fine create fails (no lost revenue)', async () => {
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
      // The fine create throws inside the tx; because it shares the transaction,
      // the whole return must reject (and thus roll back) rather than commit a
      // returned book with an uncollectible fine.
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          // The borrower tenant-guard takes a FOR UPDATE row lock inside the
          // transaction; without this the mock throws '$queryRaw is not a function'.
          $queryRaw: jest.fn().mockResolvedValue([{ id: 's-1' }]),
          library_borrowings: {
            findFirst: jest.fn().mockResolvedValue(borrowing),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          library_books: {
            update: jest.fn().mockResolvedValue({}),
          },
          $executeRaw: jest.fn().mockResolvedValue(1), // R74 stock cap (LEAST)
          library_fines: {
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

      expect(result.fineAmount).toBe('0.00');
      expect(txFineCreate).not.toHaveBeenCalled();
      expect(mockPrismaService.library_fines.create).not.toHaveBeenCalled();
    });

    // Branch: line 125 `fine > 0 && borrower_type === 'student'` — a STAFF
    // borrower who returns late accrues a fine amount on the borrowing row
    // (fine > 0) but the fine ROW is only persisted for students, so the
    // second && arm is false and no library_fines.create runs. This exercises
    // the false arm of the borrower_type check while fine > 0 is true.
    it('computes an overdue fine for a STAFF borrower but does NOT create a fine row (line 125 second arm false)', async () => {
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

      // The fine is still calculated and stamped on the returned borrowing...
      expect(new Prisma.Decimal(result.fineAmount).isPositive()).toBe(true);
      // ...but no student fine row is persisted for a staff borrower.
      expect(txFineCreate).not.toHaveBeenCalled();
      // Stock is still returned to inventory (R74: via the capped LEAST UPDATE).
      expect(txExecuteRaw).toHaveBeenCalled();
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
