import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { randomUUID } from 'crypto';
import { PrismaService } from '../prisma/prisma.service';
import { OrganizationPlanWriteService } from './organization-plan-write.service';

const OPEN_CHECKOUT_STATUSES = ['draft', 'pending', 'partial', 'overdue'];
const CHECKOUT_KIND = 'plan_upgrade_v1';

type OpenCheckout = {
  id: string;
  total_amount: string;
  currency: string | null;
};

function moneyFromCents(cents: number): string {
  const value = BigInt(cents);
  const digits = value.toString().padStart(3, '0');
  return `${digits.slice(0, -2)}.${digits.slice(-2)}`;
}

function periodEnd(start: Date, cycle: 'monthly' | 'yearly'): Date {
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + (cycle === 'yearly' ? 12 : 1));
  return end;
}

/** Creates one durable invoice that the existing Stripe collection flow can pay. */
@Injectable()
export class OrganizationPlanCheckoutService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planWrite: OrganizationPlanWriteService,
  ) {}

  async requestUpgrade(
    tenantId: string,
    planId: string,
    billingCycle: 'monthly' | 'yearly' = 'monthly',
  ) {
    if (!tenantId) throw new ForbiddenException('Tenant context required');
    const [target, current] = await Promise.all([
      this.prisma.plan_catalog.findUnique({
        where: { id: planId },
        select: { id: true, monthly_price_cents: true },
      }),
      this.prisma.tenant_subscription.findUnique({
        where: { tenant_id: tenantId },
        select: {
          plan_catalog: { select: { monthly_price_cents: true } },
        },
      }),
    ]);
    if (!target) throw new NotFoundException('Plan not found');
    const currentPrice = current?.plan_catalog?.monthly_price_cents ?? 0;
    if (target.monthly_price_cents <= currentPrice) {
      return {
        kind: 'changed' as const,
        subscription: await this.planWrite.changePlan(
          tenantId,
          planId,
          billingCycle,
        ),
      };
    }
    return this.beginPaidCheckout(tenantId, planId, billingCycle);
  }

  private beginPaidCheckout(
    tenantId: string,
    planId: string,
    billingCycle: 'monthly' | 'yearly',
  ) {
    return this.prisma.$transaction(
      async (tx) => {
        const tenants = await tx.$queryRaw<Array<{ currency: string }>>(
          Prisma.sql`SELECT currency FROM public.tenants
            WHERE id = ${tenantId}::uuid FOR UPDATE`,
        );
        const tenant = tenants[0];
        if (!tenant) throw new ForbiddenException('Tenant context required');
        const target = await tx.plan_catalog.findUnique({
          where: { id: planId },
          select: { id: true, is_active: true, monthly_price_cents: true },
        });
        if (!target) throw new NotFoundException('Plan not found');
        if (target.is_active === false || target.monthly_price_cents <= 0) {
          throw new ForbiddenException('Paid plan is not available');
        }
        const current = await tx.tenant_subscription.findUnique({
          where: { tenant_id: tenantId },
          select: {
            plan_catalog: { select: { monthly_price_cents: true } },
          },
        });
        if (
          target.monthly_price_cents <=
          (current?.plan_catalog?.monthly_price_cents ?? 0)
        ) {
          throw new ConflictException(
            'Plan selection changed; retry the request',
          );
        }
        const quotedCents =
          target.monthly_price_cents * (billingCycle === 'yearly' ? 12 : 1);
        const amount = moneyFromCents(quotedCents);
        const currency = tenant.currency.toUpperCase();
        const identity = JSON.stringify([
          {
            checkout_kind: CHECKOUT_KIND,
            target_plan_id: planId,
            billing_cycle: billingCycle,
          },
        ]);
        const open = await tx.$queryRaw<OpenCheckout[]>(Prisma.sql`
          SELECT id, total_amount::numeric(10, 2)::text AS total_amount, currency
          FROM public.subscription_invoices
          WHERE tenant_id = ${tenantId}::uuid
            AND lower(COALESCE(status, '')) IN (${Prisma.join(OPEN_CHECKOUT_STATUSES)})
            AND line_items @> ${identity}::jsonb
          ORDER BY created_at, id
          LIMIT 2
          FOR UPDATE
        `);
        if (open.length > 1) {
          throw new ConflictException('Plan checkout identity is ambiguous');
        }
        if (open[0]) {
          if (
            open[0].total_amount !== amount ||
            (open[0].currency ?? 'USD').toUpperCase() !== currency
          ) {
            throw new ConflictException('Open plan checkout quote is stale');
          }
          return {
            kind: 'checkout' as const,
            invoice_id: open[0].id,
            amount,
            currency,
          };
        }
        const start = new Date();
        start.setUTCHours(0, 0, 0, 0);
        const end = periodEnd(start, billingCycle);
        const invoice = await tx.subscription_invoices.create({
          data: {
            id: randomUUID(),
            tenant_id: tenantId,
            invoice_number: `UPG-${randomUUID()}`,
            amount: new Prisma.Decimal(amount),
            total_amount: new Prisma.Decimal(amount),
            currency,
            billing_period_start: start,
            billing_period_end: end,
            due_date: end,
            status: 'pending',
            line_items: [
              {
                checkout_kind: CHECKOUT_KIND,
                target_plan_id: planId,
                billing_cycle: billingCycle,
                quoted_amount_cents: quotedCents,
              },
            ],
          },
          select: { id: true },
        });
        return {
          kind: 'checkout' as const,
          invoice_id: invoice.id,
          amount,
          currency,
        };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );
  }
}
