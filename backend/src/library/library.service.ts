import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';

@Injectable()
export class LibraryService {
  constructor(
    private readonly booksService: LibraryBooksService,
    private readonly circulationService: LibraryCirculationService,
    private readonly borrowingsService: LibraryBorrowingsService,
  ) {}

  // ========== BOOKS ==========
  createBook(data: Prisma.library_booksUncheckedCreateInput) {
    return this.booksService.createBook(data);
  }
  findAllBooks(
    tenantId: string,
    filters?: { category?: string; available?: boolean; search?: string },
  ) {
    return this.booksService.findAllBooks(tenantId, filters);
  }
  findBookById(id: string, tenantId: string) {
    return this.booksService.findBookById(id, tenantId);
  }
  updateBook(
    id: string,
    tenantId: string,
    data: Prisma.library_booksUncheckedUpdateInput,
  ) {
    return this.booksService.updateBook(id, tenantId, data);
  }
  deleteBook(id: string, tenantId: string) {
    return this.booksService.deleteBook(id, tenantId);
  }
  getLibraryStats(tenantId: string) {
    return this.booksService.getLibraryStats(tenantId);
  }

  // ========== BORROWINGS ==========
  borrowBook(data: {
    bookId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    tenantId: string;
    dueDate: Date;
    issuedBy: string;
  }) {
    return this.borrowingsService.borrowBook(data);
  }
  returnBook(borrowingId: string, tenantId: string) {
    return this.borrowingsService.returnBook(borrowingId, tenantId);
  }
  findBorrowings(
    tenantId: string,
    filters?: {
      borrowerId?: string;
      bookId?: string;
      borrowerType?: 'student' | 'staff';
      status?: 'borrowed' | 'returned' | 'overdue';
    },
  ) {
    return this.borrowingsService.findBorrowings(tenantId, filters);
  }

  // ========== RESERVATIONS ==========
  // R46-01: userId is threaded through so the circulation service can enforce
  // per-student object-level ownership (the controller calls the circulation
  // service directly; these facade pass-throughs keep the new signature).
  createReservation(data: {
    bookId: string;
    studentId: string;
    tenantId: string;
    userId: string;
  }) {
    return this.circulationService.createReservation(data);
  }
  cancelReservation(reservationId: string, tenantId: string, userId: string) {
    return this.circulationService.cancelReservation(
      reservationId,
      tenantId,
      userId,
    );
  }
  findReservations(tenantId: string, studentId?: string) {
    return this.circulationService.findReservations(tenantId, studentId);
  }

  // ========== FINES ==========
  findFines(
    tenantId: string,
    filters?: { studentId?: string; status?: 'pending' | 'paid' | 'waived' },
  ) {
    return this.circulationService.findFines(tenantId, filters);
  }
  payFine(fineId: string, tenantId: string) {
    return this.circulationService.payFine(fineId, tenantId);
  }
  waiveFine(
    fineId: string,
    tenantId: string,
    reason: string,
    waivedBy: string,
  ) {
    return this.circulationService.waiveFine(
      fineId,
      tenantId,
      reason,
      waivedBy,
    );
  }
}
