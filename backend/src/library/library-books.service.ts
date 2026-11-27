import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { assertOrganizationInTenant } from '../common/organization-tenant-guard';
import { applyBookUpdate } from './library.helpers';
import { deleteUnusedLibraryBook } from './library-book-delete.helper';
import { readAllLibraryBooks } from './library-complete-reads.helper';
import {
  assertLibraryBookOrganization,
  libraryBookOrganizationWhere,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { readLibraryStats } from './library-stats.helper';
import { withBookDerivedAvailability } from './library-title-availability.helper';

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
    // FR-008: a title record carries no stock. Copy counters are never written;
    // availability is derived from registered copies (POST /library/copies).
    const { total_copies, available_copies, ...fields } = data;
    void total_copies;
    void available_copies;
    return this.prisma.library_books.create({ data: fields });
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
    if (filters?.search) {
      where.OR = [
        { title: { contains: filters.search, mode: 'insensitive' } },
        { author: { contains: filters.search, mode: 'insensitive' } },
        { isbn: { contains: filters.search, mode: 'insensitive' } },
      ];
    }

    // INV-TRUTH-004: the portal reduces this array into tenant-wide stock
    // totals, so a `take` would report page one's sums as the library's.
    // FR-008: availability (and the `available` filter) is derived from copies,
    // open loans and reservations, never from the available_copies counter.
    const books = await withBookDerivedAvailability(
      this.prisma,
      tenantId,
      await readAllLibraryBooks(this.prisma, where),
    );
    if (filters?.available === undefined) return books;
    return books.filter(
      (b) => (b.copies_available > 0) === filters.available,
    );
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
    const [derived] = await withBookDerivedAvailability(this.prisma, tenantId, [
      book,
    ]);
    return derived;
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
    // FR-011 / BP-LIBRARY-CATALOGUE-001 / FR-008: a title edit is bibliographic
    // only. Copy counters are retired (availability is derived), so a title edit
    // never writes total_copies or available_copies; it creates no copy or
    // licence and leaves every loan and reservation on the same title id.
    if ('total_copies' in data || 'available_copies' in data) {
      throw new BadRequestException(
        'Copy counts are not edited through the title record',
      );
    }
    const patch: Prisma.library_booksUncheckedUpdateInput = {
      ...data,
      updated_at: new Date(),
    };
    // R64: lock the row (SELECT ... FOR UPDATE) so a retirement's reservation
    // cancellation serializes against concurrent borrow/return transactions.
    return this.prisma.$transaction(async (tx) => {
      const locked = await tx.$queryRaw<Array<{ organization_id: string }>>(
        Prisma.sql`
        SELECT organization_id
        FROM public.library_books
        WHERE id = ${id}::uuid AND tenant_id = ${tenantId}::uuid
        FOR UPDATE
      `,
      );
      if (!locked.length) throw new NotFoundException('Book not found');
      assertLibraryBookOrganization(scope, locked[0].organization_id);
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
