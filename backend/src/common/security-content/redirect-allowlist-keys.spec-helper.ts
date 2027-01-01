/** An in-memory `idempotency_keys` for the real interceptor: unique by key. */
interface KeyRow {
  key: string;
  [column: string]: unknown;
}

export function idempotencyStore() {
  const rows = new Map<string, KeyRow>();
  const keyOf = (where: Record<string, unknown>) => where.key as string;
  return {
    create: ({ data }: { data: KeyRow }) => {
      if (rows.has(data.key)) {
        return Promise.reject(
          Object.assign(new Error('Unique constraint failed'), {
            code: 'P2002',
          }),
        );
      }
      rows.set(data.key, { ...data });
      return Promise.resolve(data);
    },
    findFirst: ({ where }: { where: Record<string, unknown> }) =>
      Promise.resolve(rows.get(keyOf(where)) ?? null),
    update: ({ where, data }: { where: KeyRow; data: object }) => {
      Object.assign(rows.get(keyOf(where)) ?? {}, data);
      return Promise.resolve({});
    },
    updateMany: ({ where, data }: { where: KeyRow; data: object }) => {
      const row = rows.get(keyOf(where));
      if (row) Object.assign(row, data);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
    deleteMany: ({ where }: { where: KeyRow }) =>
      Promise.resolve({ count: rows.delete(keyOf(where)) ? 1 : 0 }),
  };
}
