import {
  Controller,
  Get,
  Post,
  Delete,
  UseGuards,
  Param,
  ParseUUIDPipe,
  Body,
  Request,
  Query,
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
import {
  ApiAssessmentDeleteErrors,
  ApiAssessmentUnavailable,
  ApiGradeWriteErrors,
} from '../assessments/assessment-delete-responses.decorator';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { teacherCallerFromRequest } from './teacher-caller';
import { CreateTeacherAssessmentDto } from './dto/create-teacher-assessment.dto';
import { SaveGradesDto } from './dto/save-grades.dto';
import {
  AssessmentRosterQueryDto,
  AssessmentRosterResponseDto,
} from './dto/assessment-roster.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { gradeVerifierPrincipalId } from '../hod/hod-grade-verify-capability.helper';
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@ApiAssessmentUnavailable()
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherAssessmentsController {
  constructor(private readonly teacherService: TeacherService) {}
  @Post('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create an assessment' })
  @ApiResponse({ status: 201, description: 'Assessment created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async createAssessment(
    @Request() req: RoleScopedRequest,
    @Body() dto: CreateTeacherAssessmentDto,
  ) {
    const caller = teacherCallerFromRequest(req);
    const data = { ...dto, tenant_id: requireTenantId(req.tenantId) };
    return this.teacherService.createAssessment(data, caller);
  }
  @Delete('assessments/:assessmentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an assessment' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiAssessmentDeleteErrors()
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  async deleteAssessment(
    @Request() req: RoleScopedRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
  ) {
    const caller = teacherCallerFromRequest(req);
    return this.teacherService.deleteAssessment(
      assessmentId,
      requireTenantId(req.tenantId),
      caller,
    );
  }
  @Get('assessments/:assessmentId/roster')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get student roster for an assessment' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    description: 'Student roster with grade entries',
    type: AssessmentRosterResponseDto,
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  async getAssessmentRoster(
    @Request() req: RoleScopedRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Query() query: AssessmentRosterQueryDto = new AssessmentRosterQueryDto(),
  ) {
    return this.teacherService.getAssessmentRoster(
      assessmentId,
      requireTenantId(req.tenantId),
      teacherCallerFromRequest(req),
      query,
    );
  }
  @Post('assessments/:assessmentId/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Save grades for an assessment' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Grades saved' })
  @ApiGradeWriteErrors()
  async saveGrades(
    @Request() req: RoleScopedRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Body() dto: SaveGradesDto,
  ) {
    const tenantId = requireTenantId(req.tenantId);
    // The non-impersonated principal: an impersonator never borrows a grant.
    return this.teacherService.saveGrades(
      assessmentId,
      dto.grades,
      gradeVerifierPrincipalId(req),
      tenantId,
      teacherCallerFromRequest(req).roles,
    );
  }
}
