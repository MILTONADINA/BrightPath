import {
  schoolsWhereCapabilityHeld,
  type CapabilityHoldingClient,
} from '../auth/role-grants/school-capability-holding.helper';
import { SECURITY_OPERATIONS_CAPABILITIES } from '../common/capabilities/security-operations.capabilities';

/**
 * Feature 30 FR-073 (PROVISIONAL): the school of a person whose profile names
 * none, as an invited staff member's does not. It is the one school where the
 * caller's own live grants hold a security capability; none, or two or more,
 * answers null and the route refuses. This only finds the school: each
 * capability, and its second factor, is still decided by the guard.
 */
export async function securityGrantSchool(
  tx: CapabilityHoldingClient,
  tenantId: string,
  userId: string,
): Promise<string | null> {
  const now = new Date();
  const schools = new Set<string>();
  for (const capability of SECURITY_OPERATIONS_CAPABILITIES) {
    const held = await schoolsWhereCapabilityHeld(
      tenantId,
      capability,
      userId,
      now,
      tx,
      true,
    );
    for (const school of held) schools.add(school);
    if (schools.size > 1) return null;
  }
  const [school] = schools;
  return school ?? null;
}
