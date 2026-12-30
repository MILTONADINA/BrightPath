/**
 * Test-only transaction client for authority-removing sinks. Since feature 42
 * FR-016 (role removal ends tenant-scope assurance: session_elevations,
 * user_sessions cutoff and the BFF sessions of the tenant) and feature 36
 * FR-003 (an in-transaction authority-generation bump plus its audit row),
 * every role/assignment removal writes these in the caller's transaction.
 * Specs that predate them spread this into their `tx` double.
 *
 * `$queryRaw` answers the generation upsert and the BFF install probe; every
 * other raw read falls through to `otherRows` (the spec's own fixture).
 */
type RawSql = { strings?: readonly string[] };

export function authoritySinkTx(otherRows: unknown[] = []) {
  return {
    session_elevations: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({}),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    $executeRaw: jest.fn().mockResolvedValue(1),
    $queryRaw: jest.fn((sql: RawSql) => {
      const text = (sql?.strings ?? []).join('?');
      if (text.includes('authority_generations'))
        return Promise.resolve([{ generation: 1n }]);
      if (text.includes('to_regclass') || text.includes('to_regprocedure')) {
        return Promise.resolve([{ installed: true }]);
      }
      return Promise.resolve(otherRows);
    }),
  };
}

/** The authority-generation bump audit rows written through this client. */
export function authorityBumps(tx: ReturnType<typeof authoritySinkTx>) {
  return tx.audit_logs.create.mock.calls
    .map(([args]) => (args as { data: Record<string, unknown> }).data)
    .filter((data) => data.action === 'AUTHORITY_GENERATION_BUMP');
}
