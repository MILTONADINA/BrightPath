import {
  Controller,
  Get,
  Param,
  Query,
  UseGuards,
  Req,
  ParseUUIDPipe,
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
import { GradesService } from '../grades.service';
import { GradesAssessmentsListService } from '../grades-assessments-list.service';
import { ListAssessmentsQueryDto } from '../dto/list-assessments.dto';
import { CappedListQueryDto } from '../dto/capped-list-query.dto';
import * as Pages from '../dto/capped-list-response.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import {
  assessmentRouteCaller,
  GRADES_ASSESSMENT_READ_ROLES,
} from '../grades-assessment-route-caller.helper';
import { requireTenantId } from '../../common/require-tenant-id';

/**
 * Static + UUID-validated read routes under `/grades/assessments`. The static
 * `list` / `workflow` / `workflow-stats` routes MUST resolve before
 * AssessmentsController's `@Get(':id')` so they are not parsed as an assessment
 * id (a non-UUID `:id` reaching Prisma raises an invalid-UUID 500). The
 * `:id/grades` and `:id/scores` routes live here too so their UUID validation
 * sits next to the static routes that shadow the same prefix.
 */
@ApiTags('Grade Assessments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('grades/assessments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssessmentsListController {
  constructor(
    private readonly gradesService: GradesService,
    private readonly listService: GradesAssessmentsListService,
  ) {}

  @Get('list')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({ summary: 'List assessments for the portal grade-book grid' })
  @ApiResponse({ status: 200, description: 'Assessment list (with relations)' })
  list(
    @Query() query: ListAssessmentsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.listService.listForPortal(
      tenantId,
      query.search,
      query.class_id,
      query.page ?? 1,
      query.limit ?? 25,
      query.term_id,
      assessmentRouteCaller(req),
    );
  }

  @Get('workflow')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({ summary: 'Assessment workflow / approval list' })
  @ApiResponse({ status: 200, type: Pages.GradesWorkflowPageDto })
  workflow(@Query() q: CappedListQueryDto, @Req() req: AuthenticatedRequest) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const caller = assessmentRouteCaller(req);
    return this.listService.workflowList(tenantId, caller, q);
  }

  @Get('workflow-stats')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  @ApiOperation({ summary: 'Assessment workflow summary counts' })
  @ApiResponse({ status: 200, description: 'Workflow status totals' })
  workflowStats(@Req() req: AuthenticatedRequest) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.listService.workflowStats(tenantId, assessmentRouteCaller(req));
  }

  @Get(':id/grades')
  @Roles(...GRADES_ASSESSMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get grades for an assessment' })
  @ApiResponse({ status: 200, type: Pages.GradesAssessmentGradesPageDto })
  @ApiParam({ name: 'id', format: 'uuid' })
  getGrades(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: CappedListQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    const caller = assessmentRouteCaller(req);
    return this.gradesService.getAssessmentGrades(id, tenantId, caller, query);
  }

  @Get(':id/scores')
  @Roles(...GRADES_ASSESSMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get the bare score list for an assessment' })
  @ApiParam({ name: 'id', format: 'uuid' })
  getScores(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.getAssessmentScores(
      id,
      tenantId,
      assessmentRouteCaller(req),
    );
  }
}
