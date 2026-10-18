import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  UseGuards,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { AssignmentSubmissionsService } from './assignment-submissions.service';
import { GradeSubmissionDto } from './dto/grade-submission.dto';
import { ReturnSubmissionDto } from './dto/return-submission.dto';
import { CreateSubmissionDto } from './dto/create-submission.dto';
import { SaveDraftDto } from './dto/save-draft.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ASSIGNMENT_GRADER_ROLES } from './assignment-route-roles';
import { requireTenantId } from '../common/require-tenant-id';
/**
 * Submission endpoints for assignment_submissions — shares the @Controller('assignments')
 * prefix with AssignmentsAdminController. Object-level ownership enforced in the service.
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
  @ApiOperation({ summary: 'Student submits work for an assignment' })
  @ApiResponse({ status: 201, description: 'Submission created or updated' })
  @ApiResponse({ status: 400, description: 'Assignment not open / past due' })
  @ApiResponse({ status: 403, description: 'Not enrolled in the class' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  submit(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateSubmissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.submissions.create(id, tenantId, dto, req.user?.sub);
  }
  @Patch(':id/draft')
  @Roles(UserRole.STUDENT, UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Student saves an in-progress draft submission' })
  @ApiResponse({ status: 200, description: 'Draft created or updated' })
  @ApiResponse({ status: 400, description: 'Assignment not open' })
  @ApiResponse({ status: 403, description: 'Not enrolled in the class' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  saveDraft(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: SaveDraftDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.submissions.saveDraft(id, tenantId, dto, req.user?.sub);
  }
  @Get(':id/submissions')
  @Roles(...ASSIGNMENT_GRADER_ROLES)
  @ApiOperation({
    summary: 'List submissions for an assignment (grading view)',
  })
  @ApiResponse({ status: 200, description: 'Submissions returned' })
  @ApiResponse({ status: 403, description: 'Forbidden - not your assignment' })
  @ApiResponse({ status: 404, description: 'Assignment not found' })
  listForAssignment(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.submissions.listForAssignment(
      id,
      tenantId,
      req.user?.sub,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Post('submissions/:id/grade')
  @Roles(...ASSIGNMENT_GRADER_ROLES)
  @ApiOperation({ summary: 'Grade an assignment submission' })
  @ApiResponse({ status: 201, description: 'Submission graded' })
  @ApiResponse({ status: 403, description: 'Forbidden - not your assignment' })
  @ApiResponse({ status: 404, description: 'Submission not found' })
  grade(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GradeSubmissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.submissions.grade(
      id,
      tenantId,
      dto,
      req.user?.sub,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Patch('submissions/:id/return')
  @Roles(...ASSIGNMENT_GRADER_ROLES)
  @ApiOperation({ summary: 'Return a graded submission to the student' })
  @ApiResponse({ status: 200, description: 'Submission returned' })
  @ApiResponse({ status: 403, description: 'Forbidden - not your assignment' })
  @ApiResponse({ status: 404, description: 'Submission not found' })
  returnSubmission(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReturnSubmissionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user?.tenant_id);
    return this.submissions.returnToStudent(
      id,
      tenantId,
      dto,
      req.user?.sub,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Get(':assignmentId/submissions/me')
  @Roles(UserRole.STUDENT)
  @ApiOperation({ summary: 'Get the calling student submission' })
  @ApiResponse({ status: 200, description: 'Submission or null' })
  getStudentSubmission(
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.submissions.getStudentSubmission(
      assignmentId,
      requireTenantId(req.user?.tenant_id),
      req.user?.sub,
    );
  }
}
