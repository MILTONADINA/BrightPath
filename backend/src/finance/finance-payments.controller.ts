import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Query,
  UseGuards,
  Request,
  ParseUUIDPipe,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import {
  ApiTags,
  ApiOperation,
  ApiBearerAuth,
  ApiCreatedResponse,
} from '@nestjs/swagger';
import { PaymentsService } from './payments.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard, type RoleScopedRequest } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { SchoolCapabilityGuard } from '../auth/role-grants/school-capability.guard';
import { StaffStatementRead } from './finance-staff-read.decorator';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { ReconcileWithReceiptDto } from './dto/reconcile-with-receipt.dto';
import { PaymentsQueryDto } from './dto/payments-query.dto';
import { ApiFinancePaymentList } from './finance-list-docs.decorator';
import { ApiReconcilePayment } from './finance-reconcile-docs.decorator';
import { LegacyFinanceWriterRoute } from '../finance-adjustments/legacy/legacy-finance-writer.decorator';
import { LegacySettlementDelegationService } from './legacy-settlement-delegation.service';
import { FinanceAdjustmentsSettlementResponseDto } from '../finance-adjustments/dto/finance-adjustments-settlement.dto';
import { settlementCallerArg, uuidListArg } from './finance-route-args.helper';

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentsController {
  constructor(
    private readonly paymentService: PaymentsService,
    private readonly settlements: LegacySettlementDelegationService,
  ) {}
  @Post('payments')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Record a payment' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  @ApiCreatedResponse({ type: FinanceAdjustmentsSettlementResponseDto })
  @LegacyFinanceWriterRoute()
  createPayment(
    @Request() req: RoleScopedRequest,
    @Body() data: CreatePaymentDto,
  ): Promise<FinanceAdjustmentsSettlementResponseDto> {
    return this.settlements.recordCreatePayment(settlementCallerArg(req), data);
  }
  @Post('payments/:id/reconcile')
  @ApiReconcilePayment()
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  @LegacyFinanceWriterRoute()
  reconcilePayment(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReconcileWithReceiptDto,
  ) {
    return this.paymentService.reconcile(
      req.user.sub,
      id,
      dto.receiptNumber,
      req.organizationScope,
    );
  }
  @Get('payments')
  @ApiFinancePaymentList()
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  findAllPayments(
    @Request() req: RoleScopedRequest,
    @Query() query: PaymentsQueryDto,
  ) {
    const pagination = { limit: query.limit ?? 100, after: query.after };
    return this.paymentService.findAll(
      req.user.sub,
      query.student_id,
      query.status,
      query.method,
      query.start_date,
      query.end_date,
      pagination,
      req.organizationScope,
    );
  }
  @Get('payments/recent')
  @ApiOperation({ summary: 'Get recent payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  getRecentPayments(
    @Request() req: RoleScopedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.paymentService.findRecent(
      req.user.sub,
      Number(limit) || 10, // justified: bounded recent-row query limit, not money.
      req.organizationScope,
    );
  }
  @Get('payments/by-invoices')
  @ApiOperation({
    summary: 'Payments across a comma-separated invoiceIds list',
  })
  @Roles(
    UserRole.ADMIN,
    UserRole.FINANCE,
    UserRole.BURSAR,
    UserRole.STUDENT,
    UserRole.PARENT,
  )
  getPaymentsByInvoices(
    @Request() req: RoleScopedRequest,
    @Query('invoiceIds') invoiceIds?: string,
  ) {
    return this.paymentService.findByInvoiceIds(
      req.user.sub,
      uuidListArg(invoiceIds),
      req.authorizedRoles ?? req.userRoles ?? [],
      req.organizationScope,
    );
  }
  @Get('invoices/:id/payments')
  @ApiOperation({ summary: 'Payments recorded against an invoice' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  getInvoicePayments(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentService.findByInvoice(
      req.user.sub,
      id,
      req.organizationScope,
    );
  }

  @Get('payments/:id')
  @ApiOperation({ summary: 'Get a payment by ID' })
  @UseGuards(SchoolCapabilityGuard)
  @StaffStatementRead()
  findOnePayment(
    @Request() req: RoleScopedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentService.findOne(req.user.sub, id, req.organizationScope);
  }
}
