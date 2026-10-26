import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import {
  Controller,
  Get,
  Patch,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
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
import {
  CourseMaterialResponseDto,
  MaterialDownloadUrlResponseDto,
} from './dto/course-material-response.dto';
import { UpdateMaterialPublishDto } from './dto/update-material-publish.dto';
import {
  LMS_MATERIAL_AUTHOR_ROLES,
  LMS_MATERIAL_READ_ROLES,
} from './lms-access-roles';
import {
  authorizeLmsMaterialRead,
  authorizeLmsMaterialTarget,
  lmsMaterialIdentityWhere,
} from './lms-material-authorization.helper';
import {
  materialDownloadUrl,
  materialFileFields,
} from './material-evidence.helper';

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
  @ApiResponse({
    status: 200,
    description: 'Material publish status updated',
    type: CourseMaterialResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Caller identity incomplete' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  @ApiResponse({ status: 409, description: 'Course material scope changed' })
  async setPublishStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMaterialPublishDto,
    @Req() req: RoleScopedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId: id,
      tenantId,
      userId,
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
    const updated = await this.prisma.course_materials.findFirst({
      where: lmsMaterialIdentityWhere(material),
    });
    return updated && { ...updated, ...materialFileFields(updated) };
  }

  /**
   * GET /api/v1/lms/materials/:id/download
   * Mints a short-lived signed URL for a course material's stored file after
   * the caller's read authority over THIS material is proven (school staff,
   * or a learner it is published to). INV-STORAGE-006: the object is only
   * the usable canonical record bound to the material (or a record-less
   * legacy key); a client-supplied path is never signed.
   */
  @Get('materials/:id/download')
  @Roles(...LMS_MATERIAL_READ_ROLES)
  @ApiOperation({ summary: 'Get a signed download URL for a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Signed download URL returned',
    type: MaterialDownloadUrlResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Caller identity incomplete' })
  @ApiResponse({ status: 404, description: 'Course material file not found' })
  @ApiResponse({ status: 409, description: 'FILE.NOT_READY — retry shortly' })
  async getDownloadUrl(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<{ url: string }> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const userId = requireActorId(req.user?.sub);
    const material = await authorizeLmsMaterialRead(this.prisma, {
      materialId: id,
      tenantId,
      userId,
      userRoles: req.userRoles ?? [],
      authorizedRoleRows: req.authorizedRoleRows ?? [],
    });
    const sign = this.storage.getSignedDownloadUrl.bind(this.storage);
    return { url: await materialDownloadUrl(this.prisma, sign, material) };
  }
}
