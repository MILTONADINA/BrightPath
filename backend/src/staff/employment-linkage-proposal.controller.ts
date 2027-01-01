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
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  EMPLOYMENT_CAPABILITIES,
  EMPLOYMENT_OPERATIONS,
} from '../common/capabilities/employment-relationships.capabilities';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import {
  EmploymentLinkageConfirmDto,
  EmploymentLinkageProposalAnswerDto,
  EmploymentLinkageProposalListQueryDto,
  EmploymentLinkageProposalPageDto,
  EmploymentLinkageProposeDto,
} from './dto/employment-linkage-proposal.dto';
import { EmploymentLinkageProposalService } from './employment-linkage-proposal.service';
import {
  EmploymentAdmissionGuard,
  EmploymentCapabilityGuard,
  EmploymentOperation,
} from './employment-relationships-capability.guard';
import * as Docs from './employment-relationships-docs.helper';
import {
  employmentActor,
  employmentReplayView,
} from './employment-write-fence.helper';
import { NO_STAFF_ORGANIZATION_SCOPE } from './staff-organization-scope.helper';

const replayView = employmentReplayView(
  () => EMPLOYMENT_CAPABILITIES.LINKAGE_VERIFY,
);

/** Feature 17 CAP-LINK-WRITE: propose, then another holder confirms. */
@ApiTags('HR Employment')
@ApiBearerAuth('supabase-jwt')
@Docs.ApiEmploymentRefusals()
@Controller('hr')
@UseGuards(EmploymentAdmissionGuard, SupabaseGuard, EmploymentCapabilityGuard)
export class EmploymentLinkageProposalController {
  constructor(private readonly proposals: EmploymentLinkageProposalService) {}

  @Get('schools/:organizationId/linkage-proposals')
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.LINKAGE_PROPOSALS,
    EMPLOYMENT_CAPABILITIES.LINKAGE_VERIFY,
  )
  @ApiOperation({ summary: 'Proposed and confirmed links of one school' })
  @ProjectedResponse(EmploymentLinkageProposalPageDto)
  list(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Query() query: EmploymentLinkageProposalListQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = employmentActor(req);
    return this.proposals.list(
      actor.tenantId,
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      actor.actorId,
      organizationId,
      query,
    );
  }

  @Post('schools/:organizationId/linkage-proposals')
  @ReplayedThrough(replayView)
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.LINKAGE_PROPOSE,
    EMPLOYMENT_CAPABILITIES.LINKAGE_VERIFY,
  )
  @ApiOperation({ summary: 'Propose that two staff records are one person' })
  @ProjectedResponse(EmploymentLinkageProposalAnswerDto, { created: true })
  propose(
    @Param('organizationId', ParseUUIDPipe) organizationId: string,
    @Body() dto: EmploymentLinkageProposeDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.proposals.propose(
      employmentActor(req),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      organizationId,
      dto,
    );
  }

  @Post('linkage-proposals/:id/confirm')
  @UseGuards(RecentReauthGuard)
  @ReplayedThrough(replayView)
  @EmploymentOperation(
    EMPLOYMENT_OPERATIONS.LINKAGE_CONFIRM,
    EMPLOYMENT_CAPABILITIES.LINKAGE_VERIFY,
  )
  @ApiOperation({
    summary: 'Confirm the version of a proposed link that was read',
  })
  @ProjectedResponse(EmploymentLinkageProposalAnswerDto, { created: true })
  confirm(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EmploymentLinkageConfirmDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.proposals.confirm(
      employmentActor(req),
      req.organizationScope ?? NO_STAFF_ORGANIZATION_SCOPE,
      id,
      dto,
    );
  }
}
