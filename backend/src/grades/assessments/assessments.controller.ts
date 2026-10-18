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
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { GradesService } from '../grades.service';
import { GradesCreateAssessmentDto } from '../dto/create-assessment.dto';
import { GradesUpdateAssessmentDto } from '../dto/update-assessment.dto';
import { GradesUpdateAssessmentStatusDto } from '../dto/update-assessment-status.dto';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import {
  assessmentRouteCaller,
  authorizedAssessmentRoles,
  GRADES_ASSESSMENT_READ_ROLES,
} from '../grades-assessment-route-caller.helper';
import { requireTenantId } from '../../common/require-tenant-id';
@ApiTags('Grade Assessments')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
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
  findAll(
    @Query('termId') termId: string,
    @Query('classId') classId: string,
    @Query('subjectId') subjectId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const tenantId = requireTenantId(req.user.tenant_id);
    return this.gradesService.findAllAssessments(
      tenantId,
      {
        termId,
        classId,
        subjectId,
      },
      assessmentRouteCaller(req),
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
  @ApiOperation({ summary: 'Update an assessment' })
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
  @ApiOperation({ summary: 'Delete an assessment' })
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
  @ApiOperation({ summary: 'Update assessment status' })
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
    });
  }
}
