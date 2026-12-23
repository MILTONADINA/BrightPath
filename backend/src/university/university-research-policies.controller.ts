import { ProjectResponseOnto } from '../common/validation/response-projection';
import { ApiTertiaryReadOk } from './university-tertiary-http.helper';
import { ApiUniversityLifecycleSuccess } from './university-lifecycle.docs';
import {
  Body,
  Controller,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles } from '../auth/roles.decorator';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ExaminationPoliciesService } from './examination-policies/examination-policies.service';
import {
  ResearchPolicyParamsDto,
  ResearchPolicyVersionParamsDto,
  ResearchPolicyQueryDto,
  ResearchPolicyWriteDto,
  UniversityLifecycleView,
} from './dto/university-lifecycle.dto';
import {
  GOVERNANCE_ROUTE_ROLES,
  POLICY_PROPOSER_ROLES,
} from './university-governance-roles';
import {
  lifecycleActor,
  researchPolicyCommand,
  researchPolicyView,
} from './university-lifecycle-http.helper';
import { ApproverPromptInterceptor } from './approver-prompt.interceptor';

@ApiTags('University research policy lifecycles')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/research-policies')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...GOVERNANCE_ROUTE_ROLES)
@UseInterceptors(ApproverPromptInterceptor)
export class UniversityResearchPoliciesController {
  constructor(private readonly service: ExaminationPoliciesService) {}

  @Post(':family/drafts')
  @Roles(...POLICY_PROPOSER_ROLES)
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
  @Get(':family/current')
  @ApiOperation({
    summary: 'Read the current institution publication for a new evaluation',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiTertiaryReadOk(UniversityLifecycleView, 'Current published policy', 422)
  async current(
    @Param() params: ResearchPolicyParamsDto,
    @Query() dto: ResearchPolicyQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return researchPolicyView(
      await this.service.current(
        lifecycleActor(req),
        dto.organization_id,
        dto.programme_id,
        params.family,
      ),
    );
  }
  @Get(':family/versions/:id')
  @ApiOperation({
    summary: 'Read an exact immutable research policy publication',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiTertiaryReadOk(UniversityLifecycleView, 'Exact published policy', 422)
  async version(
    @Param() params: ResearchPolicyVersionParamsDto,
    @Query() dto: ResearchPolicyQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return researchPolicyView(
      await this.service.bound(
        lifecycleActor(req),
        dto.organization_id,
        dto.programme_id,
        params.family,
        params.id,
      ),
    );
  }
  private async change(
    req: RoleScopedRequest,
    params: ResearchPolicyParamsDto,
    dto: ResearchPolicyWriteDto,
    transition: 'draft' | 'publish' | 'withdraw',
  ) {
    const row = await this.service.transition(
      lifecycleActor(req),
      researchPolicyCommand(params, dto, transition),
    );
    return researchPolicyView(row);
  }
}
