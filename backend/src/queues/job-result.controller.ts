import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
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
import { JobResultService, ReportJobResult } from './job-result.service';

/** Authenticated polling endpoint for queued report-card delivery manifests. */
@ApiTags('Queues')
@ApiBearerAuth('supabase-jwt')
@Controller('queues/jobs')
@UseGuards(SupabaseGuard, RolesGuard)
export class JobResultController {
  constructor(private readonly resultService: JobResultService) {}

  @Get(':jobId/result')
  // FR-011: shared-counter rate limit (provisional planning value).
  @Throttle({ medium: { ttl: 10_000, limit: 30 } })
  @ApiOperation({ summary: 'Poll a queued report-card delivery result' })
  @ApiParam({ name: 'jobId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Current queued-job result' })
  @ApiResponse({ status: 404, description: 'Queued job not found' })
  @ApiResponse({ status: 429, description: 'Rate limited' })
  @Roles(
    UserRole.TEACHER,
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
    UserRole.DEPUTY_ACADEMICS,
    UserRole.DIRECTOR_OF_STUDIES,
  )
  getResult(
    @Param('jobId', ParseUUIDPipe) jobId: string,
    @Request() req: RoleScopedRequest,
  ): Promise<ReportJobResult> {
    return this.resultService.getReportResult(
      jobId,
      req.user?.tenant_id,
      req.user?.sub,
      // Roles feed only the class-assignment check; the capability scope is
      // resolved from role rows in the service (FR-011). @Roles is a pre-filter.
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
