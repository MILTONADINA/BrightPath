import {
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
  Logger,
  ConflictException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseService } from '../supabase/supabase.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { removeMaterialStorageObject } from './lms-material-object-delete.helper';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import {
  authorizeLmsMaterialTarget,
  lmsMaterialIdentityWhere,
} from './lms-material-authorization.helper';
import {
  assertMaterialNeverPublished,
  discardDraftMaterial,
} from './lms-material-discard.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * LmsMaterialsController — delete/detach operations on course materials. Tenant is
 * always the JWT's. Storage bytes are destroyed BEFORE the row/pointer: uploads
 * sit in a PUBLIC bucket (see removeMaterialStorageObject).
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
export class LmsMaterialsController {
  private readonly logger = new Logger(LmsMaterialsController.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly supabase: SupabaseService,
  ) {}

  /** Purge the stored bytes; throws (row kept) if they could not be removed. */
  private purgeObject(
    fileUrl: string | null | undefined,
    tenantId: string,
    materialId: string,
  ): Promise<void> {
    return removeMaterialStorageObject({
      client: this.supabase.getClient(),
      logger: this.logger,
      fileUrl,
      tenantId,
      materialId,
    });
  }

  /**
   * DELETE /api/v1/lms/materials/:id
   * Discards a never-published draft. History of a published material is retained.
   */
  @Delete('materials/:id')
  @HttpCode(HttpStatus.OK)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({
    summary:
      'Discard a never-published draft material (a published one answers 409; withdraw it instead)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course material deleted' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  async deleteMaterial(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId: id,
      tenantId,
      userId,
      authorizedRoleRows: req.authorizedRoleRows ?? [],
      requireOwner: true,
    });
    // FR-009: ever-published history is retained (409); bytes go before the row.
    await assertMaterialNeverPublished(this.prisma, material);
    await this.purgeObject(material.file_url, tenantId, id);
    await discardDraftMaterial(this.prisma, material, userId);
    return { id, deleted: true };
  }

  /** DELETE /lms/materials/:id/file — purge the object, then clear file_url. */
  @Delete('materials/:id/file')
  @HttpCode(HttpStatus.OK)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Remove the file attached to a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Material file removed' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  async deleteMaterialFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<{ id: string; file_url: null }> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId: id,
      tenantId,
      userId: requireActorId(req.user?.sub),
      authorizedRoleRows: req.authorizedRoleRows ?? [],
      requireOwner: true,
    });
    await this.purgeObject(material.file_url, tenantId, id);
    const changed = await this.prisma.course_materials.updateMany({
      where: {
        ...lmsMaterialIdentityWhere(material),
        file_url: material.file_url,
      },
      data: { file_url: null, updated_at: new Date() },
    });
    if (changed.count !== 1) {
      throw new ConflictException('Course material scope changed');
    }
    return { id, file_url: null };
  }
}
