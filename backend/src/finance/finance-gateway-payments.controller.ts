import {
  Controller,
  Post,
  Body,
  Req,
  UseGuards,
  Get,
  Param,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiParam,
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
} from './dto/gateway-payment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { PAYMENT_ROUTE_ROLES } from './payment-route-roles';
import { RequireMobileMoney } from './mobile-money-entitlement.guard';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceGatewayPaymentsController {
  constructor(
    private readonly pay: FinanceGatewayPaymentsService,
    private readonly stripeSvc: FinanceGatewayStripeService,
    private readonly momo: FinanceMomoService,
    private readonly bankTransfer: BankTransferService,
  ) {}

  private sub(req: AuthenticatedRequest): string {
    return req.user?.sub ?? '';
  }

  @Post('mpesa/initiate')
  @RequireMobileMoney()
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Initiate an M-Pesa STK push' })
  mpesa(@Req() req: AuthenticatedRequest, @Body() dto: MpesaInitiateDto) {
    return this.pay.initiateMpesa(
      this.sub(req),
      dto,
      Date.now(),
      req.authorizedRoles ?? [],
    );
  }

  @Get('mpesa/status/:checkoutRequestId')
  @RequireMobileMoney()
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Poll the status of an M-Pesa STK push' })
  @ApiParam({ name: 'checkoutRequestId' })
  mpesaStatus(
    @Req() req: AuthenticatedRequest,
    @Param('checkoutRequestId') checkoutRequestId: string,
  ) {
    return this.pay.mpesaStatus(
      this.sub(req),
      checkoutRequestId,
      req.authorizedRoles ?? [],
    );
  }

  @Post('stripe/create-intent')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Create a Stripe payment intent' })
  stripe(@Req() req: AuthenticatedRequest, @Body() dto: StripeIntentDto) {
    return this.stripeSvc.createStripeIntent(
      this.sub(req),
      dto,
      req.authorizedRoles ?? [],
    );
  }

  @Post('payments/mtn/initiate')
  @RequireMobileMoney()
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Initiate an MTN MoMo payment' })
  mtn(@Req() req: AuthenticatedRequest, @Body() dto: MobileMoneyInitiateDto) {
    return this.momo.initiate(
      this.sub(req),
      'mtn',
      dto,
      req.authorizedRoles ?? [],
    );
  }

  @Post('payments/airtel/initiate')
  @RequireMobileMoney()
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Initiate an Airtel Money payment' })
  airtel(
    @Req() req: AuthenticatedRequest,
    @Body() dto: MobileMoneyInitiateDto,
  ) {
    return this.momo.initiate(
      this.sub(req),
      'airtel',
      dto,
      req.authorizedRoles ?? [],
    );
  }

  // Parent/student-readable: the tenant's ACTIVE bank accounts to transfer INTO,
  // limited to non-sensitive payer-facing fields (no balances/swift/transactions
  // — those stay on the FIN_ROLES /finance/bank-accounts endpoints). PAY_ROLES so
  // only payment-capable roles in the tenant can read it; tenant is from the JWT,
  // never a client param, so a payer only ever sees their OWN school's accounts.
  @Get('bank-transfer/accounts')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'List payable bank accounts for the caller tenant' })
  bankTransferAccounts(@Req() req: AuthenticatedRequest) {
    return this.bankTransfer.listPayableAccounts(this.sub(req));
  }

  // Parent/student self-service: record a PENDING bank transfer for admin
  // reconciliation. Ownership is enforced per-charge server-side (the same
  // assertCallerLinkedToInvoiceStudent the gateway initiators use), so a
  // parent/student can only record against their OWN child/self invoice.
  @Post('bank-transfer')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Record a pending bank-transfer payment' })
  bankTransferRecord(
    @Req() req: AuthenticatedRequest,
    @Body() dto: BankTransferDto,
  ) {
    return this.bankTransfer.recordBankTransfer(
      this.sub(req),
      dto,
      Date.now(),
      req.authorizedRoles ?? [],
    );
  }
}
