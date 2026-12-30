import { ConflictException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  fixedMoneyFromMinorUnits,
  minorUnitsFromMoney,
} from './exact-decimal.helper';

const logger = new Logger('FinanceSubscriptionPlans');

export const catalogMoney = (value: unknown): string => {
  const minor = minorUnitsFromMoney(value ?? 0);
  if (minor === null) {
    throw new ConflictException(
      'Subscription catalog contains malformed money',
    );
  }
  return fixedMoneyFromMinorUnits(minor);
};

/**
 * feature-19 FR-034 PLAN-TABLE-2: the plan list from the platform price list.
 * The catalogue holds the id and the monthly cents, its definition (tier =
 * catalogue name) the yearly price; neither price is derived from the other.
 */
export async function listPriceListPlans(prisma: PrismaService) {
  const catalog = await prisma.plan_catalog.findMany({
    where: { is_active: true },
    take: 200,
    orderBy: [{ monthly_price_cents: 'asc' }, { id: 'asc' }],
    select: {
      id: true,
      name: true,
      display_name: true,
      monthly_price_cents: true,
    },
  });
  if (catalog.length === 0) return [];
  const definitions = await prisma.plan_definitions.findMany({
    where: { tier: { in: catalog.map((plan) => plan.name) } },
    take: catalog.length,
    select: { tier: true, description: true, yearly_price: true },
  });
  const byTier = new Map(definitions.map((row) => [row.tier, row]));
  const unpriced = catalog.filter((plan) => !byTier.has(plan.name)).length;
  if (unpriced > 0) {
    logger.warn(
      `${unpriced} active plan(s) have no recorded annual price and are not listed`,
    );
  }
  return catalog.flatMap((plan) => {
    const definition = byTier.get(plan.name);
    if (!definition) return [];
    return [
      {
        id: plan.id,
        name: plan.display_name,
        code: plan.name,
        description: definition.description ?? undefined,
        tier: plan.name,
        price_monthly: fixedMoneyFromMinorUnits(
          BigInt(plan.monthly_price_cents),
        ),
        price_annually: catalogMoney(definition.yearly_price),
        // FR-009: the price list records no currency; none is invented.
        currency: null,
      },
    ];
  });
}
