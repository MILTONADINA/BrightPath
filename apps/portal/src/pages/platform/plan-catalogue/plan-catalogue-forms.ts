/** The fields of each catalogue entry and the request body they make. */
import type { PlanCatalogueKind } from '@/lib/api/platform/plan-catalogue-api';

export interface FieldSpec { name: string; label: string; optional?: boolean }
export type Values = Record<string, string>;

export const TABS: ReadonlyArray<{ kind: PlanCatalogueKind; label: string }> = [
  { kind: 'features', label: 'Features' },
  { kind: 'parameters', label: 'Parameters' },
  { kind: 'addons', label: 'Add-ons' },
  { kind: 'pricing-rules', label: 'Pricing rules' },
];

export const RULE_TYPES = [
  { value: 'annual_prepay', label: 'Annual prepayment' },
  { value: 'multi_school', label: 'Several schools' },
  { value: 'institution_multiplier', label: 'Institution multiplier' },
] as const;
export type RuleType = (typeof RULE_TYPES)[number]['value'];

const KEY: FieldSpec = { name: 'key', label: 'Key' };
const NAME: FieldSpec = { name: 'name', label: 'Name' };
const DESCRIPTION: FieldSpec = { name: 'description', label: 'Description', optional: true };

export function fieldsFor(kind: PlanCatalogueKind, rule: RuleType): FieldSpec[] {
  if (kind === 'features') {
    return [KEY, NAME, DESCRIPTION, { name: 'category', label: 'Category', optional: true },
      { name: 'base_price', label: 'Base price' }];
  }
  if (kind === 'addons') return [KEY, NAME, DESCRIPTION, { name: 'price', label: 'Price' }];
  if (kind === 'parameters') return [KEY, NAME, { name: 'unit', label: 'Unit', optional: true }];
  return rule === 'annual_prepay' ? [{ name: 'discount_pct', label: 'Discount percent' }] : [];
}

/** The columns of the repeatable rows; empty when the entry has none. */
export function rowFieldsFor(kind: PlanCatalogueKind, rule: RuleType): FieldSpec[] {
  if (kind === 'parameters') {
    return [{ name: 'min', label: 'From' }, { name: 'max', label: 'To' },
      { name: 'price_per_unit', label: 'Price per unit' }];
  }
  if (kind !== 'pricing-rules' || rule === 'annual_prepay') return [];
  if (rule === 'multi_school') {
    return [{ name: 'min_schools', label: 'Fewest schools' }, { name: 'max_schools', label: 'Most schools' },
      { name: 'discount_pct', label: 'Discount percent' }];
  }
  return [{ name: 'institution', label: 'Institution type' }, { name: 'multiplier', label: 'Multiplier' }];
}

const numbers = (row: Values) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, Number(v)]));

/** The body without its id. Empty optional fields are left out. */
export function bodyFor(kind: PlanCatalogueKind, rule: RuleType, values: Values, rows: Values[]): object {
  const filled = Object.fromEntries(
    fieldsFor(kind, rule)
      .map((field) => [field.name, (values[field.name] ?? '').trim()])
      .filter(([, value]) => value !== ''),
  ) as Values;
  if (kind === 'parameters') {
    return {
      ...filled,
      pricing_tiers: rows.map((row) => ({
        min: Number(row.min), max: Number(row.max), price_per_unit: (row.price_per_unit ?? '').trim(),
      })),
    };
  }
  if (kind !== 'pricing-rules') return filled;
  if (rule === 'annual_prepay') return { rule_type: rule, config: numbers(filled) };
  if (rule === 'multi_school') return { rule_type: rule, config: { tiers: rows.map(numbers) } };
  return {
    rule_type: rule,
    config: Object.fromEntries(rows.map((row) => [(row.institution ?? '').trim(), Number(row.multiplier)])),
  };
}

export function complete(kind: PlanCatalogueKind, rule: RuleType, values: Values, rows: Values[]): boolean {
  const has = (source: Values) => (field: FieldSpec) => field.optional || (source[field.name] ?? '').trim() !== '';
  return fieldsFor(kind, rule).every(has(values)) && rows.every((row) => rowFieldsFor(kind, rule).every(has(row)));
}
