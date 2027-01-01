import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UniversityResearchGrantsService } from './university-research-grants.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SkipRoles } from '../auth/skip-roles.decorator';
import { ResearchDataGrantSchoolGuard } from './research-data-grant-school.guard';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  CreatePurposeGrantDto,
  RevokePurposeGrantDto,
} from './dto/university-research-drafts.dto';
import { researchGrantContext } from './research-grant-context.helper';
import { actingResearchContext } from './research-actor-context.helper';
import { researchReplayView } from './research-act-fence.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  UniversityResearchDataGrantView,
  UniversityResearchParticipantDataAccessView,
} from './dto/university-research-data-response.dto';

const HOLDER_ROLES = [
  UserRole.ADMIN,
  UserRole.VICE_CHANCELLOR,
  UserRole.DEPUTY_VICE_CHANCELLOR,
  UserRole.REGISTRAR,
  UserRole.HOD,
  UserRole.SENIOR_LECTURER,
  UserRole.LECTURER,
] as const;

/**
 * UniversityResearchGrantsController - FR-010 / FR-024. A purpose grant is
 * issued per purpose and ends at its valid_to or on revocation; only a current
 * participant_data grant answers the participant-data check. Issue and revoke
 * have no role list: research.grant.issue (service) alone decides them (feature
 * 30 FR-100). Impersonation is refused on every route.
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchGrantsController {
  constructor(private readonly service: UniversityResearchGrantsService) {}

  @Post(':id/grants')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard, ResearchDataGrantSchoolGuard)
  @ReplayedThrough(researchReplayView('university.research_data_grant_issue'))
  @ApiOperation({ summary: 'Grant one research data purpose to one holder' })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchDataGrantView,
    description: 'Purpose grant recorded',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or valid_to not in the future',
  })
  @ApiResponse({
    status: 403,
    description: 'RESEARCH.AUTHORITY.MISSING or AUTH.IMPERSONATION.DENIED',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({
    status: 409,
    description: 'RESEARCH.INTENT.CONFLICT or RESEARCH.CONFLICT.OF_INTEREST',
  })
  createGrant(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreatePurposeGrantDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.createGrant(
      actingResearchContext(researchGrantContext(req), req),
      id,
      dto,
    );
  }

  @Post(':id/grants/:grantId/revoke')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard, ResearchDataGrantSchoolGuard)
  @ReplayedThrough(researchReplayView('university.research_data_grant_issue'))
  @ApiOperation({
    summary:
      'Revoke a research data purpose grant; refused from the next request',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'grantId', format: 'uuid' })
  @ProjectedResponse(UniversityResearchDataGrantView, { created: true })
  @ApiResponse({ status: 400, description: 'Validation failed' })
  @ApiResponse({
    status: 403,
    description: 'RESEARCH.AUTHORITY.MISSING or AUTH.IMPERSONATION.DENIED',
  })
  @ApiResponse({
    status: 404,
    description: 'Research project or grant not found',
  })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  revokeGrant(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('grantId', ParseUUIDPipe) grantId: string,
    @Body() dto: RevokePurposeGrantDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.revokeGrant(
      actingResearchContext(researchGrantContext(req), req),
      id,
      grantId,
      dto,
    );
  }

  @Get(':id/participant-data/access')
  @Roles(...HOLDER_ROLES)
  @ApiOperation({
    summary:
      'Check the participant-data purpose for the caller (draft access never satisfies it)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: UniversityResearchParticipantDataAccessView,
    description: 'Participant-data purpose granted',
  })
  @ApiResponse({
    status: 403,
    description: 'RESEARCH.AUTHORITY.MISSING or AUTH.IMPERSONATION.DENIED',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  participantDataAccess(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.participantDataAccess(researchGrantContext(req), id);
  }
}
