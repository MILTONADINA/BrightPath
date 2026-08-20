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
import { SupabaseService } from '../supabase/supabase.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { assertCourseMaterialOwner } from '../academic/course-material-ownership.helper';
import { removeMaterialStorageObject } from './lms-material-object-delete.helper';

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
   * Resolve a course material owned by the caller's tenant or throw 404.
   */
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
    // Object-level authz: a plain teacher may only mutate their own upload
    // (shared with the academic course-materials route — same table).
    assertCourseMaterialOwner(material.uploaded_by, userId, roles);
    return material;
  }

  /**
   * DELETE /api/v1/lms/materials/:id
   * Permanently removes a course material. Scoped to the caller's tenant.
   */
  @Delete('materials/:id')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Delete a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Course material deleted' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  async deleteMaterial(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; deleted: true }> {
    const tenantId = req.user?.tenant_id ?? '';
    const material = await this.getOwnedMaterial(
      id,
      tenantId,
      req.user?.sub,
      req.userRoles,
    );
    // Bytes first: once the row is gone nothing points at the public object.
    await this.purgeObject(material.file_url, tenantId, id);
    await this.prisma.course_materials.deleteMany({
      where: { id, tenant_id: tenantId },
    });
    return { id, deleted: true };
  }

  /**
   * DELETE /api/v1/lms/materials/:id/file
   * Detaches the stored file from a course material (clears file_url) while
   * keeping the material record itself. Scoped to the caller's tenant.
   */
  @Delete('materials/:id/file')
  @HttpCode(HttpStatus.OK)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Remove the file attached to a course material' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Material file removed' })
  @ApiResponse({ status: 404, description: 'Course material not found' })
  async deleteMaterialFile(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ): Promise<{ id: string; file_url: null }> {
    const tenantId = req.user?.tenant_id ?? '';
    // Clearing file_url without purging is the same leak: pointer erased,
    // public object still serving.
    const material = await this.getOwnedMaterial(
      id,
      tenantId,
      req.user?.sub,
      req.userRoles,
    );
    await this.purgeObject(material.file_url, tenantId, id);
    await this.prisma.course_materials.update({
      where: { id },
      data: { file_url: null, updated_at: new Date() },
    });
    return { id, file_url: null };
  }
}
