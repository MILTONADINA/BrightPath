import {
  Controller,
  Get,
  Query,
  UseGuards,
  Request,
  Res,
  BadRequestException,
} from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { SupabaseGuard } from '../auth/supabase.guard';
import { RolesGuard } from '../auth/roles.guard';
import { Roles, UserRole } from '../auth/roles.decorator';
import { PrismaService } from '../prisma/prisma.service';
import * as ExcelJS from 'exceljs';
import { Response } from 'express';
import { neutralizeSpreadsheetValue } from '../export/spreadsheet-injection.util';

interface AuthenticatedRequest {
  user: { sub: string; tenant_id?: string };
}

@ApiTags('Finance')
@ApiBearerAuth('supabase-jwt')
@Controller('finance')
@UseGuards(SupabaseGuard, RolesGuard)
export class FinanceReportsController {
  constructor(private readonly prisma: PrismaService) {}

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

    // A malformed ?start_date/?end_date yields an Invalid Date whose RangeError
    // surfaces from the Prisma filter as a 500 — reject it as a clean 400.
    const parseDate = (
      v: string | undefined,
      label: string,
    ): Date | undefined => {
      if (!v) return undefined;
      const d = new Date(v);
      if (Number.isNaN(d.getTime()))
        throw new BadRequestException(`${label} must be a valid date`);
      return d;
    };
    const dateFilter: { gte?: Date; lte?: Date } = {};
    const gte = parseDate(startDate, 'start_date');
    const lte = parseDate(endDate, 'end_date');
    // A date-only ?end_date parses to UTC midnight; without extending it to the
    // end of that day, every created_at Timestamptz row from the final day is
    // dropped (created_at > 00:00:00). Cover the whole UTC day.
    if (lte) lte.setUTCHours(23, 59, 59, 999);
    if (gte) dateFilter.gte = gte;
    if (lte) dateFilter.lte = lte;

    const [invoices, payments] = await Promise.all([
      this.prisma.invoices.findMany({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
          created_at: startDate || endDate ? dateFilter : undefined,
        },
        include: { students: { include: { profiles: true } } },
        take: 10000,
      }),
      this.prisma.payments.findMany({
        where: {
          tenant_id: tenantId,
          deleted_at: null,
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
        // CWE-1236: neutralize formula-injection in user-controlled text cells.
        date: inv.created_at,
        number: neutralizeSpreadsheetValue(inv.invoice_number),
        student: neutralizeSpreadsheetValue(
          inv.students?.profiles?.full_name || 'N/A',
        ),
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
        // CWE-1236: neutralize formula-injection in user-controlled text cells.
        date: pay.created_at,
        ref: neutralizeSpreadsheetValue(pay.payment_reference),
        student: neutralizeSpreadsheetValue(
          pay.students?.profiles?.full_name || 'N/A',
        ),
        amount: Number(pay.amount),
        method: neutralizeSpreadsheetValue(pay.payment_method),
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
}
