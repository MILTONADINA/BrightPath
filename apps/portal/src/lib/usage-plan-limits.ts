/** Resolve a persisted plan parameter without manufacturing a quota ceiling. */
export function resolveUsagePlanLimit(value: unknown): number | null {
  const numeric = typeof value === "number" || typeof value === "string"
    ? Number(value)
    : Number.NaN;
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

export function usagePlanPercentage(used: number, limit: number): number {
  return Math.min((used / limit) * 100, 100);
}
