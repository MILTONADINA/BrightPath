/**
 * Test support: make an in-memory Prisma double honour `select` the way the
 * real client does, so a response-shape spec sees exactly the columns the
 * production query returns (the tertiary memory double returns whole rows,
 * which would make a `{ ...row }` response look wider than it is on the wire).
 * Applies to the read and write delegates and to `$transaction` clients.
 */

type Select = Record<string, unknown>;

const PROJECTED = new Set([
  'findFirst',
  'findFirstOrThrow',
  'findUnique',
  'findUniqueOrThrow',
  'findMany',
  'create',
  'update',
  'upsert',
  'delete',
]);

function project(value: unknown, select: Select | undefined): unknown {
  if (!select || value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map((item) => project(item, select));
  if (typeof value !== 'object' || value instanceof Date) return value;
  const row = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const [key, wanted] of Object.entries(select)) {
    if (!wanted || !(key in row)) continue;
    const nested =
      typeof wanted === 'object' && wanted !== null
        ? ((wanted as { select?: Select }).select ?? undefined)
        : undefined;
    out[key] = nested ? project(row[key], nested) : row[key];
  }
  return out;
}

function wrapDelegate(delegate: object): object {
  return new Proxy(delegate, {
    get(target, name, receiver) {
      const member: unknown = Reflect.get(target, name, receiver);
      if (typeof name !== 'string' || !PROJECTED.has(name)) return member;
      if (typeof member !== 'function') return member;
      const call = member as (args?: unknown) => Promise<unknown>;
      return async (args?: { select?: Select }) =>
        project(await call.call(target, args), args?.select);
    },
  });
}

/** Wrap a Prisma-shaped client (or transaction client) so results honour `select`. */
export function selectHonouringPrisma<T extends object>(client: T): T {
  return new Proxy(client, {
    get(target, name, receiver) {
      const member: unknown = Reflect.get(target, name, receiver);
      if (name === '$transaction' && typeof member === 'function') {
        const run = member as (cb: (tx: object) => unknown) => unknown;
        return (callback: (tx: object) => unknown) =>
          run.call(target, (tx: object) => callback(selectHonouringPrisma(tx)));
      }
      return member !== null && typeof member === 'object'
        ? wrapDelegate(member)
        : member;
    },
  });
}
