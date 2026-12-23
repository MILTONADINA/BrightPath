import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PAYABLE_SUBSCRIPTION_STATUSES } from './subscription-invoice-lock.helper';

const notFound = () => new NotFoundException('Plan not found');

/** The price-list id, or the id of the definition that shares its tier. */
async function priceListId(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<string> {
  const direct = await tx.plan_catalog.findUnique({
    where: { id },
    select: { id: true },
  });
  if (direct) return direct.id;
  const definition = await tx.plan_definitions.findUnique({
    where: { id },
    select: { tier: true },
  });
  if (!definition) throw notFound();
  const catalog = await tx.plan_catalog.findUnique({
    where: { name: definition.tier },
    select: { id: true },
  });
  if (!catalog) throw notFound();
  return catalog.id;
}

/**
 * A subscription holds the plan, or paying an invoice would move onto it.
 * Deliberately cross-tenant: the price list is global, so any school holds it.
 * Only a yes or no leaves this statement, and no answer counts as in use.
 */
async function planInUse(
  tx: Prisma.TransactionClient,
  planId: string,
): Promise<boolean> {
  const target = JSON.stringify([
    { checkout_kind: 'plan_upgrade_v1', target_plan_id: planId },
  ]);
  const [row] = await tx.$queryRaw<{ used: boolean }[]>(Prisma.sql`
    SELECT EXISTS (SELECT 1 FROM public.tenant_subscription
        WHERE plan_id = ${planId}::uuid)
      OR EXISTS (SELECT 1 FROM public.subscription_invoices
        WHERE status IN (${Prisma.join([...PAYABLE_SUBSCRIPTION_STATUSES])})
          AND line_items @> ${target}::jsonb) AS used`);
  return row?.used !== false;
}

/** Deactivate a price-list plan; no row is removed (FR-034). */
export async function retirePriceListPlan(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<{ id: string; name: string }> {
  const planId = await priceListId(tx, id);
  // Holds off a paid activation and any new reference to the plan until commit.
  const [plan] = await tx.$queryRaw<
    { display_name: string; is_active: boolean | null }[]
  >`SELECT display_name, is_active FROM public.plan_catalog
    WHERE id = ${planId}::uuid FOR UPDATE`;
  if (!plan || plan.is_active === false) throw notFound();
  if (await planInUse(tx, planId)) {
    throw new ConflictException({
      code: 'FINANCE.SUBSCRIPTION_PLAN.IN_USE',
    });
  }
  await tx.plan_catalog.update({
    where: { id: planId },
    data: { is_active: false, updated_at: new Date() },
  });
  return { id: planId, name: plan.display_name };
}
