import { ErrorCode } from '../../common/errors/error-codes';
import { assertNoDutyConflict, refuse } from '../principal-capabilities.helper';
import { type HeldDuty, type GrantStore } from '../principal-grant.store';
import { type HeldGrantQuery } from './duty-held-grants.helper';

export type DutyCheckStore = Pick<
  GrantStore,
  'findHeldGrants' | 'dutyConflicts'
> &
  Partial<Pick<GrantStore, 'findLiveGrantSet' | 'findHeldDuties'>>;

export interface DutyCheck extends HeldGrantQuery {
  /** The duties the grant being issued or reinstated would give. */
  operations: readonly string[];
}

/**
 * Refuses a grant that would give one person both duties of a rule in force
 * (feature 82 FR-019). The one check of grant issue and reinstatement. A school
 * grant is judged with the person's tenant-wide and that school's grants; a
 * tenant-wide grant with the tenant-wide ones and then school by school, each
 * under its own school's rules.
 */
export async function assertGrantKeepsDutiesApart(
  store: DutyCheckStore,
  { operations, ...query }: DutyCheck,
): Promise<void> {
  const held = await heldBy(store, query);
  const { tenantId, organizationId } = query;
  const tenantWide = operationsOf(held.filter((g) => !g.organization_id));
  assertNoDutyConflict(
    await store.dutyConflicts(tenantId, organizationId),
    organizationId
      ? [
          ...tenantWide,
          ...operationsOf(
            held.filter((g) => g.organization_id === organizationId),
          ),
        ]
      : tenantWide,
    operations,
  );
  if (organizationId) return;
  const schools = new Set(
    held.flatMap((g) => (g.organization_id ? [g.organization_id] : [])),
  );
  for (const school of schools) {
    const atSchool = new Set(
      operationsOf(held.filter((g) => g.organization_id === school)),
    );
    const rules = await store.dutyConflicts(tenantId, school);
    // Only a pair with a duty held at this school is this school's to refuse.
    assertNoDutyConflict(
      rules.filter(
        (r) => atSchool.has(r.operation_a) || atSchool.has(r.operation_b),
      ),
      [...tenantWide, ...atSchool],
      operations,
    );
  }
}

/**
 * Reinstatement (feature 82 FR-019): the same check for the grant being brought
 * back, at the time of the reinstatement. A missing or stale row is left to the
 * caller's compare-and-set, which then changes nothing.
 */
export async function assertReinstatementKeepsDutiesApart(
  store: DutyCheckStore & Pick<GrantStore, 'findGrant'>,
  target: { tenantId: string; grantId: string; expectedVersion: number },
  at: Date,
): Promise<void> {
  const grant = await store.findGrant(target.tenantId, target.grantId);
  if (
    !grant ||
    grant.status !== 'REVOKED' ||
    grant.version !== target.expectedVersion
  ) {
    return;
  }
  await assertGrantKeepsDutiesApart(store, {
    tenantId: target.tenantId,
    principalId: grant.principal_id,
    organizationId: grant.organization_id,
    operations: grant.operations,
    at,
  });
}

const operationsOf = (grants: readonly HeldDuty[]) =>
  grants.flatMap((g) => g.operations);

/** Only a partial test double lacks `findHeldGrants`; the Prisma store has it. */
async function heldBy(
  store: DutyCheckStore,
  query: HeldGrantQuery,
): Promise<HeldDuty[]> {
  // Keep the all-school ceiling (FR-038) and the locked scoped read
  // (FR-019). Evaluate their union once, never two different policies.
  const duties = await store.findHeldDuties?.(query);
  if (store.findHeldGrants) {
    return [...(duties ?? []), ...(await store.findHeldGrants(query))];
  }
  if (duties) return duties;
  const live = await store.findLiveGrantSet?.(query);
  // A store that can prove no full set refuses: an unread duty is not absent.
  if (!live?.complete) {
    refuse(
      ErrorCode.ACCESS_GRANT_DUTY_CONFLICT,
      'This combination of duties is not allowed',
    );
  }
  return live.grants;
}
