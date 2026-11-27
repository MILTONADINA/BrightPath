import { Body, Controller, Get, Param, ParseUUIDPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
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
import { PrincipalCapabilitiesService } from './principal-capabilities.service';
import { PrincipalGrantTransitionsService } from './principal-grant-transitions.service';
import { PrincipalAccessAdminService } from './principal-access-admin.service';
import {
  PrincipalCapabilitiesDelegableQueryDto,
  PrincipalCapabilitiesGrantListQueryDto,
  PrincipalCapabilitiesIssueGrantDto,
  PrincipalCapabilitiesNarrowGrantDto,
  PrincipalCapabilitiesReinstateGrantDto,
  PrincipalCapabilitiesRevokeGrantDto,
} from './dto/principal-capabilities.dto';

const GRANT_WRITE_LIMIT = { long: { limit: 20, ttl: 60_000 } };

/**
 * Access grants (FEATURE-30). Authority comes only from effective-dated scoped
 * grants of catalogued operations; no route here reads a role label or rank.
 */
@ApiTags('Access - Grants')
@ApiBearerAuth('supabase-jwt')
@Controller('access/grants')
@UseGuards(SupabaseGuard, PrincipalCapabilityGuard)
export class PrincipalCapabilitiesController {
  constructor(
    private readonly grants: PrincipalCapabilitiesService,
    private readonly transitions: PrincipalGrantTransitionsService,
    private readonly admin: PrincipalAccessAdminService,
  ) {}

  @Get('delegable')
  @PrincipalOperation('access.grant.issue', 'self')
  @ApiOperation({ summary: 'Operations the caller may delegate at one scope, with the authority stamp' })
  @ApiResponse({ status: 200, description: 'Delegable set; empty when the caller cannot issue' })
  delegable(@Req() req: PrincipalActorRequest, @Query() query: PrincipalCapabilitiesDelegableQueryDto) {
    return this.grants.delegableSet(principalActorOf(req), query.scope_kind, query.organization_id ?? null);
  }

  @Post()
  @PrincipalOperation('access.grant.issue', 'service')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation({ summary: 'Issue one effective-dated grant within the caller ceiling' })
  @ApiResponse({ status: 201, description: 'Grant with provenance and a separate delivery state' })
  @ApiResponse({ status: 403, description: 'Ceiling exceeded or self-escalation' })
  @ApiResponse({ status: 409, description: 'Duplicate, conflicting duty, stale grantor or intent reuse' })
  issue(@Req() req: PrincipalActorRequest, @Body() dto: PrincipalCapabilitiesIssueGrantDto) {
    return this.grants.issue(principalActorOf(req), dto);
  }

  @Get()
  @PrincipalOperation('access.grant.read', 'query')
  @ApiOperation({ summary: 'List grants at one school (keyset, at most 100)' })
  @ApiResponse({ status: 200, description: 'One page of grants' })
  list(@Req() req: PrincipalActorRequest, @Query() query: PrincipalCapabilitiesGrantListQueryDto) {
    return this.admin.list(principalActorOf(req), query);
  }

  @Post(':id/revocations')
  @PrincipalOperation('access.grant.revoke', 'service')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation({ summary: 'Revoke one grant at a boundary; the principal and other grants stay' })
  @ApiResponse({ status: 201, description: 'Revoked grant version' })
  @ApiResponse({ status: 404, description: 'Not found in the caller scope' })
  @ApiResponse({ status: 409, description: 'Version conflict' })
  revoke(
    @Req() req: PrincipalActorRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PrincipalCapabilitiesRevokeGrantDto,
  ) {
    return this.transitions.revoke(principalActorOf(req), id, dto);
  }

  @Post(':id/reinstatements')
  @PrincipalOperation('access.grant.reinstate', 'service')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation({ summary: 'Reinstate a revoked grant; a racing revocation gets a typed conflict' })
  @ApiResponse({ status: 201, description: 'Reinstated grant version' })
  @ApiResponse({ status: 409, description: 'Version conflict or stale grantor' })
  reinstate(
    @Req() req: PrincipalActorRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PrincipalCapabilitiesReinstateGrantDto,
  ) {
    return this.transitions.reinstate(principalActorOf(req), id, dto);
  }

  @Post(':id/narrowings')
  @PrincipalOperation('access.grant.narrow', 'service')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation({ summary: 'Narrow one live grant at an effective boundary (disabled in V1)' })
  @ApiResponse({ status: 201, description: 'Narrower grant version; history kept' })
  @ApiResponse({ status: 404, description: 'Operation disabled or grant not found' })
  narrow(
    @Req() req: PrincipalActorRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: PrincipalCapabilitiesNarrowGrantDto,
  ) {
    return this.transitions.narrow(principalActorOf(req), id, dto);
  }

  @Get(':id/deliveries')
  @PrincipalOperation('access.grant.read', 'service')
  @ApiOperation({ summary: 'Notification delivery facts for one grant (never acceptance)' })
  @ApiResponse({ status: 200, description: 'Grant status and delivery states' })
  deliveries(@Req() req: PrincipalActorRequest, @Param('id', new ParseUUIDPipe()) id: string) {
    return this.admin.deliveries(principalActorOf(req), id);
  }
}
