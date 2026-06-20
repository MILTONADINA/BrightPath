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
import { Request } from 'express';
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
import { Roles, UserRole } from '../auth/roles.decorator';

// R63: STUDENT is a first-class payer alongside PARENT. A logged-in student
// reaching the Flutter "Pay fees" flow must be able to initiate/poll an M-Pesa
// (and other gateway) charge against their OWN invoice — without STUDENT here
// every initiate/status call 403'd, killing the student payments flow. Ownership
// is still enforced per-charge: initiateMpesa runs assertCallerLinkedToInvoiceStudent
// (validateParentChildAccess, which includes the student-self check) against the
// invoice's own student, and mpesaStatus scopes via resolveAccessibleStudentIds
// (which already unions the student's own students.id) — so a student can only
// ever pay/probe their own fees, never another family's.
const PAY_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PARENT,
  UserRole.STUDENT,
];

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

  private sub(req: Request): string {
    return req.user?.sub ?? '';
  }

  @Post('mpesa/initiate')
  @Roles(...PAY_ROLES)
  @ApiOperation({ summary: 'Initiate an M-Pesa STK push' })
  mpesa(@Req() req: Request, @Body() dto: MpesaInitiateDto) {
    return this.pay.initiateMpesa(this.sub(req), dto, Date.now());
  }

  @Get('mpesa/status/:checkoutRequestId')
  @Roles(...PAY_ROLES)
  @ApiOperation({ summary: 'Poll the status of an M-Pesa STK push' })
  @ApiParam({ name: 'checkoutRequestId' })
  mpesaStatus(
    @Req() req: Request,
    @Param('checkoutRequestId') checkoutRequestId: string,
  ) {
    return this.pay.mpesaStatus(this.sub(req), checkoutRequestId);
  }

  @Post('stripe/create-intent')
  @Roles(...PAY_ROLES)
  @ApiOperation({ summary: 'Create a Stripe payment intent' })
  stripe(@Req() req: Request, @Body() dto: StripeIntentDto) {
    return this.stripeSvc.createStripeIntent(this.sub(req), dto);
  }

  @Post('payments/mtn/initiate')
  @Roles(...PAY_ROLES)
  @ApiOperation({ summary: 'Initiate an MTN MoMo payment' })
  mtn(@Req() req: Request, @Body() dto: MobileMoneyInitiateDto) {
    return this.momo.initiate(this.sub(req), 'mtn', dto);
  }

  @Post('payments/airtel/initiate')
  @Roles(...PAY_ROLES)
  @ApiOperation({ summary: 'Initiate an Airtel Money payment' })
  airtel(@Req() req: Request, @Body() dto: MobileMoneyInitiateDto) {
    return this.momo.initiate(this.sub(req), 'airtel', dto);
  }

  // Parent/student-readable: the tenant's ACTIVE bank accounts to transfer INTO,
  // limited to non-sensitive payer-facing fields (no balances/swift/transactions
  // — those stay on the FIN_ROLES /finance/bank-accounts endpoints). PAY_ROLES so
  // only payment-capable roles in the tenant can read it; tenant is from the JWT,
  // never a client param, so a payer only ever sees their OWN school's accounts.
  @Get('bank-transfer/accounts')
  @Roles(...PAY_ROLES)
  @ApiOperation({ summary: 'List payable bank accounts for the caller tenant' })
  bankTransferAccounts(@Req() req: Request) {
    return this.bankTransfer.listPayableAccounts(this.sub(req));
  }

  // Parent/student self-service: record a PENDING bank transfer for admin
  // reconciliation. Ownership is enforced per-charge server-side (the same
  // assertCallerLinkedToInvoiceStudent the gateway initiators use), so a
  // parent/student can only record against their OWN child/self invoice.
  @Post('bank-transfer')
  @Roles(...PAY_ROLES)
  @ApiOperation({ summary: 'Record a pending bank-transfer payment' })
  bankTransferRecord(@Req() req: Request, @Body() dto: BankTransferDto) {
    return this.bankTransfer.recordBankTransfer(this.sub(req), dto, Date.now());
  }
}
