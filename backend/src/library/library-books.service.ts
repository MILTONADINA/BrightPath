import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { applyBookUpdate, normalizeBookStockOnCreate } from './library.helpers';
import { deleteUnusedLibraryBook } from './library-book-delete.helper';
import { readAllLibraryBooks } from './library-complete-reads.helper';
import {
  assertLibraryBookOrganization,
  libraryBookOrganizationWhere,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { readLibraryStats } from './library-stats.helper';

@Injectable()
export class LibraryBooksService {
  constructor(private prisma: PrismaService) {}

  async createBook(
    data: Prisma.library_booksUncheckedCreateInput,
    actorUserId: string,
  ) {
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      data.organization_id,
      actorUserId,
      ['admin', 'librarian'],
    );
    return this.prisma.library_books.create({
      data: normalizeBookStockOnCreate(data),
    });
  }

  async findAllBooks(
    tenantId: string,
    actorUserId: string,
    filters?: { category?: string; available?: boolean; search?: string },
  ) {
    // Retired titles are hidden from the catalogue. `is_active` is the
    // withdrawal mechanism the delete guard points operators at (a circulated
    // book cannot be hard-deleted without destroying its paid/waived fine and
    // loan history) — but nothing used to READ the column, so "retiring" a lost
    // or damaged title changed nothing: it stayed listed, counted and
    // borrowable. The index idx_library_books_category is already
    // [tenant_id, category, is_active].
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian', 'teacher', 'student'],
    );
    const where: Prisma.library_booksWhereInput = {
      tenant_id: tenantId,
      is_active: true,
      ...libraryBookOrganizationWhere(scope),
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

    // INV-TRUTH-004: the portal reduces this array into tenant-wide stock
    // totals, so a `take` would report page one's sums as the library's.
    return readAllLibraryBooks(this.prisma, where);
  }

  async findBookById(id: string, tenantId: string, actorUserId: string) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian', 'teacher', 'student'],
    );
    const book = await this.prisma.library_books.findFirst({
      where: {
        id,
        tenant_id: tenantId,
        ...libraryBookOrganizationWhere(scope),
      },
    });
    if (!book) throw new NotFoundException('Book not found');
    return book;
  }

  async updateBook(
    id: string,
    tenantId: string,
    actorUserId: string,
    data: Prisma.library_booksUncheckedUpdateInput,
  ) {
    if ('tenant_id' in data || 'organization_id' in data || 'id' in data) {
      throw new BadRequestException('Book ownership cannot be changed');
    }
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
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
        Array<{
          total_copies: number | null;
          available_copies: number | null;
          organization_id: string;
        }>
      >(Prisma.sql`
        SELECT total_copies, available_copies, organization_id
        FROM public.library_books
        WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
        FOR UPDATE
      `);
      if (!locked.length) throw new NotFoundException('Book not found');
      const row = locked[0];
      assertLibraryBookOrganization(scope, row.organization_id);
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

  async deleteBook(id: string, tenantId: string, actorUserId: string) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return deleteUnusedLibraryBook(this.prisma, id, tenantId, scope);
  }

  async getLibraryStats(tenantId: string, actorUserId: string) {
    const scope = await resolveLibraryActorScope(
      this.prisma,
      tenantId,
      actorUserId,
      ['admin', 'librarian', 'principal'],
    );
    return readLibraryStats(this.prisma, tenantId, scope);
  }
}
