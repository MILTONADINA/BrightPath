import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { LibraryBooksService } from './library-books.service';
import { LibraryCirculationService } from './library-circulation.service';
import { LibraryBorrowingsService } from './library-borrowings.service';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import type { LibraryActor } from './library.helper';
import type {
  AssessLibraryFineDto,
  ChangeLibraryLicenceDto,
  CommitLibraryLoanDto,
  CreateLibraryTitleDto,
  CreateReservationDto,
  DecideLibraryFineAppealDto,
  FileLibraryFineAppealDto,
  ListLibraryReservationsQueryDto,
  ListLibraryTitlesQueryDto,
  RecordLibraryLossDto,
  RecordLibraryReturnDto,
  RegisterLibraryCopyDto,
  RegisterLibraryLicenceDto,
  RetireLibraryCopyDto,
  ReviewLibraryLossDto,
  ReviseLibraryTitleDto,
} from './dto/library.dto';

@Injectable()
export class LibraryService {
  constructor(
    private readonly booksService: LibraryBooksService,
    private readonly circulationService: LibraryCirculationService,
    private readonly borrowingsService: LibraryBorrowingsService,
  ) {}

  // ========== BOOKS (legacy merged title + stock) ==========
  createBook(
    data: Parameters<LibraryBooksService['createBook']>[0],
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

  // ========== CATALOGUE: titles, copies, licences ==========
  listTitles(actor: LibraryActor, query: ListLibraryTitlesQueryDto) {
    return this.booksService.listTitles(actor, query);
  }
  createTitle(actor: LibraryActor, dto: CreateLibraryTitleDto) {
    return this.booksService.createTitle(actor, dto);
  }
  reviseTitle(actor: LibraryActor, id: string, dto: ReviseLibraryTitleDto) {
    return this.booksService.reviseTitle(actor, id, dto);
  }
  registerCopy(actor: LibraryActor, dto: RegisterLibraryCopyDto) {
    return this.booksService.registerCopy(actor, dto);
  }
  retireCopy(actor: LibraryActor, id: string, dto: RetireLibraryCopyDto) {
    return this.booksService.retireCopy(actor, id, dto);
  }
  registerLicence(actor: LibraryActor, dto: RegisterLibraryLicenceDto) {
    return this.booksService.registerLicence(actor, dto);
  }
  changeLicence(actor: LibraryActor, id: string, dto: ChangeLibraryLicenceDto) {
    return this.booksService.changeLicence(actor, id, dto);
  }

  // ========== CIRCULATION: reservations, loans, returns, losses ==========
  reserve(actor: LibraryActor, dto: CreateReservationDto) {
    return this.circulationService.reserve(actor, dto);
  }
  cancelReservation(actor: LibraryActor, id: string, intentId: string) {
    return this.circulationService.cancelReservation(actor, id, intentId);
  }
  expireReservations(now?: Date, limit?: number) {
    return this.circulationService.expireReservations(now, limit);
  }
  findReservations(
    tenantId: string,
    actorUserId: string,
    query?: ListLibraryReservationsQueryDto,
  ) {
    return this.circulationService.findReservations(
      tenantId,
      actorUserId,
      query,
    );
  }
  commitLoan(actor: LibraryActor, dto: CommitLibraryLoanDto) {
    return this.circulationService.commitLoan(actor, dto);
  }
  recordReturn(actor: LibraryActor, id: string, dto: RecordLibraryReturnDto) {
    return this.circulationService.recordReturn(actor, id, dto);
  }
  recordLoss(actor: LibraryActor, dto: RecordLibraryLossDto) {
    return this.circulationService.recordLoss(actor, dto);
  }
  reviewLoss(actor: LibraryActor, id: string, dto: ReviewLibraryLossDto) {
    return this.circulationService.reviewLoss(actor, id, dto);
  }

  // ========== FINES: policy-versioned obligations and appeals ==========
  assessFine(actor: LibraryActor, dto: AssessLibraryFineDto) {
    return this.circulationService.assessFine(actor, dto);
  }
  fileAppeal(actor: LibraryActor, id: string, dto: FileLibraryFineAppealDto) {
    return this.circulationService.fileAppeal(actor, id, dto);
  }
  decideAppeal(
    actor: LibraryActor,
    id: string,
    dto: DecideLibraryFineAppealDto,
  ) {
    return this.circulationService.decideAppeal(actor, id, dto);
  }
  findFines(
    tenantId: string,
    actorUserId: string,
    filters?: { studentId?: string; status?: 'pending' | 'paid' | 'waived' },
  ) {
    return this.circulationService.findFines(tenantId, actorUserId, filters);
  }

  // ========== LEGACY BORROWINGS (dual-read period) ==========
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
  returnBook(borrowingId: string, tenantId: string, actorUserId: string) {
    return this.borrowingsService.returnBook(
      borrowingId,
      tenantId,
      actorUserId,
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
}
