/**
 * Test-only model of Prisma `findMany` ordering and cursor semantics, so a
 * keyset-stability test fails when a service drops its unique tiebreaker.
 *
 * Prisma resolves `cursor: { id }` to that row, keeps every row that does NOT
 * sort strictly before it under the given `orderBy` fields ONLY, then applies
 * `skip` and `take`. With a non-unique order, rows tied with the cursor row are
 * kept whatever their id, so a page after the cursor repeats them. Rows the
 * order cannot separate are returned in REVERSE insertion order, standing in
 * for PostgreSQL's unspecified order among ties. A cursor naming a missing row
 * yields no rows, as Prisma does.
 */
export type KeysetOrderBy = ReadonlyArray<Record<string, 'asc' | 'desc'>>;

export interface KeysetArgs {
  orderBy?: KeysetOrderBy | Record<string, 'asc' | 'desc'>;
  cursor?: { id: string };
  skip?: number;
  take?: number;
}

function value(row: object, field: string): number | string {
  const v = (row as Record<string, unknown>)[field];
  return v instanceof Date ? v.getTime() : (v as number | string);
}

function compare(order: KeysetOrderBy, a: object, b: object): number {
  for (const term of order) {
    const [field, direction] = Object.entries(term)[0];
    const left = value(a, field);
    const right = value(b, field);
    if (left === right) continue;
    const ascending = left < right ? -1 : 1;
    return direction === 'asc' ? ascending : -ascending;
  }
  return 0;
}

export function prismaKeysetFindMany<T extends { id: string }>(
  matched: readonly T[],
  table: readonly T[],
  args: KeysetArgs,
): T[] {
  const order: KeysetOrderBy = Array.isArray(args.orderBy)
    ? args.orderBy
    : args.orderBy
      ? [args.orderBy as Record<string, 'asc' | 'desc'>]
      : [];
  const sorted = [...matched].reverse().sort((a, b) => compare(order, a, b));
  let rows = sorted;
  if (args.cursor) {
    const anchor = table.find((row) => row.id === args.cursor!.id);
    if (!anchor) return [];
    rows = sorted.filter((row) => compare(order, row, anchor) >= 0);
  }
  const skip = args.skip ?? 0;
  return rows.slice(
    skip,
    args.take === undefined ? undefined : skip + args.take,
  );
}
