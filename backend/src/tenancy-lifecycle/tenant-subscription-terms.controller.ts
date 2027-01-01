import { requestGrantPrincipalId } from '../common/request-identity';
import {
  Body,
  Controller,
  Get,
  Logger,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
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
import type { Prisma } from '@prisma/client';
import { Request } from 'express';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RecentReauthGuard } from '../auth/recent-reauth.guard';
import { RequireMfaProof } from '../auth/mfa-proof.decorator';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import { ProjectedResponse } from '../common/validation/response-projection';
import {
  TenancyLifecycleActivateDto,
  TenancyLifecyclePresentOfferDto,
} from './dto/commercial-offer.dto';
import {
  TenancyLifecycleActivationOffersDto,
  TenancyLifecycleActivationOffersQueryDto,
} from './dto/activation-offers.dto';
import { ActivationOffersService } from './activation-offers.service';
import { SubscriptionActivationService } from './subscription-activation.service';
import { TenantTrialService } from './tenant-trial.service';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import {
  TenantSubscriptionActivationView,
  TenantTrialView,
} from './dto/tenancy-lifecycle-response.dto';
import { SubscriptionCacheService } from '../subscriptions/subscription-cache.service';

/** BP-SAAS-ACTIVATE-001 / BP-SAAS-TRIAL-001 operator-only transitions. */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@ApiNotFoundResponse({ description: 'Tenant not found' })
@Controller('platform/tenants/:tenantId')
@UseGuards(SupabaseGuard)
export class TenantSubscriptionTermsController {
  private readonly logger = new Logger(TenantSubscriptionTermsController.name);

  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly activation: SubscriptionActivationService,
    private readonly trials: TenantTrialService,
    private readonly activationOffers: ActivationOffersService,
    private readonly subscriptionCache: SubscriptionCacheService,
  ) {}

  /** INV-AUTHZ-046: the activation input's choices, admitted by saas.activate only. */
  @Get('activation-offers')
  @UseGuards(RecentReauthGuard)
  @RequireMfaProof()
  @ApiOperation({
    summary: 'Approved offers this tenant may activate (SAAS_ACTIVATE read)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ProjectedResponse(TenancyLifecycleActivationOffersDto)
  async activationChoices(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Query() query: TenancyLifecycleActivationOffersQueryDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    try {
      await this.authority.assertGranted(actor, 'saas.activate');
    } catch (error) {
      this.logger.warn('Activation offer read denied: saas.activate not held');
      throw error;
    }
    return this.activationOffers.listForActivation(tenantId, query.limit);
  }

  @Post('subscriptions')
  @UseGuards(RecentReauthGuard)
  @RequireMfaProof()
  @ApiOperation({
    summary: 'Activate terms from an approved offer (SAAS_ACTIVATE)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiResponse({
    status: 201,
    type: TenantSubscriptionActivationView,
    description:
      'Terms active with the tenant_subscription row set until the offer entitlement end, or pending_evidence (subscription null) for a charged offer',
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
    const result = await this.activation.activate(tenantId, actor, dto);
    // SubscriptionGuard may hold this tenant's earlier 402 snapshot for 60 s.
    await this.subscriptionCache.invalidateTenantCache(tenantId);
    return result;
  }

  @Post('trials')
  @SkipIdempotency()
  @UseGuards(PlatformOperatorGrantGuard)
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
    const live = (tx?: Prisma.TransactionClient) =>
      this.authority.assert(actor, 'saas.trial.start', req, undefined, tx);
    await live();
    return this.trials.start(tenantId, actor, dto, undefined, live);
  }
}
