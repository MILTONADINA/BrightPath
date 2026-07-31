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
} from '@nestjs/swagger';
import { TeacherService } from './teacher.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { CreateTeacherAssessmentDto } from './dto/create-teacher-assessment.dto';
import { SaveGradesDto } from './dto/save-grades.dto';
import {
  AssessmentRosterQueryDto,
  AssessmentRosterResponseDto,
} from './dto/assessment-roster.dto';
@ApiTags('Teacher')
@ApiBearerAuth('supabase-jwt')
@Controller('teacher')
@UseGuards(SupabaseGuard, RolesGuard)
export class TeacherAssessmentsController {
  constructor(private readonly teacherService: TeacherService) {}
  @Get('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List teacher assessments' })
  @ApiResponse({ status: 200, description: 'Teacher assessments' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getAssessments(@Request() req: AuthenticatedRequest) {
    return this.teacherService.getTeacherAssessments(
      req.user.sub,
      req.tenantId ?? '',
    );
  }
  @Post('assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Create an assessment' })
  @ApiResponse({ status: 201, description: 'Assessment created' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async createAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateTeacherAssessmentDto,
  ) {
    const caller = { userId: req.user.sub, roles: req.userRoles };
    const data = { ...dto, tenant_id: req.tenantId ?? '' };
    return this.teacherService.createAssessment(data, caller);
  }
  @Delete('assessments/:assessmentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Delete an assessment' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assessment deleted' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  async deleteAssessment(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
  ) {
    const caller = { userId: req.user.sub, roles: req.userRoles };
    return this.teacherService.deleteAssessment(
      assessmentId,
      req.tenantId ?? '',
      caller,
    );
  }
  @Get('assessments/:assessmentId')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Get assessment details by ID' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Assessment details' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  async getAssessmentDetail(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
  ) {
    return this.teacherService.getAssessmentDetail(
      assessmentId,
      req.tenantId ?? '',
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
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Query() query: AssessmentRosterQueryDto = new AssessmentRosterQueryDto(),
  ) {
    return this.teacherService.getAssessmentRoster(
      assessmentId,
      req.tenantId ?? '',
      { userId: req.user.sub, roles: req.userRoles },
      query,
    );
  }
  @Post('assessments/:assessmentId/grades')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'Save grades for an assessment' })
  @ApiParam({ name: 'assessmentId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Grades saved' })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({ status: 404, description: 'Assessment not found' })
  async saveGrades(
    @Request() req: AuthenticatedRequest,
    @Param('assessmentId', ParseUUIDPipe) assessmentId: string,
    @Body() dto: SaveGradesDto,
  ) {
    return this.teacherService.saveGrades(
      assessmentId,
      dto.grades,
      req.user.sub,
      req.tenantId ?? '',
      req.userRoles,
    );
  }
  @Get('term-assessments')
  @Roles(UserRole.TEACHER, UserRole.ADMIN)
  @ApiOperation({ summary: 'List assessments for the current term' })
  @ApiResponse({ status: 200, description: 'List of term assessments' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  async getTermAssessments(@Request() req: AuthenticatedRequest) {
    return this.teacherService.getTermAssessments(req.tenantId ?? '');
  }
}
