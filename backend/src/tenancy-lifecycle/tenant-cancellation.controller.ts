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
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Request } from 'express';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import {
  TenancyLifecycleCancelServiceDto,
  TenancyLifecycleCancellationResponseDto,
} from './dto/tenant-cancellation.dto';
import { TenancyLifecycleAuthority } from './tenancy-lifecycle-authority.port';
import { TenantCancellationService } from './tenant-cancellation.service';

/**
 * BP-TENANT-CANCEL-001 operator transition (feature 36 FR-018): cancel
 * commercial service, distinct from deletion. Operator-only here; a tenant
 * administrator request path is not built (policy does not yet allow one).
 * CANCEL is disabled in FIRST_SCHOOL_PORTAL_V1 (list C): the default grant
 * source answers no, so this refuses with no effect.
 */
@ApiTags('Tenancy Lifecycle')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({
  description: 'LIFECYCLE.OPERATION.NOT_GRANTED or LIFECYCLE.STEP_UP.REQUIRED',
})
@ApiNotFoundResponse({ description: 'Tenant or subscription not found' })
@Controller('platform/tenants/:tenantId/cancellations')
@UseGuards(SupabaseGuard, RolesGuard)
@Roles(UserRole.PLATFORM_ADMIN)
export class TenantCancellationController {
  constructor(
    private readonly authority: TenancyLifecycleAuthority,
    private readonly cancellations: TenantCancellationService,
  ) {}

  @Post()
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
    await this.authority.assert(actor, 'tenant.cancel');
    return this.cancellations.cancel(tenantId, actor, dto);
  }
}
