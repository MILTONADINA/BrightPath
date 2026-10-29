import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import { documentVisibilityWhere } from './documents-access';
import { resolveDocumentListScope } from './documents-list-scope.helper';
import { scopedDocumentPage } from './documents-list-scoped-query.helper';
import { DOCUMENT_SELECT, toDocumentDto } from './documents.mapper';
import type { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import type { DocumentListResponseDto } from './dto/document-response.dto';

/** Tenant-, school- (ADR-006) and access-scoped, bounded document collection read. */
export async function listVisibleDocuments(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly AppRole[] | undefined,
  query: ListDocumentsQueryDto,
): Promise<DocumentListResponseDto> {
  const page = query.page ?? 1;
  const limit = Math.min(query.limit ?? 25, 100);
  const scope = await resolveDocumentListScope(prisma, tenantId, userId);
  if (!scope.tenantWide) {
    const found = await scopedDocumentPage(prisma, {
      tenantId,
      userId,
      roles,
      query,
      scope,
      page,
      limit,
    });
    const rows = await prisma.documents.findMany({
      where: { tenant_id: tenantId, id: { in: found.ids } },
      select: DOCUMENT_SELECT,
    });
    // `IN` does not preserve the page order; restore it from the SQL page.
    const byId = new Map(rows.map((r) => [r.id, r]));
    const ordered = found.ids.flatMap((id) => byId.get(id) ?? []);
    return {
      items: ordered.map(toDocumentDto),
      pageInfo: {
        page,
        limit,
        total: found.total,
        hasMore: page * limit < found.total,
      },
    };
  }
  const and: Prisma.documentsWhereInput[] = [];
  const visibility = documentVisibilityWhere(roles, userId);
  if (Object.keys(visibility).length > 0) and.push(visibility);
  if (query.search) {
    and.push({
      OR: [
        { title: { contains: query.search, mode: 'insensitive' } },
        { file_name: { contains: query.search, mode: 'insensitive' } },
        { description: { contains: query.search, mode: 'insensitive' } },
      ],
    });
  }

  const where: Prisma.documentsWhereInput = {
    tenant_id: tenantId,
    deleted_at: null,
    is_archived: false,
    ...(query.documentType ? { category: query.documentType } : {}),
    ...(query.relatedEntityType
      ? { related_entity_type: query.relatedEntityType }
      : {}),
    ...(query.relatedEntityId
      ? { related_entity_id: query.relatedEntityId }
      : {}),
    ...(and.length > 0 ? { AND: and } : {}),
  };

  const [rows, total] = await Promise.all([
    prisma.documents.findMany({
      where,
      select: DOCUMENT_SELECT,
      orderBy: [{ created_at: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.documents.count({ where }),
  ]);

  return {
    items: rows.map(toDocumentDto),
    pageInfo: { page, limit, total, hasMore: page * limit < total },
  };
}
