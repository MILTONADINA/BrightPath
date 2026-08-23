import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  allocateLibraryBookCopy,
  assertBookBorrowable,
  lockLiveLibraryBorrower,
} from './library.helpers';
import {
  resolveTenantLocalDate,
  startOfTenantLocalDay,
} from '../common/tenant-timezone.util';
import { readAllLibraryBorrowings } from './library-complete-reads.helper';
import {
  assertBorrowerInBookOrganization,
  libraryBookOrganizationWhere,
  libraryBorrowingOrganizationWhere,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { returnLibraryBook } from './library-return.helper';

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
    const scope = await resolveLibraryActorScope(
      this.prisma,
      data.tenantId,
      data.issuedBy,
    );
    // borrowed_date is @db.Date — store the tenant-local calendar date so a
    // `new Date()` instant near tenant-local midnight is not truncated to the
    // previous/next UTC calendar date.
    const borrowedDate = await resolveTenantLocalDate(
      this.prisma,
      data.tenantId,
    );
    return this.prisma.$transaction(async (tx) => {
      const book = await tx.library_books.findFirst({
        where: {
          id: data.bookId,
          tenant_id: data.tenantId,
          ...libraryBookOrganizationWhere(scope),
        },
      });

      assertBookBorrowable(book);

      // R9-05: validate the client-supplied borrowerId belongs to the caller's
      // tenant before stamping a borrowing row against it (see library.helpers).
      await assertBorrowerInBookOrganization(
        tx,
        data.borrowerId,
        data.tenantId,
        data.borrowerType,
        book.organization_id,
      );

      // The plain tenant guard can race a student soft-delete/staff offboarding.
      // Lock and re-check the live borrower before the title-row allocation lock;
      // otherwise the polymorphic borrower_id (no FK) accepts a ghost loan.
      await lockLiveLibraryBorrower(
        tx,
        data.borrowerId,
        data.tenantId,
        data.borrowerType,
        book.organization_id,
      );

      await allocateLibraryBookCopy(
        tx,
        data.bookId,
        data.borrowerId,
        data.tenantId,
        book.organization_id,
      );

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

  async returnBook(borrowingId: string, tenantId: string, actorUserId: string) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
    );
    return returnLibraryBook(this.prisma, borrowingId, tenantId, scope);
  }

  async findBorrowings(
    tenantId: string,
    actorUserId: string,
    filters?: {
      borrowerId?: string;
      bookId?: string;
      borrowerType?: 'student' | 'staff';
      status?: 'borrowed' | 'returned' | 'overdue';
    },
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
    );
    // due_date is @db.Date: compare against tenant-local start-of-today (UTC
    // midnight), not the current instant, so a book due TODAY is not flagged
    // overdue (matches the fine engine's no-same-day-fine rule).
    const startOfToday = await startOfTenantLocalDay(this.prisma, tenantId);
    const where: Prisma.library_borrowingsWhereInput = {
      tenant_id: tenantId,
      ...libraryBorrowingOrganizationWhere(scope),
    };

    if (filters?.borrowerId) where.borrower_id = filters.borrowerId;
    if (filters?.bookId) where.book_id = filters.bookId;
    if (filters?.borrowerType) where.borrower_type = filters.borrowerType;
    if (filters?.status === 'returned') where.returned_date = { not: null };
    else if (filters?.status) where.returned_date = null; // borrowed | overdue
    if (filters?.status === 'overdue') where.due_date = { lt: startOfToday };

    // INV-TRUTH-004: the cap used to be applied BEFORE the overdue predicate
    // under `borrowed_date desc`, so it dropped the oldest — most overdue —
    // loans, and the portal counted the residue as the overdue total.
    return readAllLibraryBorrowings(this.prisma, where);
  }
}
