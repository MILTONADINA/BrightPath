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
  BadRequestException,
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
import { ROLE_HIERARCHY } from '../auth/app-roles';
import { PrePrimaryService } from './services/pre-primary.service';
import {
  CreateDailyReportDto,
  RecordFeedingLogDto,
  RecordNapLogDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionPrePrimaryLogsController {
  constructor(private readonly prePrimaryService: PrePrimaryService) {}

  @Get('pre-primary/activity-reports')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get daily activity reports' })
  @ApiResponse({ status: 200, description: 'Activity reports returned' })
  @ApiResponse({
    status: 403,
    description: 'Parent not linked to this student',
  })
  getDailyActivityReports(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
    @Query('date') date?: string,
  ) {
    // ParentChildGuard only constrains a supplied studentId; a non-staff caller
    // that omits it would get EVERY child's reports tenant-wide. Close that leak.
    this.requireStudentIdForNonStaff(req, studentId);
    return this.prePrimaryService.getDailyReports(
      req.user.sub,
      studentId,
      date,
    );
  }

  /** Reject a missing/empty studentId for parent/student-only callers. */
  private requireStudentIdForNonStaff(
    req: AuthenticatedRequest,
    studentId?: string,
  ): void {
    if (studentId) return;
    const roles = req.authorizedRoles ?? req.userRoles ?? [];
    const isParentOrStudentOnly =
      roles.length > 0 &&
      roles.every((role) => (ROLE_HIERARCHY[role] ?? 0) >= 80);
    if (isParentOrStudentOnly) {
      throw new BadRequestException('studentId is required');
    }
  }

  @Post('pre-primary/activity-reports')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Create a daily activity report' })
  @ApiResponse({
    status: 201,
    description: 'Activity report created successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  createDailyActivityReport(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateDailyReportDto,
  ) {
    return this.prePrimaryService.createDailyReport(req.user.sub, data);
  }

  @Post('pre-primary/feeding-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Record a feeding log' })
  @ApiResponse({
    status: 201,
    description: 'Feeding log recorded successfully',
  })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordFeedingLog(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordFeedingLogDto,
  ) {
    return this.prePrimaryService.recordFeedingLog(req.user.sub, data);
  }

  @Get('pre-primary/students/:studentId/feeding-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get feeding logs for a student' })
  @ApiResponse({ status: 200, description: 'Feeding logs returned' })
  @ApiResponse({ status: 403, description: 'Parent not linked to student' })
  getFeedingLogs(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('date') date?: string,
  ) {
    return this.prePrimaryService.getFeedingLogs(req.user.sub, studentId, date);
  }

  @Get('pre-primary/students/:studentId/nap-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL, UserRole.PARENT)
  @UseGuards(ParentChildGuard)
  @ApiOperation({ summary: 'Get nap logs for a student' })
  @ApiResponse({ status: 200, description: 'Nap logs returned' })
  @ApiResponse({ status: 403, description: 'Parent not linked to student' })
  getNapLogs(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('date') date?: string,
  ) {
    return this.prePrimaryService.getNapLogs(req.user.sub, studentId, date);
  }

  @Post('pre-primary/nap-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PRINCIPAL)
  @ApiOperation({ summary: 'Record a nap log' })
  @ApiResponse({ status: 201, description: 'Nap log recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordNapLog(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordNapLogDto,
  ) {
    return this.prePrimaryService.recordNapLog(req.user.sub, data);
  }
}
