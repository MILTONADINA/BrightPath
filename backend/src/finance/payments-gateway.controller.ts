import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiBody,
  ApiHeader,
  ApiOkResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { PaymentsGatewayService } from './payments-gateway.service';
import { FinanceBankService } from './finance-bank.service';
import {
  AirtelInitiateDto,
  BankInitiateDto,
  StripeRefundDto,
} from './dto/payments-gateway.dto';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PAYMENT_ROUTE_ROLES } from './payment-route-roles';
import { MobileMoneyPrompt } from './legacy-prompt-admission.guard';
import { PaymentByReferenceResponseDto } from './dto/payment-by-reference-response.dto';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';
import { disabledOperation } from '../finance-adjustments/legacy/legacy-finance-writer.guard';

// Payer-capable roles (mirrors FinanceGatewayPaymentsController). A student/
// parent can only ever touch their OWN payment: initiate/status are anchored to
// their own invoice server-side, and by-reference scopes to their student_ids.
// Refunds are a staff-only money-movement action — never parent/student.
const REFUND_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

const tenantArg = (req: RoleScopedRequest): string[] =>
  req.tenantId === undefined ? [] : [req.tenantId];

/**
 * `/payments/*` alias surface consumed by the portal's PaymentGateway
 * abstraction (StripeGateway / AirtelMoneyGateway). Thin — delegates to the
 * shared, fully-secured finance gateway services.
 */
@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('payments')
@UseGuards(SupabaseGuard, RolesGuard)
export class PaymentsGatewayController {
  constructor(
    private readonly service: PaymentsGatewayService,
    private readonly bank: FinanceBankService,
  ) {}

  @Get('by-reference/:reference')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({
    summary: 'Look up a payment by its gateway payment_reference',
  })
  @ApiOkResponse({ type: PaymentByReferenceResponseDto, nullable: true })
  @ApiParam({ name: 'reference' })
  byReference(
    @Param('reference') reference: string,
    @Req() req: RoleScopedRequest,
  ) {
    return this.service.findByReference(
      req.user.sub,
      reference,
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }

  @Post('airtel/initiate')
  @MobileMoneyPrompt('airtel')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Initiate an Airtel Money payment' })
  @ApiResponse({ status: 201, description: 'Created' })
  @LegacyFinanceWriterRoute()
  airtel(@Body() dto: AirtelInitiateDto, @Req() req: RoleScopedRequest) {
    return this.service.airtelInitiate(
      req.user.sub,
      dto,
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }

  @Post('bank/initiate')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({
    summary: 'Record a pending bank-transfer payment for an invoice',
  })
  @LegacyFinanceWriterRoute()
  bankInitiate(@Body() dto: BankInitiateDto, @Req() req: RoleScopedRequest) {
    return this.bank.bankInitiate(
      req.user.sub,
      dto,
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }

  // FR-029: no provider refund operation is admitted; answers the registered
  // 404 from the guard before any read and never reaches a provider writer.
  @Post('stripe/refund')
  @Roles(...REFUND_ROLES)
  @ApiOperation({
    summary: 'Refund a Stripe payment (disabled: no provider refund operation)',
  })
  // Released clients still send this header and body; both stay published
  // (INV-CONTRACT-032) but neither is read: the route performs no effect.
  @ApiHeader({
    name: 'Idempotency-Key',
    required: false,
    description: 'Accepted for released clients; the disabled route reads none',
  })
  @ApiBody({ type: StripeRefundDto, required: false })
  @LegacyFinanceWriterRoute()
  stripeRefund(): never {
    throw disabledOperation();
  }
}
