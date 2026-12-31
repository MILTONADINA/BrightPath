import {
  Body,
  Controller,
  HttpCode,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { SupabaseGuard } from '../auth/supabase.guard';
import { ProjectResponseOnto } from '../common/validation/response-projection';
import {
  RegistrationPolicyDecisionDto,
  RegistrationPolicyDraftDto,
  RegistrationPolicyParamsDto,
  RegistrationPolicyViewDto,
} from './dto/university-registration-policy.dto';
import { UniversityPolicyLifecycleService } from './registration-policies/policy-lifecycle.service';
import { registrationPolicyActor } from './university-registration-policy-actor.helper';
import { registrationPolicyView } from './university-registration-policy-view.helper';

/**
 * J152-J154, J157-J159 writes. Stored grants decide in the service; the school
 * is the session's. Not enabled for any release.
 */
@ApiTags('University registration policy lifecycles')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/registration-policies')
@UseGuards(SupabaseGuard)
export class UniversityRegistrationPoliciesController {
  constructor(private readonly service: UniversityPolicyLifecycleService) {}

  @Post(':family/drafts')
  @HttpCode(200)
  @ApiOperation({ summary: 'Draft a school registration policy' })
  @ApiOkResponse({ type: RegistrationPolicyViewDto })
  @ProjectResponseOnto(RegistrationPolicyViewDto)
  async draft(
    @Param() { family }: RegistrationPolicyParamsDto,
    @Body() dto: RegistrationPolicyDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = registrationPolicyActor(req);
    const { fact } = await this.service.draft(actor, {
      ...dto,
      family,
      programme_key: dto.programme_key ?? '',
      base_id: dto.base_id ?? null,
      organization_id: actor.organizationId,
    });
    return registrationPolicyView(fact);
  }

  @Post(':family/publications')
  @HttpCode(200)
  @ApiOperation({ summary: 'Publish a draft written by another person' })
  @ApiOkResponse({ type: RegistrationPolicyViewDto })
  @ProjectResponseOnto(RegistrationPolicyViewDto)
  async publish(
    @Param() { family }: RegistrationPolicyParamsDto,
    @Body() dto: RegistrationPolicyDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = registrationPolicyActor(req);
    const { fact } = await this.service.publish(actor, {
      ...dto,
      family,
      programme_key: dto.programme_key ?? '',
      base_id: dto.base_id ?? null,
      organization_id: actor.organizationId,
    });
    return registrationPolicyView(fact);
  }

  @Post(':family/withdrawals')
  @HttpCode(200)
  @ApiOperation({ summary: 'Withdraw a publication; old evaluations keep it' })
  @ApiOkResponse({ type: RegistrationPolicyViewDto })
  @ProjectResponseOnto(RegistrationPolicyViewDto)
  async withdraw(
    @Param() { family }: RegistrationPolicyParamsDto,
    @Body() dto: RegistrationPolicyDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const actor = registrationPolicyActor(req);
    const { fact } = await this.service.withdraw(actor, {
      ...dto,
      family,
      programme_key: dto.programme_key ?? '',
      base_id: dto.base_id ?? null,
      organization_id: actor.organizationId,
    });
    return registrationPolicyView(fact);
  }
}
