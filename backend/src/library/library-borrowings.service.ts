import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  resolveTenantCalendarDateInput,
  resolveTenantLocalDate,
  startOfTenantLocalDay,
} from '../common/tenant-timezone.util';
import { readAllLibraryBorrowings } from './library-complete-reads.helper';
import {
  libraryBorrowingOrganizationWhere,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { commitLibraryLoan } from './library-loan-commit.helper';
import { returnLibraryBook } from './library-return.helper';
import { attachLibraryBorrowerIdentities } from './library-borrower-identity.helper';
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
    // borrowed_date is @db.Date — store the tenant-local calendar date so a
    // `new Date()` instant near tenant-local midnight is not truncated to the
    // previous/next UTC calendar date.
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
    return commitLibraryLoan(
      this.prisma,
      {
        bookId: data.bookId,
        borrowerId: data.borrowerId,
        borrowerType: data.borrowerType,
        tenantId: data.tenantId,
        issuedBy: data.issuedBy,
        borrowedDate,
        dueDate,
      },
      scope,
    );
  }

  async returnBook(
    borrowingId: string,
    tenantId: string,
    actorUserId: string,
    conditionDisputed = false,
  ) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return returnLibraryBook(
      this.prisma,
      borrowingId,
      tenantId,
      scope,
      actorUserId,
      conditionDisputed,
    );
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
      ['admin', 'librarian', 'teacher'],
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
    const rows = await readAllLibraryBorrowings(this.prisma, where);
    return attachLibraryBorrowerIdentities(this.prisma, tenantId, rows);
  }

  async findStudentBorrowings(
    tenantId: string,
    actorUserId: string,
    studentId: string,
    authorizedRoleRows: readonly ActorRoleRow[],
  ) {
    const target = await authorizeStudentTarget(this.prisma, {
      tenantId,
      actorUserId,
      studentId,
      authorizedRoleRows,
      staffCapabilities: ['admin', 'librarian', 'teacher'],
    });
    const rows = await readAllLibraryBorrowings(this.prisma, {
      tenant_id: tenantId,
      borrower_id: target.id,
      borrower_type: 'student',
      // Retain the authorized school on the terminal read. The polymorphic
      // borrower_id has no FK, so the school is read through the book, or through
      // the copy for a copy-bound loan with no legacy book (dual-read).
      OR: [
        { library_books: { organization_id: target.organizationId } },
        {
          book_id: null,
          library_copies: { is: { organization_id: target.organizationId } },
        },
      ],
    });
    return attachLibraryBorrowerIdentities(this.prisma, tenantId, rows);
  }
}
