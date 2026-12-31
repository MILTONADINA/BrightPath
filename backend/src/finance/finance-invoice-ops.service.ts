import {
  Injectable,
  Logger,
  UnprocessableEntityException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { InvoicesService } from './invoices.service';
import { BulkInvoiceDto } from './dto/bulk-invoice.dto';
import { bulkGenerateInvoices } from './bulk-invoice-generation.helper';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import {
  exactExportMoney,
  loadCompleteInvoiceExport,
} from './invoice-export-read.helper';
import { invoiceCalendarDateRange } from './invoice-date-range.helper';
import type { ActorOrganizationScope } from '../common/organization-scope.helper';
import { invoiceOrganizationWhere } from './finance-organization-scope.helper';
import {
  assertFinanceCohortRelationIntegrity,
  readFinanceCohortSnapshot,
} from './finance-relation-integrity-preflight.helper';
import { financeForbidden } from './finance-refusal';
import { projectInvoiceLedgerMoney } from './invoice-ledger-projection.helper';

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
  async getPdfData(
    userId: string,
    invoiceId: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) return null;
    return readFinanceCohortSnapshot(
      this.prisma,
      {
        tenantId: t,
        context: 'Invoice PDF data',
        actorScope,
        invoiceFilter: Prisma.sql`AND integrity_base_invoice.id = ${invoiceId}::uuid`,
      },
      async (tx) => {
        const row = await tx.invoices.findFirst({
          where: {
            id: invoiceId,
            tenant_id: t,
            deleted_at: null,
            ...invoiceOrganizationWhere(actorScope, t),
          },
          include: {
            invoiceItems: { where: { tenant_id: t } },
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
        return row
          ? (await projectInvoiceLedgerMoney(tx, t, [row], actorScope))[0]
          : null;
      },
    );
  }

  /** Flat invoice rows for CSV export within an optional issue-date range. */
  async exportInvoices(
    userId: string,
    fromDate?: string,
    toDate?: string,
    actorScope?: ActorOrganizationScope,
  ) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const issue = invoiceCalendarDateRange(fromDate, toDate);
    const where = {
      tenant_id: t,
      deleted_at: null,
      ...(issue ? { issue_date: issue } : {}),
      ...invoiceOrganizationWhere(actorScope, t),
    };
    const rows = await this.prisma.$transaction(
      async (tx) => {
        await assertFinanceCohortRelationIntegrity(tx, {
          tenantId: t,
          context: 'Invoice CSV export',
          actorScope,
          invoiceFilter: Prisma.sql`
            ${issue?.gte ? Prisma.sql`AND integrity_base_invoice.issue_date >= ${issue.gte}` : Prisma.empty}
            ${issue?.lte ? Prisma.sql`AND integrity_base_invoice.issue_date <= ${issue.lte}` : Prisma.empty}
          `,
        });
        return projectInvoiceLedgerMoney(
          tx,
          t,
          await loadCompleteInvoiceExport(tx, where),
          actorScope,
        );
      },
      {
        isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead,
        timeout: 30_000,
      },
    );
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
      currency:
        i.currency ??
        (() => {
          throw new UnprocessableEntityException(
            `Invoice ${i.invoice_number} has no authoritative currency`,
          );
        })(),
      total_amount: exactExportMoney(i.total_amount),
      amount_paid: exactExportMoney(i.amount_paid),
      balance: new Prisma.Decimal(i.total_amount ?? 0)
        .minus(i.amount_paid ?? 0)
        .toFixed(2),
      status: i.status,
      issue_date: i.issue_date,
      due_date: i.due_date,
      created_at: i.created_at,
    }));
  }

  /** Generate one invoice per student from the given fee structures. */
  async bulkGenerate(
    userId: string,
    dto: BulkInvoiceDto,
    stamp: number,
    authorizedRoleRows?: readonly ActorRoleRow[],
    grant?: { tenantId: string; scope: ActorOrganizationScope },
  ) {
    const t = await this.tenant(userId);
    if (!t) throw financeForbidden('No tenant context');
    if (grant && (grant.tenantId !== t || !grant.scope.organizationIds.length))
      throw financeForbidden('Missing school grant');
    return bulkGenerateInvoices({
      grantScope: grant?.scope,
      prisma: this.prisma,
      invoices: this.invoices,
      userId,
      tenantId: t,
      dto,
      stamp,
      authorizedRoleRows,
      warn: (message) => this.logger.warn(message),
    });
  }
}
