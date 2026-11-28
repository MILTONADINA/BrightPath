import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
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
import * as Dto from './dto/principal-capabilities.dto';
import * as S from './principal-capabilities.controller.swagger';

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
  @ApiOperation(S.DELEGABLE_OPERATION)
  @ApiResponse(S.DELEGABLE_200)
  delegable(
    @Req() req: PrincipalActorRequest,
    @Query() query: Dto.PrincipalCapabilitiesDelegableQueryDto,
  ) {
    return this.grants.delegableSet(
      principalActorOf(req),
      query.scope_kind,
      query.organization_id ?? null,
    );
  }

  @Post()
  @PrincipalOperation('access.grant.issue', 'service')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation(S.ISSUE_OPERATION)
  @ApiResponse(S.ISSUE_201)
  @ApiResponse(S.ISSUE_403)
  @ApiResponse(S.ISSUE_409)
  issue(
    @Req() req: PrincipalActorRequest,
    @Body() dto: Dto.PrincipalCapabilitiesIssueGrantDto,
  ) {
    return this.grants.issue(principalActorOf(req), dto);
  }

  @Get()
  @PrincipalOperation('access.grant.read', 'query')
  @ApiOperation(S.LIST_OPERATION)
  @ApiResponse(S.LIST_200)
  list(
    @Req() req: PrincipalActorRequest,
    @Query() query: Dto.PrincipalCapabilitiesGrantListQueryDto,
  ) {
    return this.admin.list(principalActorOf(req), query);
  }

  @Post(':id/revocations')
  @PrincipalOperation('access.grant.revoke', 'service')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation(S.REVOKE_OPERATION)
  @ApiResponse(S.REVOKE_201)
  @ApiResponse(S.REVOKE_404)
  @ApiResponse(S.REVOKE_409)
  revoke(
    @Req() req: PrincipalActorRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: Dto.PrincipalCapabilitiesRevokeGrantDto,
  ) {
    return this.transitions.revoke(principalActorOf(req), id, dto);
  }

  @Post(':id/reinstatements')
  @PrincipalOperation('access.grant.reinstate', 'service')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation(S.REINSTATE_OPERATION)
  @ApiResponse(S.REINSTATE_201)
  @ApiResponse(S.REINSTATE_409)
  reinstate(
    @Req() req: PrincipalActorRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: Dto.PrincipalCapabilitiesReinstateGrantDto,
  ) {
    return this.transitions.reinstate(principalActorOf(req), id, dto);
  }

  @Post(':id/narrowings')
  @PrincipalOperation('access.grant.narrow', 'service')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation(S.NARROW_OPERATION)
  @ApiResponse(S.NARROW_201)
  @ApiResponse(S.NARROW_404)
  narrow(
    @Req() req: PrincipalActorRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: Dto.PrincipalCapabilitiesNarrowGrantDto,
  ) {
    return this.transitions.narrow(principalActorOf(req), id, dto);
  }

  @Get(':id/deliveries')
  @PrincipalOperation('access.grant.read', 'service')
  @ApiOperation(S.DELIVERIES_OPERATION)
  @ApiResponse(S.DELIVERIES_200)
  deliveries(
    @Req() req: PrincipalActorRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
  ) {
    return this.admin.deliveries(principalActorOf(req), id);
  }
}
