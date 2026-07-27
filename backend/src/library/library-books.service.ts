import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertNoActiveLibraryDependents } from './library-delete-guard';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { applyBookUpdate, normalizeBookStockOnCreate } from './library.helpers';

@Injectable()
export class LibraryBooksService {
  constructor(private prisma: PrismaService) {}

  async createBook(data: Prisma.library_booksUncheckedCreateInput) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
    );
    return this.prisma.library_books.create({
      data: normalizeBookStockOnCreate(data),
    });
  }

  async findAllBooks(
    tenantId: string,
    filters?: { category?: string; available?: boolean; search?: string },
  ) {
    // Retired titles are hidden from the catalogue. `is_active` is the
    // withdrawal mechanism the delete guard points operators at (a circulated
    // book cannot be hard-deleted without destroying its paid/waived fine and
    // loan history) — but nothing used to READ the column, so "retiring" a lost
    // or damaged title changed nothing: it stayed listed, counted and
    // borrowable. The index idx_library_books_category is already
    // [tenant_id, category, is_active].
    const where: Prisma.library_booksWhereInput = {
      tenant_id: tenantId,
      is_active: true,
    };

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
      return applyBookUpdate(tx, id, tenantId, patch);
    });
  }

  async deleteBook(id: string, tenantId: string) {
    await this.findBookById(id, tenantId);
    // library_borrowings.book_id and library_fines.borrowing_id are BOTH
    // onDelete: Cascade, so this deleteMany wipes the book's whole circulation
    // and fine history. The guard blocks the hard delete when ANY loan or fine
    // record exists — open OR settled — because settled records include paid
    // fines (collected money) and waived fines (authorised write-offs), which
    // must outlive the thing they refer to. Retire the book with is_active
    // false instead; only a never-lent book may be hard-deleted.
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
      this.prisma.library_books.count({
        where: { tenant_id: tenantId, is_active: true },
      }),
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
        // Retired titles are not on the shelf, so they must not inflate the
        // "available copies" figure the dashboard shows.
        where: { tenant_id: tenantId, is_active: true },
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
