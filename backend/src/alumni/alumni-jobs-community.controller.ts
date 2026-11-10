import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiNotFoundResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import {
  AlumniJobsCreatePostingDto,
  AlumniJobsHandoffDto,
  AlumniJobsListQueryDto,
  AlumniJobsModerationDto,
  AlumniJobsReportDto,
} from './dto/alumni-jobs-community.dto';
import { ALUMNI_JOBS_COMMUNITY_PORTS, alumniJcActorFrom, type AlumniJcDeps, type AlumniJobsCommunityPorts } from './alumni-jobs-community.ports';
import { createJobPosting, moderateJobPosting } from './alumni-job-postings.helper';
import { listVisibleJobs } from './alumni-job-visibility.helper';
import { issueHandoff, readHandoffNotice, reportJobPosting } from './alumni-job-handoff.helper';

/**
 * BPB-ALUMNI-JOBS-COMMUNITY jobs (FR-001..FR-004, US-47.1, US-47.2).
 * Role labels grant nothing here: @SkipRoles keeps authentication and every
 * operation checks its capability (deny-by-default) and the server-derived
 * audience. No route accepts a CV or application payload, and no route
 * reports an application status.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found, out of audience or disabled' })
@Controller('alumni/jobs')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class AlumniJobsCommunityController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_JOBS_COMMUNITY_PORTS) private readonly ports: AlumniJobsCommunityPorts,
  ) {}

  private get deps(): AlumniJcDeps {
    return { prisma: this.prisma, audit: this.audit, ports: this.ports };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Draft a job posting for moderation (alumni.job.post)' })
  create(@Body() body: AlumniJobsCreatePostingDto, @Req() req: RoleScopedRequest) {
    return createJobPosting(this.deps, alumniJcActorFrom(req), body, new Date());
  }

  @Post(':id/moderation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Record a moderation decision (alumni.job.moderate; not the poster)' })
  moderate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniJobsModerationDto,
    @Req() req: RoleScopedRequest,
  ) {
    return moderateJobPosting(this.deps, alumniJcActorFrom(req), id, body, new Date());
  }

  @Get()
  @ApiOperation({ summary: 'Keyset-paged discovery of moderated postings in the viewer audience' })
  list(@Query() query: AlumniJobsListQueryDto, @Req() req: RoleScopedRequest) {
    return listVisibleJobs(this.deps, alumniJcActorFrom(req), query, new Date());
  }

  @Get(':id/handoff-notice')
  @ApiOperation({ summary: 'Read the reviewed external hand-off notice (no side effect)' })
  notice(@Param('id', ParseUUIDPipe) id: string, @Req() req: RoleScopedRequest) {
    return readHandoffNotice(this.deps, alumniJcActorFrom(req), id, new Date());
  }

  @Post(':id/handoffs')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Issue a single-use external hand-off token after re-validation' })
  handoff(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniJobsHandoffDto,
    @Req() req: RoleScopedRequest,
  ) {
    return issueHandoff(this.deps, alumniJcActorFrom(req), id, body, new Date());
  }

  @Post(':id/reports')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Report an abusive or unsafe posting' })
  report(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniJobsReportDto,
    @Req() req: RoleScopedRequest,
  ) {
    return reportJobPosting(this.deps, alumniJcActorFrom(req), id, body, new Date());
  }
}
