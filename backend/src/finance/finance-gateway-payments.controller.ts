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
import {
  MpesaInitiateDto,
  StripeIntentDto,
  MobileMoneyInitiateDto,
} from './dto/gateway-payment.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';

const PAY_ROLES = [
  UserRole.ADMIN,
  UserRole.FINANCE,
  UserRole.BURSAR,
  UserRole.PARENT,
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
}
