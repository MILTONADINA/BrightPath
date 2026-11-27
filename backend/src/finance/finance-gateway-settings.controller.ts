import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Req,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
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
import { FinanceGatewaysService } from './finance-gateways.service';
import {
  MpesaSettingsDto,
  StripeSettingsDto,
} from './dto/gateway-settings.dto';
import { ToggleGatewayDto } from './dto/toggle-gateway.dto';
import { ConfigurePaymentGatewayDto } from './dto/configure-payment-gateway.dto';
import { assertConfigurableGatewayPayload } from './gateway-config-payload.helper';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RequireMobileMoney } from './mobile-money-entitlement.guard';
import { assertTenantWideOrganizationScope } from '../common/organization-scope.helper';
import { requireActorId } from '../common/require-actor-id';
const ADMIN_FIN = [UserRole.ADMIN, UserRole.FINANCE];
const tenantArg = (req: RoleScopedRequest): string[] =>
  req.tenantId === undefined ? [] : [req.tenantId];
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceGatewaySettingsController {
  constructor(
    private readonly gateways: FinanceGatewaySettingsService,
    private readonly gatewayRows: FinanceGatewaysService,
  ) {}
  private sub(req: RoleScopedRequest): string {
    assertTenantWideOrganizationScope(
      req.organizationScope,
      'A tenant-wide finance role is required to administer payment gateways',
    );
    return requireActorId(req.user?.sub);
  }
  @Get('settings/mpesa')
  @RequireMobileMoney()
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Get M-Pesa gateway settings' })
  getMpesa(@Req() req: RoleScopedRequest) {
    return this.gateways.get(this.sub(req), 'mpesa', ...tenantArg(req));
  }
  @Post('settings/mpesa')
  @RequireMobileMoney()
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Upsert M-Pesa gateway settings' })
  setMpesa(@Req() req: RoleScopedRequest, @Body() dto: MpesaSettingsDto) {
    return this.gateways.upsert(
      this.sub(req),
      'mpesa',
      { ...dto },
      ...tenantArg(req),
    );
  }
  @Post('settings/mpesa/test')
  @RequireMobileMoney()
  // SG-29/BDB-13: read-style POST (connection probe, no resource created).
  @HttpCode(HttpStatus.OK)
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Test the M-Pesa connection' })
  testMpesa(@Req() req: RoleScopedRequest) {
    return this.gateways.test(this.sub(req), 'mpesa', ...tenantArg(req));
  }
  @Get('settings/stripe')
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Get Stripe gateway settings' })
  getStripe(@Req() req: RoleScopedRequest) {
    return this.gateways.get(this.sub(req), 'stripe', ...tenantArg(req));
  }
  @Post('settings/stripe')
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Upsert Stripe gateway settings' })
  setStripe(@Req() req: RoleScopedRequest, @Body() dto: StripeSettingsDto) {
    return this.gateways.upsert(
      this.sub(req),
      'stripe',
      { ...dto },
      ...tenantArg(req),
    );
  }
  @Post('settings/stripe/test')
  // SG-29/BDB-13: read-style POST (connection probe, no resource created).
  @HttpCode(HttpStatus.OK)
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Test the Stripe connection' })
  testStripe(@Req() req: RoleScopedRequest) {
    return this.gateways.test(this.sub(req), 'stripe', ...tenantArg(req));
  }

  @Post('payment-gateways/:gatewayId/configure')
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Store an encrypted config on a payment gateway' })
  @ApiParam({ name: 'gatewayId', format: 'uuid' })
  configure(
    @Req() req: RoleScopedRequest,
    @Param('gatewayId', ParseUUIDPipe) gatewayId: string,
    // A CLASS metatype, not `Record<string, unknown>` — the built-in `Object`
    // metatype is skipped by ValidationPipe.toValidate(), so the global
    // whitelist/forbidNonWhitelisted pipe never ran on this body and Swagger
    // published no requestBody for the route.
    @Body() dto: ConfigurePaymentGatewayDto,
  ) {
    return this.gateways.configureGateway(
      this.sub(req),
      gatewayId,
      assertConfigurableGatewayPayload(dto),
      ...tenantArg(req),
    );
  }

  @Post('payment-gateways/:gatewayId/toggle')
  // state-change, creates no resource → 200 not 201.
  @HttpCode(HttpStatus.OK)
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Enable or disable a payment gateway' })
  @ApiParam({ name: 'gatewayId', format: 'uuid' })
  toggle(
    @Req() req: RoleScopedRequest,
    @Param('gatewayId', ParseUUIDPipe) gatewayId: string,
    @Body() dto: ToggleGatewayDto,
  ) {
    return this.gatewayRows.toggle(
      this.sub(req),
      gatewayId,
      dto.enabled,
      ...tenantArg(req),
    );
  }
}
