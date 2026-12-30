/**
 * INV-AUTHZ-356: a transaction view for a fake client. The caller lock a school
 * join takes finds the row; every other raw query goes to the client's own fake.
 */
type Query = (query: unknown, ...values: unknown[]) => unknown;

export function lockingTx<T extends object>(client: T): T {
  return {
    ...client,
    $queryRaw: (query: unknown, ...values: unknown[]) => {
      const sql = (query as { sql?: unknown }).sql;
      return typeof sql === 'string' && /FOR UPDATE/.test(sql)
        ? Promise.resolve([{ id: 'locked' }])
        : (client as { $queryRaw: Query }).$queryRaw(query, ...values);
    },
  };
}
