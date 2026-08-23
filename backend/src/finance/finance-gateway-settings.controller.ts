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
} from '@nestjs/swagger';
import { Request } from 'express';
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
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { RequireMobileMoney } from './mobile-money-entitlement.guard';

const ADMIN_FIN = [UserRole.ADMIN, UserRole.FINANCE];

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceGatewaySettingsController {
  constructor(
    private readonly gateways: FinanceGatewaySettingsService,
    private readonly gatewayRows: FinanceGatewaysService,
  ) {}

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Get('settings/mpesa')
  @RequireMobileMoney()
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Get M-Pesa gateway settings' })
  getMpesa(@Req() req: Request) {
    return this.gateways.get(this.sub(req), 'mpesa');
  }

  @Post('settings/mpesa')
  @RequireMobileMoney()
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Upsert M-Pesa gateway settings' })
  setMpesa(@Req() req: Request, @Body() dto: MpesaSettingsDto) {
    return this.gateways.upsert(this.sub(req), 'mpesa', { ...dto });
  }

  @Post('settings/mpesa/test')
  @RequireMobileMoney()
  // SG-29/BDB-13: read-style POST (connection probe, no resource created).
  @HttpCode(HttpStatus.OK)
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Test the M-Pesa connection' })
  testMpesa(@Req() req: Request) {
    return this.gateways.test(this.sub(req), 'mpesa');
  }

  @Get('settings/stripe')
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Get Stripe gateway settings' })
  getStripe(@Req() req: Request) {
    return this.gateways.get(this.sub(req), 'stripe');
  }

  @Post('settings/stripe')
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Upsert Stripe gateway settings' })
  setStripe(@Req() req: Request, @Body() dto: StripeSettingsDto) {
    return this.gateways.upsert(this.sub(req), 'stripe', { ...dto });
  }

  @Post('settings/stripe/test')
  // SG-29/BDB-13: read-style POST (connection probe, no resource created).
  @HttpCode(HttpStatus.OK)
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Test the Stripe connection' })
  testStripe(@Req() req: Request) {
    return this.gateways.test(this.sub(req), 'stripe');
  }

  @Post('payment-gateways/:gatewayId/configure')
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Store an encrypted config on a payment gateway' })
  @ApiParam({ name: 'gatewayId', format: 'uuid' })
  configure(
    @Req() req: Request,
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
    );
  }

  @Post('payment-gateways/:gatewayId/toggle')
  // state-change, creates no resource → 200 not 201.
  @HttpCode(HttpStatus.OK)
  @Roles(...ADMIN_FIN)
  @ApiOperation({ summary: 'Enable or disable a payment gateway' })
  @ApiParam({ name: 'gatewayId', format: 'uuid' })
  toggle(
    @Req() req: Request,
    @Param('gatewayId', ParseUUIDPipe) gatewayId: string,
    @Body() dto: ToggleGatewayDto,
  ) {
    return this.gatewayRows.toggle(this.sub(req), gatewayId, dto.enabled);
  }
}
