import { Test, TestingModule } from '@nestjs/testing';
import { LibraryController } from './library.controller';
import { LibraryService } from './library.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';

describe('LibraryController', () => {
  let controller: LibraryController;
  let service: typeof mockService;

  const mockService = {
    createBook: jest.fn(),
    findAllBooks: jest.fn(),
    findBookById: jest.fn(),
    updateBook: jest.fn(),
    deleteBook: jest.fn(),
    borrowBook: jest.fn(),
    returnBook: jest.fn(),
    findBorrowings: jest.fn(),
    createReservation: jest.fn(),
    cancelReservation: jest.fn(),
    findReservations: jest.fn(),
    findFines: jest.fn(),
    payFine: jest.fn(),
    waiveFine: jest.fn(),
    getLibraryStats: jest.fn(),
  };

  const req: any = { user: { tenant_id: 't1', sub: 'u1' } };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LibraryController],
      providers: [{ provide: LibraryService, useValue: mockService }],
    })
      .overrideGuard(SupabaseGuard)
      .useValue({ canActivate: () => true })
      .overrideGuard(RolesGuard)
      .useValue({ canActivate: () => true })
      .compile();

    controller = module.get<LibraryController>(LibraryController);
    service = mockService;
  });

  afterEach(() => jest.clearAllMocks());

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  describe('books CRUD', () => {
    it('should list books', () => {
      service.findAllBooks.mockResolvedValue([]);
      expect(controller.findAllBooks(req)).resolves.toEqual([]);
    });

    it('should delete a book', () => {
      service.deleteBook.mockResolvedValue({ deleted: true });
      expect(controller.deleteBook('b1', req)).resolves.toEqual({ deleted: true });
    });
  });

  describe('borrowings', () => {
    it('should borrow a book', () => {
      service.borrowBook.mockResolvedValue({ id: 'br1' });
      const dto: any = { bookId: 'b1', borrowerId: 's1', dueDate: '2026-05-01' };
      expect(controller.borrowBook(dto, req)).resolves.toEqual({ id: 'br1' });
    });

    it('should return a book', () => {
      service.returnBook.mockResolvedValue({ returned: true });
      expect(controller.returnBook('br1', req)).resolves.toEqual({ returned: true });
    });
  });

  describe('reservations', () => {
    it('should create a reservation', () => {
      service.createReservation.mockResolvedValue({ id: 'r1' });
      const dto: any = { bookId: 'b1', studentId: 's1' };
      expect(controller.createReservation(dto, req)).resolves.toEqual({ id: 'r1' });
    });
  });

  describe('fines', () => {
    it('should pay a fine', () => {
      service.payFine.mockResolvedValue({ paid: true });
      expect(controller.payFine('f1', req)).resolves.toEqual({ paid: true });
    });
  });

  describe('stats', () => {
    it('should return library stats', () => {
      service.getLibraryStats.mockResolvedValue({ totalBooks: 100 });
      expect(controller.getStats(req)).resolves.toEqual({ totalBooks: 100 });
    });
  });
});
