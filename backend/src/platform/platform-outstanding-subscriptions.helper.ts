import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { round2, toIso } from './revenue-math.util';

export interface OutstandingData {
  tenant_id: string;
  tenant_name: string;
  amount: number;
  due_date: string;
  days_overdue: number;
  invoice_count: number;
}

const UNPAID_INVOICE_STATUSES = [
  'draft',
  'open',
  'unpaid',
  'overdue',
  'partial',
  'pending',
];
const DAY_MS = 1000 * 60 * 60 * 24;

/** Platform receivables come only from BrightPath's tenant subscription ledger. */
export async function getOutstandingSubscriptions(
  prisma: PrismaService,
): Promise<OutstandingData[]> {
  const invoices = await prisma.subscription_invoices.findMany({
    // prisma-scan-allow-unbounded: platform-wide outstanding-balance report
    where: { status: { in: UNPAID_INVOICE_STATUSES } },
    select: {
      id: true,
      tenant_id: true,
      total_amount: true,
      currency: true,
      due_date: true,
    },
  });
  if (invoices.length === 0) return [];

  const tenantIds = [...new Set(invoices.map(({ tenant_id }) => tenant_id))];
  const [paymentGroups, tenants] = await Promise.all([
    prisma.subscription_payments.groupBy({
      by: ['invoice_id', 'currency'],
      where: {
        tenant_id: { in: tenantIds },
        invoice_id: { in: invoices.map(({ id }) => id) },
        status: 'completed',
      },
      _sum: { amount: true },
    }),
    prisma.tenants.findMany({
      // prisma-scan-allow-unbounded: bounded by tenant ids from outstanding subscription invoices
      where: { id: { in: tenantIds } },
      select: { id: true, name: true },
    }),
  ]);
  const nameByTenant = new Map(tenants.map(({ id, name }) => [id, name]));
  const paidByInvoiceCurrency = new Map(
    paymentGroups.map((group) => [
      `${group.invoice_id}:${group.currency ?? 'USD'}`,
      new Prisma.Decimal(group._sum.amount ?? 0),
    ]),
  );
  const byTenant = new Map<
    string,
    {
      tenant_name: string;
      amount: number;
      earliest_due: Date;
      invoice_count: number;
    }
  >();

  for (const invoice of invoices) {
    const currency = invoice.currency ?? 'USD';
    const paid =
      paidByInvoiceCurrency.get(`${invoice.id}:${currency}`) ??
      new Prisma.Decimal(0);
    const balance = new Prisma.Decimal(invoice.total_amount).minus(paid);
    const outstanding = balance.isNegative() ? 0 : balance.toNumber();
    if (outstanding <= 0) continue;
    const entry = byTenant.get(invoice.tenant_id) ?? {
      tenant_name: nameByTenant.get(invoice.tenant_id) ?? '',
      amount: 0,
      earliest_due: invoice.due_date,
      invoice_count: 0,
    };
    entry.amount += outstanding;
    entry.invoice_count += 1;
    if (invoice.due_date < entry.earliest_due) {
      entry.earliest_due = invoice.due_date;
    }
    byTenant.set(invoice.tenant_id, entry);
  }

  const now = Date.now();
  return Array.from(byTenant.entries()).map(([tenant_id, entry]) => ({
    tenant_id,
    tenant_name: entry.tenant_name,
    amount: round2(entry.amount),
    due_date: toIso(entry.earliest_due),
    days_overdue: Math.max(
      0,
      Math.floor((now - entry.earliest_due.getTime()) / DAY_MS),
    ),
    invoice_count: entry.invoice_count,
  }));
}
