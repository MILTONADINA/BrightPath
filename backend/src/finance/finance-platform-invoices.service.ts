import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { mapPlatformInvoiceRows } from './platform-invoice-row.helper';
import {
  readPlatformInvoiceTotals,
  type PlatformInvoiceCurrencyTotal,
} from './platform-invoice-totals.helper';

const MAX_PAGE_SIZE = 100;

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

  async listAllTenantInvoices(
    page = 1,
    limit = MAX_PAGE_SIZE,
    now = new Date(),
  ): Promise<PlatformSubscriptionInvoicesPage> {
    const take = Math.min(
      Math.max(Math.trunc(limit) || MAX_PAGE_SIZE, 1),
      MAX_PAGE_SIZE,
    );
    const currentPage = Math.max(Math.trunc(page) || 1, 1);
    const skip = (currentPage - 1) * take;
    return this.prisma.$transaction(
      async (tx) => {
        const [total, rows, totals] = await Promise.all([
          tx.subscription_invoices.count(),
          tx.subscription_invoices.findMany({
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
          readPlatformInvoiceTotals(tx, now),
        ]);
        const tenantIds = [...new Set(rows.map((r) => r.tenant_id))];
        const tenants = tenantIds.length
          ? await tx.tenants.findMany({
              // prisma-scan-allow-unbounded: bounded by this invoice page
              where: { id: { in: tenantIds } },
              select: { id: true, name: true, timezone: true },
            })
          : [];
        const data = mapPlatformInvoiceRows(rows, tenants, now);
        return {
          data,
          meta: {
            total,
            page: currentPage,
            limit: take,
            hasMore: skip + data.length < total,
          },
          // Rows, tenant calendars, collection coverage, and totals share one
          // logical snapshot: no mixed before/after payment artifact.
          totals,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
  }
}
