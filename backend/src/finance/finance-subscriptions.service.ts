import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';

const n = (v: unknown) => Number(v ?? 0);

type InvRow = {
  id: string;
  tenant_id: string;
  invoice_number: string;
  amount: unknown;
  total_amount: unknown;
  currency: string | null;
  status: string | null;
  due_date: Date | null;
  paid_at: Date | null;
  created_at: Date | null;
};

/**
 * Platform-billing subscription reads for the CURRENT tenant (a school viewing
 * its own BrightPath subscription invoices/payments/plan). Tenant from the JWT.
 */
@Injectable()
export class FinanceSubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private invoiceDto(i: InvRow) {
    return {
      id: i.id,
      tenant_id: i.tenant_id,
      // The portal Billing Dashboard renders an "Invoice" column; without this
      // field it was blank on every row (the DTO omitted it even though
      // subscription_invoices.invoice_number is NOT NULL, and billingHistory
      // below already surfaces it).
      invoice_number: i.invoice_number,
      amount: n(i.total_amount ?? i.amount),
      // Without the invoice's denomination, KES/NGN subscription rows were
      // rendered with a "$" in the Billing Dashboard and misstated what was due.
      currency: i.currency ?? PLATFORM_DEFAULT_CURRENCY,
      status: i.status ?? 'pending',
      due_date: i.due_date,
      paid_date: i.paid_at ?? undefined,
    };
  }

  async listInvoices(userId: string, limit = 200) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.subscription_invoices.findMany({
      where: { tenant_id: t },
      take: Math.min(Math.max(limit, 1), 500),
      orderBy: { created_at: 'desc' },
    });
    return rows.map((r) => this.invoiceDto(r as InvRow));
  }

  async upcomingInvoices(userId: string, days = 30) {
    const t = await this.tenant(userId);
    if (!t) return [];
    // due_date is @db.Date (tenant-local calendar day at UTC midnight): compare
    // against start-of-today so an invoice due TODAY is INCLUDED (a `new Date()`
    // lower bound at 14:30Z would drop today's 00:00Z due_date). Extend the upper
    // bound to end-of-day so the final `until` day is inclusive too.
    const startOfToday = await startOfTenantLocalDay(this.prisma, t);
    const until = new Date(startOfToday.getTime() + days * 86400000);
    until.setUTCHours(23, 59, 59, 999);
    const rows = await this.prisma.subscription_invoices.findMany({
      where: {
        tenant_id: t,
        status: { not: 'paid' },
        due_date: { gte: startOfToday, lte: until },
      },
      take: 200,
      orderBy: { due_date: 'asc' },
    });
    return rows.map((r) => this.invoiceDto(r as InvRow));
  }

  async listPayments(userId: string, status?: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.subscription_payments.findMany({
      where: { tenant_id: t, ...(status ? { status } : {}) },
      take: 500,
      orderBy: { created_at: 'desc' },
    });
    return rows.map((p) => ({
      id: p.id,
      invoice_id: p.invoice_id,
      tenant_id: p.tenant_id,
      amount: n(p.amount),
      method: p.payment_method,
      status: p.status ?? 'pending',
      transaction_id: p.payment_reference ?? undefined,
      created_at: p.created_at,
    }));
  }

  async listPlanInstances(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const rows = await this.prisma.plan_instances.findMany({
      where: { tenant_id: t },
      take: 200,
      orderBy: { created_at: 'desc' },
    });
    const ids = [
      ...new Set(rows.map((r) => r.plan_definition_id).filter(Boolean)),
    ] as string[];
    const defs = ids.length
      ? await this.prisma.plan_definitions.findMany({
          where: { id: { in: ids } },
          select: { id: true, name: true },
          take: 200,
        })
      : [];
    const nameById = new Map(defs.map((d) => [d.id, d.name]));
    return rows.map((r) => ({
      id: r.id,
      tenant_id: r.tenant_id,
      plan_id: r.plan_definition_id ?? '',
      plan_name: r.plan_definition_id
        ? (nameById.get(r.plan_definition_id) ?? '')
        : '',
      start_date: r.started_at,
      end_date: r.expires_at ?? undefined,
      status: r.status ?? 'active',
    }));
  }

  async billingHistory(userId: string) {
    const t = await this.tenant(userId);
    if (!t) return [];
    const [invoices, payments] = await Promise.all([
      this.prisma.subscription_invoices.findMany({
        where: { tenant_id: t },
        take: 250,
        orderBy: { created_at: 'asc' },
      }),
      this.prisma.subscription_payments.findMany({
        where: { tenant_id: t },
        take: 250,
        orderBy: { created_at: 'asc' },
      }),
    ]);
    const items = [
      ...invoices.map((i) => ({
        id: i.id,
        tenant_id: i.tenant_id,
        type: 'invoice' as const,
        description: `Invoice ${i.invoice_number}`,
        amount: n(i.total_amount),
        created_at: i.created_at,
      })),
      ...payments.map((p) => ({
        id: p.id,
        tenant_id: p.tenant_id,
        type: 'payment' as const,
        description: `Payment ${p.payment_reference ?? ''}`.trim(),
        amount: -n(p.amount),
        created_at: p.created_at,
      })),
    ].sort(
      (a, b) => (a.created_at?.getTime() ?? 0) - (b.created_at?.getTime() ?? 0),
    );
    let balance = 0;
    const withBalance = items.map((it) => {
      balance += it.amount;
      return { ...it, amount: Math.abs(it.amount), balance_after: balance };
    });
    return withBalance.reverse();
  }
}
