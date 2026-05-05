import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { LibraryBooksService } from './library-books.service';

@Injectable()
export class LibraryCirculationService {
  constructor(
    private prisma: PrismaService,
    private books: LibraryBooksService,
  ) {}

  // ========== BORROWINGS ==========
  async borrowBook(data: {
    bookId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    tenantId: string;
    dueDate: Date;
    issuedBy: string;
  }) {
    return this.prisma.$transaction(async (tx) => {
      const book = await tx.library_books.findFirst({
        where: { id: data.bookId, tenant_id: data.tenantId },
      });

      if (!book) throw new NotFoundException('Book not found');
      if ((book.available_copies ?? 0) <= 0) {
        throw new BadRequestException('No copies available for borrowing');
      }

      const existingBorrowing = await tx.library_borrowings.findFirst({
        where: {
          book_id: data.bookId,
          borrower_id: data.borrowerId,
          returned_date: null,
          tenant_id: data.tenantId,
        },
      });

      if (existingBorrowing)
        throw new BadRequestException('Borrower already has this book');

      const updated = await tx.library_books.updateMany({
        where: { id: data.bookId, available_copies: { gt: 0 } },
        data: { available_copies: { decrement: 1 } },
      });

      if (updated.count === 0)
        throw new BadRequestException('No copies available for borrowing');

      return tx.library_borrowings.create({
        data: {
          book_id: data.bookId,
          borrower_id: data.borrowerId,
          borrower_type: data.borrowerType,
          borrowed_date: new Date(),
          due_date: data.dueDate,
          tenant_id: data.tenantId,
          issued_by: data.issuedBy,
        },
      });
    });
  }

  async returnBook(borrowingId: string, tenantId: string) {
    const borrowing = await this.prisma.library_borrowings.findFirst({
      where: { id: borrowingId, tenant_id: tenantId },
      include: { library_books: true },
    });

    if (!borrowing) throw new NotFoundException('Borrowing record not found');
    if (borrowing.returned_date)
      throw new BadRequestException('Book already returned');

    const returnedAt = new Date();
    const isOverdue = returnedAt > (borrowing.due_date ?? new Date());
    let fineAmount = 0;

    if (isOverdue && borrowing.due_date) {
      const daysOverdue = Math.ceil(
        (returnedAt.getTime() - borrowing.due_date.getTime()) /
          (1000 * 60 * 60 * 24),
      );
      fineAmount = daysOverdue * 50;
    }

    const [updatedBorrowing] = await this.prisma.$transaction([
      this.prisma.library_borrowings.update({
        where: { id: borrowingId },
        data: {
          returned_date: returnedAt,
          fine_amount: fineAmount > 0 ? fineAmount : null,
        },
      }),
      this.prisma.library_books.update({
        where: { id: borrowing.book_id },
        data: { available_copies: { increment: 1 } },
      }),
    ]);

    if (fineAmount > 0 && borrowing.borrower_type === 'student') {
      await this.prisma.library_fines.create({
        data: {
          borrowing_id: borrowingId,
          student_id: borrowing.borrower_id,
          fine_type: 'overdue',
          amount: fineAmount,
          status: 'pending',
          tenant_id: tenantId,
        },
      });
    }

    return { ...updatedBorrowing, fineAmount };
  }

  async findBorrowings(
    tenantId: string,
    filters?: {
      borrowerId?: string;
      bookId?: string;
      status?: 'borrowed' | 'returned' | 'overdue';
    },
  ) {
    const where: Prisma.library_borrowingsWhereInput = { tenant_id: tenantId };

    if (filters?.borrowerId) where.borrower_id = filters.borrowerId;
    if (filters?.bookId) where.book_id = filters.bookId;
    if (filters?.status === 'borrowed') where.returned_date = null;
    if (filters?.status === 'returned') where.returned_date = { not: null };
    if (filters?.status === 'overdue') {
      where.returned_date = null;
      where.due_date = { lt: new Date() };
    }

    return this.prisma.library_borrowings.findMany({
      where,
      include: { library_books: true },
      orderBy: { borrowed_date: 'desc' },
      take: 100,
    });
  }

  // ========== RESERVATIONS ==========
  async createReservation(data: {
    bookId: string;
    studentId: string;
    tenantId: string;
  }) {
    await this.books.findBookById(data.bookId, data.tenantId);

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
