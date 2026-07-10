import {
  Injectable,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertBorrowerInTenant } from './library.helpers';
import { resolveTenantLocalDate } from '../common/tenant-timezone.util';

@Injectable()
export class LibraryBorrowingsService {
  constructor(private prisma: PrismaService) {}

  // ========== BORROWINGS ==========
  async borrowBook(data: {
    bookId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    tenantId: string;
    dueDate: Date;
    issuedBy: string;
  }) {
    // borrowed_date is @db.Date — store the tenant-local calendar date so a
    // `new Date()` instant near tenant-local midnight is not truncated to the
    // previous/next UTC calendar date.
    const borrowedDate = await resolveTenantLocalDate(
      this.prisma,
      data.tenantId,
    );
    return this.prisma.$transaction(async (tx) => {
      const book = await tx.library_books.findFirst({
        where: { id: data.bookId, tenant_id: data.tenantId },
      });

      if (!book) throw new NotFoundException('Book not found');
      if ((book.available_copies ?? 0) <= 0) {
        throw new BadRequestException('No copies available for borrowing');
      }

      // R9-05: validate the client-supplied borrowerId belongs to the caller's
      // tenant before stamping a borrowing row against it (see library.helpers).
      await assertBorrowerInTenant(
        tx,
        data.borrowerId,
        data.tenantId,
        data.borrowerType,
      );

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
          borrowed_date: borrowedDate,
          due_date: data.dueDate,
          tenant_id: data.tenantId,
          issued_by: data.issuedBy,
        },
      });
    });
  }

  async returnBook(borrowingId: string, tenantId: string) {
    // The borrowing read, the already-returned guard, the mark-returned write,
    // the stock bump AND the matching overdue fine must ALL commit atomically.
    //
    // R5-19: reading the borrowing OUTSIDE the tx and incrementing
    // available_copies unconditionally let two concurrent returns of the same
    // record both pass the pre-tx `returned_date == null` check and each run
    // the unconditional increment — bumping stock by 2 for one physical
    // return. The fix mirrors borrowBook's compare-and-set: do the read inside
    // the tx and transition the row with a conditional updateMany keyed on
    // `returned_date: null`; only the winner gets count===1 and is allowed to
    // increment stock, so a loser/duplicate return is rejected and never
    // touches inventory.
    //
    // R4-20: the overdue fine is created on the same tx handle so a fine-create
    // failure rolls back the return rather than losing collectible revenue.
    // returned_date is @db.Date — persist the tenant-local calendar date so a
    // return near tenant-local midnight is not truncated to the wrong UTC day.
    // The overdue math compares this calendar date against the due @db.Date.
    const returnedDate = await resolveTenantLocalDate(this.prisma, tenantId);
    const { updatedBorrowing, fineAmount } = await this.prisma.$transaction(
      async (tx) => {
        const borrowing = await tx.library_borrowings.findFirst({
          where: { id: borrowingId, tenant_id: tenantId },
          include: { library_books: true },
        });

        if (!borrowing)
          throw new NotFoundException('Borrowing record not found');
        if (borrowing.returned_date)
          throw new BadRequestException('Book already returned');

        // Compare calendar dates (@db.Date due_date vs tenant-local returnedDate),
        // not instant-vs-midnight — else an on-time same-day return over-charged.
        const dueCal = borrowing.due_date?.toISOString().slice(0, 10) ?? null;
        const isOverdue = dueCal !== null && returnedDate > dueCal;
        let fine = 0;
        if (isOverdue && dueCal) {
          const daysOverdue = Math.round(
            (Date.parse(returnedDate + 'T00:00:00Z') - Date.parse(dueCal + 'T00:00:00Z')) / 86_400_000,
          );
          fine = daysOverdue * 50;
        }

        // Compare-and-set: only transition a row that is still un-returned.
        // A concurrent return that already won leaves count === 0 here, so we
        // bail WITHOUT incrementing stock (prevents the double-increment race).
        const transitioned = await tx.library_borrowings.updateMany({
          where: { id: borrowingId, tenant_id: tenantId, returned_date: null },
          data: {
            returned_date: returnedDate,
            fine_amount: fine > 0 ? fine : null,
          },
        });

        if (transitioned.count === 0)
          throw new BadRequestException('Book already returned');

        await tx.library_books.update({
          where: { id: borrowing.book_id },
          data: { available_copies: { increment: 1 } },
        });

        if (fine > 0 && borrowing.borrower_type === 'student') {
          await tx.library_fines.create({
            data: {
              borrowing_id: borrowingId,
              student_id: borrowing.borrower_id,
              fine_type: 'overdue',
              amount: fine,
              status: 'pending',
              tenant_id: tenantId,
            },
          });
        }

        return {
          updatedBorrowing: {
            ...borrowing,
            returned_date: returnedDate,
            fine_amount: fine > 0 ? fine : null,
          },
          fineAmount: fine,
        };
      },
    );

    return { ...updatedBorrowing, fineAmount };
  }

  async findBorrowings(
    tenantId: string,
    filters?: {
      borrowerId?: string;
      bookId?: string;
      borrowerType?: 'student' | 'staff';
      status?: 'borrowed' | 'returned' | 'overdue';
    },
  ) {
    const where: Prisma.library_borrowingsWhereInput = { tenant_id: tenantId };

    if (filters?.borrowerId) where.borrower_id = filters.borrowerId;
    if (filters?.bookId) where.book_id = filters.bookId;
    if (filters?.borrowerType) where.borrower_type = filters.borrowerType;
    if (filters?.status === 'returned') where.returned_date = { not: null };
    else if (filters?.status) where.returned_date = null; // borrowed | overdue
    if (filters?.status === 'overdue') where.due_date = { lt: new Date() };

    return this.prisma.library_borrowings.findMany({
      where,
      include: { library_books: true },
      orderBy: { borrowed_date: 'desc' },
      take: 100,
    });
  }
}
