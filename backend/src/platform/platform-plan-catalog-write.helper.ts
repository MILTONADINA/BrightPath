import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { UpsertSubscriptionPlanDto } from './dto/update-tenant.dto';

type PlanIdentity = { id: string; name: string; monthly_price_cents: number }; // justified: integer MINOR UNITS by definition
type DefinitionIdentity = { id: string; tier: string };

const MAX_CATALOG_CENTS = 1_000_000_000;

const toCents = (amount: Prisma.Decimal.Value): number => {
  const cents = new Prisma.Decimal(amount).times(100);
  if (!cents.isInteger() || cents.lt(0) || cents.gt(MAX_CATALOG_CENTS)) {
    throw new Error('Plan price is outside the exact catalog-cent range');
  }
  return cents.toNumber(); // justified: exact integer <=1e9 crossing into Prisma Int, safely below IEEE and int4 limits.
};

async function resolvePlanForUpdate(
  tx: Prisma.TransactionClient,
  id: string,
): Promise<{ catalog: PlanIdentity; definition: DefinitionIdentity | null }> {
  let catalog = await tx.plan_catalog.findUnique({
    where: { id },
    select: { id: true, name: true, monthly_price_cents: true },
  });

  if (catalog) {
    const definition = await tx.plan_definitions.findUnique({
      where: { tier: catalog.name },
      select: { id: true, tier: true },
    });
    return { catalog, definition };
  }

  // /platform/plans historically exposed plan_definitions ids. Resolve those
  // ids through the shared tier so existing platform-admin edit links remain
  // valid while plan_catalog stays the assignable source of truth.
  const definition = await tx.plan_definitions.findUnique({
    where: { id },
    select: { id: true, tier: true },
  });
  if (!definition) throw new Error('Subscription plan does not exist');

  catalog = await tx.plan_catalog.findUnique({
    where: { name: definition.tier },
    select: { id: true, name: true, monthly_price_cents: true },
  });
  if (!catalog) throw new Error('Subscription plan is not assignable');

  return { catalog, definition };
}

function definitionUpdateData(plan: UpsertSubscriptionPlanDto) {
  return {
    name: plan.name,
    tier: plan.tier,
    ...(plan.monthly_price !== undefined
      ? { monthly_price: plan.monthly_price }
      : {}),
    ...(plan.yearly_price !== undefined
      ? { yearly_price: plan.yearly_price }
      : {}),
    ...(plan.features !== undefined
      ? { features: plan.features as Prisma.InputJsonValue }
      : {}),
  };
}

export async function upsertPlatformPlanAggregate(
  prisma: PrismaService,
  plan: UpsertSubscriptionPlanDto,
): Promise<string> {
  return prisma.$transaction(async (tx) => {
    if (!plan.id) {
      const catalog = await tx.plan_catalog.create({
        data: {
          name: plan.tier,
          display_name: plan.name,
          monthly_price_cents: toCents(plan.monthly_price ?? '0'),
          features: plan.features ?? {},
        },
        select: { id: true },
      });
      await tx.plan_definitions.create({
        data: {
          ...definitionUpdateData(plan),
          monthly_price: plan.monthly_price ?? '0',
          yearly_price: plan.yearly_price ?? '0',
        },
      });
      return catalog.id;
    }

    const { catalog, definition } = await resolvePlanForUpdate(tx, plan.id);
    if (catalog.name !== plan.tier) {
      throw new Error('Subscription plan tier cannot be changed');
    }

    await tx.plan_catalog.update({
      where: { id: catalog.id },
      data: {
        display_name: plan.name,
        ...(plan.monthly_price !== undefined
          ? { monthly_price_cents: toCents(plan.monthly_price) }
          : {}),
        ...(plan.features !== undefined ? { features: plan.features } : {}),
      },
    });

    if (definition) {
      await tx.plan_definitions.update({
        where: { id: definition.id },
        data: definitionUpdateData(plan),
      });
    } else {
      const monthlyPrice =
        plan.monthly_price ??
        new Prisma.Decimal(catalog.monthly_price_cents)
          .dividedBy(100)
          .toFixed(2);
      await tx.plan_definitions.create({
        data: {
          ...definitionUpdateData(plan),
          monthly_price: monthlyPrice,
          yearly_price:
            plan.yearly_price ??
            new Prisma.Decimal(monthlyPrice).times(12).toFixed(2),
        },
      });
    }

    return catalog.id;
  });
}
