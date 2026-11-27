import { NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { atTimestampVersion } from '../common/timestamp-version';
import {
  assertDocumentAccess,
  documentSchoolScopeWhere,
} from './documents-access';
import {
  DOCUMENT_SELECT,
  toDocumentDto,
  type DocumentDto,
} from './documents.mapper';
import type { UpdateDocumentDto } from './dto/update-document.dto';

export interface DocumentUpdateArgs {
  tenantId: string;
  userId: string;
  id: string;
  dto: UpdateDocumentDto;
  roles?: readonly AppRole[];
  scope?: ActorOrganizationScope;
}

/**
 * PATCH /documents/:id — update the persistable metadata fields. The pre-read
 * carries tenant + school (INV-TENANCY-013) + id, so a document outside the
 * caller's school answers 404 before any write; the compare-and-set keeps the
 * same predicate.
 */
export async function updateDocumentMetadata(
  prisma: PrismaService,
  args: DocumentUpdateArgs,
): Promise<DocumentDto> {
  const { tenantId, userId, id, dto, roles } = args;
  const school = documentSchoolScopeWhere(args.scope, userId);
  return prisma.$transaction(async (tx) => {
    const existing = await tx.documents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null, ...school },
      select: {
        id: true,
        access_level: true,
        uploaded_by: true,
        updated_at: true,
      },
    });
    if (!existing) throw new NotFoundException('Document not found');
    assertDocumentAccess(existing, roles, userId);

    const data: Record<string, unknown> = { updated_at: new Date() };
    if (dto.title !== undefined) data.title = dto.title;
    if (dto.description !== undefined) data.description = dto.description;
    if (dto.document_type !== undefined) data.category = dto.document_type;
    if (dto.access_level !== undefined) {
      data.access_level = dto.access_level;
    } else if (dto.is_public === true) {
      data.access_level = 'public';
    } else if (dto.is_public === false && existing.access_level === 'public') {
      // `is_public` is a lossy compatibility projection. False may demote an
      // actually-public row, but must preserve every existing restricted tier.
      data.access_level = 'staff';
    }

    const changed = await tx.documents.updateMany({
      where: {
        id,
        tenant_id: tenantId,
        deleted_at: null,
        ...school,
        access_level: existing.access_level,
        updated_at: atTimestampVersion(existing.updated_at),
      },
      data,
    });
    if (changed.count !== 1) {
      throw new NotFoundException('Document changed; retry the request');
    }

    const row = await tx.documents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null, ...school },
      select: DOCUMENT_SELECT,
    });
    if (!row) throw new NotFoundException('Document not found');
    return toDocumentDto(row);
  });
}
