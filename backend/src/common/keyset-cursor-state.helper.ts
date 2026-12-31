/**
 * API-PAGE-AC-002: which conditions of a list `where` describe a row's state,
 * not whose row it is. A cursor row may gain or lose these between two pages,
 * so the lookup that finds it drops them. Anything not dropped here stays, and
 * a lookup that then misses is an error (keyset-cursor-scope.helper.ts).
 */
type Filter = Record<string, unknown>;

/** Removal markers: row state wherever they sit, relation filters included. */
const REMOVAL_FIELDS: ReadonlySet<string> = new Set([
  'deleted_at',
  'is_archived',
]);
/** On the listed row itself these are state too. */
const ROW_STATE_FIELDS: ReadonlySet<string> = new Set([
  ...REMOVAL_FIELDS,
  'is_active',
  'status',
]);
/** Never entered: a value to compare with, or a negated relation filter. */
const OPAQUE_KEYS: ReadonlySet<string> = new Set([
  'equals',
  'not',
  'array_contains',
  'array_starts_with',
  'array_ends_with',
  'none',
  'isNot',
]);

/** A literal object; a Date, Decimal or array is a value, never a filter. */
function isFilter(value: unknown): value is Filter {
  if (typeof value !== 'object' || value === null) return false;
  const prototype: unknown = Object.getPrototypeOf(value);
  return prototype === null || Object.getPrototypeOf(prototype) === null;
}

function isStateOnly(filter: unknown, state: ReadonlySet<string>): boolean {
  if (!isFilter(filter)) return false;
  const keys = Object.keys(filter);
  return keys.length > 0 && keys.every((key) => state.has(key));
}

/** One `where` entry without state; `undefined` when nothing of it is left. */
function conditionWithoutState(
  key: string,
  value: unknown,
  state: ReadonlySet<string>,
): unknown {
  if (key === 'AND') {
    const all = [value]
      .flat()
      .map((part) => (isFilter(part) ? withoutState(part, state) : part))
      .filter((part) => part !== undefined);
    return all.length > 0 ? all : undefined;
  }
  if (key === 'OR') {
    const branches = [value].flat();
    const kept = branches.map((part) =>
      isFilter(part) ? withoutState(part, state) : part,
    );
    // A branch that was only state would now match every row: keep them all.
    return kept.includes(undefined) ? value : kept;
  }
  if (key === 'NOT') {
    // Editing inside a negation narrows it, so a NOT goes whole or stays.
    const kept = [value].flat().filter((part) => !isStateOnly(part, state));
    return kept.length > 0 ? kept : undefined;
  }
  if (OPAQUE_KEYS.has(key) || !isFilter(value)) return value;
  // Inside a relation `status` and `is_active` may decide whose row it is.
  return withoutState(value, REMOVAL_FIELDS);
}

function withoutState(
  filter: Filter,
  state: ReadonlySet<string>,
): Filter | undefined {
  const entries = Object.entries(filter);
  const kept = entries.flatMap(([key, value]): [string, unknown][] => {
    if (state.has(key)) return [];
    const next = conditionWithoutState(key, value, state);
    return next === undefined && value !== undefined ? [] : [[key, next]];
  });
  if (kept.length === 0 && entries.length > 0) return undefined;
  return Object.fromEntries(kept);
}

/** `where` without the row-state conditions of the listed row. */
export function scopeOnly(where: unknown): unknown {
  if (!isFilter(where)) return where;
  return withoutState(where, ROW_STATE_FIELDS) ?? {};
}
