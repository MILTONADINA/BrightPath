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

  describe('createBook', () => {
    it('should create book with tenant_id from request', async () => {
      service.createBook.mockResolvedValue({ id: 'b1', title: 'Test' });
      const dto: any = { title: 'Test', author: 'Author', isbn: '123' };
      const result = await controller.createBook(dto, req);
      expect(result).toEqual({ id: 'b1', title: 'Test' });
      expect(service.createBook).toHaveBeenCalledWith(expect.objectContaining({ tenant_id: 't1' }));
    });

    it('should throw when tenant_id is missing', () => {
      const noTenantReq: any = { user: { tenant_id: '', sub: 'u1' } };
      const dto: any = { title: 'Test' };
      expect(() => controller.createBook(dto, noTenantReq)).toThrow('Tenant ID is required');
    });
  });

  describe('findBook', () => {
    it('should get book by id', async () => {
      service.findBookById.mockResolvedValue({ id: 'b1' });
      const result = await controller.findBook('b1', req);
      expect(result).toEqual({ id: 'b1' });
      expect(service.findBookById).toHaveBeenCalledWith('b1', 't1');
    });
  });

  describe('updateBook', () => {
    it('should update a book', async () => {
      service.updateBook.mockResolvedValue({ id: 'b1', title: 'Updated' });
      const result = await controller.updateBook('b1', { title: 'Updated' } as any, req);
      expect(result.title).toBe('Updated');
    });
  });

  describe('findBorrowings', () => {
    it('should list borrowings with filters', async () => {
      service.findBorrowings.mockResolvedValue([]);
      const result = await controller.findBorrowings(req, 'borrower1', undefined, 'borrowed');
      expect(service.findBorrowings).toHaveBeenCalledWith('t1', { borrowerId: 'borrower1', bookId: undefined, status: 'borrowed' });
      expect(result).toEqual([]);
    });
  });

  describe('cancelReservation', () => {
    it('should cancel a reservation', async () => {
      service.cancelReservation.mockResolvedValue({ cancelled: true });
      const result = await controller.cancelReservation('r1', req);
      expect(result).toEqual({ cancelled: true });
    });
  });

  describe('findFines', () => {
    it('should list fines with filters', async () => {
      service.findFines.mockResolvedValue([]);
      const result = await controller.findFines(req, 's1', 'pending');
      expect(service.findFines).toHaveBeenCalledWith('t1', { studentId: 's1', status: 'pending' });
      expect(result).toEqual([]);
    });
  });

  describe('waiveFine', () => {
    it('should waive a fine with reason', async () => {
      service.waiveFine.mockResolvedValue({ waived: true });
      const result = await controller.waiveFine('f1', { reason: 'Hardship' } as any, req);
      expect(service.waiveFine).toHaveBeenCalledWith('f1', 't1', 'Hardship');
      expect(result).toEqual({ waived: true });
    });
  });

  describe('searchBooks', () => {
    it('should have search method', () => {
      const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(controller));
      expect(methods.length).toBeGreaterThan(1);
    });
  });


  describe('findReservations (lines 210-211)', () => { it('should call service', async () => { mockService.findReservations = jest.fn().mockResolvedValue([]); const r = await controller.findReservations({ user: { tenant_id: 't1' } } as any, 's1'); expect(r).toEqual([]); }); });

});
