import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiBearerAuth,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { IntegrationsCountryConfigService } from './integrations-country-config.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import {
  ProviderCustodyCountryConfigDto,
  ProviderCustodyReconciliationParamDto,
  ProviderCustodyReconciliationViewDto,
} from './integrations-capability-status.helper';

/**
 * Read-only country payment-integration config and the US-73.6 reconcile view.
 *
 * The `:tenantId` path param is validated but the tenant is always resolved
 * from the JWT; the client value is never trusted. Both routes are reads with
 * no provider call and no effect. The reconcile view is deliberately NOT
 * behind ProviderCustodyAdmissionGuard: when evidence for a started effect
 * goes stale, new effects are refused by the decision policy, but the
 * least-privileged reconciliation path must stay reachable (FR-014).
 */
@ApiTags('Integrations')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('integrations')
@UseGuards(SupabaseGuard, RolesGuard)
export class IntegrationsCountryConfigController {
  constructor(private readonly service: IntegrationsCountryConfigService) {}

  @Get('country-config/:tenantId')
  @Roles(
    UserRole.ADMIN,
    UserRole.SCHOOL_ADMIN,
    UserRole.PRINCIPAL,
  )
  @ApiOperation({
    summary:
      "The tenant country's payment gateways; only decided operations are advertised",
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiResponse({
    status: 200,
    type: ProviderCustodyCountryConfigDto,
    description: 'Country config returned, or null when the tenant is unknown',
  })
  countryConfig(
    @Param('tenantId', ParseUUIDPipe) _tenantId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    // Tenant is derived from the JWT, never the path param.
    return this.service.countryConfig(req.user.sub);
  }

  @Get('country-config/:tenantId/reconciliation/:provider')
  // FR-002 (feature 92): the platform operator is denied school integration
  // content; the reconcile view is school-scoped from the JWT.
  @Roles(UserRole.ADMIN, UserRole.SCHOOL_ADMIN, UserRole.PRINCIPAL)
  @ApiOperation({
    summary:
      'Per-capability reconcile view: new effects versus reconciliation of a started effect',
  })
  @ApiParam({ name: 'tenantId', format: 'uuid' })
  @ApiParam({ name: 'provider', example: 'mpesa' })
  @ApiResponse({
    status: 200,
    type: ProviderCustodyReconciliationViewDto,
    description: 'Reconcile view returned, or null when the tenant is unknown',
  })
  reconciliation(
    @Param() params: ProviderCustodyReconciliationParamDto,
    @Req() req: AuthenticatedRequest,
  ) {
    // Tenant is derived from the JWT, never the path param.
    return this.service.reconciliationView(req.user.sub, params.provider);
  }
}
