import { Test, TestingModule } from '@nestjs/testing';
import { LibraryBorrowingsService } from './library-borrowings.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('LibraryBorrowingsService', () => {
  let service: LibraryBorrowingsService;

  const mockPrismaService = {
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
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('borrowBook', () => {
    it('should borrow a book when copies are available', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          library_books: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ id: 'b-1', available_copies: 3 }),
            updateMany: jest.fn().mockResolvedValue({ count: 1 }),
          },
          library_borrowings: {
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

    it('should throw NotFoundException when book does not exist', async () => {
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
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
          library_books: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ id: 'b-1', available_copies: null }),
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
          library_books: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ id: 'b-1', available_copies: 3 }),
          },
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
          library_books: {
            findFirst: jest
              .fn()
              .mockResolvedValue({ id: 'b-1', available_copies: 1 }),
            updateMany: jest.fn().mockResolvedValue({ count: 0 }),
          },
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

  describe('returnBook', () => {
    // returnBook now runs an interactive ($transaction(cb)) transaction so the
    // return AND the overdue fine commit atomically (R4-20). This helper drives
    // the callback with a tx mock and records the fine-create tx handle.
    function mockReturnTransaction(updatedBorrowing: any) {
      const txFineCreate = jest.fn().mockResolvedValue({ id: 'f-1' });
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          library_borrowings: {
            update: jest.fn().mockResolvedValue(updatedBorrowing),
          },
          library_books: {
            update: jest.fn().mockResolvedValue({}),
          },
          library_fines: {
            create: txFineCreate,
          },
        };
        return cb(txMock);
      });
      return { txFineCreate };
    }

    it('should return a book and increment available copies (not overdue)', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'student',
        returned_date: null,
        due_date: new Date('2099-12-31'),
        library_books: { id: 'b-1' },
      };
      mockPrismaService.library_borrowings.findFirst.mockResolvedValue(
        borrowing,
      );
      const updatedBorrowing = { ...borrowing, returned_date: new Date() };
      mockReturnTransaction(updatedBorrowing);

      const result = await service.returnBook('bor-1', 'tenant-1');

      expect(result.returned_date).toBeDefined();
      expect(result.fineAmount).toBe(0);
    });

    it('should throw NotFoundException when borrowing not found', async () => {
      mockPrismaService.library_borrowings.findFirst.mockResolvedValue(null);

      await expect(service.returnBook('bad-id', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });

    it('should throw BadRequestException when book already returned', async () => {
      mockPrismaService.library_borrowings.findFirst.mockResolvedValue({
        id: 'bor-1',
        returned_date: new Date(),
        library_books: { id: 'b-1' },
      });

      await expect(service.returnBook('bor-1', 'tenant-1')).rejects.toThrow(
        BadRequestException,
      );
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
        library_books: { id: 'b-1' },
      };
      mockPrismaService.library_borrowings.findFirst.mockResolvedValue(
        borrowing,
      );
      const updatedBorrowing = {
        ...borrowing,
        returned_date: new Date(),
        fine_amount: 50,
      };
      const { txFineCreate } = mockReturnTransaction(updatedBorrowing);

      const result = await service.returnBook('bor-1', 'tenant-1');

      expect(result.fineAmount).toBeGreaterThan(0);
      expect(txFineCreate).toHaveBeenCalled();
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
        library_books: { id: 'b-1' },
      };
      mockPrismaService.library_borrowings.findFirst.mockResolvedValue(
        borrowing,
      );
      const { txFineCreate } = mockReturnTransaction({
        ...borrowing,
        returned_date: new Date(),
        fine_amount: 50,
      });

      await service.returnBook('bor-1', 'tenant-1');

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
        library_books: { id: 'b-1' },
      };
      mockPrismaService.library_borrowings.findFirst.mockResolvedValue(
        borrowing,
      );
      // The fine create throws inside the tx; because it shares the transaction,
      // the whole return must reject (and thus roll back) rather than commit a
      // returned book with an uncollectible fine.
      mockPrismaService.$transaction.mockImplementation(async (cb: any) => {
        const txMock = {
          library_borrowings: {
            update: jest.fn().mockResolvedValue({}),
          },
          library_books: {
            update: jest.fn().mockResolvedValue({}),
          },
          library_fines: {
            create: jest.fn().mockRejectedValue(new Error('constraint')),
          },
        };
        return cb(txMock);
      });

      await expect(service.returnBook('bor-1', 'tenant-1')).rejects.toThrow(
        'constraint',
      );
    });

    it('should handle null due_date when checking overdue (?? arm)', async () => {
      const borrowing = {
        id: 'bor-1',
        book_id: 'b-1',
        borrower_id: 'student-1',
        borrower_type: 'staff',
        returned_date: null,
        due_date: null,
        library_books: { id: 'b-1' },
      };
      mockPrismaService.library_borrowings.findFirst.mockResolvedValue(
        borrowing,
      );
      const { txFineCreate } = mockReturnTransaction({
        ...borrowing,
        returned_date: new Date(),
      });

      const result = await service.returnBook('bor-1', 'tenant-1');

      expect(result.fineAmount).toBe(0);
      expect(txFineCreate).not.toHaveBeenCalled();
      expect(mockPrismaService.library_fines.create).not.toHaveBeenCalled();
    });
  });

  describe('findBorrowings', () => {
    it('should return borrowings for a tenant', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([
        { id: 'bor-1' },
      ]);

      const result = await service.findBorrowings('tenant-1');

      expect(result).toHaveLength(1);
    });

    it('should filter by borrowerId', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', { borrowerId: 'b-1' });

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

      await service.findBorrowings('tenant-1', { bookId: 'b-1' });

      expect(
        mockPrismaService.library_borrowings.findMany,
      ).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({ book_id: 'b-1' }),
        }),
      );
    });

    it('should filter by status=borrowed (returned_date is null)', async () => {
      mockPrismaService.library_borrowings.findMany.mockResolvedValue([]);

      await service.findBorrowings('tenant-1', { status: 'borrowed' });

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

      await service.findBorrowings('tenant-1', { status: 'returned' });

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

      await service.findBorrowings('tenant-1', { status: 'overdue' });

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
  });
});
