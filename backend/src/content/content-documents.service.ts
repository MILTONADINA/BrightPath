import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertDocumentAccess,
  documentSchoolScopeWhere,
} from './documents-access';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import type { AppRole } from '../auth/app-roles';
import { recordDocumentAccess } from './document-access-log.helper';
import { atTimestampVersion } from '../common/timestamp-version';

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
   * Soft-delete a tenant-scoped document. Already-deleted, cross-tenant and
   * out-of-school (INV-TENANCY-013, documentSchoolScopeWhere) rows are treated
   * as not-found so no information leaks across tenants or schools.
   */
  async remove(
    id: string,
    userId: string,
    roles?: readonly AppRole[],
    scope?: ActorOrganizationScope,
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = await this.resolveTenantId(userId);
    const school = documentSchoolScopeWhere(scope, userId);

    return this.prisma.$transaction(async (tx) => {
      const doc = await tx.documents.findFirst({
        where: { id, tenant_id: tenantId, deleted_at: null, ...school },
        select: {
          id: true,
          access_level: true,
          uploaded_by: true,
          updated_at: true,
        },
      });
      if (!doc) throw new NotFoundException('Document not found');
      assertDocumentAccess(doc, roles, userId);

      const changed = await tx.documents.updateMany({
        where: {
          id,
          tenant_id: tenantId,
          deleted_at: null,
          ...school,
          access_level: doc.access_level,
          updated_at: atTimestampVersion(doc.updated_at),
        },
        data: { deleted_at: new Date(), updated_at: new Date() },
      });
      if (changed.count !== 1) {
        throw new NotFoundException('Document changed; retry the request');
      }
      await recordDocumentAccess(tx, tenantId, id, userId, 'deleted');
      return { id, deleted: true };
    });
  }
}
