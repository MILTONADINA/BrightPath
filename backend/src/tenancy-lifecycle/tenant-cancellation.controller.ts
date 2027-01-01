import { requestGrantPrincipalId } from '../common/request-identity';
import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiOkResponse,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import {
  OwnerCancellationReviewDto,
  TenancyLifecycleCancelServiceDto,
  TenancyLifecycleCancellationResponseDto,
} from './dto/tenant-cancellation.dto';
import {
  ownPathTenant,
  TenancyLifecycleAuthority,
} from './tenancy-lifecycle-authority.port';
import { TenantCancellationService } from './tenant-cancellation.service';

/**
 * BP-TENANT-CANCEL-001 transition (feature 36 FR-018): cancel commercial
 * service, distinct from deletion. Its holder is the recorded owner of the
 * caller's own tenant (feature 30 FR-050), never a role name. CANCEL is
 * disabled in FIRST_SCHOOL_PORTAL_V1 (list C), and with no owner record bound
 * this refuses with no effect.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@ApiNotFoundResponse({ description: 'Tenant or subscription not found' })
@Controller('platform/tenants/:tenantId/cancellations')
@UseGuards(SupabaseGuard)
export class TenantCancellationController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly cancellations: TenantCancellationService,
  ) {}

  @Get()
  @ApiOperation({
    summary: 'Review the current terms before cancelling service',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiOkResponse({ type: OwnerCancellationReviewDto })
  async review(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Req() req: Request,
  ): Promise<OwnerCancellationReviewDto> {
    const actor = requestGrantPrincipalId(req);
    const own = ownPathTenant(req, tenantId, 'tenant.cancel');
    await this.authority.assert(actor, 'tenant.cancel', req, own);
    return this.cancellations.review(own);
  }

  @Post()
  @SkipIdempotency()
  @ApiOperation({
    summary:
      'Cancel commercial service under the approved policy (TENANT_CANCEL); not deletion',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiCreatedResponse({
    type: TenancyLifecycleCancellationResponseDto,
    description:
      'Cancellation recorded with an explicit billing-stop state (replay returns the same cancellation)',
  })
  @ApiConflictResponse({
    description:
      'TENANT.CANCELLATION.POLICY_UNAVAILABLE, TENANT.CANCELLATION.CONFLICT, TENANT.CANCELLATION.STATUS_REFUSED or intent reuse',
  })
  async cancel(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Body() dto: TenancyLifecycleCancelServiceDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    const own = ownPathTenant(req, tenantId, 'tenant.cancel');
    await this.authority.assert(actor, 'tenant.cancel', req, own);
    return this.cancellations.cancel(own, actor, dto, (tx) =>
      this.authority.assert(actor, 'tenant.cancel', req, own, tx),
    );
  }
}
