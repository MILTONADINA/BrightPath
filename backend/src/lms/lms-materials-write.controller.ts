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
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { FilesStorageService } from '../files/files-storage.service';
import { assertSafeTenantPath } from '../files/path-safety.helper';
import { UpdateMaterialPublishDto } from './dto/update-material-publish.dto';
import { assertCourseMaterialOwner } from '../academic/course-material-ownership.helper';

/**
 * LmsMaterialsWriteController — publish-toggle + signed-download operations on
 * course materials. Split from LmsMaterialsController to keep each controller
 * within the 150-line ceiling. Tenant is always resolved from the JWT.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsMaterialsWriteController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: FilesStorageService,
  ) {}

  /** Resolve a course material owned by the caller's tenant or throw 404. */
  private async getOwnedMaterial(
    materialId: string,
    tenantId: string,
    userId?: string,
    roles?: string[],
  ) {
    const material = await this.prisma.course_materials.findFirst({
      where: { id: materialId, tenant_id: tenantId },
    });
    if (!material) {
      throw new NotFoundException('Course material not found');
    }
    // Ownership is enforced only for MUTATIONS (publish toggle) — callers that
    // read (download) pass no userId, so the check is skipped there.
    assertCourseMaterialOwner(material.uploaded_by, userId, roles);
    return material;
  }

  /**
   * PATCH /api/v1/lms/materials/:id
   * Toggle a course material's published state. course_materials has no
   * dedicated is_published flag, so the boolean maps onto `visibility`
   * (published → 'students_only', unpublished → 'draft'). Tenant-scoped.
   */
  @Patch('materials/:id')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Publish or unpublish a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Material publish status updated' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  async setPublishStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateMaterialPublishDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user?.tenant_id ?? '';
    await this.getOwnedMaterial(id, tenantId, req.user?.sub, req.userRoles);
    return this.prisma.course_materials.update({
      where: { id },
      data: {
        visibility: dto.isPublished ? 'students_only' : 'draft',
        updated_at: new Date(),
      },
    });
  }

  /**
   * GET /api/v1/lms/materials/:id/download
   * Mints a short-lived signed URL for a course material's stored file. The
   * material is verified in-tenant first; the storage object key is taken from
   * the material's own file_url (server-trusted) or the optional filePath
   * query param, then hard-checked to belong to the caller's tenant before
   * signing — never trusting an arbitrary client path.
   */
  @Get('materials/:id/download')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get a signed download URL for a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Signed download URL returned' })
  @ApiResponse({ status: 404, description: 'Course material file not found' })
  async getDownloadUrl(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
    @Query('filePath') filePath?: string,
  ): Promise<{ url: string }> {
    const tenantId = req.user?.tenant_id ?? '';
    const material = await this.getOwnedMaterial(id, tenantId);
    const path = material.file_url || filePath;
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
