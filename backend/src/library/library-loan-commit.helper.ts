import type { PrismaService } from '../prisma/prisma.service';
import {
  allocateLibraryBookCopy,
  assertBookBorrowable,
  lockLiveLibraryBorrower,
} from './library.helpers';
import {
  assertBorrowerInBookOrganization,
  libraryBookOrganizationWhere,
} from './library-organization-scope.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { createAuditedLibraryLoan } from './library-audit.helper';

/**
 * Commits one loan (BP-LIBRARY-LOAN-001 / US-23.5 fallback path). The loan row
 * and its audit row are written in one transaction (FR-004), so a failed audit
 * insert rolls the loan and its copy allocation back.
 */
export function commitLibraryLoan(
  prisma: PrismaService,
  data: {
    bookId: string;
    borrowerId: string;
    borrowerType: 'student' | 'staff';
    tenantId: string;
    issuedBy: string;
    borrowedDate: Date | string;
    dueDate: Date | string;
  },
  scope: ActorOrganizationScope,
) {
  return prisma.$transaction(async (tx) => {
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

    return createAuditedLibraryLoan(
      tx,
      {
        book_id: data.bookId,
        borrower_id: data.borrowerId,
        borrower_type: data.borrowerType,
        borrowed_date: data.borrowedDate,
        due_date: data.dueDate,
        tenant_id: data.tenantId,
        issued_by: data.issuedBy,
      },
      book.organization_id,
    );
  });
}
