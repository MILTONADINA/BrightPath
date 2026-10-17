import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { ParentChildGuard } from '../common/guards/parent-child.guard';
import { PrePrimaryService } from './services/pre-primary.service';
import {
  CreateActivityAssessmentDto,
  RecordMilestoneProgressDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionPrePrimaryController {
  constructor(private readonly prePrimaryService: PrePrimaryService) {}

  @Get('pre-primary/activity-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'List pre-primary activity assessments' })
  @ApiResponse({
    status: 200,
    description: 'Activity assessments returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getPrePrimaryAssessments(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
  ) {
    return this.prePrimaryService.findAll(req.user.sub, studentId);
  }

  @Post('pre-primary/activity-assessments')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Create a pre-primary activity assessment' })
  @ApiResponse({
    status: 201,
    description: 'Activity assessment created successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createPrePrimaryAssessment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateActivityAssessmentDto,
  ) {
    return this.prePrimaryService.create(req.user.sub, data);
  }

  @Get('pre-primary/activity-assessments/stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get pre-primary assessment statistics' })
  @ApiResponse({ status: 200, description: 'Statistics returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getPrePrimaryStats(@Request() req: AuthenticatedRequest) {
    return this.prePrimaryService.getStats(req.user.sub);
  }

  @Get('pre-primary/active-students')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get active pre-primary students' })
  @ApiResponse({
    status: 200,
    description: 'Active students returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getActivePrePrimaryStudents(@Request() req: AuthenticatedRequest) {
    return this.prePrimaryService.getActiveStudents(req.user.sub);
  }

  @Get('pre-primary/activity-reports/stats')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get daily activity report completion stats' })
  @ApiResponse({ status: 200, description: 'Report stats returned' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getDailyReportStats(
    @Request() req: AuthenticatedRequest,
    @Query('date') date?: string,
  ) {
    return this.prePrimaryService.getDailyReportStats(req.user.sub, date);
  }

  @Get('pre-primary/milestones')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Get developmental milestones' })
  @ApiResponse({ status: 200, description: 'Milestones returned successfully' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getDevelopmentalMilestones(
    @Request() req: AuthenticatedRequest,
    @Query('domain') domain?: string,
  ) {
    return this.prePrimaryService.getMilestones(req.user.sub, domain);
  }

  @Get('pre-primary/students/:studentId/milestones')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get milestone progress for a student' })
  @ApiResponse({
    status: 200,
    description: 'Milestone progress returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  @ApiResponse({
    status: 403,
    description: 'Parent not linked to this student',
  })
  getChildMilestoneProgress(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.prePrimaryService.getMilestoneProgress(req.user.sub, studentId);
  }

  @Post('pre-primary/milestones/progress')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record milestone progress' })
  @ApiResponse({
    status: 201,
    description: 'Milestone progress recorded successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordMilestoneProgress(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordMilestoneProgressDto,
  ) {
    return this.prePrimaryService.recordMilestoneProgress(req.user.sub, data);
  }
}
