import {
  Injectable,
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { assertDocumentAccess } from './documents-access';
import type { AppRole } from '../auth/app-roles';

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

    const doc = await this.prisma.documents.findFirst({
      where: { id, tenant_id: tenantId, deleted_at: null },
      select: { id: true, access_level: true, uploaded_by: true },
    });
    if (!doc) {
      throw new NotFoundException('Document not found');
    }
    // R68: the destructive path must honor the per-document confidentiality tier
    // — HOD (in @Delete's roles, barred from CONFIDENTIAL_READ_ROLES) must not be
    // able to soft-delete a confidential doc it cannot even read.
    assertDocumentAccess(doc, roles, userId);

    await this.prisma.documents.updateMany({
      where: { id, tenant_id: tenantId, deleted_at: null },
      data: { deleted_at: new Date(), updated_at: new Date() },
    });

    return { id, deleted: true };
  }
}
