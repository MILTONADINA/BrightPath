import {
  Controller,
  Post,
  Body,
  Param,
  HttpCode,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBearerAuth,
} from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PortalCompatService } from './services/portal-compat.service';
import {
  PortalDailyReportDto,
  SendDailyReportDto,
  PortalMilestoneProgressDto,
  PortalReadingAssessmentDto,
} from './dto/portal-compat.dto';

/**
 * Portal-Compat Controller
 *
 * Serves the portal's `/preprimary/*` and `/primary/*` mutation routes (student
 * id in the path). Delegates to PortalCompatService, which writes to the same
 * tables as the canonical `/institution/*` endpoints. No controller prefix so
 * the legacy paths match exactly.
 */
@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller()
@UseGuards(SupabaseGuard, RolesGuard)
export class PortalCompatController {
  constructor(private readonly service: PortalCompatService) {}

  @Post('preprimary/students/:studentId/daily-report')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Save a pre-primary daily report' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Daily report saved' })
  saveDailyReport(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: PortalDailyReportDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.service.saveDailyReport(req.user.sub, studentId, dto);
  }

  @Post('preprimary/students/:studentId/daily-report/send')
  @HttpCode(200)
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Send a daily report to the parent' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Daily report marked as sent' })
  sendDailyReport(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: SendDailyReportDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.service.sendDailyReport(req.user.sub, studentId, dto.date);
  }

  @Post('preprimary/students/:studentId/milestone-progress')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Record milestone progress for a child' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Milestone progress recorded' })
  recordMilestone(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: PortalMilestoneProgressDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.service.recordMilestoneProgress(req.user.sub, studentId, dto);
  }

  @Post('primary/students/:studentId/reading-assessment')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Record a reading assessment for a student' })
  @ApiParam({ name: 'studentId', format: 'uuid' })
  @ApiResponse({ status: 201, description: 'Reading assessment recorded' })
  recordReading(
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Body() dto: PortalReadingAssessmentDto,
    @Request() req: AuthenticatedRequest,
  ) {
    return this.service.recordReadingAssessment(req.user.sub, studentId, dto);
  }
}
