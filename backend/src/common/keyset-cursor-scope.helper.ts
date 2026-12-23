/**
 * API-PAGE-AC-002: a page cursor supplied by a caller is resolved inside the
 * caller's own scope before it positions anything.
 *
 * Prisma finds the `cursor` row by id alone, whatever the `where` says, so a
 * foreign id would reveal that the row exists and where it sorts. Before a
 * `findMany` with a caller cursor runs, the row is looked up under that query's
 * own `where`, then under it without row state. When it is in neither the page
 * is refused: an empty page would present a cut list as complete.
 */
import { BadRequestException } from '@nestjs/common';
import { scopeOnly } from './keyset-cursor-state.helper';
import { INVALID_CURSOR, isCallerCursor } from './keyset-pagination.helper';

type Callable = (...args: unknown[]) => unknown;
type Where = Record<string, unknown>;

function isCallable(value: unknown): value is Callable {
  return typeof value === 'function';
}

function isRecord(value: unknown): value is Where {
  return typeof value === 'object' && value !== null;
}

/**
 * True when the cursor row is still on the list, false when only its row state
 * took it off. Any other miss is the one refusal, so a foreign id answers
 * exactly as an unknown one.
 */
async function isCursorRowListed(
  delegate: object,
  where: unknown,
  cursor: object,
): Promise<boolean> {
  const findFirst: unknown = Reflect.get(delegate, 'findFirst', delegate);
  if (!isCallable(findFirst)) {
    throw new TypeError('Prisma delegate cannot resolve a page cursor');
  }
  const finds = async (scope: unknown): Promise<boolean> => {
    const row: unknown = await Reflect.apply(findFirst, delegate, [
      { where: { AND: [scope, cursor] }, select: { id: true } },
    ]);
    return Boolean(row);
  };
  const own = where ?? {};
  if (await finds(own)) return true;
  if (await finds(scopeOnly(own))) return false;
  throw new BadRequestException(INVALID_CURSOR);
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
        return isCursorRowListed(target, where, cursor).then((listed) =>
          // A cursor row off the list takes no `skip`: it would drop the next.
          Reflect.apply(original, target, [
            listed ? query : { ...query, skip: 0 },
          ]),
        );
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
