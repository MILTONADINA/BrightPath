import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { SupabaseGuard } from './supabase.guard';
import { RecentReauthGuard } from './recent-reauth.guard';
import {
  PrincipalCapabilityGuard,
  PrincipalOperation,
  type PrincipalActorRequest,
  principalActorOf,
} from './principal-capabilities.guard';
import { PrismaService } from '../prisma/prisma.service';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import { listExitFences, readExitFence } from './principal-exit-read.helper';
import {
  PrincipalCapabilitiesComposeCustomRoleDto,
  PrincipalCapabilitiesExitChecklistDto,
  PrincipalCapabilitiesExitFenceDto,
  PrincipalCapabilitiesExitListQueryDto,
  PrincipalCapabilitiesExitPageDto,
  PrincipalCapabilitiesOrganizationQueryDto,
  PrincipalCapabilitiesPermissionCheckDto,
} from './dto/principal-capabilities.dto';

/** Permission explanations, custom role composition and exit fences (FEATURE-30). */
@ApiTags('Access - Administration')
@ApiBearerAuth('supabase-jwt')
@Controller('access')
@UseGuards(SupabaseGuard, PrincipalCapabilityGuard)
export class PrincipalAccessController {
  constructor(
    private readonly admin: PrincipalAccessAdminService,
    private readonly prisma: PrismaService,
  ) {}

  @Post('permissions/check')
  @HttpCode(200)
  @PrincipalOperation('access.grant.read', 'self')
  @Throttle({ long: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: 'Explain the caller own access to one operation (grant id or reason)' })
  @ApiResponse({ status: 200, description: 'allowed with grant id, or denied with a reason code' })
  check(@Req() req: PrincipalActorRequest, @Body() dto: PrincipalCapabilitiesPermissionCheckDto) {
    return this.admin.check(principalActorOf(req), dto);
  }

  @Get('custom-roles/options')
  @PrincipalOperation('access.custom_role.compose', 'query')
  @ApiOperation({ summary: 'Operations the caller may delegate into a custom role at one school' })
  @ApiResponse({ status: 200, description: 'Exact scope and delegable operations only' })
  @ApiResponse({ status: 404, description: 'Operation disabled' })
  composerOptions(
    @Req() req: PrincipalActorRequest,
    @Query() query: PrincipalCapabilitiesOrganizationQueryDto,
  ) {
    return this.admin.composerOptions(principalActorOf(req), query.organization_id);
  }

  @Post('custom-roles')
  @PrincipalOperation('access.custom_role.compose', 'body')
  @UseGuards(RecentReauthGuard)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Compose a custom role that keeps every restriction (post-V1)' })
  @ApiResponse({ status: 201, description: 'Composed role' })
  @ApiResponse({ status: 422, description: 'Operation not delegable' })
  compose(@Req() req: PrincipalActorRequest, @Body() dto: PrincipalCapabilitiesComposeCustomRoleDto) {
    return this.admin.compose(principalActorOf(req), dto);
  }

  @Post('exits')
  @PrincipalOperation('access.exit.fence', 'body')
  @UseGuards(RecentReauthGuard)
  @Throttle({ long: { limit: 20, ttl: 60_000 } })
  @ApiOperation({ summary: 'Schedule a staff exit fence of grants and sessions at a boundary' })
  @ApiResponse({ status: 201, description: 'Fence with one state per work item' })
  scheduleExit(@Req() req: PrincipalActorRequest, @Body() dto: PrincipalCapabilitiesExitFenceDto) {
    return this.admin.scheduleExit(principalActorOf(req), dto);
  }

  @Get('exits')
  @PrincipalOperation('access.exit.read', 'query')
  @ApiOperation({ summary: 'List exit checklists at one school (keyset, default 25, at most 100)' })
  @ApiResponse({ status: 200, type: PrincipalCapabilitiesExitPageDto, description: 'One page; each exit carries every work item state' })
  async listExits(@Req() req: PrincipalActorRequest, @Query() query: PrincipalCapabilitiesExitListQueryDto) {
    const actor = principalActorOf(req);
    return listExitFences(this.prisma, { tenantId: actor.tenantId, organizationId: query.organization_id }, query);
  }

  @Get('exits/:id')
  @PrincipalOperation('access.exit.read', 'query')
  @ApiOperation({ summary: 'One exit checklist: grants, sessions, assets, handover, retention, payroll recovery' })
  @ApiResponse({ status: 200, type: PrincipalCapabilitiesExitChecklistDto, description: 'Each work item with its own state' })
  @ApiResponse({ status: 404, description: 'Not found in the caller school (non-disclosing)' })
  async readExit(
    @Req() req: PrincipalActorRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Query() query: PrincipalCapabilitiesOrganizationQueryDto,
  ) {
    const actor = principalActorOf(req);
    return readExitFence(this.prisma, { tenantId: actor.tenantId, organizationId: query.organization_id }, id);
  }
}
