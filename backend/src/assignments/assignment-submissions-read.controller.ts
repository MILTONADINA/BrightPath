import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { AssignmentSubmissionsReadService } from './assignment-submissions-read.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { requireAssignmentUserId } from './assignment-request-principal';

const READ_ROLES = [
  UserRole.TEACHER,
  UserRole.HOD,
  UserRole.ADMIN,
  UserRole.SCHOOL_ADMIN,
  UserRole.PRINCIPAL,
  UserRole.STUDENT,
] as const;

/**
 * AssignmentSubmissionsReadController — single-submission and per-student
 * submission reads (`GET /assignments/submissions/:id`,
 * `GET /assignments/submissions/student/:studentId`). Shares the
 * @Controller('assignments') prefix; object-level ownership is enforced in the
 * service. Tenant is resolved from the JWT, never from the request.
 */
@ApiTags('Assignments')
@ApiBearerAuth('supabase-jwt')
@Controller('assignments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssignmentSubmissionsReadController {
  constructor(private readonly service: AssignmentSubmissionsReadService) {}

  @Get('submissions/student/:studentId')
  @Roles(...READ_ROLES)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiOperation({
    summary: "List a student's submissions across all assignments",
  })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Submissions returned' })
  listForStudent(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.getForStudent(
      requireAssignmentUserId(req),
      studentId,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Get('submissions/:id')
  @Roles(...READ_ROLES)
  @ApiResponse({ status: 400, description: 'Bad request - invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 403, description: 'Forbidden - insufficient role' })
  @ApiOperation({ summary: 'Fetch a single submission with details' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Submission returned' })
  @ApiResponse({ status: 404, description: 'Submission not found' })
  getOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.getOne(
      requireAssignmentUserId(req),
      id,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
