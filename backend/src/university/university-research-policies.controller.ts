import { ResearchSupervisorStepUpGuard } from './research-supervisor-step-up.guard';
import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { AdmitsSchoolGrant } from '../auth/role-grants/school-grant-door.helper';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import { researchAuthorityContext } from './research-impersonation.helper';
import { ReplayedThrough } from '../common/interceptors/idempotency.interceptor';
import { PrismaService } from '../prisma/prisma.service';
import {
  assertActingPolicySchool,
  livePolicyAuthority,
  policyReplayView,
  refusedWithoutEffect,
} from './examination-policies/policy-live-authority.helper';
import { ExaminationPoliciesService } from './examination-policies/examination-policies.service';
import {
  ResearchPolicyParamsDto,
  ResearchPolicyWriteDto,
  UniversityLifecycleView,
} from './dto/university-research-lifecycle.dto';
import { ApiUniversityLifecycleSuccess } from './university-research-lifecycle.docs';
import {
  researchPolicyCommand,
  researchPolicyView,
} from './university-research-lifecycle-views.helper';

/**
 * Feature 77 FR-029. No route declares a role: the stored school grant is the
 * only door, and the service also asks for the named approver on a decision.
 */
@ApiTags('University research policy lifecycles')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/research-policies')
@UseGuards(SupabaseGuard, RolesGuard)
export class UniversityResearchPoliciesController {
  constructor(
    private readonly service: ExaminationPoliciesService,
    private readonly prisma: PrismaService,
  ) {}

  @AdmitsSchoolGrant('university.research_policy.draft')
  @ReplayedThrough(policyReplayView('university.research_policy.draft'))
  @Post(':family/drafts')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Draft an institution research policy without publishing it',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiUniversityLifecycleSuccess('Immutable draft receipt')
  draft(
    @Param() params: ResearchPolicyParamsDto,
    @Body() dto: ResearchPolicyWriteDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.change(req, params, dto, 'draft');
  }

  @AdmitsSchoolGrant('university.research_policy.publish')
  @ReplayedThrough(policyReplayView('university.research_policy.publish'))
  @UseGuards(ResearchSupervisorStepUpGuard)
  @Post(':family/publications')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Independently publish an exact research policy draft',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiUniversityLifecycleSuccess('Immutable publication receipt')
  publish(
    @Param() params: ResearchPolicyParamsDto,
    @Body() dto: ResearchPolicyWriteDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.change(req, params, dto, 'publish');
  }

  @AdmitsSchoolGrant('university.research_policy.publish')
  @ReplayedThrough(policyReplayView('university.research_policy.publish'))
  @UseGuards(ResearchSupervisorStepUpGuard)
  @Post(':family/withdrawals')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Append an effective withdrawal without rewriting history',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiUniversityLifecycleSuccess('Immutable withdrawal receipt')
  withdraw(
    @Param() params: ResearchPolicyParamsDto,
    @Body() dto: ResearchPolicyWriteDto,
    @Req() req: RoleScopedRequest,
  ) {
    return this.change(req, params, dto, 'withdraw');
  }

  private async change(
    req: RoleScopedRequest,
    params: ResearchPolicyParamsDto,
    dto: ResearchPolicyWriteDto,
    transition: 'draft' | 'publish' | 'withdraw',
  ) {
    const context = researchAuthorityContext(req);
    const capability =
      transition === 'draft'
        ? 'university.research_policy.draft'
        : 'university.research_policy.publish';
    try {
      await assertActingPolicySchool(this.prisma, req, dto.organization_id);
      return researchPolicyView(
        await this.service.transition(
          context,
          researchPolicyCommand(params, dto, transition),
          livePolicyAuthority(req, dto.organization_id, capability),
        ),
      );
    } catch (error) {
      refusedWithoutEffect(error);
    }
  }
}
