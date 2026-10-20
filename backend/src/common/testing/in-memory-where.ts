/**
 * Test support: evaluate a Prisma-style WHERE against in-memory rows so a spec
 * proves what the code actually sends (INV-TENANCY-013). A dropped tenant or
 * school predicate lets the foreign row through and the spec fails.
 *
 * Supports the operators the school-scope predicates use: equality (incl.
 * null), `in`, `gte`, `is` (to-one relation), nested relation objects, `some`
 * (to-many relation), `AND` and `OR`. An unknown operator throws rather than
 * silently matching, so the fake cannot hide a predicate it does not model.
 *
 * Fidelity with Prisma/SQL, pinned by in-memory-where.spec.ts:
 * - a key whose value is `undefined` is NOT a filter (Prisma drops it);
 * - a column missing from a fixture row reads as NULL, so `{ deleted_at: null }`
 *   matches a row that never set it;
 * - `not: v` is `<> v`, which SQL never satisfies for a NULL column;
 *   `not: null` is `IS NOT NULL`.
 */
export type Row = Record<string, unknown>;

const OPERATORS = new Set(['in', 'gte', 'is', 'some', 'not']);

export function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'AND') return (cond as Row[]).every((c) => matches(row, c));
    if (key === 'OR') return (cond as Row[]).some((c) => matches(row, c));
    const value = row[key] ?? null;
    if (cond === null || typeof cond !== 'object' || cond instanceof Date) {
      return value === cond;
    }
    const c = cond as Row;
    const operators = Object.keys(c).filter((name) => OPERATORS.has(name));
    if (operators.length === 0) {
      return value != null && matches(value as Row, c);
    }
    if (operators.length !== Object.keys(c).length) {
      throw new Error(`Unsupported mixed operators on ${key}`);
    }
    return operators.every((name) => {
      if (name === 'in') return (c.in as unknown[]).includes(value);
      if (name === 'gte') return (value as Date) >= (c.gte as Date);
      if (name === 'not') {
        if (c.not !== null && typeof c.not === 'object') {
          throw new Error(`Unsupported nested not on ${key}`);
        }
        return c.not === null
          ? value !== null
          : value !== null && value !== c.not;
      }
      if (name === 'is') {
        return value != null && matches(value as Row, c.is as Row);
      }
      return (
        Array.isArray(value) &&
        value.some((item) => matches(item as Row, c.some as Row))
      );
    });
  });
}
