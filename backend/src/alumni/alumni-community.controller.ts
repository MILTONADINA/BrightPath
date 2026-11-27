import { Body, Controller, Get, HttpCode, HttpStatus, Inject, Param, ParseEnumPipe, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiForbiddenResponse, ApiNotFoundResponse, ApiOperation, ApiParam, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { AuditService } from '../audit/audit.service';
import { PrismaService } from '../prisma/prisma.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { CommunitySpace } from '../common/graph-alumni-jobs-community-policy-helper';
import {
  AlumniCommunityLinkPublishDto,
  AlumniCommunityLinkReportDto,
  AlumniCommunityLinkWithdrawDto,
  AlumniJobsListQueryDto,
} from './dto/alumni-jobs-community.dto';
import { ALUMNI_JOBS_COMMUNITY_PORTS, alumniJcActorFrom, type AlumniJcDeps, type AlumniJobsCommunityPorts } from './alumni-jobs-community.ports';
import {
  listCommunityLinks,
  publishCommunityLink,
  readCommunitySpace,
  reportCommunityLink,
  withdrawCommunityLink,
} from './alumni-community-link.helper';
import {
  AlumniJcCommunityLinkDto,
  AlumniJcCommunityLinkPageDto,
  AlumniJcCommunityLinkReportReceiptDto,
  AlumniJcCommunityLinkWithdrawnDto,
  AlumniJcCommunitySpaceDto,
} from './dto/alumni-jobs-community-response.dto';

const SPACES = { news: 'news', forum: 'forum', gallery: 'gallery' } as const;

/**
 * BPB-ALUMNI-JOBS-COMMUNITY community (FR-008, FR-009, US-47.5, US-47.6).
 * External links are plain outbound links with owner, notices and exit; no
 * social sign-in, share or provider SDK. News, forum and gallery answer 404
 * until an accepted moderated service (and media grants) is bound.
 */
@ApiTags('Alumni')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Capability not granted' })
@ApiNotFoundResponse({ description: 'Not found, unavailable or disabled' })
@Controller('alumni')
@UseGuards(SupabaseGuard, RolesGuard)
@SkipRoles()
export class AlumniCommunityController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    @Inject(ALUMNI_JOBS_COMMUNITY_PORTS) private readonly ports: AlumniJobsCommunityPorts,
  ) {}

  private get deps(): AlumniJcDeps {
    return { prisma: this.prisma, audit: this.audit, ports: this.ports };
  }

  @Post('community-links')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Publish an external community link with owner, notices and exit (alumni.community.link)' })
  @ApiCreatedResponse({ type: AlumniJcCommunityLinkDto })
  publish(
    @Body() body: AlumniCommunityLinkPublishDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunityLinkDto> {
    return publishCommunityLink(this.deps, alumniJcActorFrom(req), body);
  }

  @Get('community-links')
  @ApiOperation({ summary: 'Keyset-paged published community links for the viewer school' })
  @ApiOkResponse({ type: AlumniJcCommunityLinkPageDto })
  list(
    @Query() query: AlumniJobsListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunityLinkPageDto> {
    return listCommunityLinks(this.deps, alumniJcActorFrom(req), query.cursor, query.limit ?? 25);
  }

  @Post('community-links/:id/reports')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Report an unsafe community link (hides it pending review)' })
  @ApiCreatedResponse({ type: AlumniJcCommunityLinkReportReceiptDto })
  report(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniCommunityLinkReportDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunityLinkReportReceiptDto> {
    return reportCommunityLink(this.deps, alumniJcActorFrom(req), id, body, new Date());
  }

  @Post('community-links/:id/withdraw')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Withdraw a community link and publish its exit path (alumni.community.link)' })
  @ApiOkResponse({ type: AlumniJcCommunityLinkWithdrawnDto })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniCommunityLinkWithdrawDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunityLinkWithdrawnDto> {
    return withdrawCommunityLink(this.deps, alumniJcActorFrom(req), id, body, new Date());
  }

  @Get('community/:space')
  @ApiParam({ name: 'space', enum: Object.values(SPACES) })
  @ApiOperation({ summary: 'News, forum or gallery binding; unavailable unless moderated' })
  @ApiOkResponse({ type: AlumniJcCommunitySpaceDto })
  space(
    @Param('space', new ParseEnumPipe(SPACES)) space: CommunitySpace,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunitySpaceDto> {
    return readCommunitySpace(this.deps, alumniJcActorFrom(req), space);
  }
}
