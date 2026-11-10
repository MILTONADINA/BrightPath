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
import { LmsMaterialDraftEditDto } from './dto/lms-material-transition.dto';
import { LmsMaterialDraftService } from './lms-material-draft.service';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { MaterialDownloadQueryDto } from './dto/material-download-query.dto';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import { authorizeLmsMaterialTarget } from './lms-material-authorization.helper';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * LmsMaterialsWriteController — draft edit + signed-download operations on
 * course materials. Split from LmsMaterialsController to keep each controller
 * within the 150-line ceiling. Tenant is always resolved from the JWT.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
export class LmsMaterialsWriteController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FilesStorageService,
    private readonly drafts: LmsMaterialDraftService,
  ) {}

  /**
   * PATCH /api/v1/lms/materials/:id — edit a DRAFT (FR-009). Publication is the
   * versioned review/publish/withdraw transition; a reviewed, published or withdrawn
   * version is immutable and answers 409.
   */
  @Patch('materials/:id')
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({
    summary: 'Edit a draft material (published versions are immutable)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Draft updated' })
  @ApiResponse({
    status: 409,
    description: 'LMS.MATERIAL.PUBLISHED_IMMUTABLE or version conflict',
  })
  editDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsMaterialDraftEditDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.drafts.editDraft(
      {
        tenantId: requireTenantId(req.user?.tenant_id),
        userId: requireActorId(req.user?.sub),
        roleRows: req.authorizedRoleRows ?? [],
      },
      id,
      dto,
    );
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
