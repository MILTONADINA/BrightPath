import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { round2, toIso } from './revenue-math.util';

/**
 * A top-paying tenant by completed-payment total.
 * The portal top-tenants table (PlatformRevenueDashboard) reads
 * `id`/`name`/`country`/`level`/`monthlyRevenue`; legacy
 * `tenant_id`/`tenant_name`/`revenue`/`plan`/`joined_date` are retained for the
 * api-client type + other consumers.
 */
export interface TopTenantData {
  id: string;
  name: string;
  country: string;
  level: string;
  monthlyRevenue: number;
  tenant_id: string;
  tenant_name: string;
  revenue: number;
  plan: string;
  joined_date: string;
}

/** An outstanding (unpaid) invoice rolled up per tenant. */
export interface OutstandingData {
  tenant_id: string;
  tenant_name: string;
  amount: number;
  due_date: string;
  days_overdue: number;
  invoice_count: number;
}

const UNPAID_INVOICE_STATUSES = ['unpaid', 'overdue', 'partial', 'pending'];
const DAY_MS = 1000 * 60 * 60 * 24;

/**
 * Tenant-billing revenue views (top payers + outstanding balances). Split from
 * PlatformRevenueService to stay within the per-file line limit. Every figure
 * comes from real tables; empty inputs yield empty results.
 */
@Injectable()
export class PlatformRevenueBillingService {
  constructor(private readonly prisma: PrismaService) {}

  /** GET /platform/revenue/top-tenants — tenants ranked by completed payments. */
  async getTopTenants(): Promise<TopTenantData[]> {
    const grouped = await this.prisma.payments.groupBy({
      by: ['tenant_id'],
      _sum: { amount: true },
      where: { status: 'completed', deleted_at: null },
      orderBy: { _sum: { amount: 'desc' } },
      take: 10,
    });
    if (grouped.length === 0) return [];

    const [tenants, presets] = await Promise.all([
      this.prisma.tenants.findMany({
        // prisma-scan-allow-unbounded: bounded by the in:tenant_id set from grouped payments
        where: { id: { in: grouped.map((g) => g.tenant_id) } },
        select: {
          id: true,
          name: true,
          type: true,
          country_code: true,
          created_at: true,
          tenant_subscription: {
            select: { plan_catalog: { select: { display_name: true } } },
          },
        },
      }),
      this.prisma.country_presets.findMany({
        // prisma-scan-allow-unbounded: small fixed reference table (country presets)
        select: { id: true, name: true },
      }),
    ]);
    const byId = new Map(tenants.map((t) => [t.id, t]));
    const countryByCode = new Map(presets.map((p) => [p.id, p.name]));

    return grouped.map((g) => {
      const t = byId.get(g.tenant_id);
      const revenue = round2(Number(g._sum.amount ?? 0));
      const code = t?.country_code ?? '';
      const country = code ? (countryByCode.get(code) ?? code) : '';
      return {
        id: g.tenant_id,
        name: t?.name ?? '',
        country,
        level: t?.type ?? '',
        monthlyRevenue: revenue,
        tenant_id: g.tenant_id,
        tenant_name: t?.name ?? '',
        revenue,
        plan: t?.tenant_subscription?.plan_catalog?.display_name ?? '',
        joined_date: t ? toIso(t.created_at) : '',
      };
    });
  }

  /** GET /platform/revenue/outstanding — unpaid invoices rolled up per tenant. */
  async getOutstanding(): Promise<OutstandingData[]> {
    const invoices = await this.prisma.invoices.findMany({
      // prisma-scan-allow-unbounded: platform-wide outstanding-balance report
      where: { status: { in: UNPAID_INVOICE_STATUSES }, deleted_at: null },
      select: {
        tenant_id: true,
        total_amount: true,
        amount_paid: true,
        due_date: true,
        tenants: { select: { name: true } },
      },
    });

    const byTenant = new Map<
      string,
      {
        tenant_name: string;
        amount: number;
        earliest_due: Date;
        invoice_count: number;
      }
    >();
    for (const inv of invoices) {
      // Outstanding is ALWAYS total_amount - amount_paid (Decimal math).
      // The `balance` column is a create-time DEFAULT (total - paid) that the
      // Prisma payment paths never decrement, so reading it overstates
      // outstanding by ignoring payments already received. amount_paid is the
      // maintained ledger; clamp negatives (overpayment) to 0.
      const outstandingDec = new Prisma.Decimal(inv.total_amount).minus(
        inv.amount_paid ?? 0,
      );
      const outstanding = outstandingDec.isNegative()
        ? 0
        : outstandingDec.toNumber();
      if (outstanding <= 0) continue;
      const entry = byTenant.get(inv.tenant_id) ?? {
        tenant_name: inv.tenants?.name ?? '',
        amount: 0,
        earliest_due: inv.due_date,
        invoice_count: 0,
      };
      entry.amount += outstanding;
      entry.invoice_count += 1;
      if (inv.due_date < entry.earliest_due) entry.earliest_due = inv.due_date;
      byTenant.set(inv.tenant_id, entry);
    }

    const now = Date.now();
    return Array.from(byTenant.entries()).map(([tenant_id, e]) => ({
      tenant_id,
      tenant_name: e.tenant_name,
      amount: round2(e.amount),
      due_date: toIso(e.earliest_due),
      days_overdue: Math.max(
        0,
        Math.floor((now - e.earliest_due.getTime()) / DAY_MS),
      ),
      invoice_count: e.invoice_count,
    }));
  }
}
