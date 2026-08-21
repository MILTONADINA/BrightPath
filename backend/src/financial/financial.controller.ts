import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Request,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request.interface';
import { resolveParentScope } from './financial-child-scope.helper';
import {
  IsNotEmpty,
  IsString,
  IsNumber,
  IsUUID,
  Min,
  Max,
} from 'class-validator';
import { RequireMobileMoney } from '../finance/mobile-money-entitlement.guard';
import { RecordPaymentDto } from './record-payment.dto';

export { RecordPaymentDto } from './record-payment.dto';

export class InitiateMpesaPaymentDto {
  @IsNotEmpty() @IsUUID() invoice_id!: string;
  @IsNotEmpty() @IsString() phone_number!: string;
  @IsNotEmpty() @IsNumber() @Min(0.01) @Max(10_000_000) amount!: number; // justified: INV-MONEY-002 — safe-integer guarded before Daraja/Decimal.
}

@ApiTags('Financial')
@ApiBearerAuth('supabase-jwt')
@Controller('financial')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancialController {
  constructor(private readonly financialService: FinancialService) {}

  // ---- Stats ----
  @Get('stats')
  @ApiOperation({ summary: 'Get fee statistics' })
  @Roles('admin', 'bursar', 'principal')
  getFeeStats(@Request() req: AuthenticatedRequest) {
    // tenant from the JWT (never the user id); null -> '' fails closed so a
    // missing tenant can't drop the filter and return every tenant's rows.
    return this.financialService.getFeeStats(req.user.tenant_id ?? '');
  }

  // ============================================================================
  // PAYMENTS
  // ============================================================================

  @Post('payments')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Record a payment' })
  @Roles('admin', 'bursar')
  recordPayment(
    @Request() req: AuthenticatedRequest,
    @Body() body: RecordPaymentDto,
  ) {
    return this.financialService.recordPayment(
      req.user.tenant_id ?? '',
      req.user.sub,
      body as unknown as Record<string, unknown>,
    );
  }

  @Get('payments')
  @ApiOperation({ summary: 'List all payments' })
  @Roles('admin', 'bursar', 'principal')
  findAllPayments(@Request() req: AuthenticatedRequest) {
    return this.financialService.findAllPayments(req.user.tenant_id ?? '', {});
  }

  @Get('payments/:id/receipt')
  @ApiOperation({ summary: 'Get payment receipt' })
  @Roles('admin', 'bursar', 'principal', 'parent')
  getReceipt(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    // R55-01: :id is a PAYMENT id — resolveParentScope clamps to OWN children.
    return this.financialService.getReceipt(
      req.user.tenant_id ?? '',
      id,
      resolveParentScope(req),
    );
  }

  // ============================================================================
  // M-PESA
  // ============================================================================

  @Post('mpesa/stk-push')
  @RequireMobileMoney()
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: 'Initiate M-Pesa STK push payment' })
  @Roles('admin', 'bursar', 'parent')
  initiateMpesaPayment(
    @Request() req: AuthenticatedRequest,
    @Body() body: InitiateMpesaPaymentDto,
  ) {
    return this.financialService.initiateMpesaPayment(
      req.user.tenant_id ?? '',
      req.user.sub,
      body as unknown as Record<string, unknown>,
      req.authorizedRoles ?? req.userRoles ?? [],
    );
  }

  @Get('mpesa/status/:checkoutRequestId')
  @ApiOperation({ summary: 'Check M-Pesa payment status by CheckoutRequestID' })
  @Roles('admin', 'bursar', 'parent')
  checkMpesaStatus(
    @Request() req: AuthenticatedRequest,
    @Param('checkoutRequestId') checkoutRequestId: string,
  ) {
    // R55-02: clamp parent/student to OWN children (same as receipt sibling).
    return this.financialService.checkMpesaStatus(
      req.user.tenant_id ?? '',
      checkoutRequestId,
      resolveParentScope(req),
    );
  }
}
