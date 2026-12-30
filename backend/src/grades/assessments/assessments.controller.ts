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
  ParseUUIDPipe,
} from '@nestjs/common';
import { ApiOperation, ApiResponse } from '@nestjs/swagger';
import { GradesAssessmentsPageDto } from '../dto/capped-list-response.dto';
import { GradesService } from '../grades.service';
import { GradesCreateAssessmentDto } from '../dto/create-assessment.dto';
import { GradesUpdateAssessmentDto } from '../dto/update-assessment.dto';
import { GradesUpdateAssessmentStatusDto } from '../dto/update-assessment-status.dto';
import { GradesAssessmentsQueryDto } from '../dto/capped-list-query.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import {
  assessmentRouteCaller,
  authorizedAssessmentRoles,
  GRADES_ASSESSMENT_READ_ROLES,
  ApiAssessmentUpdate,
  ApiGradesAssessments,
} from '../grades-assessment-route-caller.helper';
import { requireTenantId } from '../../common/require-tenant-id';
import { isImpersonatedRequest } from '../../common/request-identity';
import { ApiAssessmentDelete } from '../../assessments/assessment-delete-responses.decorator';

@ApiGradesAssessments()
@Controller('grades/assessments')
@UseGuards(SupabaseGuard, RolesGuard)
export class GradesAssessmentsController {
  constructor(private readonly gradesService: GradesService) {}
  @Post()
  @ApiOperation({ summary: 'Create an assessment' })
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  create(
    @Body() createDto: GradesCreateAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const userId = req.user.sub;
    return this.gradesService.createAssessment(
      createDto,
      userId,
      authorizedAssessmentRoles(req),
    );
  }
  @Get()
  @Roles(...GRADES_ASSESSMENT_READ_ROLES)
  @ApiOperation({ summary: 'List all assessments' })
  @ApiResponse({ status: 200, type: GradesAssessmentsPageDto })
  findAll(
    @Query() query: GradesAssessmentsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.findAllAssessments(
      tenantId,
      {
        termId: query.termId,
        classId: query.classId,
        subjectId: query.subjectId,
      },
      assessmentRouteCaller(req),
      { limit: query.limit, after: query.after },
    );
  }
  @Get(':id')
  @Roles(...GRADES_ASSESSMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get an assessment by ID' })
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.findAssessmentById(
      id,
      tenantId,
      assessmentRouteCaller(req),
    );
  }
  @Patch(':id')
  @ApiAssessmentUpdate('Update an assessment')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() updateDto: GradesUpdateAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.updateAssessment(id, tenantId, updateDto, {
      userId: req.user.sub,
      roles: authorizedAssessmentRoles(req),
    });
  }

  @Delete(':id')
  @ApiAssessmentDelete('Delete an assessment')
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  remove(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.deleteAssessment(
      id,
      tenantId,
      assessmentRouteCaller(req),
    );
  }

  @Get(':id/statistics')
  @Roles(...GRADES_ASSESSMENT_READ_ROLES)
  @ApiOperation({ summary: 'Get assessment statistics' })
  getStatistics(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.getAssessmentStatistics(
      id,
      tenantId,
      assessmentRouteCaller(req),
    );
  }

  @Patch(':id/status')
  @ApiAssessmentUpdate('Update assessment status')
  @Roles(UserRole.TEACHER, UserRole.ADMIN, UserRole.HOD)
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: GradesUpdateAssessmentStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.updateAssessmentStatus(id, tenantId, dto.status, {
      userId: req.user.sub,
      roles: authorizedAssessmentRoles(req),
      impersonated: isImpersonatedRequest(req),
    });
  }
}
