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
import { authorizeLmsMaterialTarget } from './lms-material-authorization.helper';
import { LmsFilesDisabled, lmsFilesDisabledError } from './lms-files-off.guard';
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

  /** DELETE /lms/materials/:id/file — disabled in release 1 (files off; FR-008/FR-009/US-66.5). */
  @Delete('materials/:id/file')
  @LmsFilesDisabled()
  @HttpCode(HttpStatus.OK)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Material file removal (disabled: files off)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED: material files are off in release 1; no success body',
  })
  deleteMaterialFile(
    @Param('id', ParseUUIDPipe) _id: string,
    @Req() _req: RoleScopedRequest,
  ): Promise<never> {
    return Promise.reject(lmsFilesDisabledError());
  }
}
