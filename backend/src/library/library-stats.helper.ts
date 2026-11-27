import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  libraryBookOrganizationWhere,
  libraryBorrowingOrganizationWhere,
  libraryFineOrganizationWhere,
} from './library-organization-scope.helper';
import { readScopedCopyAvailability } from './library-title-availability.helper';

/** School-scoped dashboard aggregates; no page or first-school approximation. */
export async function readLibraryStats(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
) {
  const startOfToday = await startOfTenantLocalDay(prisma, tenantId);
  const bookScope = libraryBookOrganizationWhere(scope);
  const borrowingScope = libraryBorrowingOrganizationWhere(scope);
  const fineScope = libraryFineOrganizationWhere(scope);
  const [
    totalTitles,
    totalBorrowed,
    overdueBorrowings,
    pendingFines,
    copiesAgg,
    totalTransactions,
    borrowerGroups,
  ] = await Promise.all([
    prisma.library_books.count({
      where: { tenant_id: tenantId, is_active: true, ...bookScope },
    }),
    prisma.library_borrowings.count({
      where: { tenant_id: tenantId, returned_date: null, ...borrowingScope },
    }),
    prisma.library_borrowings.count({
      where: {
        tenant_id: tenantId,
        returned_date: null,
        due_date: { lt: startOfToday },
        ...borrowingScope,
      },
    }),
    prisma.library_fines.aggregate({
      where: {
        tenant_id: tenantId,
        status: 'pending',
        ...fineScope,
      },
      _sum: { amount: true },
      _count: true,
    }),
    // FR-008: copy totals are derived from registered copies, open loans and
    // reservations in the actor's schools, never from the counter columns.
    readScopedCopyAvailability(
      prisma,
      tenantId,
      scope.tenantWide ? null : scope.organizationIds,
    ),
    prisma.library_borrowings.count({
      where: { tenant_id: tenantId, ...borrowingScope },
    }),
    prisma.library_borrowings.groupBy({
      by: ['borrower_id'],
      where: { tenant_id: tenantId, ...borrowingScope },
    }),
  ]);

  const availableBooks = copiesAgg.copies_available;
  const totalBooks = copiesAgg.copies_total;
  const issuedBooks = Math.max(0, totalBooks - availableBooks);
  return {
    totalTitles,
    totalBooks,
    totalBorrowed,
    overdueBorrowings,
    pendingFinesCount: pendingFines._count,
    pendingFinesAmount: new Prisma.Decimal(
      pendingFines._sum.amount ?? 0,
    ).toFixed(2),
    availableBooks,
    issuedBooks,
    activeIssues: totalBorrowed,
    overdueBooks: overdueBorrowings,
    totalTransactions,
    uniqueBorrowers: borrowerGroups.length,
    circulationRate:
      totalBooks > 0
        ? `${Math.min(100, (issuedBooks / totalBooks) * 100).toFixed(1)}%`
        : '0%',
  };
}
