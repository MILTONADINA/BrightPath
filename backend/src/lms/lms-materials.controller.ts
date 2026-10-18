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
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';

/**
 * LmsMaterialsController — write/management operations on course materials.
 *
 * Split out of LmsController to keep each controller within the project's
 * 150-line ceiling. Tenant is always resolved from the JWT, never the body.
 *
 * Both delete routes destroy the STORAGE OBJECT before dropping the row/pointer
 * — uploads sit in the PUBLIC `uploads` bucket, so removing only the row left
 * the bytes serving forever. See removeMaterialStorageObject for the rationale.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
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
   * Permanently removes a course material. Scoped to the caller's tenant.
   */
  @Delete('materials/:id')
  @HttpCode(HttpStatus.OK)
  @Roles(...LMS_MATERIAL_AUTHOR_ROLES)
  @ApiOperation({ summary: 'Delete a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course material deleted' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  async deleteMaterial(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = requireTenantId(req.user?.tenant_id);
    const material = await authorizeLmsMaterialTarget(this.prisma, {
      materialId: id,
      tenantId,
      userId: requireActorId(req.user?.sub),
      authorizedRoleRows: req.authorizedRoleRows ?? [],
      requireOwner: true,
    });
    // Bytes first: once the row is gone nothing points at the public object.
    await this.purgeObject(material.file_url, tenantId, id);
    const deleted = await this.prisma.course_materials.deleteMany({
      where: lmsMaterialIdentityWhere(material),
    });
    if (deleted.count !== 1) {
      throw new ConflictException('Course material scope changed');
    }
    return { id, deleted: true };
  }

  /**
   * DELETE /api/v1/lms/materials/:id/file
   * Detaches the stored file from a course material (clears file_url) while
   * keeping the material record itself. Scoped to the caller's tenant.
   */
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
    // Clearing file_url without purging is the same leak: pointer erased,
    // public object still serving.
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
