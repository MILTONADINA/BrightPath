import {
  Body,
  Controller,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClinicalReferralService } from './clinical-referral.service';
import {
  IssueClinicalReferralDto,
  UpdateClinicalReferralDto,
} from './dto/clinical-referral.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { requireActorId } from '../common/require-actor-id';
import { requireTenantId } from '../common/require-tenant-id';
import { ReleaseOperationDisabled } from '../common/decorators/release-operation-disabled.decorator';
import {
  ClinicalEffectCardinality,
  ZERO_OR_ONE,
} from '../clinical-effects/clinical-effect.contract';
import { ClinicalReferralView } from './dto/clinical-referral-response.dto';

type ReferralRequest = Request & RoleScopedRequest;

@ApiTags('Clinical Referrals')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical/referrals')
// US-07.7 / FR-009: no clinical operation is admitted by the release profile.
@ReleaseOperationDisabled('clinical-referral')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalReferralController {
  constructor(private readonly referrals: ClinicalReferralService) {}

  @Post()
  // FR-011: at most one referral per intent.
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  // Role rank grants nothing: issuing authority is checked in the service.
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ApiOperation({ summary: 'Issue a minimum-data clinical referral' })
  @ApiResponse({
    status: 403,
    description: 'No current issuing or recipient authority',
  })
  @ApiResponse({ status: 404, description: 'Learner not found' })
  @ApiResponse({ status: 409, description: 'Intent used for another referral' })
  @ApiResponse({
    status: 201,
    type: ClinicalReferralView,
    description: 'Created',
  })
  issue(@Body() dto: IssueClinicalReferralDto, @Req() req: ReferralRequest) {
    return this.referrals.issue(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      dto,
    );
  }

  @Patch(':referral_id')
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  @Roles(UserRole.ADMIN, UserRole.NURSE)
  @ApiOperation({
    summary: 'Update a clinical referral (appends the next version)',
  })
  @ApiResponse({
    status: 403,
    description: 'No current issuing or recipient authority',
  })
  @ApiResponse({ status: 404, description: 'Referral not found' })
  @ApiResponse({
    status: 409,
    description: 'Stale base version or intent conflict',
  })
  @ApiResponse({
    status: 200,
    type: ClinicalReferralView,
    description: 'OK',
  })
  update(
    @Param('referral_id', ParseUUIDPipe) referralId: string,
    @Body() dto: UpdateClinicalReferralDto,
    @Req() req: ReferralRequest,
  ) {
    return this.referrals.update(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      referralId,
      dto,
    );
  }
}
