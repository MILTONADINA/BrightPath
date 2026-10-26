import { Controller, Get, Query, UseGuards, Req, Logger } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiBadRequestResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  LmsMaterialsQueryService,
  CourseMaterialWithDetails,
} from './lms-materials-query.service';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { toMaterialPage } from './material-page.helper';
import { MaterialDetailedQueryDto } from './dto/material-page-query.dto';
import { CourseMaterialDetailResponseDto } from './dto/course-material-response.dto';

@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard)
export class LmsController {
  private readonly logger = new Logger(LmsController.name);

  constructor(private readonly materialsQuery: LmsMaterialsQueryService) {}

  /**
   * GET /lms/materials/detailed
   * Returns course materials with detailed information.
   *
   * Staff (ADMIN/TEACHER/HOD/PRINCIPAL) see their authorized schools.
   * Students/parents only receive published material (visibility in
   * 'students_only'|'public', never 'private' drafts) and only for the
   * classes they are actually enrolled in. The optional `classId` query
   * filters the result for either view.
   */
  @Get('materials/detailed')
  @Roles(
    UserRole.ADMIN,
    UserRole.TEACHER,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.STUDENT,
  )
  @ApiOperation({ summary: 'Get course materials with details' })
  @ApiOkResponse({ type: [CourseMaterialDetailResponseDto] })
  @ApiBadRequestResponse({ description: 'Invalid paging or class filter' })
  async getMaterialsDetailed(
    @Req() req: AuthenticatedRequest,
    @Query() query: MaterialDetailedQueryDto,
  ): Promise<CourseMaterialWithDetails[]> {
    const tenantId = requireTenantId(req.tenantId);
    const paging = toMaterialPage(query);

    try {
      return await this.materialsQuery.listDetailed({
        tenantId,
        userId: requireActorId(req.user?.sub),
        userRoles: req.userRoles ?? [],
        classId: query.classId,
        paging,
      });
    } catch (error) {
      // Log, then RETHROW. This used to `return []`, which turned every query
      // failure into a 200 with an empty body — indistinguishable from "this
      // student genuinely has no materials". That made the portal's own error
      // UI unreachable (StudentMaterials.tsx renders <ErrorState … retry/> only
      // on a rejected query) AND skipped the shared client's >=500 toast, so an
      // outage looked like an empty shelf. The global HttpExceptionFilter maps
      // this to a real status. (A missing tenant is refused with 403 by
      // requireTenantId above, never an empty 200.)
      this.logger.error('Error fetching materials:', error);
      throw error;
    }
  }
}
