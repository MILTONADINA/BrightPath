import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { SupabaseGuard } from '../../auth/supabase.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { Roles, UserRole } from '../../auth/roles.decorator';
import { SkipSubscription } from '../../common/decorators/skip-subscription.decorator';
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { CatalogueOperation } from '../release/release-operation.decorator';
import { ReleaseOperationGuard } from '../release/release-operation.guard';
import { SaasLifecycleStandingResponseDto } from './dto/saas-lifecycle-read.dto';
import { SaasLifecycleReadService } from './saas-lifecycle-read.service';

/**
 * Feature 93 tenant billing standing (US-93.5, FR-010). The richer standing
 * view behind the portal's /settings/billing/standing page; the legacy
 * GET /entitlements/subscription is left untouched.
 *
 * Tenant scope is server-derived from the verified principal (req.user), never
 * from a query or body. @SkipSubscription keeps this read reachable while the
 * tenant is past-due or suspended: reading its own standing is a retained
 * minimum right (saas.subscription.read in MINIMUM_RIGHTS_OPERATIONS). The
 * route is still bound to its catalogue operation, so it stays disabled until
 * the active release profile admits that exact id (FR-003).
 */
@ApiTags('Subscription')
@ApiBearerAuth('supabase-jwt')
@Controller('subscription')
@SkipSubscription()
@UseGuards(SupabaseGuard, RolesGuard, ReleaseOperationGuard)
@Roles(UserRole.ADMIN, UserRole.OWNER)
export class SaasStandingTenantController {
  constructor(private readonly reads: SaasLifecycleReadService) {}

  @Get('standing')
  @CatalogueOperation('saas.subscription.read')
  @ApiOperation({
    summary:
      'Current subscription standing: state, term, effective times, policy version, payment and minimum-rights notice',
  })
  @ApiOkResponse({ type: SaasLifecycleStandingResponseDto })
  standing(@Req() req: Request) {
    const tenantId = req.user?.tenant_id;
    if (!tenantId) {
      throw new DomainException(
        ErrorCode.AUTH_TENANT_MISMATCH,
        'No tenant context',
      );
    }
    return this.reads.standing(tenantId);
  }
}
