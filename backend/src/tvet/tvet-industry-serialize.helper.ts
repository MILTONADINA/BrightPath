/** Preserve all partner columns while making Prisma Decimal JSON-safe. */
export function serializeIndustryPartner<T extends { rating: unknown }>(p: T) {
  return { ...p, rating: p.rating != null ? Number(p.rating) : null };
}
