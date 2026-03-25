import { Test, TestingModule } from '@nestjs/testing';
import { LibraryService } from './library.service';
import { PrismaService } from '../prisma/prisma.service';
import { BadRequestException, NotFoundException } from '@nestjs/common';

describe('LibraryService', () => {
  let service: LibraryService;

  const mockPrismaService = {
    library_books: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
      count: jest.fn(),
    },
    library_borrowings: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      count: jest.fn(),
    },
    library_reservations: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    library_fines: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      aggregate: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        LibraryService,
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

      const result = await service.findAllBooks('tenant-1');

      expect(result).toHaveLength(2);
      expect(mockPrismaService.library_books.findMany).toHaveBeenCalled();
    });

    it('should filter by category', async () => {
      mockPrismaService.library_books.findMany.mockResolvedValue([]);

      await service.findAllBooks('tenant-1', { category: 'Science' });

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

      const result = await service.findBookById('1', 'tenant-1');

      expect(result).toEqual(mockBook);
    });

    it('should throw NotFoundException when book not found', async () => {
      mockPrismaService.library_books.findFirst.mockResolvedValue(null);

      await expect(service.findBookById('invalid', 'tenant-1')).rejects.toThrow(
        NotFoundException,
      );
    });
  });

  describe('borrowBook', () => {
    it('should throw when no copies available', async () => {
      // borrowBook now uses $transaction — mock it to execute the callback with the prisma mock
      mockPrismaService.$transaction.mockImplementation(async (cb) => {
        const txMock = {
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
      mockPrismaService.library_books.count.mockResolvedValue(100);
      mockPrismaService.library_borrowings.count
        .mockResolvedValueOnce(25)
        .mockResolvedValueOnce(5);
      mockPrismaService.library_fines.aggregate.mockResolvedValue({
        _sum: { amount: 1500 },
        _count: 10,
      });

      const result = await service.getLibraryStats('tenant-1');

      expect(result.totalBooks).toBe(100);
      expect(result.totalBorrowed).toBe(25);
      expect(result.overdueBorrowings).toBe(5);
      expect(result.pendingFinesCount).toBe(10);
    });
  });
});
