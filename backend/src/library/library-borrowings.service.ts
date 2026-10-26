import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  allocateLibraryBookCopy,
  assertBookBorrowable,
  lockLiveLibraryBorrower,
} from './library.helpers';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
  startOfTenantLocalDay,
} from '../common/tenant-timezone.util';
import { readLibraryBorrowingPage } from './library-page.helper';
import type { LibraryPageQueryDto } from './dto/library-list-query.dto';
import {
  assertBorrowerInBookOrganization,
  libraryBookOrganizationWhere,
  libraryBorrowingOrganizationWhere,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { returnLibraryBook } from './library-return.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { authorizeStudentTarget } from '../common/student-target-access.helper';

@Injectable()
export class LibraryBorrowingsService {
  constructor(private prisma: PrismaService) {}

  // ========== BORROWINGS ==========
  async borrowBook(data: {
    bookId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    tenantId: string;
    dueDate: Date | string;
    issuedBy: string;
  }) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      data.tenantId,
      data.issuedBy,
      ['admin', 'librarian'],
    );
    // Store tenant-local calendar dates for @db.Date columns.
    const borrowedDate = await resolveTenantLocalDate(
      this.prisma,
      data.tenantId,
    );
    const dueDate =
      typeof data.dueDate === 'string'
        ? await resolveTenantCalendarDateInput(
            this.prisma,
            data.tenantId,
            data.dueDate,
          )
        : data.dueDate;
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

      // Re-check under a borrower lock before allocating stock.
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
          due_date: dueDate,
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
      ['admin', 'librarian'],
    );
    return returnLibraryBook(this.prisma, borrowingId, tenantId, scope);
  }

  async findBorrowings(
    tenantId: string,
    actorUserId: string,
    filters: LibraryPageQueryDto & {
      borrowerId?: string;
      bookId?: string;
      borrowerType?: 'student' | 'staff';
      status?: 'borrowed' | 'returned' | 'overdue';
    } = {},
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian', 'teacher'],
    );
    // A loan due today is not overdue until the next tenant-local day.
    const startOfToday = await startOfTenantLocalDay(this.prisma, tenantId);
    const where: Prisma.library_borrowingsWhereInput = {
      tenant_id: tenantId,
      ...libraryBorrowingOrganizationWhere(scope),
    };

    // '' is a filter that matches nothing, never an absent one.
    if (filters?.borrowerId !== undefined) {
      where.borrower_id = filters.borrowerId;
    }
    if (filters?.bookId !== undefined) where.book_id = filters.bookId;
    if (filters?.borrowerType !== undefined) {
      where.borrower_type = filters.borrowerType;
    }
    if (filters?.status === 'returned') where.returned_date = { not: null };
    else if (filters?.status) where.returned_date = null; // borrowed | overdue
    if (filters?.status === 'overdue') where.due_date = { lt: startOfToday };

    return readLibraryBorrowingPage(this.prisma, tenantId, where, filters);
  }

  async findStudentBorrowings(
    tenantId: string,
    actorUserId: string,
    studentId: string,
    authorizedRoleRows: readonly ActorRoleRow[],
    query: LibraryPageQueryDto = {},
  ) {
    const target = await authorizeStudentTarget(this.prisma, {
      tenantId,
      actorUserId,
      studentId,
      authorizedRoleRows,
      staffCapabilities: ['admin', 'librarian', 'teacher'],
    });
    return readLibraryBorrowingPage(
      this.prisma,
      tenantId,
      {
        tenant_id: tenantId,
        borrower_id: target.id,
        borrower_type: 'student',
        // Retain the authorized school on the terminal read.
        library_books: { organization_id: target.organizationId },
      },
      query,
    );
  }
}
