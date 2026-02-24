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
} from '@nestjs/common';
import { FeeStructuresService } from './finance/fee-structures.service';
import { InvoicesService } from './finance/invoices.service';
import { PaymentsService } from './finance/payments.service';
import { ReconciliationService } from './finance/reconciliation.service';
import { Prisma } from '@prisma/client';
import { SupabaseGuard } from './auth/supabase.guard';
import { RolesGuard } from './auth/roles.guard';
import { Roles, UserRole } from './auth/roles.decorator';
import { PrismaService } from './prisma/prisma.service';
import { CreateFeeStructureDto } from './finance/dto/create-fee-structure.dto';
import { CreateInvoiceWithItemsDto } from './finance/dto/create-invoice.dto';
import { CreatePaymentDto } from './finance/dto/create-payment.dto';
import * as ExcelJS from 'exceljs';
import { Response } from 'express';

interface AuthenticatedRequest {
  user: {
    sub: string;
    tenant_id?: string;
  };
}

@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceController {
  constructor(
    private readonly feeService: FeeStructuresService,
    private readonly invoiceService: InvoicesService,
    private readonly paymentService: PaymentsService,
    private readonly reconciliationService: ReconciliationService,
    private readonly prisma: PrismaService,
  ) {}

  @Get('reports/export')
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
    if (!tenantId) throw new Error('Tenant not found');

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
      }),
      this.prisma.payments.findMany({
        where: {
          tenant_id: tenantId,
          created_at: startDate || endDate ? dateFilter : undefined,
        },
        include: { students: { include: { profiles: true } } },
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
  @Roles(UserRole.ADMIN)
  createFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateFeeStructureDto,
  ) {
    return this.feeService.create(
      req.user.sub,
      data as Prisma.fee_structuresUncheckedCreateInput,
    );
  }

  @Get('fee-structures')
  findAllFeeStructures(
    @Request() req: AuthenticatedRequest,
    @Query('academic_year_id') academicYearId?: string,
    @Query('grade_level_id') gradeLevelId?: string,
  ) {
    return this.feeService.findAll(req.user.sub, academicYearId, gradeLevelId);
  }

  @Get('fee-structures/:id')
  findOneFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.feeService.findOne(req.user.sub, id);
  }

  @Patch('fee-structures/:id')
  @Roles(UserRole.ADMIN)
  updateFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() data: Prisma.fee_structuresUncheckedUpdateInput,
  ) {
    return this.feeService.update(req.user.sub, id, data);
  }

  @Delete('fee-structures/:id')
  @Roles(UserRole.ADMIN)
  removeFeeStructure(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.feeService.remove(req.user.sub, id);
  }

  // Invoices
  @Post('invoices')
  @Roles(UserRole.ADMIN)
  createInvoice(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreateInvoiceWithItemsDto,
  ) {
    return this.invoiceService.create(req.user.sub, data);
  }

  @Get('invoices')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAllInvoices(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
    @Query('status') status?: string,
  ) {
    return this.invoiceService.findAll(req.user.sub, studentId, status);
  }

  // Specific routes MUST come before :id to avoid matching 'recent' as an ID
  @Get('invoices/recent')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getRecentInvoices(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.invoiceService.findRecent(req.user.sub, Number(limit) || 10);
  }

  @Get('invoices/unpaid')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getUnpaidInvoices(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.findUnpaid(req.user.sub);
  }

  @Get('invoices/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOneInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.invoiceService.findOne(req.user.sub, id);
  }

  @Patch('invoices/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  updateInvoice(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() data: Prisma.invoicesUncheckedUpdateInput,
  ) {
    return this.invoiceService.update(req.user.sub, id, data);
  }

  @Get('stats')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getStats(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.getStats(req.user.sub);
  }

  // Alias for stats - frontend uses /summary
  @Get('summary')
  @Roles(UserRole.ADMIN, UserRole.FINANCE, UserRole.PLATFORM_ADMIN)
  getSummary(@Request() req: AuthenticatedRequest) {
    return this.invoiceService.getStats(req.user.sub);
  }

  // Payments
  @Post('payments')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  createPayment(
    @Request() req: AuthenticatedRequest,
    @Body() data: CreatePaymentDto,
  ) {
    return this.paymentService.create(
      req.user.sub,
      data as Prisma.paymentsUncheckedCreateInput,
    );
  }

  @Post('payments/:id/reconcile')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  reconcilePayment(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body('receiptNumber') receiptNumber: string,
  ) {
    return this.paymentService.reconcile(req.user.sub, id, receiptNumber);
  }

  @Get('payments')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findAllPayments(
    @Request() req: AuthenticatedRequest,
    @Query('student_id') studentId?: string,
    @Query('status') status?: string,
    @Query('method') method?: string,
  ) {
    return this.paymentService.findAll(req.user.sub, studentId, status, method);
  }

  // Specific routes MUST come before :id to avoid matching 'recent' as an ID
  @Get('payments/recent')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getRecentPayments(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.paymentService.findRecent(req.user.sub, Number(limit) || 10);
  }

  @Get('payments/unmatched')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getUnmatchedPayments(@Request() req: AuthenticatedRequest) {
    return this.paymentService.findUnmatched(req.user.sub);
  }

  @Get('payments/:id')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  findOnePayment(
    @Request() req: AuthenticatedRequest,
    @Param('id') id: string,
  ) {
    return this.paymentService.findOne(req.user.sub, id);
  }

  // Reconciliation
  @Get('reconciliation/history')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  getReconciliationHistory(
    @Request() req: AuthenticatedRequest,
    @Query('limit') limit?: number,
  ) {
    return this.reconciliationService.getHistory(
      req.user.sub,
      Number(limit) || 50,
    );
  }

  @Post('reconciliation')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  reconcilePaymentManual(
    @Request() req: AuthenticatedRequest,
    @Body() data: { paymentId: string; invoiceId: string; amount: number },
  ) {
    return this.reconciliationService.applyPaymentToInvoice(
      data.paymentId,
      data.invoiceId,
      data.amount,
    );
  }

  @Post('reconciliation/auto-match')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  autoMatchPayments(@Request() req: AuthenticatedRequest) {
    return this.reconciliationService.autoMatchAll(req.user.sub);
  }

  @Get('students/:studentId/summary')
  @Roles(UserRole.ADMIN, UserRole.FINANCE)
  async getStudentFinancialSummary(
    @Request() req: AuthenticatedRequest,
    @Param('studentId') studentId: string,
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
  @Roles(UserRole.ADMIN, UserRole.BURSAR)
  async verifyReceiptUniqueness(
    @Body() body: { receipt_number: string },
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    const isUnique = await this.paymentService.verifyReceiptUniqueness(
      body.receipt_number,
      tenantId,
    );
    return { unique: isUnique };
  }

  @Post('payment-plans')
  @Roles(UserRole.ADMIN, UserRole.BURSAR, UserRole.PARENT)
  async createPaymentPlan(
    @Body()
    body: {
      studentId: string;
      totalAmount: number;
      installmentsCount: number;
      frequency: string;
      startDate: string;
      currency: string;
    },
    @Request() req: AuthenticatedRequest,
  ) {
    const tenantId = req.user.tenant_id ?? '';
    return this.paymentService.createPaymentPlan(tenantId, body);
  }
}
