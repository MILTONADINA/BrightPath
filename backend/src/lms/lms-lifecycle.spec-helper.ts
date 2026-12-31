import { randomUUID } from 'node:crypto';

export type Row = Record<string, unknown>;

export interface Query {
  where?: Row;
  orderBy?: Record<string, 'asc' | 'desc'>;
  skip?: number;
  take?: number;
}

function object(value: unknown): value is Row {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !(value instanceof Date)
  );
}

/** Applies exactly the filters the code sends: a removed predicate leaks rows. */
function matches(row: Row, where: Row = {}): boolean {
  return Object.entries(where).every(([name, condition]) => {
    if (condition === undefined) return true;
    const value = row[name] ?? null;
    if (!object(condition)) return value === condition;
    return Object.entries(condition).every(([operator, bound]) => {
      if (operator === 'in' && Array.isArray(bound))
        return bound.includes(value);
      if (operator === 'lt') return Number(value) < Number(bound);
      throw new Error(`unmodelled operator: ${operator}`);
    });
  });
}

function compare(a: unknown, b: unknown): number {
  return Number(a) - Number(b);
}

export function memoryTable(rows: Row[] = []) {
  const read = ({ where, orderBy, skip = 0, take }: Query = {}) => {
    const found = rows.filter((row) => matches(row, where));
    for (const [field, direction] of Object.entries(orderBy ?? {}))
      found.sort(
        (a, b) => compare(a[field], b[field]) * (direction === 'asc' ? 1 : -1),
      );
    return found.slice(skip, take === undefined ? undefined : skip + take);
  };
  return {
    rows,
    findFirst: jest.fn((query?: Query) =>
      Promise.resolve(read(query)[0] ?? null),
    ),
    findMany: jest.fn((query?: Query) => Promise.resolve(read(query))),
    count: jest.fn((query?: Query) =>
      Promise.resolve(read({ where: query?.where }).length),
    ),
    create: jest.fn(({ data }: { data: Row }) => {
      const row = { id: randomUUID(), created_at: new Date(), ...data };
      rows.push(row);
      return Promise.resolve(row);
    }),
    createMany: jest.fn(({ data }: { data: Row[] }) => {
      rows.push(...data);
      return Promise.resolve({ count: data.length });
    }),
  };
}
