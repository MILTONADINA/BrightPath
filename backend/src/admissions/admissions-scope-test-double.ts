/**
 * Test double for the `user_roles` reader the ADR-006 admissions scope check uses
 * (FR-018). It answers only rows of the tenant the caller asked for, so a foreign
 * tenant sees no authority, exactly as the database would.
 */
export function userRolesDouble(
  tenantId: string,
  rows: ReadonlyArray<{ role: string; organization_id: string | null }>,
) {
  return {
    findMany: async (args: { where?: { tenant_id?: string } }) =>
      args.where?.tenant_id === tenantId ? [...rows] : [],
  };
}
