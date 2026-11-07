import {
  Controller,
  Get,
  Patch,
  Body,
  Query,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
  NotFoundException,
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
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { FilesStorageService } from '../files/files-storage.service';
import { assertSafeTenantPath } from '../files/path-safety.helper';
import { UpdateMaterialPublishDto } from './dto/update-material-publish.dto';
import { MaterialDownloadQueryDto } from './dto/material-download-query.dto';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import {
  authorizeLmsMaterialTarget,
  lmsMaterialIdentityWhere,
} from './lms-material-authorization.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * LmsMaterialsWriteController — publish-toggle + signed-download operations on
 * course materials. Split from LmsMaterialsController to keep each controller
 * within the 150-line ceiling. Tenant is always resolved from the JWT.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsMaterialsWriteController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FilesStorageService,
  ) {}

  /**
   * PATCH /api/v1/lms/materials/:id
   * Toggle a course material's published state. course_materials has no
   * dedicated is_published flag, so the boolean maps onto `visibility`
   * (published → 'students_only', unpublished → 'draft'). Tenant-scoped.
   */
  @Patch('materials/:id')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Publish or unpublish a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Material publish status updated' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  async setPublishStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMaterialPublishDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId: id,
      tenantId,
      userId: requireActorId(req.user?.sub),
      authorizedRoleRows: req.authorizedRoleRows ?? [],
      requireOwner: true,
    });
    const changed = await this.prisma.course_materials.updateMany({
      where: lmsMaterialIdentityWhere(material),
      data: {
        visibility: dto.isPublished ? 'students_only' : 'draft',
        updated_at: new Date(),
      },
    });
    if (changed.count !== 1) {
      throw new ConflictException('Course material scope changed');
    }
    return this.prisma.course_materials.findFirst({
      where: lmsMaterialIdentityWhere(material),
    });
  }

  /**
   * GET /api/v1/lms/materials/:id/download
   * Mints a short-lived signed URL for a course material's stored file. The
   * material is verified in-tenant first and the object key is ONLY the
   * material's server-stored file_url, then hard-checked to belong to the
   * caller's tenant before signing. No client-supplied storage path is
   * accepted: the query DTO declares no fields, so any `filePath` is a 400.
   */
  @Get('materials/:id/download')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Get a signed download URL for a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Signed download URL returned' })
  @ApiResponse({ status: 404, description: 'Course material file not found' })
  async getDownloadUrl(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
    @Query() _query: MaterialDownloadQueryDto,
  ): Promise<{ url: string }> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId: id,
      tenantId,
      userId: requireActorId(req.user?.sub),
      authorizedRoleRows: req.authorizedRoleRows ?? [],
      requireOwner: false,
    });
    const path = material.file_url;
    if (!path) {
      throw new NotFoundException('Course material has no stored file');
    }
    assertSafeTenantPath(path, tenantId);
    const url = await this.storage.getSignedDownloadUrl(
      path,
      material.title,
      'document',
    );
    if (!url) {
      throw new NotFoundException('Course material file not found');
    }
    return { url };
  }
}
