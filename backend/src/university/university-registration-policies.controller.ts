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
import { UniversityPolicyLifecycleService } from './registration-policies/policy-lifecycle.service';
import {
  RegistrationPolicyParamsDto,
  RegistrationPolicyVersionParamsDto,
  RegistrationPolicyQueryDto,
  RegistrationPolicyDraftDto,
  RegistrationPolicyDecisionDto,
  UniversityLifecycleView,
} from './dto/university-lifecycle.dto';
import {
  GOVERNANCE_ROUTE_ROLES,
  POLICY_PROPOSER_ROLES,
} from './university-governance-roles';
import {
  lifecycleActor,
  registrationCommand,
  registrationPolicyView,
  registrationScope,
} from './university-lifecycle-http.helper';
import { ApproverPromptInterceptor } from './approver-prompt.interceptor';

@ApiTags('University registration policy lifecycles')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/registration-policies')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...GOVERNANCE_ROUTE_ROLES)
@UseInterceptors(ApproverPromptInterceptor)
export class UniversityRegistrationPoliciesController {
  constructor(private readonly service: UniversityPolicyLifecycleService) {}

  @Post(':family/drafts')
  @Roles(...POLICY_PROPOSER_ROLES)
  @HttpCode(200)
  @ApiOperation({
    summary: 'Draft an institution policy without requiring an approver',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiUniversityLifecycleSuccess('Immutable draft receipt')
  async draft(
    @Param() params: RegistrationPolicyParamsDto,
    @Body() dto: RegistrationPolicyDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { fact } = await this.service.draft(
      lifecycleActor(req),
      registrationCommand(params, dto),
    );
    return registrationPolicyView(fact);
  }
  @Post(':family/publications')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Publish an independently reviewed exact policy draft',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiUniversityLifecycleSuccess('Immutable publication receipt')
  async publish(
    @Param() params: RegistrationPolicyParamsDto,
    @Body() dto: RegistrationPolicyDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { fact } = await this.service.publish(
      lifecycleActor(req),
      registrationCommand(params, dto),
    );
    return registrationPolicyView(fact);
  }
  @Post(':family/withdrawals')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Append a reasoned withdrawal without altering old evaluations',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiUniversityLifecycleSuccess('Immutable withdrawal receipt')
  async withdraw(
    @Param() params: RegistrationPolicyParamsDto,
    @Body() dto: RegistrationPolicyDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { fact } = await this.service.withdraw(
      lifecycleActor(req),
      registrationCommand(params, dto),
    );
    return registrationPolicyView(fact);
  }
  @Get(':family/current')
  @ApiOperation({
    summary: 'Read a current governed policy for a new evaluation',
  })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiTertiaryReadOk(
    UniversityLifecycleView,
    'Current published policy',
    409,
    422,
  )
  async current(
    @Param() params: RegistrationPolicyParamsDto,
    @Query() dto: RegistrationPolicyQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return registrationPolicyView(
      await this.service.current(
        lifecycleActor(req),
        registrationScope(params, dto),
      ),
    );
  }
  @Get(':family/versions/:id')
  @ApiOperation({ summary: 'Read an exact immutable policy publication' })
  @ProjectResponseOnto(UniversityLifecycleView)
  @ApiTertiaryReadOk(
    UniversityLifecycleView,
    'Exact published policy',
    409,
    422,
  )
  async version(
    @Param() params: RegistrationPolicyVersionParamsDto,
    @Query() dto: RegistrationPolicyQueryDto,
    @Req() req: RoleScopedRequest,
  ) {
    return registrationPolicyView(
      await this.service.bound(
        lifecycleActor(req),
        registrationScope(params, dto),
        params.id,
      ),
    );
  }
}
