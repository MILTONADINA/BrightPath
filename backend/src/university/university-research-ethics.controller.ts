import {
  Body,
  Controller,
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
import { UniversityResearchEthicsService } from './university-research-ethics.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkipRoles } from '../auth/skip-roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import {
  RecordEthicsApprovalDto,
  RevokeEthicsApprovalDto,
} from './dto/university-research-ethics.dto';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ResearchSchoolScopeGuard } from './research-school-scope.guard';
import { ResearchDataGrantSchoolGuard } from './research-data-grant-school.guard';
import { actingResearchContext } from './research-actor-context.helper';
import { researchReplayView } from './research-act-fence.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { UniversityResearchEthicsActView } from './dto/university-research-data-response.dto';

/**
 * UniversityResearchEthicsController - FR-007 / US-77.4. Records and revokes
 * ethics scope. Authentication is required; authority is the ETHICS_APPROVE
 * capability, checked by the service before any effect (role labels grant
 * nothing).
 */
@ApiTags('University')
@ApiBearerAuth('supabase-jwt')
@Controller('university/research')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchEthicsController {
  constructor(private readonly service: UniversityResearchEthicsService) {}

  @Post(':id/ethics-approvals')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard, ResearchDataGrantSchoolGuard)
  @ReplayedThrough(researchReplayView('university.research_ethics_approval'))
  @ApiOperation({
    summary:
      'Record an effective-dated ethics and safety scope (subject classes and sites)',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchEthicsActView,
    description: 'Ethics approval recorded',
  })
  @ApiResponse({
    status: 400,
    description: 'Validation failed or window invalid',
  })
  @ApiResponse({ status: 404, description: 'Research project not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  recordApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RecordEthicsApprovalDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.recordApproval(
      actingResearchContext(researchAuthorityContext(req), req),
      id,
      dto,
    );
  }

  @Post(':id/ethics-approvals/:approvalId/revoke')
  @SkipRoles()
  @UseGuards(ResearchSchoolScopeGuard, ResearchDataGrantSchoolGuard)
  @ReplayedThrough(researchReplayView('university.research_ethics_approval'))
  @ApiOperation({
    summary:
      'Revoke an ethics approval; collection fails from the revocation instant',
  })
  @ApiParam({ name: 'id', format: 'uuid' })
  @ApiParam({ name: 'approvalId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: UniversityResearchEthicsActView,
    description: 'Ethics approval revoked',
  })
  @ApiResponse({ status: 404, description: 'Ethics approval not found' })
  @ApiResponse({ status: 409, description: 'RESEARCH.INTENT.CONFLICT' })
  revokeApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('approvalId', ParseUUIDPipe) approvalId: string,
    @Body() dto: RevokeEthicsApprovalDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.revokeApproval(
      actingResearchContext(researchAuthorityContext(req), req),
      id,
      approvalId,
      dto,
    );
  }
}
