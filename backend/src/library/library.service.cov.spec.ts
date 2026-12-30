import { LibraryService } from './library.service';

describe('LibraryService facade', () => {
  const booksService = {
    createBook: jest.fn().mockReturnValue('book'),
    findAllBooks: jest.fn().mockReturnValue('books'),
    findBookById: jest.fn().mockReturnValue('one'),
    updateBook: jest.fn().mockReturnValue('updated'),
    deleteBook: jest.fn().mockReturnValue('deleted'),
    getLibraryStats: jest.fn().mockReturnValue('stats'),
  };
  const circulationService = {
    createReservation: jest.fn().mockReturnValue('reserved'),
    cancelReservation: jest.fn().mockReturnValue('cancelled'),
    findReservations: jest.fn().mockReturnValue('reservations'),
    findFines: jest.fn().mockReturnValue('fines'),
  };
  const borrowingsService = {
    returnBook: jest.fn().mockReturnValue('returned'),
    findBorrowings: jest.fn().mockReturnValue('borrowings'),
    findStudentBorrowings: jest.fn().mockReturnValue('student'),
  };
  const service = new LibraryService(
    booksService as never,
    circulationService as never,
    borrowingsService as never,
  );
  const filters = { category: 'fiction', available: true, search: 'ada' };

  it('forwards every book, borrowing, reservation and fine call', () => {
    expect(service.createBook({ title: 'Ada' } as never, 'actor-1')).toBe(
      'book',
    );
    expect(service.findAllBooks('tenant-1', 'actor-1', filters)).toBe('books');
    expect(service.findBookById('b1', 'tenant-1', 'actor-1')).toBe('one');
    expect(
      service.updateBook('b1', 'tenant-1', 'actor-1', { title: 'B' } as never),
    ).toBe('updated');
    expect(service.deleteBook('b1', 'tenant-1', 'actor-1')).toBe('deleted');
    expect(service.getLibraryStats('tenant-1', 'actor-1')).toBe('stats');
    expect(service.returnBook('br-1', 'tenant-1', 'actor-1', true)).toBe(
      'returned',
    );
    expect(
      service.findBorrowings('tenant-1', 'actor-1', { status: 'overdue' }),
    ).toBe('borrowings');
    expect(
      service.findStudentBorrowings('tenant-1', 'actor-1', 'stu-1', []),
    ).toBe('student');
    expect(
      service.createReservation({
        bookId: 'b1',
        studentId: 'stu-1',
        tenantId: 'tenant-1',
        userId: 'actor-1',
      }),
    ).toBe('reserved');
    expect(service.cancelReservation('res-1', 'tenant-1', 'actor-1')).toBe(
      'cancelled',
    );
    expect(service.findReservations('tenant-1', 'actor-1', 'stu-1')).toBe(
      'reservations',
    );
    expect(
      service.findFines('tenant-1', 'actor-1', { status: 'pending' }),
    ).toBe('fines');
    expect(booksService.findAllBooks).toHaveBeenCalledWith(
      'tenant-1',
      'actor-1',
      filters,
    );
    expect(borrowingsService.returnBook).toHaveBeenCalledWith(
      'br-1',
      'tenant-1',
      'actor-1',
      true,
    );
    expect(circulationService.findFines).toHaveBeenCalledWith(
      'tenant-1',
      'actor-1',
      { status: 'pending' },
    );
  });
});
