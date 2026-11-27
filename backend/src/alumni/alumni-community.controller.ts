import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Inject,
  Param,
  ParseEnumPipe,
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
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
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
import {
  ALUMNI_JOBS_COMMUNITY_PORTS,
  type AlumniJcDeps,
  type AlumniJobsCommunityPorts,
} from './alumni-jobs-community.ports';
import * as routes from './alumni-community-routes.helper';
import {
  AlumniJcCommunityLinkDto,
  AlumniJcCommunityLinkPageDto,
  AlumniJcCommunityLinkReportReceiptDto,
  AlumniJcCommunityLinkWithdrawnDto,
  AlumniJcCommunitySpaceDto,
} from './dto/alumni-jobs-community-response.dto';
import * as docs from './alumni-community.swagger';
import { SPACES } from './alumni-community.swagger';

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
    @Inject(ALUMNI_JOBS_COMMUNITY_PORTS)
    private readonly ports: AlumniJobsCommunityPorts,
  ) {}

  private get deps(): AlumniJcDeps {
    return { prisma: this.prisma, audit: this.audit, ports: this.ports };
  }

  @Post('community-links')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(docs.PUBLISH_OPERATION)
  @ApiCreatedResponse({ type: AlumniJcCommunityLinkDto })
  publish(
    @Body() body: AlumniCommunityLinkPublishDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunityLinkDto> {
    return routes.publishLinkRoute(this.deps, body, req);
  }

  @Get('community-links')
  @ApiOperation(docs.LIST_OPERATION)
  @ApiOkResponse({ type: AlumniJcCommunityLinkPageDto })
  list(
    @Query() query: AlumniJobsListQueryDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunityLinkPageDto> {
    return routes.listLinksRoute(this.deps, query, req);
  }

  @Post('community-links/:id/reports')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation(docs.REPORT_OPERATION)
  @ApiCreatedResponse({ type: AlumniJcCommunityLinkReportReceiptDto })
  report(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniCommunityLinkReportDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunityLinkReportReceiptDto> {
    return routes.reportLinkRoute(this.deps, id, body, req);
  }

  @Post('community-links/:id/withdraw')
  @HttpCode(HttpStatus.OK)
  @ApiOperation(docs.WITHDRAW_OPERATION)
  @ApiOkResponse({ type: AlumniJcCommunityLinkWithdrawnDto })
  withdraw(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: AlumniCommunityLinkWithdrawDto,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunityLinkWithdrawnDto> {
    return routes.withdrawLinkRoute(this.deps, id, body, req);
  }

  @Get('community/:space')
  @ApiParam(docs.SPACE_PARAM)
  @ApiOperation(docs.SPACE_OPERATION)
  @ApiOkResponse({ type: AlumniJcCommunitySpaceDto })
  space(
    @Param('space', new ParseEnumPipe(SPACES)) space: CommunitySpace,
    @Req() req: RoleScopedRequest,
  ): Promise<AlumniJcCommunitySpaceDto> {
    return routes.readSpaceRoute(this.deps, space, req);
  }
}
