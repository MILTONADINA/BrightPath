import { requestGrantPrincipalId } from '../common/request-identity';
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
  ApiConflictResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  TenancyLifecycleActivateDto,
  TenancyLifecyclePresentOfferDto,
} from './dto/commercial-offer.dto';
import { SubscriptionActivationService } from './subscription-activation.service';
import { TenantTrialService } from './tenant-trial.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import {
  TenantSubscriptionTermsView,
  TenantTrialView,
} from './dto/tenancy-lifecycle-response.dto';

/**
 * BP-SAAS-ACTIVATE-001 and BP-SAAS-TRIAL-001 operator transitions (feature 36
 * FR-006, FR-007, FR-011, FR-012). No client-initiated activation or trial.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@ApiNotFoundResponse({ description: 'Tenant not found' })
@Controller('platform/tenants/:tenantId')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class TenantSubscriptionTermsController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly activation: SubscriptionActivationService,
    private readonly trials: TenantTrialService,
  ) {}

  @Post('subscriptions')
  @ApiOperation({
    summary: 'Activate terms from an approved offer (SAAS_ACTIVATE)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: TenantSubscriptionTermsView,
    description: 'Terms active, or pending_evidence for a charged offer',
  })
  @ApiConflictResponse({
    description:
      'SAAS.OFFER.UNAVAILABLE, SAAS.ACTIVATION.EVIDENCE_REQUIRED or SAAS.TERMS.ALREADY_ACTIVE',
  })
  async activate(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: TenancyLifecycleActivateDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'saas.activate', req);
    return this.activation.activate(tenantId, actor, dto);
  }

  @Post('trials')
  @ApiOperation({
    summary:
      "Start a trial from an approved offer's trial terms (SAAS_TRIAL_START)",
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: TenantTrialView,
    description: 'Trial started (replay returns the same trial)',
  })
  @ApiConflictResponse({
    description: 'SAAS.OFFER.UNAVAILABLE or SAAS.TRIAL.NOT_ELIGIBLE',
  })
  async startTrial(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: TenancyLifecyclePresentOfferDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assert(actor, 'saas.trial.start', req);
    return this.trials.start(tenantId, actor, dto);
  }
}
