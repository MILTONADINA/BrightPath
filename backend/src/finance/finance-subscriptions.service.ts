import {
  ConflictException,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { startOfTenantLocalDay } from '../common/tenant-timezone.util';
import { PLATFORM_DEFAULT_CURRENCY } from './currency-default';
import { loadSubscriptionBillingHistory } from './subscription-billing-history.helper';
import { loadUpcomingSubscriptionObligations } from './subscription-upcoming-invoices.helper';
import type { PaginationQueryDto } from '../common/dto/pagination.dto';
import type { SubscriptionPaymentsQueryDto } from './dto/subscription-payments-query.dto';
import {
  subscriptionInvoicePage,
  subscriptionPaymentPage,
} from './subscription-billing-pages.helper';
import { subscriptionBillingSummary } from './subscription-billing-summary.helper';
import { SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT } from '../common/pending-schema.helper';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

const money = (value: unknown): string => {
  const minor = minorUnitsFromMoney(value ?? 0);
  if (minor === null) {
    throw new ConflictException(
      'Subscription billing data contains malformed money',
    );
  }
  return fixedMoneyFromMinorUnits(minor);
};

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
  billing_period_start: Date | null;
  billing_period_end: Date | null;
};

/**
 * Platform-billing subscription reads for the CURRENT tenant (a school viewing
 * its own BrightPath subscription invoices/payments/plan). Tenant from the JWT.
 */
@Injectable()
export class FinanceSubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  invoicePage(userId: string, query: PaginationQueryDto) {
    return subscriptionInvoicePage(this.prisma, userId, query);
  }

  paymentPage(userId: string, query: SubscriptionPaymentsQueryDto) {
    return subscriptionPaymentPage(this.prisma, userId, query);
  }

  billingSummary(userId: string) {
    return subscriptionBillingSummary(this.prisma, userId);
  }

  private async tenant(userId: string): Promise<string | null> {
    const u = await this.prisma.profiles.findUnique({
      where: { id: userId },
      select: { tenant_id: true },
    });
    return u?.tenant_id ?? null;
  }

  private invoiceDto(i: InvRow, amount = money(i.total_amount ?? i.amount)) {
    return {
      id: i.id,
      tenant_id: i.tenant_id,
      // The portal Billing Dashboard renders an "Invoice" column; without this
      // field it was blank on every row (the DTO omitted it even though
      // subscription_invoices.invoice_number is NOT NULL, and billingHistory
      // below already surfaces it).
      invoice_number: i.invoice_number,
      amount,
      // Without the invoice's denomination, KES/NGN subscription rows were
      // rendered with a "$" in the Billing Dashboard and misstated what was due.
      currency: i.currency ?? PLATFORM_DEFAULT_CURRENCY,
      status: i.status ?? 'pending',
      due_date: i.due_date,
      paid_date: i.paid_at ?? undefined,
      // The portal Billing Dashboard renders "Date" and "Period" columns from
      // these. The DTO omitted all three, so both columns showed a permanent
      // "-" for every invoice in production while the data existed.
      // created_at is @db.Timestamptz (a real instant); billing_period_start/end
      // are @db.Date (calendar days) and must be rendered as such client-side.
      created_at: i.created_at ?? undefined,
      billing_period_start: i.billing_period_start ?? undefined,
      billing_period_end: i.billing_period_end ?? undefined,
    };
  }

  /** Bounded window (max 100) of recent invoices; full ledger uses invoicePage. */
  async listInvoices(userId: string, limit = 10) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const rows = await this.prisma.subscription_invoices.findMany({
      where: { tenant_id: t },
      take: Math.min(Math.max(limit, 1), 100),
      orderBy: { created_at: 'desc' },
      omit: SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT,
    });
    return rows.map((r) => this.invoiceDto(r as InvRow));
  }

  async upcomingInvoices(userId: string, days = 30) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    // due_date is @db.Date (tenant-local calendar day at UTC midnight): compare
    // against start-of-today so an invoice due TODAY is INCLUDED (a `new Date()`
    // lower bound at 14:30Z would drop today's 00:00Z due_date). Extend the upper
    // bound to end-of-day so the final `until` day is inclusive too.
    const startOfToday = await startOfTenantLocalDay(this.prisma, t);
    const until = new Date(startOfToday.getTime() + days * 86400000);
    until.setUTCHours(23, 59, 59, 999);
    const obligations = await loadUpcomingSubscriptionObligations(
      this.prisma,
      t,
      startOfToday,
      until,
    );
    return obligations.map(({ invoice, outstanding }) =>
      this.invoiceDto(invoice as InvRow, money(outstanding)),
    );
  }

  /** Bounded window (max 100) of payments; HTTP callers use paymentPage (INV-TRUTH-022). */
  async listPayments(userId: string, status?: string) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
    const rows = await this.prisma.subscription_payments.findMany({
      where: { tenant_id: t, ...(status ? { status } : {}) },
      take: 100,
      orderBy: { created_at: 'desc' },
    });
    return rows.map((p) => ({
      id: p.id,
      invoice_id: p.invoice_id,
      tenant_id: p.tenant_id,
      amount: money(p.amount),
      // INV-MONEY-001: subscription_payments.currency is per row. Omitting it
      // forced the client to invent "$" for KES/NGN payments.
      currency: p.currency ?? PLATFORM_DEFAULT_CURRENCY,
      method: p.payment_method,
      status: p.status ?? 'pending',
      transaction_id: p.payment_reference ?? undefined,
      processed_at: p.processed_at,
      created_at: p.created_at,
    }));
  }

  async listPlanInstances(userId: string) {
    const t = await this.tenant(userId);
    if (!t) throw new ForbiddenException('No tenant context');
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
    if (!t) throw new ForbiddenException('No tenant context');
    return loadSubscriptionBillingHistory(this.prisma, t);
  }
}
