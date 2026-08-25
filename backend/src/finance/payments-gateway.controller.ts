import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Req,
  UseGuards,
  BadRequestException,
} from '@nestjs/common';
import {
  ApiTags,
  ApiOperation,
  ApiParam,
  ApiBearerAuth,
  ApiHeader,
} from '@nestjs/swagger';
import { isUUID } from 'class-validator';
import { PaymentsGatewayService } from './payments-gateway.service';
import { FinanceBankService } from './finance-bank.service';
import {
  AirtelInitiateDto,
  BankInitiateDto,
  StripeRefundDto,
} from './dto/payments-gateway.dto';
import type { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PAYMENT_ROUTE_ROLES } from './payment-route-roles';
import { RequireMobileMoney } from './mobile-money-entitlement.guard';

// Payer-capable roles (mirrors FinanceGatewayPaymentsController). A student/
// parent can only ever touch their OWN payment: initiate/status are anchored to
// their own invoice server-side, and by-reference scopes to their student_ids.
// Refunds are a staff-only money-movement action — never parent/student.
const REFUND_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

function firstHeader(value: string | string[] | undefined): string | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate?.trim() || undefined;
}

function refundOperationId(req: AuthenticatedRequest): string | undefined {
  const headers = req.headers ?? {};
  return firstHeader(
    headers['idempotency-key'] ?? headers['x-idempotency-key'],
  );
}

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
  @ApiParam({ name: 'reference' })
  byReference(
    @Param('reference') reference: string,
    @Req() req: AuthenticatedRequest,
  ) {
    return this.service.findByReference(
      req.user.sub,
      reference,
      req.authorizedRoles ?? [],
    );
  }

  @Post('airtel/initiate')
  @RequireMobileMoney()
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({ summary: 'Initiate an Airtel Money payment' })
  airtel(@Body() dto: AirtelInitiateDto, @Req() req: AuthenticatedRequest) {
    return this.service.airtelInitiate(
      req.user.sub,
      dto,
      req.authorizedRoles ?? [],
    );
  }

  @Post('bank/initiate')
  @Roles(...PAYMENT_ROUTE_ROLES)
  @ApiOperation({
    summary: 'Record a pending bank-transfer payment for an invoice',
  })
  bankInitiate(@Body() dto: BankInitiateDto, @Req() req: AuthenticatedRequest) {
    return this.bank.bankInitiate(req.user.sub, dto, req.authorizedRoles ?? []);
  }

  @Post('stripe/refund')
  @Roles(...REFUND_ROLES)
  @ApiOperation({ summary: 'Refund a Stripe payment' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Client-generated UUID retained across retries of one refund',
  })
  stripeRefund(@Body() dto: StripeRefundDto, @Req() req: RoleScopedRequest) {
    const operationId = refundOperationId(req);
    if (!operationId || !isUUID(operationId, '4')) {
      throw new BadRequestException(
        'Idempotency-Key must be a client-generated UUID v4',
      );
    }
    return this.service.stripeRefund(
      req.user.sub,
      dto,
      operationId,
      req.organizationScope,
    );
  }
}
