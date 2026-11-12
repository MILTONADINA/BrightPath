import { Controller, Post, Body, Req, UseGuards, Get, Param, Query } from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { FinanceGatewayPaymentsService } from './finance-gateway-payments.service';
import { FinanceGatewayStripeService } from './finance-gateway-stripe.service';
import { FinanceMomoService } from './finance-momo.service';
import { BankTransferService } from './bank-transfer.service';
import {
  MpesaInitiateDto,
  StripeIntentDto,
  MobileMoneyInitiateDto,
  BankTransferDto,
  PayableBankAccountsQueryDto,
} from './dto/gateway-payment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { PAYMENT_ROUTE_ROLES } from './payment-route-roles';
import { RequireMobileMoney } from './mobile-money-entitlement.guard';
import { MobileMoneyPrompt } from './legacy-prompt-admission.guard';
import { actorId, tenantArg } from './finance-route-args.helper';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceGatewayPaymentsController {
  constructor(
    private readonly pay: FinanceGatewayPaymentsService,
    private readonly stripeSvc: FinanceGatewayStripeService,
    private readonly momo: FinanceMomoService,
    private readonly bankTransfer: BankTransferService,
  ) {}
  private readonly sub = actorId;
  @Post('mpesa/initiate')
  @MobileMoneyPrompt('mpesa')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Initiate an M-Pesa STK push' })
  @ApiResponse({ status: 201, description: 'Created' })
  mpesa(@Req() req: RoleScopedRequest, @Body() dto: MpesaInitiateDto) {
    return this.pay.initiateMpesa(
      this.sub(req),
      dto,
      Date.now(),
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }
  @Get('mpesa/status/:checkoutRequestId')
  @RequireMobileMoney()
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Poll the status of an M-Pesa STK push' })
  @ApiParam({ name: 'checkoutRequestId' })
  mpesaStatus(
    @Req() req: RoleScopedRequest,
    @Param('checkoutRequestId') checkoutRequestId: string,
  ) {
    return this.pay.mpesaStatus(
      this.sub(req),
      checkoutRequestId,
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }
  @Post('stripe/create-intent')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Create a Stripe payment intent' })
  stripe(@Req() req: RoleScopedRequest, @Body() dto: StripeIntentDto) {
    return this.stripeSvc.createStripeIntent(
      this.sub(req),
      dto,
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }
  @Post('payments/mtn/initiate')
  @MobileMoneyPrompt('mtn')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Initiate an MTN MoMo payment' })
  @LegacyFinanceWriterRoute()
  mtn(@Req() req: RoleScopedRequest, @Body() dto: MobileMoneyInitiateDto) {
    return this.momo.initiate(
      this.sub(req),
      'mtn',
      dto,
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }
  @Post('payments/airtel/initiate')
  @MobileMoneyPrompt('airtel')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Initiate an Airtel Money payment' })
  @LegacyFinanceWriterRoute()
  airtel(@Req() req: RoleScopedRequest, @Body() dto: MobileMoneyInitiateDto) {
    return this.momo.initiate(
      this.sub(req),
      'airtel',
      dto,
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }
  @Get('bank-transfer/accounts')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'List bank accounts payable for one invoice' })
  bankTransferAccounts(
    @Req() req: RoleScopedRequest,
    @Query() query: PayableBankAccountsQueryDto,
  ) {
    return this.bankTransfer.listPayableAccounts(
      this.sub(req),
      query.invoice_id,
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }
  @Post('bank-transfer')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Record a pending bank-transfer payment' })
  bankTransferRecord(
    @Req() req: RoleScopedRequest,
    @Body() dto: BankTransferDto,
  ) {
    return this.bankTransfer.recordBankTransfer(
      this.sub(req),
      dto,
      Date.now(),
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }
}
