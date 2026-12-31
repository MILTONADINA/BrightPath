/** The idempotency_keys table, enough of it for the real replay interceptor. */
type Stored = Record<string, unknown>;
type Where = { key: string; response?: { equals: unknown } };

export function idempotencyKeyStore() {
  const rows = new Map<string, Stored>();
  const hit = ({ key, response }: Where) => {
    const row = rows.get(key);
    if (!row || !response) return row;
    return JSON.stringify(row.response) === JSON.stringify(response.equals)
      ? row
      : undefined;
  };
  return {
    create: ({ data }: { data: Stored }) => {
      const key = data.key as string;
      if (rows.has(key))
        return Promise.reject(
          Object.assign(new Error('dup'), { code: 'P2002' }),
        );
      rows.set(key, { ...data });
      return Promise.resolve(data);
    },
    findFirst: ({ where }: { where: Where }) =>
      Promise.resolve(rows.get(where.key) ?? null),
    update: ({ where, data }: { where: Where; data: Stored }) =>
      Promise.resolve(Object.assign(rows.get(where.key) as Stored, data)),
    updateMany: ({ where, data }: { where: Where; data: Stored }) => {
      const row = hit(where);
      if (row) Object.assign(row, data);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
    deleteMany: ({ where }: { where: Where }) => {
      const row = hit(where);
      if (row) rows.delete(where.key);
      return Promise.resolve({ count: row ? 1 : 0 });
    },
  };
}

/** The assurance read of a session with, or without, a live second factor. */
export function sessionAssurance(hasVerifiedFactor = true) {
  const row = {
    factor_id: null as string | null,
    elevated_at: null as Date | null,
    principal_epoch: null as number | null,
    has_verified_factor: hasVerifiedFactor,
  };
  return {
    read: () => Promise.resolve([{ ...row }]),
    stepUp: () =>
      Object.assign(row, {
        factor_id: 'factor-1',
        elevated_at: new Date(),
        principal_epoch: 0,
        has_verified_factor: true,
      }),
  };
}
