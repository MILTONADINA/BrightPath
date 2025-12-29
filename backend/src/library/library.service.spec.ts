import { Test, TestingModule } from '@nestjs/testing';
import { LibraryService } from './library.service';
import { PrismaService } from '../prisma/prisma.service';

describe('LibraryService', () => {
  let service: LibraryService;

  const mockPrismaService = {
    libraryBook: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    libraryLoan: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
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

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('addBook', () => {
    it('should add a book to the library', async () => {
      const bookDto = {
        tenantId: 'tenant-123',
        title: 'Introduction to Programming',
        author: 'John Doe',
        isbn: '978-3-16-148410-0',
        category: 'Computer Science',
        copies: 5,
      };

      mockPrismaService.libraryBook.create.mockResolvedValue({
        id: '1',
        ...bookDto,
        availableCopies: 5,
      });

      const result = await service.addBook(bookDto);

      expect(result.title).toBe('Introduction to Programming');
      expect(result.availableCopies).toBe(5);
    });
  });

  describe('searchBooks', () => {
    it('should search books by title', async () => {
      const mockBooks = [
        { id: '1', title: 'Programming 101', author: 'Jane' },
        { id: '2', title: 'Advanced Programming', author: 'John' },
      ];

      mockPrismaService.libraryBook.findMany.mockResolvedValue(mockBooks);

      const result = await service.searchBooks('tenant-123', 'Programming');

      expect(result).toHaveLength(2);
    });

    it('should filter by category', async () => {
      const mockBooks = [
        { id: '1', title: 'Physics Fundamentals', category: 'Science' },
      ];

      mockPrismaService.libraryBook.findMany.mockResolvedValue(mockBooks);

      const result = await service.searchBooks('tenant-123', '', {
        category: 'Science',
      });

      expect(result[0].category).toBe('Science');
    });
  });

  describe('checkoutBook', () => {
    it('should checkout a book to a student', async () => {
      const checkoutDto = {
        bookId: 'book-123',
        userId: 'student-123',
        dueDate: new Date('2025-02-01'),
      };

      mockPrismaService.libraryBook.findUnique.mockResolvedValue({
        id: 'book-123',
        availableCopies: 3,
      });
      mockPrismaService.libraryLoan.create.mockResolvedValue({
        id: '1',
        ...checkoutDto,
        checkoutDate: new Date(),
      });
      mockPrismaService.libraryBook.update.mockResolvedValue({
        id: 'book-123',
        availableCopies: 2,
      });

      const result = await service.checkoutBook(checkoutDto);

      expect(result.bookId).toBe('book-123');
    });

    it('should throw error when no copies available', async () => {
      mockPrismaService.libraryBook.findUnique.mockResolvedValue({
        id: 'book-123',
        availableCopies: 0,
      });

      await expect(
        service.checkoutBook({
          bookId: 'book-123',
          userId: 'student-123',
          dueDate: new Date(),
        }),
      ).rejects.toThrow('No copies available');
    });
  });

  describe('returnBook', () => {
    it('should return a book', async () => {
      const loan = { id: 'loan-123', bookId: 'book-123', returnDate: null };

      mockPrismaService.libraryLoan.findUnique.mockResolvedValue(loan);
      mockPrismaService.libraryLoan.update.mockResolvedValue({
        ...loan,
        returnDate: new Date(),
      });
      mockPrismaService.libraryBook.update.mockResolvedValue({
        id: 'book-123',
        availableCopies: 4,
      });

      const result = await service.returnBook('loan-123');

      expect(result.returnDate).toBeDefined();
    });
  });

  describe('getOverdueLoans', () => {
    it('should return overdue loans', async () => {
      const overdueLoans = [
        { id: '1', dueDate: new Date('2024-12-01'), returnDate: null },
        { id: '2', dueDate: new Date('2024-12-15'), returnDate: null },
      ];

      mockPrismaService.libraryLoan.findMany.mockResolvedValue(overdueLoans);

      const result = await service.getOverdueLoans('tenant-123');

      expect(result).toHaveLength(2);
    });
  });

  describe('getUserLoans', () => {
    it('should return all loans for a user', async () => {
      const mockLoans = [
        {
          id: '1',
          bookId: 'book-1',
          checkoutDate: new Date(),
          returnDate: null,
        },
        {
          id: '2',
          bookId: 'book-2',
          checkoutDate: new Date(),
          returnDate: new Date(),
        },
      ];

      mockPrismaService.libraryLoan.findMany.mockResolvedValue(mockLoans);

      const result = await service.getUserLoans('user-123');

      expect(result).toHaveLength(2);
    });
  });
});
