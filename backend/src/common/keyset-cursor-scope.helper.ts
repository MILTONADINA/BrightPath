/**
 * API-PAGE-AC-002: a page cursor supplied by a caller is resolved inside the
 * caller's own scope before it positions anything.
 *
 * Prisma finds the `cursor` row by id alone, whatever the `where` says, so a
 * foreign id would reveal that the row exists and where it sorts. Before a
 * `findMany` with a caller cursor runs, the row is looked up under that query's
 * own `where`. When it is not there the answer is no rows, which is what Prisma
 * answers for an id that names no row, or a 400 for a list that asked to refuse
 * an absent cursor because no rows would read as its end.
 */
import {
  callerRefusesAbsent,
  callerRowState,
  invalidCursorError,
  isCallerCursor,
} from './keyset-pagination.helper';

/** Row-state filters: a row may leave these between two pages of one list. */
const LIFECYCLE_FIELDS = new Set(['deleted_at', 'is_active', 'status']);

type Callable = (...args: unknown[]) => unknown;
type Where = Record<string, unknown>;

function isCallable(value: unknown): value is Callable {
  return typeof value === 'function';
}

function isRecord(value: unknown): value is Where {
  return typeof value === 'object' && value !== null;
}

/** `where` without its top-level and `AND` filters on `rowState` columns. */
function scopeOnly(where: unknown, rowState: ReadonlySet<string>): unknown {
  if (!isRecord(where)) return where;
  return Object.fromEntries(
    Object.entries(where)
      .filter(([field]) => !rowState.has(field))
      .map(([field, value]) => [
        field,
        field === 'AND'
          ? [value].flat().map((part) => scopeOnly(part, rowState))
          : value,
      ]),
  );
}

/** `listed` matches the whole `where`; `left` only its scope; else `absent`. */
async function locateCursorRow(
  delegate: object,
  where: unknown,
  cursor: object,
): Promise<'listed' | 'left' | 'absent'> {
  const findFirst: unknown = Reflect.get(delegate, 'findFirst', delegate);
  if (!isCallable(findFirst)) {
    throw new TypeError('Prisma delegate cannot resolve a page cursor');
  }
  const own = where ?? {};
  const rowState = new Set([...LIFECYCLE_FIELDS, ...callerRowState(cursor)]);
  // The second lookup keeps a soft-deleted or re-stated row positioning its
  // own list. Every tenant, school and resource predicate still applies.
  for (const [state, scope] of [
    ['listed', own],
    ['left', scopeOnly(own, rowState)],
  ] as const) {
    const row: unknown = await Reflect.apply(findFirst, delegate, [
      { where: { AND: [scope, cursor] }, select: { id: true } },
    ]);
    if (row) return state;
  }
  return 'absent';
}

function scopeDelegate(delegate: object): object {
  return new Proxy(delegate, {
    get(target, property, receiver) {
      const original: unknown = Reflect.get(target, property, receiver);
      if (property !== 'findMany' || !isCallable(original)) return original;
      // Deliberately not `async`: without a caller cursor the delegate's own
      // PrismaPromise goes back untouched, so `$transaction([...])` still works.
      return (...args: unknown[]): unknown => {
        const query = args[0];
        if (!isRecord(query) || !isCallerCursor(query.cursor)) {
          return Reflect.apply(original, target, args);
        }
        const { where, cursor } = query;
        return locateCursorRow(target, where, cursor).then((found) => {
          if (found === 'absent') {
            if (callerRefusesAbsent(cursor)) throw invalidCursorError();
            return [];
          }
          // `skip: 1` passes over the cursor row. A row that has left the
          // list is not there to pass over: skipping would drop an unseen one.
          const next =
            found === 'left' && query.skip === 1
              ? { ...query, skip: 0 }
              : query;
          return Reflect.apply(original, target, [next]);
        });
      };
    },
  });
}

function isDelegate(value: unknown): value is object {
  return isRecord(value) && isCallable(value.findMany);
}

/** Wraps a Prisma client, and each interactive transaction client it opens. */
export function applyCallerCursorScope<T extends object>(client: T): T {
  const delegates = new WeakMap<object, object>();
  return new Proxy(client, {
    get(target, property, receiver) {
      const value: unknown = Reflect.get(target, property, receiver);
      if (property === '$transaction' && isCallable(value)) {
        return (...args: unknown[]): unknown => {
          const callback = args[0];
          if (isCallable(callback)) {
            args[0] = (transaction: object): unknown =>
              callback(applyCallerCursorScope(transaction));
          }
          return Reflect.apply(value, target, args);
        };
      }
      if (typeof property !== 'string' || !isDelegate(value)) return value;
      const scoped = delegates.get(value) ?? scopeDelegate(value);
      delegates.set(value, scoped);
      return scoped;
    },
  });
}
