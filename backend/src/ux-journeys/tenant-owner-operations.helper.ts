import { ownerRefusal } from '../auth/role-grants/authority-source.rules.helper';
import type { TenantOwnerRecordSource } from '../auth/role-grants/authority-source.ports';
import { AUTHORITY_SOURCES } from '../common/capabilities/authority-sources.capabilities';

/**
 * Feature 41 FR-009b: the capability ids whose holder is the tenant owner.
 * `tenant.delete` is left out: its effect stays refused (feature 30 FR-048).
 */
export const OWNER_PROJECTION_OPERATIONS: readonly string[] = Object.entries(
  AUTHORITY_SOURCES,
)
  .filter(
    ([id, entry]) => entry.holder === 'TENANT_OWNER' && id !== 'tenant.delete',
  )
  .map(([id]) => id);

/** No record source: nobody is an owner. */
export const NO_TENANT_OWNER: TenantOwnerRecordSource = {
  ownerOf: () => Promise.resolve(null),
};

/**
 * The owner operations to show this person for this tenant. Showing is never
 * admission: the act asserts its capability and takes its step-up. The record is
 * judged by the enforcement rule itself, which answers STEP_UP_REQUIRED (given
 * no step-up) only for a live record of this person in this tenant.
 */
export async function tenantOwnerOperations(
  owners: TenantOwnerRecordSource,
  q: { tenantId: string; personId: string; now: Date },
): Promise<readonly string[]> {
  const record = await owners.ownerOf(q.tenantId);
  return OWNER_PROJECTION_OPERATIONS.filter(
    (capability) =>
      ownerRefusal(record, null, { ...q, capability }) === 'STEP_UP_REQUIRED',
  );
}
