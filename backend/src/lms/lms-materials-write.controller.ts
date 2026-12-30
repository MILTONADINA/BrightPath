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
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  LmsMaterialDraftEditDto,
  LmsMaterialPublicationOutcomeDto,
} from './dto/lms-material-transition.dto';
import { LmsMaterialDraftService } from './lms-material-draft.service';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { MaterialDownloadQueryDto } from './dto/material-download-query.dto';
import { LMS_MATERIAL_AUTHOR_ROLES } from './lms-access-roles';
import { LmsFilesDisabled, lmsFilesDisabledError } from './lms-files-off.guard';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * LmsMaterialsWriteController — draft edit + (files-off) download operations on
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
  constructor(private readonly drafts: LmsMaterialDraftService) {}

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
  @ApiResponse({
    status: 200,
    type: LmsMaterialPublicationOutcomeDto,
    description: 'Draft updated',
  })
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
   * GET /api/v1/lms/materials/:id/download — disabled in release 1 (files off,
   * FR-008/FR-009/US-66.5). LmsFilesOffGuard answers 404
   * RELEASE.OPERATION.DISABLED before any material read or signing; the body
   * denies again so no signed URL can ever be minted from this route.
   */
  @Get('materials/:id/download')
  @LmsFilesDisabled()
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Material file download (disabled: files off)' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 404,
    description:
      'RELEASE.OPERATION.DISABLED: material files are off in release 1; no success body',
  })
  getDownloadUrl(
    @Param('id', ParseUUIDPipe) _id: string,
    @Req() _req: RoleScopedRequest,
    @Query() _query?: MaterialDownloadQueryDto,
  ): Promise<never> {
    return Promise.reject(lmsFilesDisabledError());
  }
}
