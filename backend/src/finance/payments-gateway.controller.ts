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
  ApiOkResponse,
  ApiResponse,
} from '@nestjs/swagger';
import { isUUID } from 'class-validator';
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

// Payer-capable roles (mirrors FinanceGatewayPaymentsController). A student/
// parent can only ever touch their OWN payment: initiate/status are anchored to
// their own invoice server-side, and by-reference scopes to their student_ids.
// Refunds are a staff-only money-movement action — never parent/student.
const REFUND_ROLES = [UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR];

const tenantArg = (req: RoleScopedRequest): string[] =>
  req.tenantId === undefined ? [] : [req.tenantId];

function firstHeader(value: string | string[] | undefined): string | undefined {
  const candidate = Array.isArray(value) ? value[0] : value;
  return candidate?.trim() || undefined;
}

function refundOperationId(req: RoleScopedRequest): string | undefined {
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
  @LegacyFinanceWriterRoute(201)
  bankInitiate(@Body() dto: BankInitiateDto, @Req() req: RoleScopedRequest) {
    return this.bank.bankInitiate(
      req.user.sub,
      dto,
      req.authorizedRoles ?? [],
      ...tenantArg(req),
    );
  }

  @Post('stripe/refund')
  @Roles(...REFUND_ROLES)
  @ApiOperation({ summary: 'Refund a Stripe payment' })
  @ApiHeader({
    name: 'Idempotency-Key',
    required: true,
    description: 'Client-generated UUID retained across retries of one refund',
  })
  @LegacyFinanceWriterRoute(201)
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
      ...tenantArg(req),
    );
  }
}
