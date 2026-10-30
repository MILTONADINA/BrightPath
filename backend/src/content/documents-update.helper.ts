import { ConflictException, NotFoundException } from '@nestjs/common';
import type { PrismaService } from '../prisma/prisma.service';
import type { AppRole } from '../auth/app-roles';
import { assertDocumentAccess } from './documents-access';
import { assertDocumentSchoolScope } from './document-school-scope.helper';
import { DOCUMENT_WRITE_ROLES } from './documents-write.roles';
import type { UpdateDocumentDto } from './dto/update-document.dto';
import {
  DOCUMENT_SELECT,
  toDocumentDto,
  type DocumentDto,
} from './documents.mapper';

/** PATCH /documents/:id body: guarded, optimistic-locked metadata update. */
export function updateDocumentMetadata(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  id: string,
  dto: UpdateDocumentDto,
  roles?: readonly AppRole[],
): Promise<DocumentDto> {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.documents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: {
        id: true,
        access_level: true,
        uploaded_by: true,
        updated_at: true,
        related_entity_type: true,
        related_entity_id: true,
      },
    });
    if (!existing) throw new NotFoundException('Document not found');
    assertDocumentAccess(existing, roles, userId);
    await assertDocumentSchoolScope(
      tx,
      tenantId,
      userId,
      existing,
      DOCUMENT_WRITE_ROLES,
      'write',
    );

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
        access_level: existing.access_level,
        updated_at: existing.updated_at,
      },
      data,
    });
    if (changed.count !== 1) {
      throw new ConflictException('Document changed; retry the request');
    }

    const row = await tx.documents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: DOCUMENT_SELECT,
    });
    if (!row) throw new NotFoundException('Document not found');
    return toDocumentDto(row);
  });
}
