import { Controller, Get, UseGuards, Req, Logger } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';

interface CourseMaterialWithDetails {
  id: string;
  title: string;
  type: string;
  file_url: string | null;
  description: string | null;
  course_id: string | null;
  unit_id: string | null;
  visibility: string;
  order: number;
  created_at: Date;
  updated_at: Date;
  course?: {
    id: string;
    name: string;
    code: string;
  };
  unit?: {
    id: string;
    name: string;
  };
}

@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsController {
  private readonly logger = new Logger(LmsController.name);

  constructor(private readonly prisma: PrismaService) {}

  /**
   * GET /lms/materials/detailed
   * Returns course materials with detailed information including course and unit
   * For now returns empty array - to be implemented with actual data
   */
  @ApiOperation({ summary: 'List learning materials with details' })
  @ApiResponse({ status: 200, description: 'List learning materials with details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @Get('materials/detailed')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.HOD, UserRole.PRINCIPAL, UserRole.STUDENT)
  @ApiOperation({ summary: 'Get course materials with details' })
  async getMaterialsDetailed(
    @Req() req: AuthenticatedRequest,
  ): Promise<CourseMaterialWithDetails[]> {
    const tenantId = req.tenantId;

    if (!tenantId) {
      return [];
    }

    try {
      const materials = await this.prisma.course_materials.findMany({
        where: {
          tenant_id: tenantId,
        },
        orderBy: {
          created_at: 'desc',
        },
        take: 100,
      });

      return materials.map((material) => ({
        id: material.id,
        title: material.title,
        type: material.material_type || 'document',
        file_url: material.file_url,
        description: material.description,
        course_id: material.course_id,
        unit_id: null,
        visibility: material.visibility || 'public',
        order: material.display_order || 0,
        created_at: material.created_at,
        updated_at: material.updated_at,
        course: undefined,
        unit: undefined,
      }));
    } catch (error) {
      this.logger.error('Error fetching materials:', error);
      return [];
    }
  }
}
