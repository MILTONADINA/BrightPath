import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  LearnerIndicatorListDto,
  ViewLearnerPageDto,
  ViewLearnersQueryDto,
} from './dto/learner-indicator-view.dto';
import {
  LearnerIndicatorViewService,
  type ViewBasis,
} from './learner-indicator-view.service';

const TEACHER = 'analytics.participation.indicators.read';
const WELFARE = 'analytics.learner_indicators.welfare_read';

/** The grant door already refused a school outside the held ones. */
const callerOf = (req: RoleScopedRequest, organizationId: string) =>
  [
    {
      tenantId: requireTenantId(req.user?.tenant_id),
      organizationId,
    },
    requireActorId(req.user?.sub),
  ] as const;

/**
 * Feature 63 FR-023. No role is declared: a stored grant admits, and each
 * admission has its own address so that the basis is never guessed.
 */
@ApiTags('Analytics')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiNotFoundResponse({ description: 'School or learner not found' })
@Controller('analytics/schools/:schoolId')
@UseGuards(SupabaseGuard, RolesGuard)
export class LearnerIndicatorViewController {
  constructor(private readonly view: LearnerIndicatorViewService) {}

  @Get('taught-learners')
  @AdmitsSchoolGrant(TEACHER)
  @ApiOperation({ summary: 'Learners the caller teaches now' })
  @ProjectedResponse(ViewLearnerPageDto)
  taught(
    @Req() req: RoleScopedRequest,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Query() query: ViewLearnersQueryDto,
  ) {
    return this.list(req, schoolId, 'TEACHES_LEARNER', query);
  }

  @Get('taught-learners/:studentId/indicators')
  @AdmitsSchoolGrant(TEACHER)
  @ApiOperation({ summary: 'Indicator values of a taught learner (audited)' })
  @ApiConflictResponse({ description: 'Collection withdrawn' })
  @ProjectedResponse(LearnerIndicatorListDto)
  taughtIndicators(
    @Req() req: RoleScopedRequest,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.open(req, schoolId, 'TEACHES_LEARNER', studentId);
  }

  @Get('welfare-learners')
  @AdmitsSchoolGrant(WELFARE)
  @ApiOperation({ summary: 'Learners of the school, for the welfare holder' })
  @ProjectedResponse(ViewLearnerPageDto)
  welfare(
    @Req() req: RoleScopedRequest,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Query() query: ViewLearnersQueryDto,
  ) {
    return this.list(req, schoolId, 'WELFARE_GRANT', query);
  }

  @Get('welfare-learners/:studentId/indicators')
  @AdmitsSchoolGrant(WELFARE)
  @ApiOperation({ summary: 'Indicator values for welfare (audited)' })
  @ApiConflictResponse({ description: 'Collection withdrawn' })
  @ProjectedResponse(LearnerIndicatorListDto)
  welfareIndicators(
    @Req() req: RoleScopedRequest,
    @Param('schoolId', ParseUUIDPipe) schoolId: string,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.open(req, schoolId, 'WELFARE_GRANT', studentId);
  }

  private list(
    req: RoleScopedRequest,
    schoolId: string,
    basis: ViewBasis,
    query: ViewLearnersQueryDto,
  ) {
    return this.view.learners(...callerOf(req, schoolId), basis, query.cursor);
  }

  private open(
    req: RoleScopedRequest,
    schoolId: string,
    basis: ViewBasis,
    studentId: string,
  ) {
    return this.view.indicators(...callerOf(req, schoolId), basis, studentId);
  }
}
