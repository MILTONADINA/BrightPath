import {
  Controller,
  Delete,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Req,
  HttpCode,
  HttpStatus,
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
import { assertCourseMaterialOwner } from '../academic/course-material-ownership.helper';

/**
 * LmsMaterialsController — write/management operations on course materials.
 *
 * Split out of LmsController to keep each controller within the project's
 * 150-line ceiling. Tenant is always resolved from the JWT, never the body.
 */
@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsMaterialsController {
  constructor(private readonly prisma: PrismaService) {}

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
    await this.getOwnedMaterial(id, tenantId, req.user?.sub, req.userRoles);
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
    await this.getOwnedMaterial(id, tenantId, req.user?.sub, req.userRoles);
    await this.prisma.course_materials.update({
      where: { id },
      data: { file_url: null, updated_at: new Date() },
    });
    return { id, file_url: null };
  }
}
