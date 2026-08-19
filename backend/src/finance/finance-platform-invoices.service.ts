import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';

const MAX_PAGE_SIZE = 100;

const num = (v: unknown) => Number(v ?? 0);

export interface PlatformInvoiceCurrencyTotal {
  currency: string;
  // Summed exactly as Prisma.Decimal in fold(), converted once here at the
  // wire boundary. Number matches every other platform billing DTO, so the
  // portal's toCents() reads it identically.
  amount: number; // justified: no float arithmetic reaches this value
}

export interface PlatformInvoiceRow {
  id: string;
  tenant_id: string;
  tenant_name: string;
  invoice_number: string;
  amount: number; // justified: carried straight from @db.Decimal, no arithmetic
  currency: string;
  status: string;
  due_date: Date;
  paid_date?: Date;
}

export interface PlatformSubscriptionInvoicesPage {
  data: PlatformInvoiceRow[];
  meta: { total: number; page: number; limit: number; hasMore: boolean };
  totals: {
    paid: PlatformInvoiceCurrencyTotal[];
    pending: PlatformInvoiceCurrencyTotal[];
    overdue: PlatformInvoiceCurrencyTotal[];
  };
}

type Group = {
  status?: string | null;
  currency: string | null;
  _sum: { total_amount: unknown };
};

/** Statuses that are not receivable: settled or written off. */
const NON_RECEIVABLE = new Set(['paid', 'cancelled']);

const fold = (groups: Group[], keep: (status?: string | null) => boolean) => {
  // total_amount is @db.Decimal. Folding the per-status subtotals together as
  // JS floats accumulates representation error across every currency group —
  // on a platform-wide receivables figure that is a wrong number on a finance
  // screen, not a rounding curiosity. Sum exactly, convert once at the edge.
  const byCurrency = new Map<string, Prisma.Decimal>();
  for (const g of groups) {
    if (!keep(g.status)) continue;
    const currency = g.currency ?? PLATFORM_DEFAULT_CURRENCY;
    const subtotal = new Prisma.Decimal(
      (g._sum.total_amount ?? 0) as Prisma.Decimal.Value,
    );
    byCurrency.set(
      currency,
      (byCurrency.get(currency) ?? new Prisma.Decimal(0)).plus(subtotal),
    );
  }
  return [...byCurrency.entries()]
    .map(([currency, amount]) => ({ currency, amount: amount.toNumber() }))
    .sort((a, b) => a.currency.localeCompare(b.currency));
};

/**
 * CROSS-TENANT platform-billing invoice reads for the platform billing console
 * (/platform-admin/invoices). Deliberately separate from
 * FinanceSubscriptionsService, whose every read is scoped to the CALLER's
 * tenant: a platform administrator reviewing BrightPath's own receivables must
 * see every tenant's subscription invoices, and a platform administrator with
 * no tenant of their own must not be served an empty list that looks like
 * "nothing is owed".
 *
 * Only routes decorated `@Roles(UserRole.PLATFORM_ADMIN)` may call this.
 */
@Injectable()
export class FinancePlatformInvoicesService {
  constructor(private readonly prisma: PrismaService) {}

  /** UTC start of today — an invoice is overdue once its due DAY has passed. */
  private static startOfTodayUtc(now = new Date()): Date {
    const start = new Date(now.getTime());
    start.setUTCHours(0, 0, 0, 0);
    return start;
  }

  async listAllTenantInvoices(
    page = 1,
    limit = MAX_PAGE_SIZE,
  ): Promise<PlatformSubscriptionInvoicesPage> {
    const take = Math.min(
      Math.max(Math.trunc(limit) || MAX_PAGE_SIZE, 1),
      MAX_PAGE_SIZE,
    );
    const currentPage = Math.max(Math.trunc(page) || 1, 1);
    const skip = (currentPage - 1) * take;
    const startOfToday = FinancePlatformInvoicesService.startOfTodayUtc();

    const [total, rows, paidGroups, overdueGroups, pendingGroups] =
      await Promise.all([
        this.prisma.subscription_invoices.count(),
        this.prisma.subscription_invoices.findMany({
          skip,
          take,
          orderBy: { created_at: 'desc' },
          select: {
            id: true,
            tenant_id: true,
            invoice_number: true,
            amount: true,
            total_amount: true,
            currency: true,
            status: true,
            due_date: true,
            paid_at: true,
          },
        }),
        this.prisma.subscription_invoices.groupBy({
          by: ['currency'],
          where: { OR: [{ status: 'paid' }, { paid_at: { not: null } }] },
          _sum: { total_amount: true },
        }),
        this.prisma.subscription_invoices.groupBy({
          by: ['status', 'currency'],
          where: { paid_at: null, due_date: { lt: startOfToday } },
          _sum: { total_amount: true },
        }),
        this.prisma.subscription_invoices.groupBy({
          by: ['status', 'currency'],
          where: { paid_at: null, due_date: { gte: startOfToday } },
          _sum: { total_amount: true },
        }),
      ]);

    const tenantIds = [...new Set(rows.map((r) => r.tenant_id))];
    const tenants = tenantIds.length
      ? await this.prisma.tenants.findMany({
          // prisma-scan-allow-unbounded: bounded by the tenant ids on this page
          where: { id: { in: tenantIds } },
          select: { id: true, name: true },
        })
      : [];
    const nameById = new Map(tenants.map((t) => [t.id, t.name]));

    const data: PlatformInvoiceRow[] = rows.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      tenant_name: nameById.get(r.tenant_id) ?? '',
      invoice_number: r.invoice_number,
      amount: num(r.total_amount ?? r.amount),
      currency: r.currency ?? PLATFORM_DEFAULT_CURRENCY,
      status: r.status ?? 'pending',
      due_date: r.due_date,
      ...(r.paid_at ? { paid_date: r.paid_at } : {}),
    }));

    const receivable = (status?: string | null) =>
      !NON_RECEIVABLE.has((status ?? '').toLowerCase());

    return {
      data,
      meta: {
        total,
        page: currentPage,
        limit: take,
        hasMore: skip + data.length < total,
      },
      // Cross-tenant money totals are computed over EVERY invoice, not just the
      // requested page — a page-scoped sum presented as a platform total would
      // understate receivables without saying so.
      totals: {
        paid: fold(paidGroups, () => true),
        pending: fold(pendingGroups, receivable),
        overdue: fold(overdueGroups, receivable),
      },
    };
  }
}
