import { ProjectResponseOnto } from '../common/validation/response-projection';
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
} from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { Roles, UserRole } from '../auth/roles.decorator';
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
  lifecycleActor,
  registrationPolicyView,
} from './university-lifecycle-http.helper';
import { ApiTertiaryReadOk } from './university-tertiary-http.helper';

@ApiTags('University registration policy lifecycles')
@ApiBearerAuth('supabase-jwt')
@Controller('university/governance/registration-policies')
@ProjectResponseOnto(UniversityLifecycleView)
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(...Object.values(UserRole))
export class UniversityRegistrationPoliciesController {
  constructor(private readonly service: UniversityPolicyLifecycleService) {}

  @Post(':family/drafts')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Draft an institution policy without requiring an approver',
  })
  @ApiUniversityLifecycleSuccess('Immutable draft receipt')
  async draft(
    @Param() params: RegistrationPolicyParamsDto,
    @Body() dto: RegistrationPolicyDraftDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { fact } = await this.service.draft(lifecycleActor(req), {
      ...dto,
      family: params.family,
      base_id: dto.base_id ?? null,
    });
    return registrationPolicyView(fact);
  }
  @Post(':family/publications')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Publish an independently reviewed exact policy draft',
  })
  @ApiUniversityLifecycleSuccess('Immutable publication receipt')
  async publish(
    @Param() params: RegistrationPolicyParamsDto,
    @Body() dto: RegistrationPolicyDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { fact } = await this.service.publish(lifecycleActor(req), {
      ...dto,
      family: params.family,
      base_id: dto.base_id ?? null,
    });
    return registrationPolicyView(fact);
  }
  @Post(':family/withdrawals')
  @HttpCode(200)
  @ApiOperation({
    summary: 'Append a reasoned withdrawal without altering old evaluations',
  })
  @ApiUniversityLifecycleSuccess('Immutable withdrawal receipt')
  async withdraw(
    @Param() params: RegistrationPolicyParamsDto,
    @Body() dto: RegistrationPolicyDecisionDto,
    @Req() req: RoleScopedRequest,
  ) {
    const { fact } = await this.service.withdraw(lifecycleActor(req), {
      ...dto,
      family: params.family,
      base_id: dto.base_id ?? null,
    });
    return registrationPolicyView(fact);
  }
  @Get(':family/current')
  @ApiOperation({
    summary: 'Read a current governed policy for a new evaluation',
  })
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
      await this.service.current(lifecycleActor(req), {
        organization_id: dto.organization_id,
        programme_key: dto.programme_key,
        family: params.family,
      }),
    );
  }
  @Get(':family/versions/:id')
  @ApiOperation({ summary: 'Read an exact immutable policy publication' })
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
        {
          organization_id: dto.organization_id,
          programme_key: dto.programme_key,
          family: params.family,
        },
        params.id,
      ),
    );
  }
}
