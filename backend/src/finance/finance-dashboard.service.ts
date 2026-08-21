import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { OUTSTANDING_INVOICE_STATUSES } from './invoice-status';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { resolveTenantCurrency } from '../financial/financial-currency.helper';
import { sameCurrencyWhere } from './reconciliation-currency';
import { Prisma } from '@prisma/client';

const n = (v: unknown) => Number(v ?? 0);
const toDecimal = (v: unknown) => new Prisma.Decimal((v ?? 0) as never);

/**
 * Misc finance dashboard reads (overdue fees, per-student fee lists, the user's
 * organization). Tenant resolved from the caller; cross-tenant rows are excluded.
 */
@Injectable()
export class FinanceDashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  /**
   * Count + outstanding total of overdue invoices ({count, total, currency}).
   *
   * Narrowed to ONE denomination and returns which. invoices.currency is
   * `String? @default("KES")`, so a tenant that switched units holds rows in
   * two — and the principal dashboard rendered the sum of both under a
   * hard-coded "KSh". The sibling on /finance/summary was narrowed for exactly
   * this reason (invoice-stats.helper.ts); this one was not, so the two
   * dashboards disagreed about the same school's debt.
   */
  async getOverdueFees(userId: string) {
    const t = await this.tenant(userId);
    // null currency, not 'KES': "no school" is not "zero shillings".
    if (!t) return { count: 0, total: 0, currency: null };
    const currency = await resolveTenantCurrency(this.prisma, t);
    // due_date is @db.Date: { lt: start-of-tenant-local-day } EXCLUDES today —
    // an invoice due today is not yet overdue.
    const startOfToday = await startOfTenantLocalDay(this.prisma, t);
    const where = {
      tenant_id: t,
      deleted_at: null,
      // Only genuinely-owed invoices count as overdue. Excludes draft (not yet
      // a real obligation), cancelled/refunded (voided/written off), and paid —
      // matching every other "outstanding" query in the slice.
      status: { in: OUTSTANDING_INVOICE_STATUSES },
      due_date: { lt: startOfToday },
      ...sameCurrencyWhere(currency),
    };
    const [agg, count] = await Promise.all([
      this.prisma.invoices.aggregate({
        where,
        _sum: { total_amount: true, amount_paid: true },
      }),
      this.prisma.invoices.count({ where }),
    ]);
    return {
      count,
      // Decimal subtraction: Number(0.30) - Number(0.20) is 0.09999999999999998,
      // which reaches the dashboard as a visibly wrong outstanding balance even
      // though both aggregates are exact @db.Decimal sums.
      total: toDecimal(agg._sum.total_amount)
        .minus(toDecimal(agg._sum.amount_paid))
        .toNumber(),
      currency,
    };
  }

  private async studentInvoices(userId: string, studentId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    return this.prisma.invoices.findMany({
      where: { tenant_id: t, student_id: studentId, deleted_at: null },
      take: 200,
      orderBy: { due_date: 'desc' },
    });
  }

  /** Per-student fee list in the portal's StudentFee/ChildFee shape. */
  async getStudentFees(userId: string, studentId: string) {
    const rows = await this.studentInvoices(userId, studentId);
    return rows.map((i) => ({
      id: i.id,
      amount: n(i.total_amount),
      due_date: i.due_date,
      status: i.status,
      description: i.invoice_number,
    }));
  }

  /** Detailed per-student fees (adds balance + paid amounts). */
  async getStudentFeesDetailed(userId: string, studentId: string) {
    const rows = await this.studentInvoices(userId, studentId);
    return rows.map((i) => ({
      id: i.id,
      invoice_number: i.invoice_number,
      amount: n(i.total_amount),
      amount_paid: n(i.amount_paid),
      balance: n(i.total_amount) - n(i.amount_paid),
      due_date: i.due_date,
      status: i.status,
      description: i.invoice_number,
    }));
  }

  /** The organization (school_id) of a user within the caller's tenant. */
  async getUserOrganization(callerId: string, targetUserId: string) {
    const t = await this.tenant(callerId);
    if (!t) return { organizationId: null };
    const target = await this.prisma.profiles.findFirst({
      where: { id: targetUserId, tenant_id: t },
      select: { school_id: true },
    });
    return { organizationId: target?.school_id ?? null };
  }
}
