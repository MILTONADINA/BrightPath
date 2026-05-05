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
import { PrePrimaryService } from './services/pre-primary.service';
import {
  CreateDailyReportDto,
  RecordFeedingLogDto,
  RecordNapLogDto,
  RecordToiletLogDto,
} from './dto/institution.dto';

@ApiTags('Institution')
@ApiBearerAuth('supabase-jwt')
@Controller('institution')
@UseGuards(SupabaseGuard, RolesGuard)
export class InstitutionPrePrimaryLogsController {
  constructor(private readonly prePrimaryService: PrePrimaryService) {}

  @Get('pre-primary/activity-reports')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get daily activity reports' })
  @ApiResponse({
    status: 200,
    description: 'Activity reports returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getDailyActivityReports(
    @Request() req: AuthenticatedRequest,
    @Query('studentId') studentId?: string,
    @Query('date') date?: string,
  ) {
    return this.prePrimaryService.getDailyReports(
      req.user.sub,
      studentId,
      date,
    );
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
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
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get feeding logs for a student' })
  @ApiResponse({
    status: 200,
    description: 'Feeding logs returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getFeedingLogs(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    return this.prePrimaryService.getFeedingLogs(req.user.sub, studentId);
  }

  @Post('pre-primary/nap-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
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

  @Get('pre-primary/students/:studentId/toilet-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER, UserRole.PARENT)
  @ApiOperation({ summary: 'Get toilet training logs for a student' })
  @ApiResponse({
    status: 200,
    description: 'Toilet logs returned successfully',
  })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  getToiletTrainingLogs(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
    @Query('startDate') startDate?: string,
    @Query('endDate') endDate?: string,
  ) {
    return this.prePrimaryService.getToiletLogs(
      req.user.sub,
      studentId,
      startDate,
      endDate,
    );
  }

  @Post('pre-primary/toilet-logs')
  @Roles(UserRole.ADMIN, UserRole.TEACHER)
  @ApiOperation({ summary: 'Record a toilet training log' })
  @ApiResponse({ status: 201, description: 'Toilet log recorded successfully' })
  @ApiResponse({ status: 400, description: 'Bad request - invalid data' })
  @ApiResponse({ status: 401, description: 'Unauthorized' })
  recordToiletTrainingLog(
    @Request() req: AuthenticatedRequest,
    @Body() data: RecordToiletLogDto,
  ) {
    return this.prePrimaryService.recordToiletLog(req.user.sub, data);
  }
}
