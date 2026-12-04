/**
 * In-memory Prisma double that EVALUATES the `where` of every query, so a
 * missing tenant/school predicate returns the foreign row (the attack
 * succeeds) instead of being hidden behind a canned mock answer.
 * Supports the subset the staff-import services use: equality, in, not, null,
 * gte, AND, OR, relation objects, `is` and `some`.
 */
export type Row = Record<string, any>;

export function matches(row: Row, where: Row | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (key === 'AND') {
      return (Array.isArray(cond) ? cond : [cond]).every((c: Row) =>
        matches(row, c),
      );
    }
    if (key === 'OR') return (cond as Row[]).some((c) => matches(row, c));
    return fieldMatches(row[key], cond);
  });
}

type Cond = Record<string, unknown>;

function isObject(v: unknown): v is Cond {
  return typeof v === 'object' && v !== null;
}

/** The nested `where` of a relation filter, or none (matches everything). */
function nested(v: unknown): Row | undefined {
  return isObject(v) ? v : undefined;
}

/** `value >= bound` for the column types the services filter on. */
function atLeast(value: unknown, bound: unknown): boolean {
  if (value instanceof Date && bound instanceof Date)
    return value.getTime() >= bound.getTime();
  if (typeof value === 'number' && typeof bound === 'number')
    return value >= bound;
  if (typeof value === 'string' && typeof bound === 'string')
    return value >= bound;
  return false;
}

function fieldMatches(value: unknown, cond: unknown): boolean {
  if (cond === null) return value === null || value === undefined;
  if (cond instanceof Date || !isObject(cond)) return value === cond;
  if ('in' in cond) return Array.isArray(cond.in) && cond.in.includes(value);
  if ('some' in cond) {
    const list: unknown[] = Array.isArray(value) ? value : [];
    return list.some((v) => isObject(v) && matches(v, nested(cond.some)));
  }
  if ('is' in cond) return isObject(value) && matches(value, nested(cond.is));
  if ('not' in cond) {
    return cond.not === null ? value != null : value !== cond.not;
  }
  if ('gte' in cond) return value != null && atLeast(value, cond.gte);
  return isObject(value) && matches(value, cond);
}

/** Keep only the `select`ed scalar columns and the selected relations. */
function project(row: Row, select: Row): Row {
  return Object.fromEntries(
    Object.keys(select)
      .filter((k) => select[k])
      .map((k) => [k, row[k]]),
  );
}

export function table(rows: Row[]) {
  const find = (where?: Row) => rows.filter((r) => matches(r, where));
  const same = (r: Row, c: Row) =>
    r.department_id === c.department_id &&
    r.user_id === c.user_id &&
    String(r.start_date) === String(c.start_date);
  return {
    rows,
    findFirst: (a: { where?: Row }) =>
      Promise.resolve(find(a.where)[0] ?? null),
    findUnique: (a: { where: Row }) =>
      Promise.resolve(find(a.where)[0] ?? null),
    findMany: (a: { where?: Row; take?: number; select?: Row } = {}) =>
      Promise.resolve(
        find(a.where)
          .slice(0, a.take ?? rows.length)
          .map((r) => (a.select ? project(r, a.select) : r)),
      ),
    create: (a: { data: Row }) => {
      const row = { id: `new-${rows.length}`, ...a.data };
      rows.push(row);
      return Promise.resolve(row);
    },
    update: (a: { where: Row; data: Row }) => {
      const row = find(a.where)[0];
      if (!row) return Promise.reject(new Error('P2025 record not found'));
      return Promise.resolve(Object.assign(row, a.data));
    },
    updateMany: (a: { where?: Row; data: Row }) => {
      const hit = find(a.where);
      hit.forEach((r) => Object.assign(r, a.data));
      return Promise.resolve({ count: hit.length });
    },
    upsert: (a: { where: Row; create: Row; update: Row }) => {
      const row = rows.find((r) => same(r, a.create));
      if (row) return Promise.resolve(Object.assign(row, a.update));
      const created = { id: `new-${rows.length}`, ...a.create };
      rows.push(created);
      return Promise.resolve(created);
    },
  };
}

export function buildPrismaDouble(tables: Record<string, Row[]>) {
  const double: Record<string, unknown> = {};
  for (const [name, rows] of Object.entries(tables)) {
    double[name] = table(rows);
  }
  double.$transaction = (
    work: Promise<unknown>[] | ((tx: unknown) => unknown),
  ) => (typeof work === 'function' ? work(double) : Promise.all(work));
  return double;
}
