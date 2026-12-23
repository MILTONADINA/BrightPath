import { ownerRefusal } from '../auth/role-grants/authority-source.rules.helper';
import type { TenantOwnerRecordSource } from '../auth/role-grants/authority-source.ports';
import type { RoleGrantClient } from '../auth/role-grants/role-grant.resolver';
import { TENANT_OWNER_OPERATION_IDS } from '../auth/role-grants/tenant-owner-operations.catalogue';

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
  client: RoleGrantClient,
  q: { tenantId: string; personId: string; now: Date },
): Promise<readonly string[]> {
  const record = await owners.ownerOf(q.tenantId, client);
  return TENANT_OWNER_OPERATION_IDS.filter(
    (capability) =>
      ownerRefusal(record, null, { ...q, capability }) === 'STEP_UP_REQUIRED',
  );
}
