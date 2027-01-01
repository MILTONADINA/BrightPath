/**
 * The schools where a person holds a capability: the grant rows name the
 * candidates, and the one reader (`holdsCapability`, feature 30 FR-072) decides
 * each. For guards that must scope a request before a school is named.
 */
import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import { rolesHolding } from './first-school-role.catalogue';
import {
  holdsCapability,
  type CapabilityHoldingClient,
} from './school-capability-holding.helper';
import { isSchoolCapability } from './school-capability.catalogue';

/** A read cut short can only hide a school, never add one. */
const CANDIDATE_CAP = 200;

/**
 * `principalId` is the REAL actor: the caller refuses impersonation first. When
 * no school admits without a second factor that was not proven, the reader's
 * step-up refusal is thrown.
 */
export async function schoolsHolding(
  tenantId: string,
  principalId: string,
  capability: string,
  now: Date,
  tx: CapabilityHoldingClient,
  secondFactorVerified?: boolean,
): Promise<string[]> {
  if (!tenantId || !principalId || !isSchoolCapability(capability)) return [];
  const candidates = await tx.access_grants.findMany({
    where: {
      tenant_id: tenantId,
      scope_kind: 'SCHOOL',
      principal_id: principalId,
      status: 'ACTIVE',
      OR: [
        {
          role: {
            in: rolesHolding(capability).filter(
              (role) => role !== 'platform_operator',
            ),
          },
        },
        { role: null, delegable: false, operations: { has: capability } },
      ],
    },
    select: { organization_id: true },
    orderBy: { id: 'asc' },
    take: CANDIDATE_CAP,
  });
  const schools: string[] = [];
  let stepUp: DomainException | undefined;
  for (const id of new Set(candidates.map((row) => row.organization_id))) {
    if (!id) continue;
    try {
      const held = await holdsCapability(
        tenantId,
        id,
        capability,
        principalId,
        now,
        tx,
        secondFactorVerified,
      );
      if (held) schools.push(id);
    } catch (error) {
      if (
        !(error instanceof DomainException) ||
        error.code !== ErrorCode.SECURITY_STEP_UP_REQUIRED
      )
        throw error;
      stepUp = error;
    }
  }
  if (schools.length === 0 && stepUp) throw stepUp;
  return schools;
}
