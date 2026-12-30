import { Prisma } from '@prisma/client';
import type { PlanCatalogueEntryDto } from './dto/plan-catalogue.dto';

const amount = (value: Prisma.Decimal | string | null): string | null =>
  value === null ? null : new Prisma.Decimal(value).toFixed(2);

interface Named {
  id: string;
  key: string;
  name: string;
  is_active: boolean;
}

export const featureView = (
  row: Named & {
    description: string | null;
    category: string | null;
    base_price: Prisma.Decimal | null;
  },
): PlanCatalogueEntryDto => ({
  id: row.id,
  is_active: row.is_active,
  key: row.key,
  name: row.name,
  description: row.description,
  category: row.category,
  price: amount(row.base_price),
});

export const parameterView = (
  row: Named & { unit: string | null; pricing_tiers: Prisma.JsonValue },
): PlanCatalogueEntryDto => ({
  id: row.id,
  is_active: row.is_active,
  key: row.key,
  name: row.name,
  unit: row.unit,
  pricing_tiers: row.pricing_tiers,
});

export const addonView = (
  row: Named & { description: string | null; price: Prisma.Decimal },
): PlanCatalogueEntryDto => ({
  id: row.id,
  is_active: row.is_active,
  key: row.key,
  name: row.name,
  description: row.description,
  price: amount(row.price),
});

export const ruleView = (row: {
  id: string;
  rule_type: string;
  config: Prisma.JsonValue;
  is_active: boolean;
}): PlanCatalogueEntryDto => ({
  id: row.id,
  is_active: row.is_active,
  rule_type: row.rule_type,
  config: row.config,
});

/** jsonb does not keep key order, so content is compared with sorted keys. */
const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, v: unknown) =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => a.localeCompare(b)),
        )
      : v,
  );

/** Activation is not content: a replay after activation still matches. */
export const sameContent = (
  stored: PlanCatalogueEntryDto,
  wanted: PlanCatalogueEntryDto,
): boolean =>
  canonical({ ...stored, is_active: false }) ===
  canonical({ ...wanted, is_active: false });
