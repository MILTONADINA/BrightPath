import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  ParseUUIDPipe,
  UseGuards,
  Request,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiForbiddenResponse,
} from '@nestjs/swagger';
import { FinancialService } from './financial.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';
import type { RoleScopedRequest } from '../auth/roles.guard';
import { resolveParentScope } from './financial-child-scope.helper';
import { FinancialMpesaPrompt } from './financial-mpesa-prompt-admission.guard';
import { mpesaAdmissionArg } from './financial-mpesa-dispatch-admission.helper';
import { RecordPaymentDto } from './record-payment.dto';
import { InitiateMpesaPaymentDto } from './initiate-mpesa-payment.dto';
import { FinanceStatsResponseDto } from '../finance/dto/finance-stats-response.dto';
import { FinancialPaymentListQueryDto } from './financial-list-query.dto';
import { FinancialPaymentPageResponseDto } from './financial-ledger-response.dto';
import { requireTenantId } from '../common/require-tenant-id';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';
import { LegacySettlementDelegationService } from '../finance/legacy-settlement-delegation.service';
import { settlementCallerArg } from '../finance/finance-route-args.helper';
import { FinanceAdjustmentsSettlementResponseDto } from '../finance-adjustments/dto/finance-adjustments-settlement.dto';

export { RecordPaymentDto } from './record-payment.dto';
export { InitiateMpesaPaymentDto } from './initiate-mpesa-payment.dto';

@ApiTags('Financial')
@ApiBearerAuth('supabase-jwt')
@ApiUnauthorizedResponse({ description: 'Unauthorized' })
@ApiForbiddenResponse({ description: 'Forbidden' })
@Controller('financial')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancialController {
  constructor(
    private readonly financialService: FinancialService,
    private readonly settlements: LegacySettlementDelegationService,
  ) {}

  // ---- Stats ----
  @Get('stats')
  @ApiOperation({ summary: 'Get fee statistics' })
  @ApiOkResponse({ type: FinanceStatsResponseDto })
  @Roles('admin', 'bursar', 'principal')
  getFeeStats(@Request() req: RoleScopedRequest) {
    // tenant from the JWT (never the user id); null -> '' fails closed so a
    // missing tenant can't drop the filter and return every tenant's rows.
    return this.financialService.getFeeStats(
      requireTenantId(req.user.tenant_id),
      req.organizationScope,
    );
  }

  @Post('payments')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Record a payment' })
  @Roles('admin', 'bursar')
  @ApiCreatedResponse({ type: FinanceAdjustmentsSettlementResponseDto })
  @LegacyFinanceWriterRoute()
  recordPayment(
    @Request() req: RoleScopedRequest,
    @Body() body: RecordPaymentDto,
  ): Promise<FinanceAdjustmentsSettlementResponseDto> {
    return this.settlements.recordFinancialPayment(
      settlementCallerArg(req),
      body,
    );
  }

  @Get('payments')
  @ApiOperation({ summary: 'List payments' })
  @ApiOkResponse({ type: FinancialPaymentPageResponseDto })
  @Roles('admin', 'bursar', 'principal')
  findAllPayments(
    @Request() req: RoleScopedRequest,
    @Query() query: FinancialPaymentListQueryDto,
  ) {
    return this.financialService.findAllPayments(
      requireTenantId(req.user.tenant_id),
      { ...query },
      req.organizationScope,
    );
  }

  @Get('payments/:id/receipt')
  @ApiOperation({ summary: 'Get payment receipt' })
  @Roles('admin', 'bursar', 'principal', 'parent')
  getReceipt(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    // R55-01: :id is a PAYMENT id — resolveParentScope clamps to OWN children.
    return this.financialService.getReceipt(
      requireTenantId(req.user.tenant_id),
      id,
      resolveParentScope(req),
      req.organizationScope,
    );
  }
  @Post('mpesa/stk-push')
  @FinancialMpesaPrompt()
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: 'Initiate M-Pesa STK push payment' })
  @ApiCreatedResponse()
  @Roles('admin', 'bursar', 'parent')
  initiateMpesaPayment(
    @Request() req: RoleScopedRequest,
    @Body() body: InitiateMpesaPaymentDto,
  ) {
    return this.financialService.initiateMpesaPayment(
      requireTenantId(req.user.tenant_id),
      req.user.sub,
      body,
      req.authorizedRoles ?? req.userRoles ?? [],
      mpesaAdmissionArg(req),
    );
  }

  @Get('mpesa/status/:checkoutRequestId')
  @ApiOperation({ summary: 'Check M-Pesa payment status by CheckoutRequestID' })
  @Roles('admin', 'bursar', 'parent')
  checkMpesaStatus(
    @Request() req: RoleScopedRequest,
    @Param('checkoutRequestId') checkoutRequestId: string,
  ) {
    // R55-02: clamp parent/student to OWN children (same as receipt sibling).
    return this.financialService.checkMpesaStatus(
      requireTenantId(req.user.tenant_id),
      checkoutRequestId,
      resolveParentScope(req),
      req.organizationScope,
    );
  }
}
