import {
  Controller,
  Get,
  Query,
  UseGuards,
  UseInterceptors,
  Req,
  Logger,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiOkResponse,
  ApiBadRequestResponse,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import {
  LmsCapabilityGuard,
  RequireLmsCapability,
} from './lms-capability.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { LmsMaterialsQueryService } from './lms-materials-query.service';
import {
  LmsMaterialsDetailedPageDto,
  LmsMaterialsDetailedQueryDto,
} from './dto/lms-materials-detailed.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { requireActorId } from '../common/require-actor-id';
import { LmsVideoContractInterceptor } from './lms-video-contract.guard';

@ApiTags('LMS')
@ApiBearerAuth('supabase-jwt')
@Controller('lms')
@UseGuards(SupabaseGuard, RolesGuard, LmsCapabilityGuard)
@RequireLmsCapability('materials')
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
   * filters the result for either view. Keyset page envelope
   * `{ data, meta:{total,limit,hasMore,nextCursor} }`, max 100 per page.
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
  @ApiOkResponse({ type: LmsMaterialsDetailedPageDto })
  @ApiBadRequestResponse({
    description:
      'LMS.VIDEO.CONTRACT_SECRET_REJECTED: a row carried a meeting secret or raw recording/storage URL (FR-005)',
  })
  @UseInterceptors(new LmsVideoContractInterceptor('course_material'))
  async getMaterialsDetailed(
    @Req() req: AuthenticatedRequest,
    @Query() query: LmsMaterialsDetailedQueryDto = {},
  ): Promise<LmsMaterialsDetailedPageDto> {
    const tenantId = requireTenantId(req.tenantId);

    try {
      return await this.materialsQuery.listDetailed({
        tenantId,
        userId: requireActorId(req.user?.sub),
        userRoles: req.userRoles ?? [],
        classId: query.classId,
        limit: query.limit ?? 100,
        after: query.after,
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
