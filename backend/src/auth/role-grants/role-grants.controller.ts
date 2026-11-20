import { Body, Controller, Get, Query, Param, ParseUUIDPipe, Post, Req, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { RecentReauthGuard } from '../recent-reauth.guard';
import { RoleGrantListQueryDto, RoleGrantListResponseDto } from './dto/role-grant-list.dto';
import { RoleGrantCandidatesQueryDto, RoleGrantCandidatesResponseDto } from './dto/role-grant-candidates.dto';
import { SupabaseGuard } from '../supabase.guard';
import type { AuthenticatedRequest } from '../authenticated-request.interface';
import { RequireMfaProof } from '../mfa-proof.decorator';
import { platformGrantActorOf, RoleGrantsService, roleGrantActorOf } from './role-grants.service';
import {
  PlatformGrantIssueDto,
  RoleGrantIssueDto,
  RoleGrantRevokeDto,
  RoleGrantViewDto,
} from './dto/role-grants.dto';

const GRANT_WRITE_LIMIT = { long: { limit: 20, ttl: 60_000 } };

/**
 * First-school role grants (OWNER-GRANT-001 Option A). No route here reads a
 * role label or rank: the server derives authority from the grant store.
 */
@ApiTags('Access - Role grants')
@ApiBearerAuth('supabase-jwt')
@Controller('access/role-grants')
@UseGuards(SupabaseGuard)
export class RoleGrantsController {
  constructor(private readonly grants: RoleGrantsService) {}

  @Get()
  @ApiOperation({ summary: 'List role grants in the caller’s authorized school scope' })
  @ApiResponse({ status: 200, type: RoleGrantListResponseDto })
  list(@Req() req: AuthenticatedRequest, @Query() query: RoleGrantListQueryDto): Promise<RoleGrantListResponseDto> {
    return this.grants.list(roleGrantActorOf(req), query);
  }

  @Get('candidates')
  @ApiOperation({ summary: 'List active tenant principals for a grant at an authorized school' })
  @ApiResponse({ status: 200, type: RoleGrantCandidatesResponseDto })
  @ApiResponse({ status: 400, description: 'Invalid school, search or pagination' })
  @ApiResponse({ status: 403, description: 'Impersonated actor or missing tenant scope' })
  candidates(@Req() req: AuthenticatedRequest, @Query() query: RoleGrantCandidatesQueryDto): Promise<RoleGrantCandidatesResponseDto> {
    return this.grants.candidates(roleGrantActorOf(req), query);
  }

  @Post()
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation({ summary: 'BP-GRANT-ISSUE-001: issue one effective-dated role grant at one school' })
  @ApiResponse({ status: 201, type: RoleGrantViewDto, description: 'The grant (or the first outcome of a retried intent)' })
  @ApiResponse({ status: 400, description: 'Invalid body or window' })
  @ApiResponse({ status: 403, description: 'Self-grant, or the role exceeds the caller delegation authority' })
  @ApiResponse({ status: 404, description: 'School not found in the target tenant' })
  @ApiResponse({ status: 409, description: 'Duplicate grant, duty conflict or intent reuse' })
  issue(@Req() req: AuthenticatedRequest, @Body() dto: RoleGrantIssueDto): Promise<RoleGrantViewDto> {
    return this.grants.issue(roleGrantActorOf(req), dto);
  }

  @Post(':id/revocations')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiOperation({ summary: 'BP-GRANT-REVOKE-001: revoke one role grant (a new fact; history kept)' })
  @ApiResponse({ status: 201, type: RoleGrantViewDto, description: 'The revoked grant (or the first outcome of a retried intent)' })
  @ApiResponse({ status: 403, description: 'The grant exceeds the caller authority' })
  @ApiResponse({ status: 404, description: 'Not found in the caller scope' })
  @ApiResponse({ status: 409, description: 'Already revoked, last school administrator, or intent reuse' })
  revoke(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RoleGrantRevokeDto,
  ): Promise<RoleGrantViewDto> {
    return this.grants.revoke(roleGrantActorOf(req), id, dto);
  }

  @Post('platform')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @RequireMfaProof()
  @ApiOperation({ summary: 'BP-GRANT-ISSUE-001 (PLATFORM): a live platform operator grants platform_operator to another existing profile' })
  @ApiResponse({ status: 201, type: RoleGrantViewDto, description: 'The grant (or the first outcome of a retried intent)' })
  @ApiResponse({ status: 403, description: 'Self-grant, impersonation, no AAL2 session, or the caller is not a live platform operator' })
  @ApiResponse({ status: 404, description: 'No active profile for that principal' })
  @ApiResponse({ status: 409, description: 'The principal is already a live platform operator, or intent reuse' })
  issuePlatform(@Req() req: AuthenticatedRequest, @Body() dto: PlatformGrantIssueDto): Promise<RoleGrantViewDto> {
    return this.grants.issuePlatform(platformGrantActorOf(req), dto);
  }

  @Post('platform/:id/revocations')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @RequireMfaProof()
  @ApiOperation({ summary: 'BP-GRANT-REVOKE-001: revoke one PLATFORM (platform operator) grant (a new fact; history kept)' })
  @ApiResponse({ status: 201, type: RoleGrantViewDto, description: 'The revoked grant (or the first outcome of a retried intent)' })
  @ApiResponse({ status: 404, description: 'Not found, or the caller is not a live platform operator' })
  @ApiResponse({ status: 409, description: 'Already revoked, last live platform operator, or intent reuse' })
  revokePlatform(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RoleGrantRevokeDto,
  ): Promise<RoleGrantViewDto> {
    return this.grants.revokePlatform(platformGrantActorOf(req), id, dto);
  }
}
