import { PrismaService } from '../prisma/prisma.service';
import { fixedMoneyFromMinorUnits } from './exact-decimal.helper';

/**
 * The released plan list, read from the platform price list (FR-034). The id is
 * the plan_catalog id, which the price-list write and the delete accept. A
 * value the price list does not hold is null or absent: there is no currency
 * and no seat limit, and a plan with no definition has no annual price. An
 * unset active flag counts as active, as the entitlement readers count it.
 */
export async function listPriceListPlans(
  prisma: Pick<PrismaService, 'plan_catalog' | 'plan_definitions'>,
  money: (value: unknown) => string,
) {
  const plans = await prisma.plan_catalog.findMany({
    where: { OR: [{ is_active: true }, { is_active: null }] },
    take: 200,
    orderBy: { monthly_price_cents: 'asc' },
    select: {
      id: true,
      name: true,
      display_name: true,
      monthly_price_cents: true,
    },
  });
  if (!plans.length) return [];
  // tier is unique, so there is at most one definition per listed plan.
  const definitions = await prisma.plan_definitions.findMany({
    where: { tier: { in: plans.map((plan) => plan.name) } },
    take: plans.length,
    select: { tier: true, description: true, yearly_price: true },
  });
  const byTier = new Map(definitions.map((row) => [row.tier, row]));
  return plans.map((plan) => {
    const definition = byTier.get(plan.name);
    return {
      id: plan.id,
      name: plan.display_name,
      code: plan.name,
      description: definition?.description ?? undefined,
      tier: plan.name,
      price_monthly: fixedMoneyFromMinorUnits(BigInt(plan.monthly_price_cents)),
      price_annually: definition ? money(definition.yearly_price) : null,
      // FR-009: the price list records no currency (open question F19-CUR-02).
      currency: null,
    };
  });
}
