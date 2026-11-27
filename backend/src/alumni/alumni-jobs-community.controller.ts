import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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
import {
  ALUMNI_JOBS_COMMUNITY_PORTS,
  type AlumniJcDeps,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import * as routes from './alumni-jobs-community-routes.helper';
import {
  AlumniJcHandoffDto,
  AlumniJcHandoffNoticeDto,
  AlumniJcModerationResultDto,
  AlumniJcPostingReportReceiptDto,
  AlumniJcStaffPostingDto,
  AlumniJcViewerPostingPageDto,
} from './dto/alumni-jobs-community-response.dto';
import * as docs from './alumni-jobs-community.swagger';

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
    @Inject(ALUMNI_JOBS_COMMUNITY_PORTS)
    private readonly ports: AlumniJobsCommunityPorts,
  ) {}

  private get deps(): AlumniJcDeps {
    return { prisma: this.prisma, audit: this.audit, ports: this.ports };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(docs.CREATE_OPERATION)
  @ApiCreatedResponse({ type: AlumniJcStaffPostingDto })
  create(
    @Body() body: AlumniJobsCreatePostingDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcStaffPostingDto> {
    return routes.createPostingRoute(this.deps, body, req);
  }

  @Post(':id/moderation')
  @HttpCode(HttpStatus.OK)
  @ApiOperation(docs.MODERATE_OPERATION)
  @ApiOkResponse({ type: AlumniJcModerationResultDto })
  moderate(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniJobsModerationDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcModerationResultDto> {
    return routes.moderatePostingRoute(this.deps, id, body, req);
  }

  @Get()
  @ApiOperation(docs.LIST_OPERATION)
  @ApiOkResponse({ type: AlumniJcViewerPostingPageDto })
  list(
    @Query() query: AlumniJobsListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcViewerPostingPageDto> {
    return routes.listJobsRoute(this.deps, query, req);
  }

  @Get(':id/handoff-notice')
  @ApiOperation(docs.NOTICE_OPERATION)
  @ApiOkResponse({ type: AlumniJcHandoffNoticeDto })
  notice(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcHandoffNoticeDto> {
    return routes.readNoticeRoute(this.deps, id, req);
  }

  @Post(':id/handoffs')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(docs.HANDOFF_OPERATION)
  @ApiCreatedResponse({ type: AlumniJcHandoffDto })
  handoff(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniJobsHandoffDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcHandoffDto> {
    return routes.issueHandoffRoute(this.deps, id, body, req);
  }

  @Post(':id/reports')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(docs.REPORT_OPERATION)
  @ApiCreatedResponse({ type: AlumniJcPostingReportReceiptDto })
  report(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniJobsReportDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcPostingReportReceiptDto> {
    return routes.reportPostingRoute(this.deps, id, body, req);
  }
}
