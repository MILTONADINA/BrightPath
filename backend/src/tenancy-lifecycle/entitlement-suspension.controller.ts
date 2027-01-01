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
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import type { Prisma } from '@prisma/client';
import { Request } from 'express';
import { SkipIdempotency } from '../common/skip-idempotency.decorator';
import { ProjectedResponse } from '../common/validation/response-projection';
import { SupabaseGuard } from '../auth/supabase.guard';
import { PlatformOperatorGrantGuard } from '../platform/platform-operator-grant.guard';
import {
  TenancyLifecycleLiftSuspensionDto,
  TenancyLifecycleSuspendEntitlementsDto,
  TenancyLifecycleSuspensionChoicesDto,
  TenancyLifecycleSuspensionResponseDto,
} from './dto/entitlement-suspension.dto';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { EntitlementSuspensionService } from './entitlement-suspension.service';

/**
 * BP-SAAS-SUSPEND-001 operator transitions (feature 36 FR-010). Control-plane:
 * the tenant and subscription are path subjects chosen by an operator holding
 * the separately granted `saas.suspend` capability plus a purpose-bound
 * step-up. SUSPEND is disabled in FIRST_SCHOOL_PORTAL_V1 (list C); the default
 * grant source answers no, so both routes refuse with no effect.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@ApiNotFoundResponse({
  description: 'Tenant, subscription or suspension not found',
})
@Controller(
  'platform/tenants/:tenantId/subscriptions/:subscriptionId/suspensions',
)
@UseGuards(SupabaseGuard, PlatformOperatorGrantGuard)
export class EntitlementSuspensionController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly suspensions: EntitlementSuspensionService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Suspensions in force, for the lift control' })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'subscriptionId', format: 'uuid' })
  @ProjectedResponse(TenancyLifecycleSuspensionChoicesDto)
  async inForce(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    await this.authority.assertGranted(actor, 'saas.suspend');
    return this.suspensions.inForce(tenantId, subscriptionId, actor);
  }

  @Post()
  @SkipIdempotency()
  @ApiOperation({
    summary:
      'Suspend dependent entitlements at an explicit effective time (ENTITLEMENT_SUSPEND)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'subscriptionId', format: 'uuid' })
  @ApiCreatedResponse({
    type: TenancyLifecycleSuspensionResponseDto,
    description: 'Suspension recorded (replay returns it)',
  })
  @ApiConflictResponse({
    description:
      'ENTITLEMENT.SUSPENSION.CONFLICT, ENTITLEMENT.OPERATION_MAP.UNAVAILABLE or intent reuse',
  })
  async suspend(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Body() dto: TenancyLifecycleSuspendEntitlementsDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    const live = this.liveSuspendAuthority(actor, req);
    await live();
    return this.suspensions.suspend(
      tenantId,
      subscriptionId,
      actor,
      dto,
      undefined,
      live,
    );
  }

  @Post(':suspensionId/lift')
  @SkipIdempotency()
  @ApiOperation({
    summary:
      'Lift a suspension at an explicit effective time (ENTITLEMENT_SUSPEND_LIFT)',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'subscriptionId', format: 'uuid' })
  @ApiParam({ name: 'suspensionId', format: 'uuid' })
  @ApiCreatedResponse({
    type: TenancyLifecycleSuspensionResponseDto,
    description:
      'Suspension lifted, or the recorded state for a concurrent loser',
  })
  @ApiConflictResponse({ description: 'Intent reuse with a different request' })
  async lift(
    @Param('tenantId', ParseUUIDPipe) tenantId: string,
    @Param('subscriptionId', ParseUUIDPipe) subscriptionId: string,
    @Param('suspensionId', ParseUUIDPipe) suspensionId: string,
    @Body() dto: TenancyLifecycleLiftSuspensionDto,
    @Req() req: Request,
  ) {
    const actor = requestGrantPrincipalId(req);
    const live = this.liveSuspendAuthority(actor, req);
    await live();
    return this.suspensions.lift(
      tenantId,
      subscriptionId,
      suspensionId,
      actor,
      dto,
      undefined,
      live,
    );
  }

  /** The route's question, asked before and again after the lock. */
  private liveSuspendAuthority(actor: string, req: Request) {
    return (tx?: Prisma.TransactionClient) =>
      this.authority.assert(actor, 'saas.suspend', req, undefined, tx);
  }
}
