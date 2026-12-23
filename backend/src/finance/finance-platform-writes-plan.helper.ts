import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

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
 * A subscription holds the plan, or an invoice that can still be collected
 * would move a school onto it: the database collects on every state but the
 * closed ones, and the stored id keeps the case of the request.
 * Deliberately cross-tenant: the price list is global, so any school holds it.
 * Only a yes or no leaves this statement, and no answer counts as in use.
 */
async function planInUse(
  tx: Prisma.TransactionClient,
  planId: string,
): Promise<boolean> {
  const [row] = await tx.$queryRaw<{ used: boolean }[]>(Prisma.sql`
    SELECT EXISTS (SELECT 1 FROM public.tenant_subscription
        WHERE plan_id = ${planId}::uuid)
      OR EXISTS (SELECT 1 FROM public.subscription_invoices i
        CROSS JOIN LATERAL jsonb_array_elements(
          CASE WHEN jsonb_typeof(i.line_items) = 'array'
            THEN i.line_items ELSE '[]'::jsonb END) AS item
        WHERE lower(COALESCE(i.status, 'draft'))
            NOT IN ('paid', 'cancelled', 'void', 'refunded')
          AND item->>'checkout_kind' = 'plan_upgrade_v1'
          AND lower(item->>'target_plan_id') = lower(${planId})) AS used`);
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
