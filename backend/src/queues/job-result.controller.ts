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
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { JobResultService, ReportJobResult } from './job-result.service';

/** Authenticated polling endpoint for queued report-card delivery manifests. */
@ApiTags('Queues')
@ApiBearerAuth('supabase-jwt')
@Controller('queues/jobs')
@UseGuards(SupabaseGuard, RolesGuard)
export class JobResultController {
  constructor(private readonly resultService: JobResultService) {}

  @Get(':jobId/result')
  @ApiOperation({ summary: 'Poll a queued report-card delivery result' })
  @ApiParam({ name: 'jobId', format: 'uuid' })
  @ApiResponse({ status: 200, description: 'Current queued-job result' })
  @ApiResponse({ status: 404, description: 'Queued job not found' })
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
    @Request() req: AuthenticatedRequest,
  ): Promise<ReportJobResult> {
    return this.resultService.getReportResult(
      jobId,
      req.user?.tenant_id,
      req.user?.sub,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }
}
