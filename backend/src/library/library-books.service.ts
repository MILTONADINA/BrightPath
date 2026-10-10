import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import {
  assertOrganizationInTenant,
  resolveActorCapabilityOrganizationId,
} from '../common/organization-tenant-guard';
import {
  normalizeBookStockOnCreate,
  updateLibraryBookWithStock,
} from './library.helpers';
import { deleteUnusedLibraryBook } from './library-book-delete.helper';
import { readAllLibraryBooks } from './library-complete-reads.helper';
import {
  libraryBookOrganizationWhere,
  resolveLibraryActorScope,
} from './library-organization-scope.helper';
import { readLibraryStats } from './library-stats.helper';
import {
  changeLibraryLicence,
  createLibraryTitle,
  listLibraryTitles,
  registerLibraryCopy,
  registerLibraryLicence,
  retireLibraryCopy,
  reviseLibraryTitle,
  type LibraryActor,
} from './library.helper';
import type {
  ChangeLibraryLicenceDto,
  CreateLibraryTitleDto,
  ListLibraryTitlesQueryDto,
  RegisterLibraryCopyDto,
  RegisterLibraryLicenceDto,
  RetireLibraryCopyDto,
  ReviseLibraryTitleDto,
} from './dto/library.dto';

@Injectable()
export class LibraryBooksService {
  constructor(private prisma: PrismaService) {}

  async createBook(
    data: Omit<Prisma.library_booksUncheckedCreateInput, 'organization_id'> & {
      organization_id?: string;
    },
    actorUserId: string,
  ) {
    // Derive an unambiguous actor school when omitted; an explicit school is
    // validated against both the tenant and the actor's role scope.
    const organizationId =
      data.organization_id ??
      (await resolveActorCapabilityOrganizationId(
        this.prisma,
        data.tenant_id,
        actorUserId,
        ['admin', 'librarian'],
      ));
    await assertOrganizationInTenant(
      this.prisma,
      data.tenant_id,
      organizationId,
      actorUserId,
      ['admin', 'librarian'],
    );
    return this.prisma.library_books.create({
      data: normalizeBookStockOnCreate({
        ...data,
        organization_id: organizationId,
      }),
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
    return updateLibraryBookWithStock(this.prisma, id, tenantId, scope, data);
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

  // ========== BPA-LIBRARY catalogue: titles, copies, licences ==========
  listTitles(actor: LibraryActor, query: ListLibraryTitlesQueryDto) {
    return listLibraryTitles(this.prisma, actor, query);
  }
  createTitle(actor: LibraryActor, dto: CreateLibraryTitleDto) {
    return createLibraryTitle(this.prisma, actor, dto);
  }
  reviseTitle(actor: LibraryActor, id: string, dto: ReviseLibraryTitleDto) {
    return reviseLibraryTitle(this.prisma, actor, id, dto);
  }
  registerCopy(actor: LibraryActor, dto: RegisterLibraryCopyDto) {
    return registerLibraryCopy(this.prisma, actor, dto);
  }
  retireCopy(actor: LibraryActor, id: string, dto: RetireLibraryCopyDto) {
    return retireLibraryCopy(this.prisma, actor, id, dto);
  }
  registerLicence(actor: LibraryActor, dto: RegisterLibraryLicenceDto) {
    return registerLibraryLicence(this.prisma, actor, dto);
  }
  changeLicence(actor: LibraryActor, id: string, dto: ChangeLibraryLicenceDto) {
    return changeLibraryLicence(this.prisma, actor, id, dto);
  }
}
