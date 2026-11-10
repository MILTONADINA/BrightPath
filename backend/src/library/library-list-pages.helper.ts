import type { PrismaService } from '../prisma/prisma.service';
import {
  createdAtCursorArgs,
  decodeCreatedAtCursor,
  toCursorPage,
} from '../common/keyset-pagination.helper';
import {
  requiredOrganizationRecordScopeWhere,
  type ActorOrganizationScope,
} from '../common/organization-scope.helper';
import {
  LIBRARY_LIST_DEFAULT_LIMIT,
  LIBRARY_LIST_MAX_LIMIT,
  LibraryCopyListQueryDto,
  LibraryCursorListQueryDto,
} from './dto/library-cursor-list.dto';
import { withDerivedAvailability } from './library-title-availability.helper';

/**
 * FR-002 cursor pages for the titles, copies and licences lists. The page size
 * is clamped into 1..100 here as well as by the DTO, so no caller of these
 * helpers can request an unbounded result set. Each page reads one row more
 * than the limit to learn whether a next page exists, and declares the total.
 */
function libraryPageLimit(query: LibraryCursorListQueryDto): number {
  const requested = query.limit ?? LIBRARY_LIST_DEFAULT_LIMIT;
  return Math.min(Math.max(1, requested), LIBRARY_LIST_MAX_LIMIT);
}

function libraryPageCursor(query: LibraryCursorListQueryDto) {
  return createdAtCursorArgs(decodeCreatedAtCursor(query.cursor));
}

export async function listLibraryTitlesPage(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: LibraryCursorListQueryDto,
) {
  const limit = libraryPageLimit(query);
  const where = {
    tenant_id: tenantId,
    ...requiredOrganizationRecordScopeWhere(scope),
  };
  const [rows, total] = await Promise.all([
    prisma.library_titles.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...libraryPageCursor(query),
    }),
    prisma.library_titles.count({ where }),
  ]);
  const page = toCursorPage(rows, limit, total);
  // The catalogue shows availability derived from copies, never a counter.
  return {
    ...page,
    data: await withDerivedAvailability(prisma, tenantId, page.data),
  };
}

export async function listLibraryCopiesPage(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: LibraryCopyListQueryDto,
) {
  const limit = libraryPageLimit(query);
  const where = {
    tenant_id: tenantId,
    ...requiredOrganizationRecordScopeWhere(scope),
    ...(query.title_id ? { title_id: query.title_id } : {}),
  };
  const [rows, total] = await Promise.all([
    prisma.library_copies.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...libraryPageCursor(query),
    }),
    prisma.library_copies.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}

export async function listLibraryLicencesPage(
  prisma: PrismaService,
  tenantId: string,
  scope: ActorOrganizationScope,
  query: LibraryCursorListQueryDto,
) {
  const limit = libraryPageLimit(query);
  const where = {
    tenant_id: tenantId,
    ...requiredOrganizationRecordScopeWhere(scope),
  };
  const [rows, total] = await Promise.all([
    prisma.library_licences.findMany({
      where,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      take: limit + 1,
      ...libraryPageCursor(query),
    }),
    prisma.library_licences.count({ where }),
  ]);
  return toCursorPage(rows, limit, total);
}
