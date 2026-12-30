/**
 * Test doubles for the transaction writes that role removal and
 * de-provisioning now perform alongside the users-module writes:
 *  - F42 FR-010/FR-016: ending assurance revokes tenant-bound
 *    `session_elevations` and every `user_sessions` row of the principal;
 *  - F36 FR-005: each revocation bumps `authority_generations`
 *    (INSERT .. RETURNING generation via `$queryRaw`) and audits the bump in
 *    `audit_logs`.
 */

/** The SQL text of a `$queryRaw` call (tagged template or Prisma.sql). */
export function rawSqlText(query: unknown): string {
  if (Array.isArray(query)) return query.join('?');
  const sql = (query as { sql?: unknown } | null)?.sql;
  return typeof sql === 'string' ? sql : String(query);
}

/**
 * A `$queryRaw` double that answers the authority-generation bump with a
 * generation row and every other raw query with `otherRows`.
 */
export function authorityAwareQueryRaw(otherRows: unknown[]): jest.Mock {
  return jest.fn((query: unknown) =>
    Promise.resolve(
      rawSqlText(query).includes('authority_generations')
        ? [{ generation: BigInt(1) }]
        : otherRows,
    ),
  );
}

/** Models the assurance-ending and generation-audit writes touch. */
export function assuranceTxModels() {
  return {
    session_elevations: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
    },
    audit_logs: { create: jest.fn().mockResolvedValue({}) },
    // FR-016: a password change also ends the identity's trusted devices.
    trusted_devices: { deleteMany: jest.fn().mockResolvedValue({ count: 0 }) },
  };
}

/**
 * Every model a role removal touches beyond `user_roles`/`profiles`
 * (FR-016 assurance end + F36 generation bump), for transaction doubles that
 * have no other `$queryRaw` or `user_sessions` behaviour of their own.
 */
export function roleRemovalTxModels() {
  return {
    ...assuranceTxModels(),
    user_sessions: {
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      create: jest.fn().mockResolvedValue({}),
    },
    $queryRaw: authorityAwareQueryRaw([]),
  };
}
