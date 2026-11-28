import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
  Res,
  ParseUUIDPipe,
} from '@nestjs/common';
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
import { LMS_JOURNEY_OPERATION } from './journey/lms-assignment-journey.operations';
import {
  LmsJourneyAdmissionGuard,
  LmsJourneyOperationRoute,
} from './journey/lms-assignment-journey-admission.guard';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import * as legacy from './journey/legacy/lms-assignment-legacy.dto';
import * as doc from './assignment-submissions.controller.swagger';
import * as routes from './assignment-submissions.controller.routes';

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
@ApiUnauthorizedResponse(doc.CLASS_UNAUTHORIZED)
@ApiForbiddenResponse(doc.CLASS_FORBIDDEN)
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentSubmissionsController {
  constructor(private readonly submissions: AssignmentSubmissionsService) {}

  @Post(':id/submit')
  @Roles(UserRole.STUDENT, UserRole.TEACHER, UserRole.ADMIN)
  @UseGuards(LmsJourneyAdmissionGuard)
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.SUBMIT_ATTEMPT)
  @ApiOperation(doc.SUBMIT_OPERATION)
  @ApiResponse(doc.SUBMIT_201)
  @ApiResponse(doc.SUBMIT_404)
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSubmissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return routes.submit(this.submissions, id, dto, req);
  }

  @Patch(':id/draft')
  @Roles(UserRole.STUDENT, UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation(doc.SAVE_DRAFT_OPERATION)
  @ApiResponse(doc.SAVE_DRAFT_200)
  @ApiResponse(doc.SAVE_DRAFT_400)
  @ApiResponse(doc.ASSIGNMENT_404)
  saveDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveDraftDto,
    @Req() req: AuthenticatedRequest,
  ) {
    return routes.saveDraft(this.submissions, id, dto, req);
  }

  @Get(':id/submissions')
  @Roles(...ASSIGNMENT_GRADER_ROLES)
  @ApiOperation(doc.LIST_FOR_ASSIGNMENT_OPERATION)
  @ApiResponse(doc.LIST_FOR_ASSIGNMENT_200)
  @ApiResponse(doc.ASSIGNMENT_404)
  listForAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return routes.listForAssignment(this.submissions, id, req);
  }

  @Post('submissions/:id/grade')
  @Roles(...ASSIGNMENT_GRADER_ROLES)
  @UseGuards(LmsJourneyAdmissionGuard)
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.RECORD_RESULT)
  @ApiOperation(doc.GRADE_OPERATION)
  @ApiResponse(doc.RESULT_201)
  @ApiResponse(doc.RESULT_200)
  @ApiResponse(doc.RESULT_409)
  @ApiResponse(doc.GRADE_422)
  async grade(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: legacy.LmsAssignmentJourneyLegacyGradeDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return routes.grade(this.submissions, id, dto, req, res);
  }

  @Patch('submissions/:id/return')
  @Roles(...ASSIGNMENT_GRADER_ROLES)
  @UseGuards(LmsJourneyAdmissionGuard)
  @LmsJourneyOperationRoute(LMS_JOURNEY_OPERATION.RECORD_RESULT)
  @ApiOperation(doc.RETURN_SUBMISSION_OPERATION)
  @ApiResponse(doc.RESULT_201)
  @ApiResponse(doc.RESULT_200)
  @ApiResponse(doc.RESULT_409)
  async returnSubmission(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: legacy.LmsAssignmentJourneyLegacyReturnDto,
    @Req() req: AuthenticatedRequest,
    @Res({ passthrough: true }) res: Response,
  ) {
    return routes.returnSubmission(this.submissions, id, dto, req, res);
  }

  @Get(':assignmentId/submissions/me')
  @Roles(UserRole.STUDENT)
  @ApiOperation(doc.GET_STUDENT_SUBMISSION_OPERATION)
  @ApiResponse(doc.GET_STUDENT_SUBMISSION_200)
  getStudentSubmission(
    @Param('assignmentId', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return routes.getStudentSubmission(this.submissions, id, req);
  }
}
