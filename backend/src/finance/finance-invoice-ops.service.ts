import { Injectable, ForbiddenException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { DEFAULT_CURRENCY } from './currency-default';
import { InvoicesService } from './invoices.service';
import { BulkInvoiceDto } from './dto/bulk-invoice.dto';
import { bulkGenerateInvoices } from './bulk-invoice-generation.helper';

const n = (v: unknown) => Number(v ?? 0);

/**
 * Invoice operations: PDF data assembly, CSV export rows, and bulk generation
 * from fee structures. Tenant resolved from the caller.
 */
@Injectable()
export class FinanceInvoiceOpsService {
  private readonly logger = new Logger(FinanceInvoiceOpsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly invoices: InvoicesService,
  ) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /** Full invoice payload (items + student + profile) for PDF rendering. */
  async getPdfData(userId: string, invoiceId: string) {
    const t = await this.tenant(userId);
    if (!t) return null;
    return this.prisma.invoices.findFirst({
      where: { id: invoiceId, tenant_id: t, deleted_at: null },
      include: {
        invoiceItems: true,
        students: {
          select: {
            id: true,
            first_name: true,
            last_name: true,
            admission_number: true,
            profiles: { select: { full_name: true, email: true } },
          },
        },
      },
    });
  }

  /** Flat invoice rows for CSV export within an optional issue-date range. */
  async exportInvoices(userId: string, fromDate?: string, toDate?: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    // Defense-in-depth: the InvoiceExportQueryDto @IsDateString is the primary
    // guard, but skip any date that still parses to Invalid Date so a bad value
    // can never reach Prisma as a NaN filter (500).
    const issue: { gte?: Date; lte?: Date } = {};
    const parse = (v?: string): Date | undefined => {
      if (!v) return undefined;
      const d = new Date(v);
      return Number.isNaN(d.getTime()) ? undefined : d;
    };
    const gte = parse(fromDate);
    const lte = parse(toDate);
    if (gte) issue.gte = gte;
    if (lte) issue.lte = lte;
    const rows = await this.prisma.invoices.findMany({
      where: {
        tenant_id: t,
        deleted_at: null,
        ...(gte || lte ? { issue_date: issue } : {}),
      },
      take: 5000,
      orderBy: { issue_date: 'desc' },
      include: {
        students: {
          select: {
            first_name: true,
            last_name: true,
            admission_number: true,
            profiles: { select: { email: true } },
          },
        },
        terms: { select: { name: true } },
      },
    });
    return rows.map((i) => ({
      invoice_number: i.invoice_number,
      student_name: i.students
        ? `${i.students.first_name} ${i.students.last_name}`
        : '',
      admission_number: i.students?.admission_number ?? '',
      student_email: i.students?.profiles?.email ?? '',
      term_name: i.terms?.name ?? '',
      // The unit travels with every exported row. Without it a spreadsheet
      // opened away from the UI holds bare numbers, and its Total row sums
      // across denominations into a figure in no currency at all.
      currency: i.currency ?? DEFAULT_CURRENCY,
      total_amount: n(i.total_amount),
      amount_paid: n(i.amount_paid),
      balance: n(i.total_amount) - n(i.amount_paid),
      status: i.status,
      issue_date: i.issue_date,
      due_date: i.due_date,
      created_at: i.created_at,
    }));
  }

  /** Generate one invoice per student from the given fee structures. */
  async bulkGenerate(userId: string, dto: BulkInvoiceDto, stamp: number) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    return bulkGenerateInvoices({
      prisma: this.prisma,
      invoices: this.invoices,
      userId,
      tenantId: t,
      dto,
      stamp,
      warn: (message) => this.logger.warn(message),
    });
  }
}
