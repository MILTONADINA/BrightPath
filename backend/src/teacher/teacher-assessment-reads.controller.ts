import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { teacherCallerFromRequest } from './teacher-caller';
import { TeacherService } from './teacher.service';
import { requireTenantId } from '../common/require-tenant-id';
import { ApiAssessmentUnavailable } from '../assessments/assessment-delete-responses.decorator';

@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiAssessmentUnavailable()
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherAssessmentReadsController {
  constructor(private readonly teacherService: TeacherService) {}

  @Get('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher assessments' })
  @ApiResponse({ status: 200, description: 'Teacher assessments' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getAssessments(@Request() req: RoleScopedRequest) {
    return this.teacherService.getTeacherAssessments(
      req.user.sub,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
  }

  @Get('assessments/:assessmentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get assessment details by ID' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assessment details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  getAssessmentDetail(
    @Request() req: RoleScopedRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
  ) {
    return this.teacherService.getAssessmentDetail(
      assessmentId,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
  }

  @Get('term-assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List assessments for the current term' })
  @ApiResponse({ status: 200, description: 'List of term assessments' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getTermAssessments(@Request() req: RoleScopedRequest) {
    return this.teacherService.getTermAssessments(
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
    );
  }
}
