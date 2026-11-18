import { Controller, Get, Post, Patch, Body, Param, UseGuards, Req, Res, ParseUUIDPipe } from '@nestjs/common';
import type { Response } from 'express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { SaveDraftDto } from './dto/save-draft.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ASSIGNMENT_GRADER_ROLES } from './assignment-route-roles';
import { requestActorId, requestTenantId } from '../common/request-identity';
import { LMS_JOURNEY_OPERATION } from './journey/lms-assignment-journey.operations';
import { replayAware } from './journey/lms-assignment-journey-http.helper';
import { LmsJourneyAdmissionGuard, LmsJourneyOperationRoute } from './journey/lms-assignment-journey-admission.guard';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import {
  LmsAssignmentJourneyLegacyGradeDto,
  LmsAssignmentJourneyLegacyResultResponseDto as ResultOut,
  LmsAssignmentJourneyLegacyReturnDto,
} from './journey/legacy/lms-assignment-legacy.dto';

/**
 * Submission endpoints for assignment_submissions — shares the @Controller('assignments')
 * prefix with AssignmentsAdminController. Submit, grade and return are deprecated and denied
 * by LmsJourneyAdmissionGuard until a release profile admits them. Submit keeps the legacy
 * single-row path for legacy-anchored assignments only (feature 65 fence); the attempt
 * contract is POST /lms/assignments/:id/submit (DC-1). Grade and return delegate to the one
 * result service (FR-009). New effects answer 201, replays 200.
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentSubmissionsController {
  constructor(private readonly submissions: AssignmentSubmissionsService) {}

  @Post(':id/submit')
  @Roles(UserRole.STUDENT, UserRole.TEACHER, UserRole.ADMIN)
  @UseGuards(LmsJourneyAdmissionGuard)
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT)
  @ApiOperation({
    summary: 'Student submits work (legacy-anchored assignments only)',
    deprecated: true,
    description: 'Deprecated; use POST /lms/assignments/:id/submit. Denied unless the release profile admits it.',
  })
  @ApiResponse({ status: 201, description: 'Submission created or updated' })
  @ApiResponse({ status: 404, description: 'Not found or RELEASE.OPERATION.DISABLED' })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSubmissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.submissions.create(id, requestTenantId(req), dto, requestActorId(req));
  }

  @Patch(':id/draft')
  @Roles(UserRole.STUDENT, UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Student saves an in-progress draft submission' })
  @ApiResponse({ status: 200, description: 'Draft created or updated' })
  @ApiResponse({ status: 400, description: 'Assignment not open' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  saveDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveDraftDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.submissions.saveDraft(id, requestTenantId(req), dto, requestActorId(req));
  }

  @Get(':id/submissions')
  @Roles(...ASSIGNMENT_GRADER_ROLES)
  @ApiOperation({ summary: 'List submissions for an assignment (grading view)' })
  @ApiResponse({ status: 200, description: 'Submissions returned' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  listForAssignment(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const tenantId = requestTenantId(req);
    const roles = req.authorizedRoles ?? req.userRoles ?? [];
    return this.submissions.listForAssignment(id, tenantId, requestActorId(req), roles);
  }

  @Post('submissions/:id/grade')
  @Roles(...ASSIGNMENT_GRADER_ROLES)
  @UseGuards(LmsJourneyAdmissionGuard)
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.RECORD_RESULT)
  @ApiOperation({ summary: 'Grade a submission as a new superseding result version', deprecated: true })
  @ApiResponse({ status: 201, description: 'New result version', type: ResultOut })
  @ApiResponse({ status: 200, description: 'Replay of the same intent', type: ResultOut })
  @ApiResponse({ status: 409, description: 'STALE_BASE_RESULT, POLICY_REQUIRED or INTENT_REUSED' })
  @ApiResponse({ status: 422, description: 'SCORE_OUT_OF_RANGE' })
  async grade(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsAssignmentJourneyLegacyGradeDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tenantId = requestTenantId(req);
    return replayAware(res, await this.submissions.grade(id, tenantId, dto, requestActorId(req)));
  }

  @Patch('submissions/:id/return')
  @Roles(...ASSIGNMENT_GRADER_ROLES)
  @UseGuards(LmsJourneyAdmissionGuard)
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.RECORD_RESULT)
  @ApiOperation({ summary: 'Return a result as a new RETURNED version (review rule required)', deprecated: true })
  @ApiResponse({ status: 201, description: 'New result version', type: ResultOut })
  @ApiResponse({ status: 200, description: 'Replay of the same intent', type: ResultOut })
  @ApiResponse({ status: 409, description: 'STALE_BASE_RESULT, POLICY_REQUIRED or INTENT_REUSED' })
  async returnSubmission(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LmsAssignmentJourneyLegacyReturnDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    const tenantId = requestTenantId(req);
    const outcome = await this.submissions.returnToStudent(id, tenantId, dto, requestActorId(req));
    return replayAware(res, outcome);
  }

  @Get(':assignmentId/submissions/me')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get the calling student submission' })
  @ApiResponse({ status: 200, description: 'Submission or null' })
  getStudentSubmission(@Param('assignmentId', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    return this.submissions.getStudentSubmission(id, requestTenantId(req), requestActorId(req));
  }
}
