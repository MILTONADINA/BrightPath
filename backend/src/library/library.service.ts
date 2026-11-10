import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import type { ActorRoleRow } from '../common/organization-scope.helper';

@Injectable()
export class LibraryService {
  constructor(
    private readonly booksService: LibraryBooksService,
    private readonly circulationService: LibraryCirculationService,
    private readonly borrowingsService: LibraryBorrowingsService,
  ) {}

  // ========== BOOKS ==========
  createBook(
    data: Prisma.library_booksUncheckedCreateInput,
    actorUserId: string,
  ) {
    return this.booksService.createBook(data, actorUserId);
  }
  findAllBooks(
    tenantId: string,
    actorUserId: string,
    filters?: { category?: string; available?: boolean; search?: string },
  ) {
    return this.booksService.findAllBooks(tenantId, actorUserId, filters);
  }
  findBookById(id: string, tenantId: string, actorUserId: string) {
    return this.booksService.findBookById(id, tenantId, actorUserId);
  }
  updateBook(
    id: string,
    tenantId: string,
    actorUserId: string,
    data: Prisma.library_booksUncheckedUpdateInput,
  ) {
    return this.booksService.updateBook(id, tenantId, actorUserId, data);
  }
  deleteBook(id: string, tenantId: string, actorUserId: string) {
    return this.booksService.deleteBook(id, tenantId, actorUserId);
  }
  getLibraryStats(tenantId: string, actorUserId: string) {
    return this.booksService.getLibraryStats(tenantId, actorUserId);
  }

  // ========== BORROWINGS ==========
  borrowBook(data: {
    bookId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    tenantId: string;
    dueDate: Date | string;
    issuedBy: string;
  }) {
    return this.borrowingsService.borrowBook(data);
  }
  returnBook(
    borrowingId: string,
    tenantId: string,
    actorUserId: string,
    conditionDisputed?: boolean,
  ) {
    return this.borrowingsService.returnBook(
      borrowingId,
      tenantId,
      actorUserId,
      conditionDisputed,
    );
  }
  findBorrowings(
    tenantId: string,
    actorUserId: string,
    filters?: {
      borrowerId?: string;
      bookId?: string;
      borrowerType?: 'student' | 'staff';
      status?: 'borrowed' | 'returned' | 'overdue';
    },
  ) {
    return this.borrowingsService.findBorrowings(
      tenantId,
      actorUserId,
      filters,
    );
  }
  findStudentBorrowings(
    tenantId: string,
    actorUserId: string,
    studentId: string,
    authorizedRoleRows: readonly ActorRoleRow[],
  ) {
    return this.borrowingsService.findStudentBorrowings(
      tenantId,
      actorUserId,
      studentId,
      authorizedRoleRows,
    );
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
  findReservations(tenantId: string, actorUserId: string, studentId?: string) {
    return this.circulationService.findReservations(
      tenantId,
      actorUserId,
      studentId,
    );
  }

  // ========== FINES ==========
  findFines(
    tenantId: string,
    actorUserId: string,
    filters?: { studentId?: string; status?: 'pending' | 'paid' | 'waived' },
  ) {
    return this.circulationService.findFines(tenantId, actorUserId, filters);
  }
  payFine(fineId: string, tenantId: string, actorUserId: string) {
    return this.circulationService.payFine(fineId, tenantId, actorUserId);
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
