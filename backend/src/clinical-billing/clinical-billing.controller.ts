import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { Request } from 'express';
import { ClinicalBillingService } from './clinical-billing.service';
import { CreateClinicalObligationDto } from './dto/clinical-billing.dto';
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
import { ClinicalObligationView } from './dto/clinical-billing-response.dto';

type ObligationRequest = Request & RoleScopedRequest;

@ApiTags('Clinical Billing')
@ApiBearerAuth('supabase-jwt')
@Controller('clinical/obligations')
// US-07.8 / FR-009: no clinical operation is admitted by the release profile.
@ReleaseOperationDisabled('clinical-billing')
@UseGuards(SupabaseGuard, RolesGuard)
export class ClinicalBillingController {
  constructor(private readonly billing: ClinicalBillingService) {}

  @Post()
  // FR-011: at most one financial obligation per intent.
  @ClinicalEffectCardinality(ZERO_OR_ONE)
  // Role rank grants nothing: the catalogue and payer authority are checked in the service.
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  @ApiOperation({
    summary: 'Create a financial obligation from an approved clinical service',
  })
  @ApiResponse({ status: 404, description: 'Learner or encounter not found' })
  @ApiResponse({
    status: 409,
    description: 'Item or payer not approved, or intent conflict',
  })
  @ApiResponse({
    status: 201,
    type: ClinicalObligationView,
    description: 'Created',
  })
  create(
    @Body() dto: CreateClinicalObligationDto,
    @Req() req: ObligationRequest,
  ) {
    return this.billing.createObligation(
      requireTenantId(req.user?.tenant_id),
      requireActorId(req.user?.sub),
      req.organizationScope ?? { tenantWide: false, organizationIds: [] },
      dto,
    );
  }
}
