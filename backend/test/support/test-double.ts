/**
 * Typed test doubles.
 *
 * A spec that hands a collaborator only the members the unit under test touches
 * (a Prisma delegate with two methods, a request with a `user`) used to widen it
 * with a blanket cast, which turns every property name and value
 * type of the fixture into an unchecked guess. `double<T>()` accepts only a
 * `DeepPartial<T>`, so a misspelt member or a wrongly typed value is a compile
 * error in the spec, and the single unchecked step (materialising the partial
 * as `T`) lives here, once, rather than at every call site.
 */
export type DeepPartial<T> = T extends (...args: never[]) => unknown
  ? (...args: never[]) => unknown
  : T extends readonly unknown[]
    ? T
    : T extends object
      ? { [K in keyof T]?: DeepPartial<T[K]> }
      : T;

/**
 * The partial is the declared double: its members are checked against `T` by the
 * `DeepPartial<T>` parameter, and a spec only reads members it supplied.
 */
function isDoubleOf<T extends object>(_candidate: object): _candidate is T {
  return true;
}

export function double<T extends object>(partial: DeepPartial<T>): T {
  const candidate: object = Object.assign({}, partial);
  if (!isDoubleOf<T>(candidate)) throw new Error('unreachable');
  return candidate;
}

/** A double with no members at all: the unit under test must not read any. */
export function emptyDouble<T extends object>(): T {
  const candidate: object = {};
  if (!isDoubleOf<T>(candidate)) throw new Error('unreachable');
  return candidate;
}

/** Re-types an existing object in place (identity preserved, so later writes to it stay visible). */
export function viewAs<T extends object>(value: object): T {
  if (!isDoubleOf<T>(value)) throw new Error('unreachable');
  return value;
}

/** A row a spec just wrote must be there; a missing one is a failure of the spec itself. */
export function present<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null)
    throw new Error(`${what} is not in the fake database`);
  return value;
}
