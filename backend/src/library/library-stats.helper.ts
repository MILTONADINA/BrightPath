import { PrismaService } from '../prisma/prisma.service';
import { ActorOrganizationScope } from '../common/organization-scope.helper';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import {
  libraryBookOrganizationWhere,
  libraryBorrowingOrganizationWhere,
  libraryFineOrganizationWhere,
} from './library-organization-scope.helper';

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
    totalBooks,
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
    prisma.library_books.aggregate({
      where: { tenant_id: tenantId, is_active: true, ...bookScope },
      _sum: { available_copies: true },
    }),
    prisma.library_borrowings.count({
      where: { tenant_id: tenantId, ...borrowingScope },
    }),
    prisma.library_borrowings.groupBy({
      by: ['borrower_id'],
      where: { tenant_id: tenantId, ...borrowingScope },
    }),
  ]);

  const availableBooks = copiesAgg._sum.available_copies ?? 0;
  return {
    totalBooks,
    totalBorrowed,
    overdueBorrowings,
    pendingFinesCount: pendingFines._count,
    pendingFinesAmount: Number(pendingFines._sum.amount ?? 0),
    availableBooks,
    issuedBooks: totalBorrowed,
    activeIssues: totalBorrowed,
    overdueBooks: overdueBorrowings,
    totalTransactions,
    uniqueBorrowers: borrowerGroups.length,
    circulationRate:
      totalBooks > 0
        ? `${((totalBorrowed / totalBooks) * 100).toFixed(1)}%`
        : '0%',
  };
}
