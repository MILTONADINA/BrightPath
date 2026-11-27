import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import {
  documentSchoolScopeWhere,
  documentVisibilityWhere,
} from './documents-access';
import { DOCUMENT_SELECT, toDocumentDto } from './documents.mapper';
import type { ListDocumentsQueryDto } from './dto/list-documents-query.dto';
import type { DocumentListResponseDto } from './dto/document-response.dto';

/**
 * Feature 79 FR-004 / US-79.1: a quarantined (or rejected/reserved) upload is
 * never listed or served. NULL-safe: legacy and type-admitted rows carry NULL.
 */
export const USABLE_DOCUMENT_LIFECYCLE: Prisma.documentsWhereInput = {
  OR: [{ lifecycle_state: null }, { lifecycle_state: 'scanned_usable' }],
};

/** Not soft-deleted and usable: the single-document read predicate. */
export const LIVE_USABLE_DOCUMENT: Prisma.documentsWhereInput = {
  deleted_at: null,
  ...USABLE_DOCUMENT_LIFECYCLE,
};

/** Tenant-, school- and access-scoped, bounded document collection read. */
export async function listVisibleDocuments(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  roles: readonly AppRole[] | undefined,
  query: ListDocumentsQueryDto,
  scope?: ActorOrganizationScope,
): Promise<DocumentListResponseDto> {
  const page = query.page ?? 1;
  const limit = Math.min(query.limit ?? 25, 100);
  const and: Prisma.documentsWhereInput[] = [USABLE_DOCUMENT_LIFECYCLE];
  const school = documentSchoolScopeWhere(scope, userId);
  if (Object.keys(school).length > 0) and.push(school);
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
