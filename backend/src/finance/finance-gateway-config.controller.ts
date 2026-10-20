import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinanceGatewaySettingsService } from './finance-gateway-settings.service';
import { GatewayConfigDto } from './dto/gateway-config.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { MobileMoneyEntitlementGuard } from './mobile-money-entitlement.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';

const ADMIN_FIN = [UserRole.ADMIN, UserRole.FINANCE];
const tenantArg = (req: RoleScopedRequest): string[] =>
  req.tenantId === undefined ? [] : [req.tenantId];

// Provider slug whitelist for the generic Integrations route — keys come from
// the country payment-gateway presets the portal renders. Guards against an
// attacker writing arbitrary `gateway` rows via the path segment.
const GATEWAY_PROVIDERS = [
  'mpesa',
  'stripe',
  'paystack',
  'flutterwave',
  'airtel',
  'mtn',
  'bank_transfer',
  'cash',
] as const;

/**
 * Generic, provider-keyed payment-gateway config for the portal Integrations
 * page (one card per country payment gateway). Backed by the same encrypted,
 * tenant-scoped, secret-redacting service as the M-Pesa/Stripe settings routes.
 * tenant_id is derived from the JWT — never accepted from the client body.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance/settings/gateways')
@UseGuards(SupabaseGuard, RolesGuard, MobileMoneyEntitlementGuard)
export class FinanceGatewayConfigController {
  constructor(private readonly gateways: FinanceGatewaySettingsService) {}

  private sub(req: RoleScopedRequest): string {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'A tenant-wide finance role is required to administer payment gateways',
    );
    return requireActorId(req.user?.sub);
  }

  private provider(raw: string): string {
    const p = (raw ?? '').toLowerCase();
    if (!(GATEWAY_PROVIDERS as readonly string[]).includes(p)) {
      throw new BadRequestException('Unsupported payment gateway');
    }
    return p;
  }

  @Get(':provider')
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Get a payment gateway config (secrets redacted)' })
  @ApiParam({ name: 'provider', enum: GATEWAY_PROVIDERS })
  getGateway(
    @Req() req: RoleScopedRequest,
    @Param('provider') provider: string,
  ) {
    return this.gateways.get(
      this.sub(req),
      this.provider(provider),
      ...tenantArg(req),
    );
  }

  @Post(':provider')
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Upsert a payment gateway config' })
  @ApiParam({ name: 'provider', enum: GATEWAY_PROVIDERS })
  setGateway(
    @Req() req: RoleScopedRequest,
    @Param('provider') provider: string,
    @Body() dto: GatewayConfigDto,
  ) {
    const { config, ...flags } = dto;
    return this.gateways.upsert(
      this.sub(req),
      this.provider(provider),
      { ...(config ?? {}), ...flags },
      ...tenantArg(req),
    );
  }
}
