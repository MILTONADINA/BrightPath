import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Request,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { JOBS_CAPABILITIES } from '../common/capabilities/workflow-files-offline-jobs.capabilities';
import { JobSchedulePolicyService } from './job-schedule-policy.service';
import {
  WorkflowJobsCreateScheduleVersionDto,
  WorkflowJobsDisableScheduleDto,
  WorkflowJobsSchedulePageDto,
  WorkflowJobsSchedulePolicyParamDto,
  WorkflowJobsSchedulePolicyResponseDto,
  WorkflowJobsScheduleListQueryDto,
} from './dto/workflow-files-offline-jobs.dto';

/**
 * Platform-operator control plane for versioned job schedules (feature 95,
 * FR-007..FR-010). Each route carries its own limiter on the shared
 * PostgresThrottlerStorage counter (cross-instance, fail-closed); values are
 * the provisional per-route planning values from the cross-spec conventions.
 */
@ApiTags('Platform Job Schedules')
@ApiBearerAuth('supabase-jwt')
@Controller('platform/job-schedules')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class WorkflowFilesOfflineJobsController {
  constructor(private readonly schedules: JobSchedulePolicyService) {}

  private actor(req: RoleScopedRequest) {
    return {
      userId: req.user?.sub,
      roles: req.userRoles,
    };
  }

  @Get()
  @Throttle({ medium: { ttl: 10_000, limit: 30 } })
  @ApiOperation({
    summary: 'List schedule policies (latest version + last run)',
  })
  @ApiResponse({ status: 200, type: WorkflowJobsSchedulePageDto })
  @ApiResponse({
    status: 403,
    description: 'Platform operator capability required',
  })
  list(
    @Query() query: WorkflowJobsScheduleListQueryDto,
    @Request() req: RoleScopedRequest,
  ): Promise<WorkflowJobsSchedulePageDto> {
    return this.schedules.list(
      this.actor(req),
      JOBS_CAPABILITIES.SCHEDULE_READ,
      query.limit ?? 25,
      query.after,
    );
  }

  @Post(':id/versions')
  @HttpCode(201)
  @Throttle({ short: { ttl: 1_000, limit: 5 } })
  @ApiOperation({
    summary: 'Create a new schedule policy version (append-only)',
  })
  @ApiParam({ name: 'id', description: 'Schedule policy key' })
  @ApiResponse({ status: 201, type: WorkflowJobsSchedulePolicyResponseDto })
  @ApiResponse({ status: 409, description: 'SCHEDULE.POLICY.STALE_VERSION' })
  @ApiResponse({ status: 400, description: 'SCHEDULE.POLICY.INVALID_TIMEZONE' })
  createVersion(
    @Param() params: WorkflowJobsSchedulePolicyParamDto,
    @Body() dto: WorkflowJobsCreateScheduleVersionDto,
    @Request() req: RoleScopedRequest,
  ): Promise<WorkflowJobsSchedulePolicyResponseDto> {
    return this.schedules.createVersion(
      this.actor(req),
      JOBS_CAPABILITIES.SCHEDULE_VERSION_CREATE,
      params.id,
      dto,
    );
  }

  @Post(':id/disable')
  @HttpCode(200)
  @Throttle({ short: { ttl: 1_000, limit: 5 } })
  @ApiOperation({
    summary: 'Disable a schedule (new version; in-flight work drains)',
  })
  @ApiParam({ name: 'id', description: 'Schedule policy key' })
  @ApiResponse({ status: 200, type: WorkflowJobsSchedulePolicyResponseDto })
  @ApiResponse({ status: 404, description: 'Schedule policy not found' })
  @ApiResponse({ status: 409, description: 'SCHEDULE.POLICY.STALE_VERSION' })
  disable(
    @Param() params: WorkflowJobsSchedulePolicyParamDto,
    @Body() dto: WorkflowJobsDisableScheduleDto,
    @Request() req: RoleScopedRequest,
  ): Promise<WorkflowJobsSchedulePolicyResponseDto> {
    return this.schedules.disable(
      this.actor(req),
      JOBS_CAPABILITIES.SCHEDULE_DISABLE,
      params.id,
      dto,
    );
  }
}
