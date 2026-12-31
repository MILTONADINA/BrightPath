/**
 * Feature 30 FR-094: the stored platform operator grant a rostered operator
 * also needs, as fake tables. Every read is answered for the named people
 * only; anyone else holds nothing.
 */
type GrantQuery = { where: { principal_id?: unknown; role?: unknown } };

export function operatorGrantTables(holders: () => readonly string[]) {
  const row = (principalId: string) => ({
    id: `grant-${principalId}`,
    principal_id: principalId,
    effective_from: new Date(0),
    effective_to: null,
  });
  return {
    access_grants: {
      findMany: ({ where }: GrantQuery) =>
        Promise.resolve(
          where.role === 'platform_operator'
            ? holders()
                .filter((id) => id === where.principal_id)
                .map(row)
            : [],
        ),
    },
    platform_grant_revocations: { findMany: () => Promise.resolve([]) },
    profiles: {
      findUnique: () => Promise.resolve({ tenant_id: null }),
      findMany: () =>
        Promise.resolve(
          holders().map((id) => ({ id, status: 'active', archived_at: null })),
        ),
    },
  };
}
