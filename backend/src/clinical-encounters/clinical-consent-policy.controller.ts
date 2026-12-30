import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClinicalConsentPolicyService } from './clinical-consent-policy.service';
import { PublishConsentPolicyDto } from './dto/publish-consent-policy.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import {
  ClinicalEffectCardinality,
  ZERO_OR_ONE,
} from '../clinical-effects/clinical-effect.contract';
import { CLINICAL_CAPABILITY_ROLES } from './clinical-capability.catalogue';
import { ClinicalConsentPolicyVersionView } from './dto/clinical-encounters-response.dto';

type ConsentPolicyRequest = Request & RoleScopedRequest;

@ApiTags('Clinical Encounters')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical/consent-policies')
// FR-002 / FR-009: no clinical operation is admitted by the release profile.
@ReleaseOperationDisabled('clinical-consent-policy-publish')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalConsentPolicyController {
  constructor(private readonly policies: ClinicalConsentPolicyService) {}

  @Post()
  // LB-07: publishing is the CLINICAL_POLICY_PUBLISH capability, declared in
  // clinical-capability.catalogue.ts; the route does not hard-code a role.
  @Roles(...CLINICAL_CAPABILITY_ROLES.CLINICAL_POLICY_PUBLISH)
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @ApiOperation({ summary: 'Publish a school consent/assent policy version' })
  @ApiResponse({
    status: 201,
    type: ClinicalConsentPolicyVersionView,
    description: 'Policy version published',
  })
  @ApiResponse({ status: 403, description: 'Organization outside actor scope' })
  @ApiResponse({
    status: 409,
    description: 'Intent id reused for another publication',
  })
  publish(
    @Body() dto: PublishConsentPolicyDto,
    @Req() req: ConsentPolicyRequest,
  ) {
    return this.policies.publish(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      dto,
    );
  }
}
