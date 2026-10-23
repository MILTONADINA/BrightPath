/**
 * Test support: evaluate a Prisma-style WHERE against in-memory rows so a spec
 * proves what the code actually sends (INV-TENANCY-013). A dropped tenant or
 * school predicate lets the foreign row through and the spec fails.
 *
 * Supports the operators the school-scope predicates use: equality (incl.
 * null), `in`, `gte`, `is` (to-one relation), nested relation objects, `some`
 * (to-many relation), `AND` and `OR`. A Prisma operator it does not model
 * (`contains`, `lt`, `notIn`, `none`, `every`, a top-level `NOT`, ...) throws
 * rather than silently matching, so the fake cannot hide a predicate it does
 * not model.
 *
 * Fidelity with Prisma/SQL, pinned by in-memory-where.spec.ts:
 * - a key whose value is `undefined` is NOT a filter (Prisma drops it);
 * - a column missing from a fixture row reads as NULL, so `{ deleted_at: null }`
 *   matches a row that never set it;
 * - an operator whose value is `undefined` (`{ in: undefined }`) is not a
 *   filter either, exactly like an undefined column value;
 * - `not: v` is `<> v`, which SQL never satisfies for a NULL column;
 *   `not: null` is `IS NOT NULL`.
 */
import type { PrismaService } from '../../prisma/prisma.service';

export type Row = Record<string, unknown>;

const OPERATORS = new Set(['in', 'gte', 'is', 'some', 'not']);

/** Real Prisma filters this fake does not evaluate; naming one must fail loudly. */
const UNMODELLED = new Set([
  'NOT',
  'contains',
  'startsWith',
  'endsWith',
  'lt',
  'lte',
  'gt',
  'notIn',
  'none',
  'every',
  'equals',
  'isNot',
  'mode',
]);

export function matches(row: Row, where: Row): boolean {
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'AND') return (cond as Row[]).every((c) => matches(row, c));
    if (key === 'OR') return (cond as Row[]).some((c) => matches(row, c));
    if (UNMODELLED.has(key)) throw new Error(`Unsupported operator ${key}`);
    const value = row[key] ?? null;
    if (cond === null || typeof cond !== 'object' || cond instanceof Date) {
      return value === cond;
    }
    const c = Object.fromEntries(
      Object.entries(cond as Row).filter(([, v]) => v !== undefined),
    );
    // `{ in: undefined }` and friends: every operator dropped, so no filter.
    if (Object.keys(c).length === 0 && Object.keys(cond).length > 0) {
      return true;
    }
    const unmodelled = Object.keys(c).find((name) => UNMODELLED.has(name));
    if (unmodelled) {
      throw new Error(`Unsupported operator ${unmodelled} on ${key}`);
    }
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

/**
 * Specs hand the code under test a partial in-memory Prisma. `never` is
 * assignable to every type, so the one narrowing lives here instead of an
 * `as unknown as PrismaService` double cast at each call site.
 */
export function asPrisma(partial: object): PrismaService {
  return partial as never;
}
