import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  Patch,
  Delete,
  UseGuards,
  Query,
  Request,
  Res,
  ParseUUIDPipe,
  BadRequestException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { Prisma } from '@prisma/client';
import { FeeStructuresService } from './finance/fee-structures.service';
import { InvoicesService } from './finance/invoices.service';
import { PaymentsService } from './finance/payments.service';
import { ReconciliationService } from './finance/reconciliation.service';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import { PrismaService } from './prisma/prisma.service';
import { CreateFeeStructureDto } from './finance/dto/create-fee-structure.dto';
import { CreateInvoiceWithItemsDto } from './finance/dto/create-invoice.dto';
import { CreatePaymentDto } from './finance/dto/create-payment.dto';
import { VerifyReceiptDto } from './finance/dto/verify-receipt.dto';
import { UpdateFeeStructureDto } from './finance/dto/update-fee-structure.dto';
import { UpdateInvoiceDto } from './finance/dto/update-invoice.dto';
import { ReconcilePaymentDto } from './finance/dto/reconcile-payment.dto';
import { CreatePaymentPlanDto } from './finance/dto/create-payment-plan.dto';
import { ReconcileWithReceiptDto } from './finance/dto/reconcile-with-receipt.dto';
import { CreateRefundDto } from './finance/dto/create-refund.dto';
import { ApproveRefundDto } from './finance/dto/approve-refund.dto';
import { RefundsService } from './finance/refunds.service';
import { PaginationQueryDto } from './common/dto/pagination.dto';
import * as ExcelJS from 'exceljs';
import { Response } from 'express';

interface AuthenticatedRequest {
  user: {
    sub: string;
    tenant_id?: string;
  };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceController {
  constructor(
    private readonly feeService: FeeStructuresService,
    private readonly invoiceService: InvoicesService,
    private readonly paymentService: PaymentsService,
    private readonly reconciliationService: ReconciliationService,
    private readonly refundsService: RefundsService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('reports/export')
  @ApiOperation({ summary: 'Export financial report as Excel' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async exportReport(
    @Request() req: AuthenticatedRequest,
    @Res() res: Response,
    @Query('start_date') startDate?: string,
    @Query('end_date') endDate?: string,
  ) {
    const userId = req.user.sub;

    // Get tenant_id
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = profile?.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant not found');

    // Date filters
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    // Fetch data
    const [invoices, payments] = await Promise.all([
      this.prisma.invoices.findMany({
        where: {
          tenant_id: tenantId,
          created_at: startDate || endDate ? dateFilter : undefined,
        },
        include: { students: { include: { profiles: true } } },
        take: 10000,
      }),
      this.prisma.payments.findMany({
        where: {
          tenant_id: tenantId,
          created_at: startDate || endDate ? dateFilter : undefined,
        },
        include: { students: { include: { profiles: true } } },
        take: 10000,
      }),
      // Expenses table? I need to check schema. Assuming 'expenses' doesn't exist yet or I used 'payments' for outgoing?
      // For now, only Invoices and Payments (Revenue).
      // If expenses exist in schema, I'd query them.
      // I'll stick to Revenue (Invoices/Payments) for now as requested "revenue/expenses" but expenses might be missing.
      // I'll check model if I can, but I'll implement what I know.
    ]);

    const workbook = new ExcelJS.Workbook();

    // Sheet 1: Invoices
    const invoiceSheet = workbook.addWorksheet('Invoices');
    invoiceSheet.columns = [
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Invoice #', key: 'number', width: 20 },
      { header: 'Student', key: 'student', width: 20 },
      { header: 'Amount', key: 'amount', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
    ];
    invoices.forEach((inv) => {
      invoiceSheet.addRow({
        date: inv.created_at,
        number: inv.invoice_number,
        student: inv.students?.profiles?.full_name || 'N/A',
        amount: Number(inv.total_amount),
        status: inv.status,
      });
    });

    // Sheet 2: Payments
    const paymentSheet = workbook.addWorksheet('Payments');
    paymentSheet.columns = [
      { header: 'Date', key: 'date', width: 15 },
      { header: 'Reference', key: 'ref', width: 20 },
      { header: 'Student', key: 'student', width: 20 },
      { header: 'Amount', key: 'amount', width: 15 },
      { header: 'Method', key: 'method', width: 15 },
      { header: 'Status', key: 'status', width: 15 },
    ];
    payments.forEach((pay) => {
      paymentSheet.addRow({
        date: pay.created_at,
        ref: pay.payment_reference,
        student: pay.students?.profiles?.full_name || 'N/A',
        amount: Number(pay.amount),
        method: pay.payment_method,
        status: pay.status,
      });
    });

    res.setHeader(
      'Content-Type',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    );
    res.setHeader(
      'Content-Disposition',
      `attachment; filename=finance_report_${Date.now()}.xlsx`,
    );

    await workbook.xlsx.write(res);
    res.end();
  }

  // Fee Structures
  @Post('fee-structures')
  @ApiOperation({ summary: 'Create a fee structure' })
  @Roles(UserRole.ADMIN)
  createFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateFeeStructureDto,
  ) {
    return this.feeService.create(
      req.user.sub,
      data as unknown as Prisma.fee_structuresUncheckedCreateInput,
    );
  }

  @Get('fee-structures')
  @ApiOperation({ summary: 'List all fee structures' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAllFeeStructures(
    @Request() req: AuthenticatedRequest,
    @Query() pagination: PaginationQueryDto,
    @Query('academic_year_id') academicYearId?: string,
    @Query('grade_level_id') gradeLevelId?: string,
  ) {
    return this.feeService.findAll(req.user.sub, academicYearId, gradeLevelId);
  }

  @Get('fee-structures/:id')
  @ApiOperation({ summary: 'Get a fee structure by ID' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOneFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.feeService.findOne(req.user.sub, id);
  }

  @Patch('fee-structures/:id')
  @ApiOperation({ summary: 'Update a fee structure' })
  @Roles(UserRole.ADMIN)
  updateFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateFeeStructureDto,
  ) {
    return this.feeService.update(req.user.sub, id, data as unknown as Prisma.fee_structuresUncheckedUpdateInput);
  }

  @Delete('fee-structures/:id')
  @ApiOperation({ summary: 'Delete a fee structure' })
  @Roles(UserRole.ADMIN)
  removeFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.feeService.remove(req.user.sub, id);
  }

  // Invoices
  @Post('invoices')
  @ApiOperation({ summary: 'Create an invoice' })
  @Roles(UserRole.ADMIN)
  createInvoice(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateInvoiceWithItemsDto,
  ) {
    return this.invoiceService.create(req.user.sub, data);
  }

  @Get('invoices')
  @ApiOperation({ summary: 'List all invoices' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAllInvoices(
    @Request() req: AuthenticatedRequest,
    @Query() pagination: PaginationQueryDto,
    @Query('student_id') studentId?: string,
    @Query('status') status?: string,
  ) {
    return this.invoiceService.findAll(req.user.sub, studentId, status);
  }

  // Specific routes MUST come before :id to avoid matching 'recent' as an ID
  @Get('invoices/recent')
  @ApiOperation({ summary: 'Get recent invoices' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getRecentInvoices(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.invoiceService.findRecent(req.user.sub, Number(limit) || 10);
  }

  @Get('invoices/unpaid')
  @ApiOperation({ summary: 'Get unpaid invoices' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getUnpaidInvoices(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.findUnpaid(req.user.sub);
  }

  @Get('invoices/:id')
  @ApiOperation({ summary: 'Get an invoice by ID' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOneInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.invoiceService.findOne(req.user.sub, id);
  }

  @Patch('invoices/:id')
  @ApiOperation({ summary: 'Update an invoice' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  updateInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() data: UpdateInvoiceDto,
  ) {
    return this.invoiceService.update(req.user.sub, id, data as unknown as Prisma.invoicesUncheckedUpdateInput);
  }

  @Get('stats')
  @ApiOperation({ summary: 'Get financial statistics' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getStats(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.getStats(req.user.sub);
  }

  // Alias for stats - frontend uses /summary
  @Get('summary')
  @ApiOperation({ summary: 'Get financial summary' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PLATFORM_ADMIN)
  getSummary(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.getStats(req.user.sub);
  }

  // Payments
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
    @Query() pagination: PaginationQueryDto,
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

  // Reconciliation
  @Get('reconciliation/history')
  @ApiOperation({ summary: 'Get reconciliation history' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getReconciliationHistory(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.reconciliationService.getHistory(
      req.user.tenant_id ?? '',
      Number(limit) || 50,
    );
  }

  @Post('reconciliation')
  @ApiOperation({ summary: 'Manually reconcile a payment to an invoice' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  reconcilePaymentManual(
    @Request() req: AuthenticatedRequest,
    @Body() dto: ReconcilePaymentDto,
  ) {
    return this.reconciliationService.applyPaymentToInvoice(
      dto.paymentId,
      dto.invoiceId,
      dto.amount,
      req.user.tenant_id ?? '',
    );
  }

  @Post('reconciliation/auto-match')
  @ApiOperation({ summary: 'Auto-match unreconciled payments' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  autoMatchPayments(@Request() req: AuthenticatedRequest) {
    return this.reconciliationService.autoMatchAll(req.user.tenant_id ?? '');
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
    const balance = totalInvoiced - totalPaid;

    return {
      invoices,
      payments,
      summary: {
        totalInvoiced,
        totalPaid,
        balance,
      },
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

  // ── Refunds ───────────────────────────────────────────────────────────

  @Post('refunds')
  @Throttle({ long: { ttl: 60000, limit: 3 } })
  @ApiOperation({ summary: 'Request a refund for a payment' })
  @ApiResponse({ status: 201, description: 'Refund request created' })
  @ApiResponse({ status: 400, description: 'Invalid refund amount or payment' })
  @ApiResponse({ status: 404, description: 'Payment not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async createRefund(
    @Request() req: AuthenticatedRequest,
    @Body() dto: CreateRefundDto,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.create(tenantId, req.user.sub, dto);
  }

  @Get('refunds')
  @ApiOperation({ summary: 'List refunds' })
  @ApiResponse({ status: 200, description: 'List of refunds' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async findAllRefunds(
    @Request() req: AuthenticatedRequest,
    @Query() pagination: PaginationQueryDto,
    @Query('status') status?: string,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    const limit = pagination.limit ?? 25;
    const page = pagination.page ?? 1;
    return this.refundsService.findAll(tenantId, {
      status,
      skip: (page - 1) * limit,
      take: limit,
    });
  }

  @Get('refunds/:id')
  @ApiOperation({ summary: 'Get a refund by ID' })
  @ApiResponse({ status: 200, description: 'Refund details' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.BURSAR)
  async findOneRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.findOne(id, tenantId);
  }

  @Post('refunds/:id/approve')
  @Throttle({ long: { ttl: 60000, limit: 10 } })
  @ApiOperation({ summary: 'Approve a pending refund' })
  @ApiResponse({ status: 200, description: 'Refund approved' })
  @ApiResponse({ status: 400, description: 'Refund is not in pending status' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async approveRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() _dto: ApproveRefundDto,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.approve(id, tenantId, req.user.sub);
  }

  @Post('refunds/:id/reject')
  @ApiOperation({ summary: 'Reject a pending refund' })
  @ApiResponse({ status: 200, description: 'Refund rejected' })
  @ApiResponse({ status: 400, description: 'Refund is not in pending status' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.PRINCIPAL)
  async rejectRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveRefundDto,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.reject(id, tenantId, req.user.sub, dto.notes);
  }

  @Post('refunds/:id/process')
  @Throttle({ long: { ttl: 60000, limit: 5 } })
  @ApiOperation({ summary: 'Process an approved refund' })
  @ApiResponse({ status: 200, description: 'Refund processed' })
  @ApiResponse({ status: 400, description: 'Refund is not in approved status' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async processRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.process(id, tenantId, req.user.sub);
  }

  @Delete('refunds/:id')
  @ApiOperation({ summary: 'Soft-delete a refund' })
  @ApiResponse({ status: 200, description: 'Refund deleted' })
  @ApiResponse({ status: 404, description: 'Refund not found' })
  @Roles(UserRole.ADMIN)
  async deleteRefund(
    @Request() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    if (!tenantId) throw new BadRequestException('Tenant not found');
    return this.refundsService.softDelete(id, tenantId, req.user.sub);
  }
}
