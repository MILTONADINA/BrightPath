/**
 * In-memory stand-in for the `idempotency_keys` table, shared by the specs that
 * run the real idempotency interceptor around a one-time-link route
 * (INV-SEC-218, INV-SEC-220, INV-SEC-221).
 */
export function idempotencyStore() {
  const rows = new Map<
    string,
    { response: unknown } & Record<string, unknown>
  >();
  const same = (a: unknown, b: unknown) =>
    JSON.stringify(a) === JSON.stringify(b);
  const collision = Object.assign(new Error('unique'), { code: 'P2002' });
  return {
    rows,
    prisma: {
      idempotency_keys: {
        create: ({
          data,
        }: {
          data: { key: string } & Record<string, unknown>;
        }) => {
          if (rows.has(data.key)) return Promise.reject(collision);
          rows.set(data.key, { response: null, ...data });
          return Promise.resolve({});
        },
        findFirst: ({ where }: { where: { key: string } }) =>
          Promise.resolve(rows.get(where.key) ?? null),
        update: ({ where, data }: { where: { key: string }; data: object }) => {
          const row = rows.get(where.key);
          if (!row) return Promise.reject(new Error('missing row'));
          rows.set(where.key, { ...row, ...data });
          return Promise.resolve({});
        },
        updateMany: ({
          where,
          data,
        }: {
          where: { key: string; response?: { equals: unknown } };
          data: object;
        }) => {
          const row = rows.get(where.key);
          if (
            !row ||
            (where.response && !same(row.response, where.response.equals))
          )
            return Promise.resolve({ count: 0 });
          rows.set(where.key, { ...row, ...data });
          return Promise.resolve({ count: 1 });
        },
        deleteMany: ({ where }: { where: { key: string } }) =>
          Promise.resolve({ count: rows.delete(where.key) ? 1 : 0 }),
      },
    },
  };
}
