import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { LibraryBooksService } from './library-books.service';
import {
  assertBookReservable,
  findOrCreateActiveReservation,
} from './library.helpers';
import { resolveReservationCaller } from './library-reservation-authz.guard';
import {
  markLibraryFinePaid,
  markLibraryFineWaived,
} from './library-fine-transitions.helper';
import {
  assertBorrowerInBookOrganization,
  libraryFineOrganizationWhere,
  libraryReservationOrganizationWhere,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { cancelScopedLibraryReservation } from './library-reservation-cancel.helper';

@Injectable()
export class LibraryCirculationService {
  constructor(
    private prisma: PrismaService,
    private books: LibraryBooksService,
  ) {}

  // ========== RESERVATIONS ==========
  async createReservation(data: {
    bookId: string;
    studentId: string;
    tenantId: string;
    userId: string;
  }) {
    const book = await this.books.findBookById(
      data.bookId,
      data.tenantId,
      data.userId,
    );
    assertBookReservable(book);

    // R46-01: object-level authz. The Prisma DB role bypasses RLS, so a STUDENT
    // JWT could otherwise reserve a book in another student's name by passing a
    // foreign studentId. Privilege is derived from the caller's ROLE, not from
    // the existence of a students row — an end-user-tier caller is pinned to
    // their own students.id, and one whose students row cannot be resolved is
    // DENIED (previously that fell through to the privileged branch).
    // Staff callers (admin/librarian/teacher) keep the client-supplied id.
    const caller = await resolveReservationCaller(
      this.prisma,
      data.userId,
      data.tenantId,
      book.organization_id,
    );
    const studentId = caller.isEndUserOnly
      ? (caller.ownStudentId as string)
      : data.studentId;

    // R10-02: the reservation borrower FK is client-supplied and the DB role
    // bypasses RLS, so validate the student belongs to the caller's tenant
    // BEFORE the write, mirroring borrowBook's R9-05 guard.
    await assertBorrowerInBookOrganization(
      this.prisma,
      studentId,
      data.tenantId,
      'student',
      book.organization_id,
    );

    // R86 race: race-safe active-reservation upsert — $transaction + P2002
    // catch returns the existing active row instead of double-inserting on a
    // concurrent double-click / retry (durable backstop = proposed partial
    // unique index r86_assignment_unique_indexes.sql; the equivalent index is
    // applied in 20260718040000_library_reservations_active_unique_index.sql).
    return findOrCreateActiveReservation(this.prisma, {
      bookId: data.bookId,
      studentId,
      tenantId: data.tenantId,
      organizationId: book.organization_id,
      actorUserId: data.userId,
    });
  }

  async cancelReservation(
    reservationId: string,
    tenantId: string,
    userId: string,
  ) {
    return cancelScopedLibraryReservation(
      this.prisma,
      reservationId,
      tenantId,
      userId,
    );
  }

  async findReservations(
    tenantId: string,
    actorUserId: string,
    studentId?: string,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    const where: Prisma.library_reservationsWhereInput = {
      tenant_id: tenantId,
      ...libraryReservationOrganizationWhere(scope),
    };
    if (studentId) where.student_id = studentId;
    return this.prisma.library_reservations.findMany({
      where,
      include: { library_books: true },
      orderBy: { reservation_date: 'desc' },
      take: 100,
    });
  }

  // ========== FINES ==========
  async findFines(
    tenantId: string,
    actorUserId: string,
    filters?: { studentId?: string; status?: 'pending' | 'paid' | 'waived' },
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    const where: Prisma.library_finesWhereInput = {
      tenant_id: tenantId,
      ...libraryFineOrganizationWhere(scope),
    };
    if (filters?.status) where.status = filters.status;
    if (filters?.studentId) where.student_id = filters.studentId;
    return this.prisma.library_fines.findMany({
      where,
      include: { library_borrowings: { include: { library_books: true } } },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async payFine(fineId: string, tenantId: string, actorUserId: string) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return markLibraryFinePaid(
      this.prisma,
      fineId,
      tenantId,
      scope,
      actorUserId,
    );
  }

  async waiveFine(
    fineId: string,
    tenantId: string,
    reason: string,
    actorUserId: string,
  ) {
    // Status guard (mirrors payFine): only a PENDING fine may be waived.
    // Re-waiving a paid fine would reverse collected revenue. Use an atomic
    // guarded write so a concurrent pay/waive cannot slip past the check —
    // count===0 means the fine is no longer pending (already paid/waived).
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return markLibraryFineWaived(
      this.prisma,
      fineId,
      tenantId,
      reason,
      actorUserId,
      scope,
    );
  }
}
