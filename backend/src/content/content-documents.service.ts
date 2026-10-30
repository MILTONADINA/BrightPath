import {
  Injectable,
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertDocumentAccess } from './documents-access';
import { assertDocumentSchoolScope } from './document-school-scope.helper';
import { DOCUMENT_DELETE_ROLES } from './documents-write.roles';
import type { AppRole } from '../auth/app-roles';
import { recordDocumentAccess } from './document-access-log.helper';
import { retireBoundEvidence } from '../files/file-binding.helper';
import { uploadsObjectKey } from '../files/file-evidence-links.helper';
import { documentBinding } from './document-download.helper';

/**
 * ContentDocumentsService — backs the document-management endpoints.
 *
 * Tenant is ALWAYS resolved from the caller's JWT (via profiles), never from
 * the request body. The `documents` table carries a `deleted_at` column, so
 * removal is a soft delete.
 */
@Injectable()
export class ContentDocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  /** Resolve the caller's tenant from their user id (req.user.sub). */
  private async resolveTenantId(userId: string): Promise<string> {
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    if (!profile?.tenant_id) {
      throw new BadRequestException(
        'User not found or not associated with a tenant',
      );
    }
    return profile.tenant_id;
  }

  /**
   * Soft-delete a tenant-scoped document. Already-deleted or cross-tenant
   * rows are treated as not-found so no information leaks across tenants.
   */
  async remove(
    id: string,
    userId: string,
    roles?: readonly AppRole[],
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = await this.resolveTenantId(userId);

    return this.prisma.$transaction(async (tx) => {
      const doc = await tx.documents.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null },
        select: {
          id: true,
          access_level: true,
          uploaded_by: true,
          updated_at: true,
          file_url: true,
          related_entity_type: true,
          related_entity_id: true,
        },
      });
      if (!doc) throw new NotFoundException('Document not found');
      assertDocumentAccess(doc, roles, userId);
      await assertDocumentSchoolScope(
        tx,
        tenantId,
        userId,
        doc,
        DOCUMENT_DELETE_ROLES,
        'write',
      );

      const changed = await tx.documents.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          deleted_at: null,
          access_level: doc.access_level,
          updated_at: doc.updated_at,
        },
        data: { deleted_at: new Date(), updated_at: new Date() },
      });
      if (changed.count !== 1) {
        throw new ConflictException('Document changed; retry the request');
      }
      // INV-STORAGE-006: retire the bound canonical record with the row, so
      // no new capability can be minted and the reaper owns the bytes. A
      // pre-lifecycle object keeps its existing (unpurged) soft-delete path.
      await retireBoundEvidence(tx, {
        tenantId,
        key: uploadsObjectKey(doc.file_url),
        binding: documentBinding(id),
      });
      await recordDocumentAccess(tx, tenantId, id, userId, 'deleted');
      return { id, deleted: true };
    });
  }
}
