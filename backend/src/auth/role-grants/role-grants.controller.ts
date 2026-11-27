import {
  Body,
  Controller,
  Get,
  Query,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import {
  ApiRoleGrantListOk,
  ApiRoleGrantCandidatesOk,
  ApiRoleGrantIssueCreated,
  ApiRoleGrantRevokeCreated,
  ApiPlatformGrantIssueCreated,
  ApiPlatformGrantRevokeCreated,
} from './role-grants.docs';
import { RecentReauthGuard } from '../recent-reauth.guard';
import {
  RoleGrantListQueryDto,
  RoleGrantListResponseDto,
} from './dto/role-grant-list.dto';
import {
  RoleGrantCandidatesQueryDto,
  RoleGrantCandidatesResponseDto,
} from './dto/role-grant-candidates.dto';
import { ProjectResponseOnto } from '../../common/validation/response-projection';
import { SupabaseGuard } from '../supabase.guard';
import type { AuthenticatedRequest } from '../authenticated-request.interface';
import { RequireMfaProof } from '../mfa-proof.decorator';
import {
  platformGrantActorOf,
  RoleGrantsService,
  roleGrantActorOf,
} from './role-grants.service';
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
  @ApiRoleGrantListOk()
  @ProjectResponseOnto(RoleGrantListResponseDto)
  list(
    @Req() req: AuthenticatedRequest,
    @Query() query: RoleGrantListQueryDto,
  ): Promise<RoleGrantListResponseDto> {
    return this.grants.list(roleGrantActorOf(req), query);
  }

  @Get('candidates')
  @ApiRoleGrantCandidatesOk()
  @ProjectResponseOnto(RoleGrantCandidatesResponseDto)
  candidates(
    @Req() req: AuthenticatedRequest,
    @Query() query: RoleGrantCandidatesQueryDto,
  ): Promise<RoleGrantCandidatesResponseDto> {
    return this.grants.candidates(roleGrantActorOf(req), query);
  }

  @Post()
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiRoleGrantIssueCreated()
  issue(
    @Req() req: AuthenticatedRequest,
    @Body() dto: RoleGrantIssueDto,
  ): Promise<RoleGrantViewDto> {
    return this.grants.issue(roleGrantActorOf(req), dto);
  }

  @Post(':id/revocations')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @ApiRoleGrantRevokeCreated()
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
  @ApiPlatformGrantIssueCreated()
  issuePlatform(
    @Req() req: AuthenticatedRequest,
    @Body() dto: PlatformGrantIssueDto,
  ): Promise<RoleGrantViewDto> {
    return this.grants.issuePlatform(platformGrantActorOf(req), dto);
  }

  @Post('platform/:id/revocations')
  @UseGuards(RecentReauthGuard)
  @Throttle(GRANT_WRITE_LIMIT)
  @RequireMfaProof()
  @ApiPlatformGrantRevokeCreated()
  revokePlatform(
    @Req() req: AuthenticatedRequest,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Body() dto: RoleGrantRevokeDto,
  ): Promise<RoleGrantViewDto> {
    return this.grants.revokePlatform(platformGrantActorOf(req), id, dto);
  }
}
