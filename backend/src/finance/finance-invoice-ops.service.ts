import {
  BadRequestException,
  Injectable,
  ForbiddenException,
  Logger,
} from '@nestjs/common';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { InvoicesService } from './invoices.service';
import { BulkInvoiceDto } from './dto/bulk-invoice.dto';
import {
  isTerminalBulkInvoice,
  isBulkInvoiceReplay,
  resolveBulkInvoiceRequestId,
} from './bulk-invoice-idempotency.helper';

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
    // Only bill from LIVE fee structures. Removal is a soft-delete
    // (fee-structures.service.ts remove() / financial-fees deleteFeeStructure()
    // both set is_active=false), and every other reader filters is_active=true.
    // Without this filter a deactivated/retired fee structure supplied by id in
    // dto.feeStructureIds would still bill students for a fee the school pulled.
    const structures = await this.prisma.fee_structures.findMany({
      where: {
        id: { in: dto.feeStructureIds },
        tenant_id: t,
        is_active: true,
        deleted_at: null,
      },
      select: { id: true, name: true, amount: true },
      take: 100,
    });
    if (structures.length === 0) {
      // Otherwise an empty/stale selection reports success while creating
      // zero-value pending invoices that no family actually owes.
      throw new BadRequestException('No active fee structures were selected');
    }
    const items = structures.map((f) => ({
      description: f.name,
      amount: n(f.amount),
      fee_profile_id: f.id,
    }));
    const total = items.reduce((s, it) => s + it.amount, 0);
    const issueDate = new Date(stamp).toISOString().slice(0, 10);
    // Per-run entropy: two bulk runs firing in the same millisecond would mint
    // identical `BULK-${stamp}-${i}` numbers and collide on
    // @@unique([tenant_id, invoice_number]) — dropping students from billing.
    const run = randomUUID().split('-')[0].toUpperCase();
    let created = 0;
    const errors: { studentId: string; error: string }[] = [];
    for (let i = 0; i < dto.studentIds.length; i += 1) {
      const studentId = dto.studentIds[i];
      let clientRequestId: string | undefined;
      try {
        clientRequestId = await resolveBulkInvoiceRequestId(this.prisma, {
          tenantId: t,
          studentId,
          academicYearId: dto.academicYearId,
          termId: dto.termId,
          dueDate: dto.dueDate,
          feeStructures: structures,
        });
        const invoice = await this.invoices.create(userId, {
          invoice_number: `BULK-${stamp}-${run}-${i}`,
          student_id: studentId,
          academic_year_id: dto.academicYearId,
          term_id: dto.termId,
          issue_date: issueDate,
          due_date: dto.dueDate,
          total_amount: total,
          // Bulk generation issues charges immediately; the DB's draft default
          // would hide every generated bill from balances and reconciliation.
          status: 'pending',
          client_request_id: clientRequestId,
          items,
        });
        if (isTerminalBulkInvoice(invoice))
          throw new BadRequestException('Terminal invoice is not a replay');
        created += 1;
      } catch (e) {
        const replay =
          clientRequestId &&
          (await isBulkInvoiceReplay(this.prisma, t, clientRequestId, e));
        if (replay) {
          created += 1;
          continue;
        }
        const message = e instanceof Error ? e.message : String(e);
        this.logger.warn(
          `Bulk invoice generation failed for student ${studentId}: ${message}`,
        );
        errors.push({ studentId, error: message });
      }
    }
    return { created, failed: errors.length, errors };
  }
}
