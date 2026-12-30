import {
  Controller,
  Get,
  Inject,
  Param,
  ParseUUIDPipe,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  AlumniJobModerationQueuePageDto,
  AlumniJobModerationQueueQueryDto,
  AlumniJobReportsPageDto,
  AlumniJobReportsQueryDto,
} from './dto/alumni-job-moderation-queue.dto';
import {
  ALUMNI_JOBS_COMMUNITY_PORTS,
  alumniJcActorFrom,
  type AlumniJcDeps,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import {
  listModerationQueue,
  listPostingReports,
} from './alumni-job-moderation-queue.helper';

/**
 * BPB-ALUMNI-JOBS-COMMUNITY staff moderation reads (FR-001, US-47.1).
 * Read-only: no side effect, no audit write. Role labels grant nothing
 * (@SkipRoles keeps authentication); each route checks the jobs flag and
 * `alumni.job.moderate` on the requested leaf school before any domain read.
 * Registered before AlumniJobsCommunityController so the static
 * `moderation-queue` segment is never captured by `:id`.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'alumni.job.moderate not granted' })
@ApiNotFoundResponse({
  description:
    'Not found, cross-scope or disabled (RELEASE.OPERATION.DISABLED)',
})
@ApiTooManyRequestsResponse({ description: 'Rate limited (Retry-After)' })
@Controller('alumni/jobs')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class AlumniJobModerationController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_JOBS_COMMUNITY_PORTS)
    private readonly ports: AlumniJobsCommunityPorts,
  ) {}

  private get deps(): AlumniJcDeps {
    return { prisma: this.prisma, audit: this.audit, ports: this.ports };
  }

  @Get('moderation-queue')
  @Throttle({ medium: { limit: 30, ttl: 10000 } })
  @ApiOperation({
    summary:
      'Keyset-paged staff moderation queue for one leaf school (alumni.job.moderate)',
  })
  @ApiOkResponse({ type: AlumniJobModerationQueuePageDto })
  queue(
    @Query() query: AlumniJobModerationQueueQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return listModerationQueue(this.deps, alumniJcActorFrom(req), query);
  }

  @Get(':id/reports')
  @Throttle({ medium: { limit: 30, ttl: 10000 } })
  @ApiOperation({
    summary:
      'Append-only abuse reports for a posting (alumni.job.moderate; reporter pseudonymised)',
  })
  @ApiOkResponse({ type: AlumniJobReportsPageDto })
  reports(
    @Param('id', ParseUUIDPipe) id: string,
    @Query() query: AlumniJobReportsQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return listPostingReports(this.deps, alumniJcActorFrom(req), id, query);
  }
}
