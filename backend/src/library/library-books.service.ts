import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertNoActiveLibraryDependents } from './library-delete-guard';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';

@Injectable()
export class LibraryBooksService {
  constructor(private prisma: PrismaService) {}

  async createBook(data: Prisma.library_booksUncheckedCreateInput) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
    );
    return this.prisma.library_books.create({ data });
  }

  async findAllBooks(
    tenantId: string,
    filters?: { category?: string; available?: boolean; search?: string },
  ) {
    const where: Prisma.library_booksWhereInput = { tenant_id: tenantId };

    if (filters?.category) where.category = filters.category;
    if (filters?.available !== undefined) {
      where.available_copies = filters.available ? { gt: 0 } : { equals: 0 };
    }
    if (filters?.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { author: { contains: filters.search, mode: 'insensitive' } },
        { isbn: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    return this.prisma.library_books.findMany({
      where,
      orderBy: { title: 'asc' },
      take: 100,
    });
  }

  async findBookById(id: string, tenantId: string) {
    const book = await this.prisma.library_books.findFirst({
      where: { id, tenant_id: tenantId },
    });
    if (!book) throw new NotFoundException('Book not found');
    return book;
  }

  async updateBook(
    id: string,
    tenantId: string,
    data: Prisma.library_booksUncheckedUpdateInput,
  ) {
    const patch: Prisma.library_booksUncheckedUpdateInput = {
      ...data,
      updated_at: new Date(),
    };
    // Keep the denormalized available_copies consistent with total_copies:
    // available must never exceed total (else the library lends copies it no
    // longer has), and a total_copies edit must carry its delta into available
    // (added copies become available; removed copies reduce it) so the on-loan
    // count (total - available) is preserved — clamped to [0, total].
    const newTotal =
      typeof data.total_copies === 'number' ? data.total_copies : undefined;
    const explicitAvail =
      typeof data.available_copies === 'number'
        ? data.available_copies
        : undefined;
    // R64: available_copies is a denormalized counter that borrow/return mutate
    // with atomic {inc/dec}. A plain read-modify-write here would clobber a
    // concurrent borrow/return that commits between the read and the write.
    // Lock the row (SELECT ... FOR UPDATE) and recompute from the LOCKED value,
    // which serializes this edit against those atomic mutations.
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<
        Array<{ total_copies: number | null; available_copies: number | null }>
      >(Prisma.sql`
        SELECT total_copies, available_copies FROM public.library_books
        WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
        FOR UPDATE
      `);
      if (!locked.length) throw new NotFoundException('Book not found');
      const row = locked[0];
      if (newTotal !== undefined) {
        const oldTotal = Number(row.total_copies ?? 0);
        const base =
          explicitAvail ??
          Number(row.available_copies ?? 0) + (newTotal - oldTotal);
        patch.available_copies = Math.max(0, Math.min(newTotal, base));
      } else if (explicitAvail !== undefined) {
        patch.available_copies = Math.max(
          0,
          Math.min(Number(row.total_copies ?? 0), explicitAvail),
        );
      }
      return tx.library_books.update({ where: { id }, data: patch });
    });
  }

  async deleteBook(id: string, tenantId: string) {
    await this.findBookById(id, tenantId);
    // Block the hard delete when it would cascade-wipe open obligations:
    // active loans (returned_date IS NULL) or pending fines (collectible
    // revenue). Returned loans with no outstanding fines are closed history
    // and may be purged with the book.
    await assertNoActiveLibraryDependents(this.prisma, id, tenantId);
    return this.prisma.library_books.deleteMany({
      where: { id, tenant_id: tenantId },
    });
  }

  async getLibraryStats(tenantId: string) {
    // due_date is @db.Date: compare against the tenant-local start-of-today so a
    // book due TODAY is not counted overdue. { lt: startOfToday } EXCLUDES today.
    const startOfToday = await startOfTenantLocalDay(this.prisma, tenantId);
    const [
      totalBooks,
      totalBorrowed,
      overdueBorrowings,
      pendingFines,
      copiesAgg,
      totalTransactions,
      borrowerGroups,
    ] = await Promise.all([
      this.prisma.library_books.count({ where: { tenant_id: tenantId } }),
      this.prisma.library_borrowings.count({
        where: { tenant_id: tenantId, returned_date: null },
      }),
      this.prisma.library_borrowings.count({
        where: {
          tenant_id: tenantId,
          returned_date: null,
          due_date: { lt: startOfToday },
        },
      }),
      this.prisma.library_fines.aggregate({
        where: { tenant_id: tenantId, status: 'pending' },
        _sum: { amount: true },
        _count: true,
      }),
      this.prisma.library_books.aggregate({
        where: { tenant_id: tenantId },
        _sum: { available_copies: true },
      }),
      this.prisma.library_borrowings.count({ where: { tenant_id: tenantId } }),
      this.prisma.library_borrowings.groupBy({
        by: ['borrower_id'],
        where: { tenant_id: tenantId },
      }),
    ]);

    const availableBooks = copiesAgg._sum.available_copies ?? 0;
    // The Library Statistics tab reads these aliases; without them every extra
    // tile rendered blank. Keep the original keys for existing consumers.
    return {
      totalBooks,
      totalBorrowed,
      overdueBorrowings,
      pendingFinesCount: pendingFines._count,
      // Prisma Decimal serializes to a JSON string; coerce so the stats
      // contract stays numeric (matches the finance-service convention).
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
}
