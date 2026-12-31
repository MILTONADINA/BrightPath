import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { GenerateInvoiceDto } from './dto/generate-invoice.dto';
import { OverageInvoiceItemDto } from './dto/overage-invoice.dto';
import {
  normalizeTaxConfig,
  type TaxConfig,
} from '../organization/organization-tax-config.helper';
import { tenantLocalMonthBounds } from '../common/tenant-timezone.util';
import { SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT } from '../common/pending-schema.helper';

/**
 * Helpers for owner subscription-invoice generation, factored out of
 * OwnerBillingService to keep it under the 200-line god-file limit. The pure
 * builders below take already-loaded rows; runGenerateInvoice owns the I/O.
 */

/** Minimal shape of a plan_instances row needed to bill it. */
export interface PlanInstanceRow {
  id: string;
  billing_cycle: string | null;
  plan_definitions?: {
    monthly_price: Prisma.Decimal;
    yearly_price: Prisma.Decimal;
  } | null;
}

/**
 * The invoice amount for one billing period: yearly price for annual cycles,
 * otherwise the monthly price. Missing definitions and unknown stored cycles
 * are configuration errors: a financial obligation must never guess a price.
 */
export function invoiceAmountForCycle(
  instance: PlanInstanceRow,
): Prisma.Decimal {
  const def = instance.plan_definitions;
  if (!def) throw new ConflictException('Active plan definition is required');
  const cycle = instance.billing_cycle?.toLowerCase();
  if (cycle === 'monthly' || cycle === 'month') {
    return new Prisma.Decimal(def.monthly_price);
  }
  if (cycle === 'annual' || cycle === 'yearly' || cycle === 'year') {
    return new Prisma.Decimal(def.yearly_price);
  }
  throw new ConflictException(`Unsupported billing cycle: ${cycle ?? 'null'}`);
}

/**
 * Match the durable plan/period identity regardless of mutable invoice status.
 */
export function existingPlanInvoiceWhere(args: {
  tenantId: string;
  planInstanceId: string;
  periodStart: Date;
  periodEnd: Date;
}): Prisma.subscription_invoicesWhereInput {
  return {
    tenant_id: args.tenantId,
    plan_instance_id: args.planInstanceId,
    billing_period_start: args.periodStart,
    billing_period_end: args.periodEnd,
  };
}

/**
 * Where-clause matching an existing draft OVERAGE invoice for the same tenant
 * and billing period — used for idempotent overage generation so a retry
 * returns the prior draft instead of duplicating it.
 *
 * The key MUST discriminate the invoice TYPE: plan-subscription drafts
 * (buildPlanInvoiceData, `INV-…` numbers) share the same (tenant, period,
 * status:'draft') tuple, so a bare tuple match returned an existing PLAN draft
 * and the overage invoice was silently never created — overage revenue never
 * billed. Overage invoices are minted exclusively by runGenerateOverageInvoice
 * with an `OVG-` invoice_number prefix, so (tenant, period, draft, OVG-prefix)
 * is the unique idempotency key.
 */
export function existingOverageInvoiceWhere(args: {
  tenantId: string;
  periodStart: Date;
  periodEnd: Date;
}): Prisma.subscription_invoicesWhereInput {
  return {
    tenant_id: args.tenantId,
    billing_period_start: args.periodStart,
    billing_period_end: args.periodEnd,
    status: 'draft',
    invoice_number: { startsWith: 'OVG-' },
  };
}

/** Require each client line's stored total to match its priced dimensions. */
export function assertOverageLinesCoherent(
  items: OverageInvoiceItemDto[],
): void {
  items.forEach((item, index) => {
    const expected = new Prisma.Decimal(item.quantity)
      .mul(item.unit_price)
      .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
    const amount = new Prisma.Decimal(item.amount).toDecimalPlaces(
      2,
      Prisma.Decimal.ROUND_HALF_UP,
    );
    if (!expected.equals(amount)) {
      throw new BadRequestException(
        `Overage line ${index + 1} amount must equal quantity times unit price`,
      );
    }
  });
}

/**
 * Build the subscription_invoices.create() data for a plan-instance invoice
 * over an explicit billing period. Period dates are validated/parsed by the
 * caller; `tenant_id` is the caller's tenant (never trusted from the body).
 */
export function buildPlanInvoiceData(args: {
  tenantId: string;
  instance: PlanInstanceRow;
  periodStart: Date;
  periodEnd: Date;
  taxConfig: TaxConfig;
}): Prisma.subscription_invoicesUncheckedCreateInput {
  const listedPrice = invoiceAmountForCycle(args.instance);
  const rate = new Prisma.Decimal(args.taxConfig.rate).div(100);
  const taxable = args.taxConfig.enabled && !rate.isZero();
  const total =
    taxable && !args.taxConfig.includedInPrice
      ? listedPrice
          .mul(rate)
          .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
          .add(listedPrice)
      : listedPrice;
  const amount =
    taxable && args.taxConfig.includedInPrice
      ? listedPrice
          .div(rate.add(1))
          .toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP)
      : listedPrice;
  const taxAmount = total.sub(amount);
  const now = new Date();
  const invoiceNumber = `INV-${now.getFullYear()}${String(
    now.getMonth() + 1,
  ).padStart(2, '0')}-${now.getTime().toString(36).toUpperCase()}`;

  const taxSnapshot = {
    enabled: args.taxConfig.enabled,
    type: args.taxConfig.type,
    rate: args.taxConfig.rate,
    included_in_price: args.taxConfig.includedInPrice,
    tax_number: args.taxConfig.taxNumber,
    display_on_invoice: args.taxConfig.displayOnInvoice,
  };
  const lineItems: Prisma.JsonArray = [
    {
      description: 'Subscription charge',
      plan_instance_id: args.instance.id,
      quantity: 1,
      unit_price: amount.toFixed(2),
      amount: amount.toFixed(2),
      tax_snapshot: taxSnapshot,
    },
  ];
  if (taxable && args.taxConfig.displayOnInvoice) {
    lineItems.push({
      description: `${args.taxConfig.type.toUpperCase()} (${args.taxConfig.rate}%)`,
      quantity: 1,
      unit_price: taxAmount.toFixed(2),
      amount: taxAmount.toFixed(2),
      tax_number: args.taxConfig.taxNumber,
    });
  }

  return {
    tenant_id: args.tenantId,
    plan_instance_id: args.instance.id,
    invoice_number: invoiceNumber,
    amount,
    tax_amount: taxAmount,
    total_amount: total,
    billing_period_start: args.periodStart,
    billing_period_end: args.periodEnd,
    due_date: args.periodEnd,
    status: 'draft',
    line_items: lineItems,
  };
}

/**
 * Generate (or idempotently return) a draft subscription invoice for one plan
 * instance over an explicit billing period. The plan instance must belong to
 * the caller's tenant (cross-tenant ids 404 — Prisma bypasses RLS). There is no
 * FK relation to plan_definitions, so the price row is fetched separately.
 */
export async function runGenerateInvoice(
  prisma: PrismaService,
  tenantId: string,
  dto: GenerateInvoiceDto,
): Promise<{ invoiceId: string }> {
  if (!tenantId) throw new ForbiddenException('Tenant context required');

  const row = await prisma.plan_instances.findFirst({
    where: { id: dto.planInstanceId, tenant_id: tenantId },
    select: {
      id: true,
      billing_cycle: true,
      plan_definition_id: true,
      status: true,
    },
  });
  if (!row) throw new NotFoundException('Plan instance not found');
  // Feature 93 PLC-4: a draft or cancelled instance was never put into force.
  if (row.status === 'draft' || row.status === 'cancelled')
    throw new ConflictException('PLAN_INSTANCE_NOT_INVOICEABLE');

  const periodStart = new Date(dto.billingPeriodStart);
  const periodEnd = new Date(dto.billingPeriodEnd);

  // Serialize normal retries on the durable plan-period key. Database
  // uniqueness remains the authoritative fallback for every other writer.
  const lockKey = `owner-inv:${tenantId}:${dto.planInstanceId}:${periodStart.toISOString()}:${periodEnd.toISOString()}`;
  return prisma
    .$transaction(async (tx) => {
      await tx.$executeRaw(
        Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
      );
      const existing = await tx.subscription_invoices.findFirst({
        where: existingPlanInvoiceWhere({
          tenantId,
          planInstanceId: dto.planInstanceId,
          periodStart,
          periodEnd,
        }),
        select: { id: true },
      });
      if (existing) return { invoiceId: existing.id };

      const def = row.plan_definition_id
        ? await tx.plan_definitions.findFirst({
            where: { id: row.plan_definition_id, status: 'active' },
            select: { monthly_price: true, yearly_price: true },
          })
        : null;
      const instance: PlanInstanceRow = { ...row, plan_definitions: def };
      // Resolve price before any invoice create; this also validates the stored
      // cycle and rejects a null, missing, inactive, or unsupported definition.
      invoiceAmountForCycle(instance);

      const tenant = await tx.tenants.findFirst({
        where: { id: tenantId },
        select: { settings: true },
      });
      const settings =
        (tenant?.settings as Record<string, unknown> | null) ?? {};
      const taxConfig = normalizeTaxConfig(settings.taxConfig);

      const created = await tx.subscription_invoices.create({
        data: buildPlanInvoiceData({
          tenantId,
          instance,
          periodStart,
          periodEnd,
          taxConfig,
        }),
        select: { id: true },
      });
      return { invoiceId: created.id };
    })
    .catch(async (error: unknown) => {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const winner = await prisma.subscription_invoices.findFirst({
          where: existingPlanInvoiceWhere({
            tenantId,
            planInstanceId: dto.planInstanceId,
            periodStart,
            periodEnd,
          }),
          select: { id: true },
        });
        if (winner) return { invoiceId: winner.id };
      }
      throw error;
    });
}

/**
 * Generate (or idempotently return) a draft overage invoice for a sub-tenant
 * over the current calendar month. The target tenant is already network-
 * validated by the caller. A retry for the same tenant + billing period returns
 * the existing draft instead of stacking duplicates. Factored out of
 * OwnerBillingService to keep it under the 200-line god-file limit.
 */
export async function runGenerateOverageInvoice(
  prisma: PrismaService,
  targetTenantId: string,
  items: OverageInvoiceItemDto[],
) {
  assertOverageLinesCoherent(items);
  const total = items.reduce(
    (sum, item) => sum.add(new Prisma.Decimal(item.amount)),
    new Prisma.Decimal(0),
  );

  const now = new Date();
  const { monthStart: periodStart, monthEnd: periodEnd } =
    await tenantLocalMonthBounds(prisma, targetTenantId, now);

  const invoiceNumber = `OVG-${periodStart.getUTCFullYear()}${String(
    periodStart.getUTCMonth() + 1,
  ).padStart(2, '0')}-${now.getTime().toString(36).toUpperCase()}`;

  // Same find-then-create race as runGenerateInvoice: no @@unique on (tenant,
  // period), so serialize the dedup on a tx-scoped advisory lock. The second
  // concurrent overage generation blocks, then returns the first's draft.
  const lockKey = `owner-ovg:${targetTenantId}:${periodStart.toISOString()}:${periodEnd.toISOString()}`;
  return prisma.$transaction(async (tx) => {
    await tx.$executeRaw(
      Prisma.sql`SELECT pg_advisory_xact_lock(hashtext(${lockKey}))`,
    );
    const existing = await tx.subscription_invoices.findFirst({
      where: existingOverageInvoiceWhere({
        tenantId: targetTenantId,
        periodStart,
        periodEnd,
      }),
      omit: SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT,
    });
    if (existing) return existing;

    return tx.subscription_invoices.create({
      data: {
        tenant_id: targetTenantId,
        invoice_number: invoiceNumber,
        amount: total,
        total_amount: total,
        billing_period_start: periodStart,
        billing_period_end: periodEnd,
        due_date: periodEnd,
        status: 'draft',
        line_items: items as unknown as Prisma.InputJsonValue,
      },
      omit: SUBSCRIPTION_INVOICES_UNAPPLIED_OMIT,
    });
  });
}

/**
 * R81: tenant-scoped plan-instance list for GET /owner/plan-instances (the
 * BulkInvoice dialog's instance loader, previously 404 → false "N failed").
 * Filtered to the caller's tenant (Prisma bypasses RLS); optional status filter;
 * capped at 100.
 */
export async function listPlanInstances(
  prisma: PrismaService,
  tenantId: string,
  status?: string,
  limit = 100,
) {
  if (!tenantId) throw new ForbiddenException('Tenant context required');

  const instances = await prisma.plan_instances.findMany({
    where: { tenant_id: tenantId, ...(status ? { status } : {}) },
    orderBy: { created_at: 'desc' },
    take: Math.min(Math.max(1, limit), 100),
  });
  if (instances.length === 0) return [];

  const definitionIds = [
    ...new Set(
      instances
        .map((instance) => instance.plan_definition_id)
        .filter((id): id is string => Boolean(id)),
    ),
  ];
  const [tenant, definitions] = await Promise.all([
    prisma.tenants.findFirst({
      where: { id: tenantId },
      select: { id: true, name: true, currency: true },
    }),
    definitionIds.length > 0
      ? prisma.plan_definitions.findMany({
          where: { id: { in: definitionIds } },
          take: definitionIds.length,
          select: {
            id: true,
            name: true,
            monthly_price: true,
            yearly_price: true,
          },
        })
      : Promise.resolve([]),
  ]);
  const definitionsById = new Map(
    definitions.map((definition) => [definition.id, definition]),
  );

  return instances.map((row) => {
    // The invoice picker never projects school activation or terms identifiers.
    const instance: Partial<typeof row> = { ...row };
    delete instance.school_id;
    delete instance.activation_terms_id;
    delete instance.price_list_version_id;
    delete instance.subscription_id;
    const definition = row.plan_definition_id
      ? definitionsById.get(row.plan_definition_id)
      : undefined;
    return {
      ...instance,
      tenant,
      plan_definition: definition
        ? {
            ...definition,
            monthly_price: definition.monthly_price.toString(),
            yearly_price: definition.yearly_price.toString(),
          }
        : null,
    };
  });
}
