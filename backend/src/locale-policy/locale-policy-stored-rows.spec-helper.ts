/**
 * Test-only: rows held in memory and read through the filters the code sends,
 * for the specs that run the real capability reader over stored grants.
 */

export type Row = Record<string, unknown>;

const operators: Record<string, (value: unknown, bound: unknown) => boolean> = {
  in: (value, bound) => (bound as unknown[]).includes(value),
  has: (value, bound) => (value as unknown[]).includes(bound),
  isEmpty: (value, bound) => ((value as unknown[]).length === 0) === bound,
  lte: (value, bound) => (value as Date) <= (bound as Date),
  gt: (value, bound) => value !== null && (value as Date) > (bound as Date),
  is: (value, bound) => value !== null && matches(value as Row, bound as Row),
};

/** Applies the filters sent; an unknown operator fails the test. */
function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, condition]) => {
    if (condition === undefined) return true;
    if (key === 'AND')
      return (condition as Row[]).every((part) => matches(row, part));
    if (key === 'OR')
      return (condition as Row[]).some((part) => matches(row, part));
    if (key === 'NOT') return !matches(row, condition as Row);
    const value = row[key] ?? null;
    if (condition === null || typeof condition !== 'object')
      return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      const holds = operators[operator];
      if (!holds) throw new Error(`unmodelled operator ${operator}`);
      return holds(value, bound);
    });
  });
}

export const table = (rows: Row[]) => {
  const found = ({ where, take }: { where: Row; take?: number }) =>
    rows.filter((row) => matches(row, where)).slice(0, take);
  return {
    findMany: (query: { where: Row; take?: number }) =>
      Promise.resolve(found(query)),
    findFirst: (query: { where: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
    findUnique: (query: { where: Row }) =>
      Promise.resolve(found(query)[0] ?? null),
  };
};

export const hoursFromNow = (hours: number) =>
  new Date(Date.now() + hours * 3_600_000);
