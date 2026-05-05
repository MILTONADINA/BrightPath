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
  BadRequestException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { PaymentsService } from './payments.service';
import { InvoicesService } from './invoices.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { VerifyReceiptDto } from './dto/verify-receipt.dto';
import { ReconcileWithReceiptDto } from './dto/reconcile-with-receipt.dto';
import { CreatePaymentPlanDto } from './dto/create-payment-plan.dto';
import { PaginationQueryDto } from '../common/dto/pagination.dto';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinancePaymentsController {
  constructor(
    private readonly paymentService: PaymentsService,
    private readonly invoiceService: InvoicesService,
  ) {}

  @Post('payments')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Record a payment' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  createPayment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreatePaymentDto,
  ) {
    return this.paymentService.create(
      req.user.sub,
      data as unknown as Prisma.paymentsUncheckedCreateInput,
    );
  }

  @Post('payments/:id/reconcile')
  @ApiOperation({ summary: 'Reconcile a payment with a receipt' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  reconcilePayment(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReconcileWithReceiptDto,
  ) {
    return this.paymentService.reconcile(req.user.sub, id, dto.receiptNumber);
  }

  @Get('payments')
  @ApiOperation({ summary: 'List all payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAllPayments(
    @Request() req: AuthenticatedRequest,
    @Query() _pagination: PaginationQueryDto,
    @Query('student_id') studentId?: string,
    @Query('status') status?: string,
    @Query('method') method?: string,
  ) {
    return this.paymentService.findAll(req.user.sub, studentId, status, method);
  }

  // Specific routes MUST come before :id to avoid matching 'recent' as an ID
  @Get('payments/recent')
  @ApiOperation({ summary: 'Get recent payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getRecentPayments(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.paymentService.findRecent(req.user.sub, Number(limit) || 10);
  }

  @Get('payments/unmatched')
  @ApiOperation({ summary: 'Get unmatched payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getUnmatchedPayments(@Request() req: AuthenticatedRequest) {
    return this.paymentService.findUnmatched(req.user.sub);
  }

  @Get('payments/:id')
  @ApiOperation({ summary: 'Get a payment by ID' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOnePayment(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.paymentService.findOne(req.user.sub, id);
  }

  @Get('students/:studentId/summary')
  @ApiOperation({ summary: 'Get financial summary for a student' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async getStudentFinancialSummary(
    @Request() req: AuthenticatedRequest,
    @Param('studentId', ParseUUIDPipe) studentId: string,
  ) {
    const [invoices, payments] = await Promise.all([
      this.invoiceService.findAll(req.user.sub, studentId),
      this.paymentService.findAll(req.user.sub, studentId),
    ]);
    const totalInvoiced = invoices.reduce(
      (sum, inv) => sum + Number(inv.total_amount || 0),
      0,
    );
    const totalPaid = payments.reduce(
      (sum, pay) => sum + Number(pay.amount || 0),
      0,
    );
    return {
      invoices,
      payments,
      summary: { totalInvoiced, totalPaid, balance: totalInvoiced - totalPaid },
    };
  }

  @Post('payments/verify-receipt')
  @ApiOperation({ summary: 'Verify receipt number uniqueness' })
  @Roles(UserRole.ADMIN, UserRole.BURSAR)
  async verifyReceiptUniqueness(
    @Body() dto: VerifyReceiptDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    const isUnique = await this.paymentService.verifyReceiptUniqueness(
      dto.receipt_number,
      tenantId,
    );
    return { unique: isUnique };
  }

  @Post('payment-plans')
  @ApiOperation({ summary: 'Create a payment plan' })
  @Roles(UserRole.ADMIN, UserRole.BURSAR, UserRole.PARENT)
  async createPaymentPlan(
    @Body() dto: CreatePaymentPlanDto,
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.paymentService.createPaymentPlan(tenantId, dto);
  }
}
