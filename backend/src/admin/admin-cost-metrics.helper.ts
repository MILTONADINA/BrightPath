import { Prisma } from '@prisma/client';

/** Exact provider price book. Usage quantities are dimensionless; prices are money. */
export const ADMIN_COST_PRICING = {
  base: '25.00',
  database: { included: 8 * 1024, overage: '0.125' },
  storage: { included: 100 * 1024, overage: '0.021' },
  api: { included: 500_000, overage: '0.0001' },
  realtime: { included: 200, overage: '0.1' },
} as const;

const BYTES_PER_MB = new Prisma.Decimal(1024 * 1024);
const AVG_ROW_BYTES = new Prisma.Decimal(1024);

export interface ExactUsageQuantities {
  database: Prisma.Decimal;
  storage: Prisma.Decimal;
  api: Prisma.Decimal;
  realtime: Prisma.Decimal;
}

export interface ExactCostBreakdown {
  database: string;
  storage: string;
  api: string;
  realtime: string;
}

/** Keep byte-to-megabyte conversion exact until the non-monetary UI boundary. */
export function storageMegabytes(storageBytes: bigint): Prisma.Decimal {
  return new Prisma.Decimal(storageBytes.toString())
    .div(BYTES_PER_MB)
    .toDecimalPlaces(2);
}

/** Documented database-size proxy expressed as an exact decimal quantity. */
export function databaseMegabytes(rowCount: number): Prisma.Decimal {
  return new Prisma.Decimal(rowCount)
    .mul(AVG_ROW_BYTES)
    .div(BYTES_PER_MB)
    .toDecimalPlaces(2);
}

/** Final presentation boundary for a dimensionless usage measurement. */
export function usageDisplayNumber(value: Prisma.Decimal): number {
  return value.toNumber(); // justified: dimensionless MB/count presentation, never a monetary amount.
}

/** One exact overage charge, rounded once to the provider's minor unit. */
export function exactOverageCost(
  usage: Prisma.Decimal,
  included: number,
  unitPrice: string,
): Prisma.Decimal {
  const excess = usage.minus(included);
  return (excess.isPositive() ? excess : new Prisma.Decimal(0))
    .mul(unitPrice)
    .toDecimalPlaces(2);
}

export function exactCostBreakdown(
  usage: ExactUsageQuantities,
): ExactCostBreakdown {
  return {
    database: exactOverageCost(
      usage.database,
      ADMIN_COST_PRICING.database.included,
      ADMIN_COST_PRICING.database.overage,
    ).toFixed(2),
    storage: exactOverageCost(
      usage.storage,
      ADMIN_COST_PRICING.storage.included,
      ADMIN_COST_PRICING.storage.overage,
    ).toFixed(2),
    api: exactOverageCost(
      usage.api,
      ADMIN_COST_PRICING.api.included,
      ADMIN_COST_PRICING.api.overage,
    ).toFixed(2),
    realtime: exactOverageCost(
      usage.realtime,
      ADMIN_COST_PRICING.realtime.included,
      ADMIN_COST_PRICING.realtime.overage,
    ).toFixed(2),
  };
}

/** Exact total of the base subscription and every independently rounded charge. */
export function exactMonthlyCost(costs: ExactCostBreakdown): string {
  return [costs.database, costs.storage, costs.api, costs.realtime]
    .reduce(
      (total: Prisma.Decimal, cost: string) => total.plus(cost),
      new Prisma.Decimal(ADMIN_COST_PRICING.base),
    )
    .toFixed(2);
}
