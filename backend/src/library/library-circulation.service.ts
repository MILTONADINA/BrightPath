import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';
import { LibraryBooksService } from './library-books.service';
import {
  assertBorrowerInTenant,
  findOrCreateActiveReservation,
} from './library.helpers';
import { resolveReservationCaller } from './library-reservation-authz.guard';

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
    await this.books.findBookById(data.bookId, data.tenantId);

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
    );
    const studentId = caller.isEndUserOnly
      ? (caller.ownStudentId as string)
      : data.studentId;

    // R10-02: the reservation borrower FK is client-supplied and the DB role
    // bypasses RLS, so validate the student belongs to the caller's tenant
    // BEFORE the write, mirroring borrowBook's R9-05 guard.
    await assertBorrowerInTenant(
      this.prisma,
      studentId,
      data.tenantId,
      'student',
    );

    // R86 race: race-safe active-reservation upsert — $transaction + P2002
    // catch returns the existing active row instead of double-inserting on a
    // concurrent double-click / retry (durable backstop = proposed partial
    // unique index r86_assignment_unique_indexes.sql).
    return findOrCreateActiveReservation(this.prisma, {
      bookId: data.bookId,
      studentId,
      tenantId: data.tenantId,
    });
  }

  /**
   * Cancel a reservation.
   *
   * R46-01 object-level authz: the Prisma DB role bypasses RLS, so tenant-scope
   * alone would let a STUDENT JWT cancel ANY classmate's reservation by
   * enumerated UUID. Privilege is derived from the caller's ROLE: an
   * end-user-tier (student/parent) caller must own the reservation
   * (reservation.student_id === their students.id) and is DENIED outright when
   * no live students row resolves; staff callers (admin/librarian/teacher) rely
   * on the @Roles gate plus tenant-scope. The caller is resolved BEFORE the
   * reservation read so an unresolvable identity yields 403 without leaking
   * whether the id exists; an ownership mismatch yields 404 to avoid an
   * enumeration oracle. Mirrors assignment-files removeSubmissionFile.
   */
  async cancelReservation(
    reservationId: string,
    tenantId: string,
    userId: string,
  ) {
    const caller = await resolveReservationCaller(
      this.prisma,
      userId,
      tenantId,
    );

    const reservation = await this.prisma.library_reservations.findFirst({
      where: { id: reservationId, tenant_id: tenantId },
      select: { id: true, student_id: true },
    });
    if (!reservation) throw new NotFoundException('Reservation not found');

    if (
      caller.isEndUserOnly &&
      reservation.student_id !== caller.ownStudentId
    ) {
      throw new NotFoundException('Reservation not found');
    }

    return this.prisma.library_reservations.update({
      where: { id: reservationId },
      data: { status: 'cancelled' },
    });
  }

  async findReservations(tenantId: string, studentId?: string) {
    const where: Prisma.library_reservationsWhereInput = {
      tenant_id: tenantId,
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
    filters?: { studentId?: string; status?: 'pending' | 'paid' | 'waived' },
  ) {
    const where: Prisma.library_finesWhereInput = { tenant_id: tenantId };
    if (filters?.status) where.status = filters.status;
    if (filters?.studentId) where.student_id = filters.studentId;
    return this.prisma.library_fines.findMany({
      where,
      include: { library_borrowings: { include: { library_books: true } } },
      orderBy: { created_at: 'desc' },
      take: 100,
    });
  }

  async payFine(fineId: string, tenantId: string) {
    const fine = await this.prisma.library_fines.findFirst({
      where: { id: fineId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!fine) throw new NotFoundException('Fine not found');
    // Status guard (mirrors waiveFine): only a PENDING fine may be paid.
    // The bare findFirst-then-update had a TOCTOU race — two concurrent pay
    // requests (double-click / retry) could both pass the check and double-mark
    // the fine paid. Use an atomic guarded write; count===0 means the fine is no
    // longer pending (already paid/waived by the racing request).
    // paid_date is @db.Date: write the tenant-local calendar day (UTC-midnight).
    const paidDate = new Date(
      await resolveTenantLocalDate(this.prisma, tenantId),
    );
    const { count } = await this.prisma.library_fines.updateMany({
      where: { id: fineId, tenant_id: tenantId, status: 'pending' },
      data: { status: 'paid', paid_date: paidDate },
    });
    if (count === 0) throw new BadRequestException('Fine is not pending');
    return this.prisma.library_fines.findFirst({
      where: { id: fineId, tenant_id: tenantId },
    });
  }

  async waiveFine(fineId: string, tenantId: string, reason: string) {
    const fine = await this.prisma.library_fines.findFirst({
      where: { id: fineId, tenant_id: tenantId },
      select: { id: true },
    });
    if (!fine) throw new NotFoundException('Fine not found');
    // Status guard (mirrors payFine): only a PENDING fine may be waived.
    // Re-waiving a paid fine would reverse collected revenue. Use an atomic
    // guarded write so a concurrent pay/waive cannot slip past the check —
    // count===0 means the fine is no longer pending (already paid/waived).
    const { count } = await this.prisma.library_fines.updateMany({
      where: { id: fineId, tenant_id: tenantId, status: 'pending' },
      data: { status: 'waived', waived_reason: reason },
    });
    if (count === 0) throw new BadRequestException('Fine is not pending');
    return this.prisma.library_fines.findFirst({
      where: { id: fineId, tenant_id: tenantId },
    });
  }
}
