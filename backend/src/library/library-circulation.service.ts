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

@Injectable()
export class LibraryCirculationService {
  constructor(
    private prisma: PrismaService,
    private books: LibraryBooksService,
  ) {}

  /**
   * Resolve the caller's own `students` row, if any. STUDENT callers own a
   * students row keyed by their profile id; staff/librarian callers do not.
   * Returns the students.id or null. (R46-01)
   */
  private async resolveCallerStudentId(
    userId: string,
    tenantId: string,
  ): Promise<string | null> {
    if (!userId) return null;
    const student = await this.prisma.students.findFirst({
      where: { profile_id: userId, tenant_id: tenantId, deleted_at: null },
      select: { id: true },
    });
    return student?.id ?? null;
  }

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
    // foreign studentId. When the caller owns a `students` row, pin the borrower
    // to the caller's own id (ignore a client studentId that is not the caller).
    // Staff/librarian callers (no student record) keep the client-supplied id.
    const callerStudentId = await this.resolveCallerStudentId(
      data.userId,
      data.tenantId,
    );
    const studentId = callerStudentId ?? data.studentId;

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
   * enumerated UUID. When the caller owns a `students` row we require
   * reservation.student_id === that student's id before cancelling; otherwise
   * (staff/librarian callers, who have no student record) the @Roles gate plus
   * tenant-scope is sufficient. A mismatch throws 404 to avoid an enumeration
   * oracle. Mirrors assignment-files removeSubmissionFile.
   */
  async cancelReservation(
    reservationId: string,
    tenantId: string,
    userId: string,
  ) {
    const reservation = await this.prisma.library_reservations.findFirst({
      where: { id: reservationId, tenant_id: tenantId },
      select: { id: true, student_id: true },
    });
    if (!reservation) throw new NotFoundException('Reservation not found');

    const callerStudentId = await this.resolveCallerStudentId(userId, tenantId);
    if (callerStudentId && reservation.student_id !== callerStudentId) {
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
    const paidDate = new Date(await resolveTenantLocalDate(this.prisma, tenantId));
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
