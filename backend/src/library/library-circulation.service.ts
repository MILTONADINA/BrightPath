import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { LibraryBooksService } from './library-books.service';
import { assertBorrowerInTenant } from './library.helpers';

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
  }) {
    await this.books.findBookById(data.bookId, data.tenantId);
    // R10-02: the reservation borrower FK is client-supplied and the DB role
    // bypasses RLS, so validate the student belongs to the caller's tenant
    // BEFORE the write, mirroring borrowBook's R9-05 guard.
    await assertBorrowerInTenant(
      this.prisma,
      data.studentId,
      data.tenantId,
      'student',
    );

    const existing = await this.prisma.library_reservations.findFirst({
      where: {
        book_id: data.bookId,
        student_id: data.studentId,
        status: 'active',
        tenant_id: data.tenantId,
      },
    });

    if (existing) throw new BadRequestException('Already reserved this book');

    return this.prisma.library_reservations.create({
      data: {
        book_id: data.bookId,
        student_id: data.studentId,
        status: 'active',
        expiry_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        tenant_id: data.tenantId,
      },
    });
  }

  async cancelReservation(reservationId: string, tenantId: string) {
    const reservation = await this.prisma.library_reservations.findFirst({
      where: { id: reservationId, tenant_id: tenantId },
    });
    if (!reservation) throw new NotFoundException('Reservation not found');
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
    });
    if (!fine) throw new NotFoundException('Fine not found');
    if (fine.status !== 'pending')
      throw new BadRequestException('Fine is not pending');
    return this.prisma.library_fines.update({
      where: { id: fineId },
      data: { status: 'paid', paid_date: new Date() },
    });
  }

  async waiveFine(fineId: string, tenantId: string, reason: string) {
    const fine = await this.prisma.library_fines.findFirst({
      where: { id: fineId, tenant_id: tenantId },
    });
    if (!fine) throw new NotFoundException('Fine not found');
    return this.prisma.library_fines.update({
      where: { id: fineId },
      data: { status: 'waived', waived_reason: reason },
    });
  }
}
