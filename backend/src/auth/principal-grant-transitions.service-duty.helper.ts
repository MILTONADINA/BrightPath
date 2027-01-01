import { ErrorCode } from '../common/errors/error-codes';
import { assertNoDutyConflict, refuse } from './principal-capabilities.helper';
import { assertGrantKeepsDutiesApart } from './duty-conflicts/duty-grant-check.helper';
import { type GrantRecord, type GrantStore } from './principal-grant.store';

/**
 * Putting a grant back gives its duties again, so it is held to the duty rules
 * like an issue: the person may have been given a forbidden duty, a school-named
 * approver nomination among them, since the revocation (feature-30 FR-037).
 * A read that hit its cap cannot prove otherwise, so it refuses.
 */
export async function assertReinstatementDuties(
  store: GrantStore,
  grant: GrantRecord,
  now: Date,
): Promise<void> {
  const { grants: live, complete } = await store.findLiveGrantSet({
    tenantId: grant.tenant_id,
    principalId: grant.principal_id,
    organizationId: grant.organization_id,
    at: now,
  });
  if (!complete)
    refuse(
      ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      'This combination of duties is not allowed',
    );
  assertNoDutyConflict(
    await store.dutyConflicts(grant.tenant_id, grant.organization_id),
    live.flatMap((held) => held.operations),
    grant.operations,
  );
  // Every school a tenant-wide grant covers, and grants not yet started.
  await assertGrantKeepsDutiesApart(store, {
    tenantId: grant.tenant_id,
    principalId: grant.principal_id,
    organizationId: grant.organization_id,
    operations: grant.operations,
    at: now,
  });
}
