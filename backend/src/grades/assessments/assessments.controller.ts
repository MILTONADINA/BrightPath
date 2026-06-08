import {
  Controller,
  Get,
  Post,
  Body,
  Patch,
  Param,
  Delete,
  Query,
  UseGuards,
  Req,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { GradesService } from '../grades.service';
import { CreateAssessmentDto } from '../dto/create-assessment.dto';
import { UpdateAssessmentDto } from '../dto/update-assessment.dto';
import { UpdateAssessmentStatusDto } from '../dto/update-assessment-status.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';

@ApiTags('Grade Assessments')
@ApiBearerAuth('supabase-jwt')
@Controller('grades/assessments')
@UseGuards(SupabaseGuard, RolesGuard)
export class AssessmentsController {
  constructor(private readonly gradesService: GradesService) {}

  @Post()
  @ApiOperation({ summary: 'Create an assessment' })
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  create(
    @Body() createDto: CreateAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = req.user.sub;
    return this.gradesService.createAssessment(createDto, userId);
  }

  @Get()
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'List all assessments' })
  findAll(
    @Query('termId') termId: string,
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.findAllAssessments(tenantId, {
      termId,
      classId,
      subjectId,
    });
  }

  @Get(':id')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Get an assessment by ID' })
  findOne(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.findAssessmentById(id, tenantId);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update an assessment' })
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  update(
    @Param('id') id: string,
    @Body() updateDto: UpdateAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.updateAssessment(id, tenantId, updateDto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete an assessment' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  remove(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.deleteAssessment(id, tenantId);
  }

  @Get(':id/statistics')
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
  )
  @ApiOperation({ summary: 'Get assessment statistics' })
  getStatistics(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.getAssessmentStatistics(id, tenantId);
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Update assessment status' })
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  updateStatus(
    @Param('id') id: string,
    @Body() dto: UpdateAssessmentStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.updateAssessmentStatus(id, tenantId, dto.status);
  }

  @Get(':id/grades')
  @ApiOperation({ summary: 'Get grades for an assessment' })
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  getGrades(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.getAssessmentGrades(id, tenantId);
  }

  @Get(':id/scores')
  @ApiOperation({ summary: 'Get the bare score list for an assessment' })
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.HOD,
    UserRole.PRINCIPAL,
    UserRole.EXAM_OFFICER,
  )
  getScores(@Param('id') id: string, @Req() req: AuthenticatedRequest) {
    const tenantId = req.user.tenant_id || '';
    return this.gradesService.getAssessmentScores(id, tenantId);
  }
}
