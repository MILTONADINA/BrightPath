import {
  Controller,
  Get,
  Post,
  Body,
  Query,
  UseGuards,
  Request,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { ReconciliationService } from './reconciliation.service';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { ReconcilePaymentDto } from './dto/reconcile-payment.dto';
import { PrismaService } from '../prisma/prisma.service';
import * as ExcelJS from 'exceljs';
import { Response } from 'express';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceReportsController {
  constructor(
    private readonly reconciliationService: ReconciliationService,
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
    const profile = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    const tenantId = profile?.tenant_id;
    if (!tenantId) throw new BadRequestException('Tenant not found');

    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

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
    ]);

    const workbook = new ExcelJS.Workbook();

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
}
