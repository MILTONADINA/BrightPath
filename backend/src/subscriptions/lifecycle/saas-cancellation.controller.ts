import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import type { AuthenticatedRequest } from '../../auth/authenticated-request.interface';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { SkipSubscription } from '../../common/decorators/skip-subscription.decorator';
import { ReplayedThrough } from '../../common/interceptors/idempotency.interceptor';
import { requestGrantPrincipalId } from '../../common/request-identity';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { CatalogueOperation } from '../release/release-operation.decorator';
import { ReleaseOperationGuard } from '../release/release-operation.guard';
import { SaasLifecycleCancellationDto } from './dto/saas-lifecycle.dto';
import { SaasLifecycleCancellationViewDto } from './dto/saas-lifecycle-response.dto';
import { cancellationReplayView } from './saas-cancellation-authority.helper';
import { lifecycleActor } from './saas-lifecycle-actor.helper';
import { SaasCancellationService } from './saas-cancellation.service';

/**
 * Feature 93 cancellation (US-93.6) - the target of the prototype
 * POST /entitlements/subscription/cancel. Tenant-scoped to the caller's own
 * tenant; disabled until the release profile admits saas.subscription.cancel.
 */
@ApiTags('Subscription')
@ApiBearerAuth('supabase-jwt')
@Controller('subscription')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard, ReleaseOperationGuard)
@Roles(UserRole.ADMIN, UserRole.OWNER)
export class SaasCancellationController {
  constructor(private readonly cancellations: SaasCancellationService) {}

  @Post('cancellations')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @CatalogueOperation('saas.subscription.cancel')
  @ReplayedThrough(cancellationReplayView)
  @ApiOperation({
    summary: 'Cancel future service at an explicit effective time',
  })
  @ApiCreatedResponse({ type: SaasLifecycleCancellationViewDto })
  cancel(
    @Body() dto: SaasLifecycleCancellationDto,
    @Req() req: Request,
  ): ReturnType<SaasCancellationService['cancel']> {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      throw new DomainException(
        ErrorCode.AUTH_TENANT_MISMATCH,
        'No tenant context',
      );
    }
    const actor = lifecycleActor(req, 'school_admin');
    // A support session must not cancel as the person it impersonates.
    requestGrantPrincipalId(req);
    return this.cancellations.cancel(
      tenantId,
      dto,
      actor,
      (req.user as AuthenticatedRequest['user']).sessionId ?? null,
    );
  }
}
