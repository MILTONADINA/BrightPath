import { compareExactMoney, normalizeExactMoney } from '../exact-money';

const MAX_LAB_MAINTENANCE_COST = '99999999.99';

/** Validate and canonicalize a Decimal(10,2) maintenance cost. */
export function exactLabMaintenanceCost(value: unknown): string | undefined {
  if (value === undefined) return undefined;
  const normalized =
    typeof value === 'string' ? normalizeExactMoney(value) : null;
  if (
    normalized === null ||
    compareExactMoney(normalized, MAX_LAB_MAINTENANCE_COST) === 1
  ) {
    throw new Error('Invalid exact lab maintenance cost');
  }
  return normalized;
}

/** Fail closed if a lab response crosses money through a JSON number. */
export function decodeLabMaintenanceMoney<T>(value: T): T {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error('Invalid lab maintenance response');
  }
  const row = value as Record<string, unknown>;
  if (row.cost === undefined || row.cost === null) return value;
  return {
    ...row,
    cost: exactLabMaintenanceCost(row.cost),
  } as T;
}
