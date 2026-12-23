import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { isProjectionStale } from '@/components/navigation/capability-projection/capabilityProjectionStore';

export const GRANTS_PATH = '/admin/role-grants';
export const NAMED_APPROVERS_PATH = `${GRANTS_PATH}/approvers`;
export const ISSUE_OPERATION = 'BP-GRANT-ISSUE-001';
export const REVOKE_OPERATION = 'BP-GRANT-REVOKE-001';

/** A ready, fresh projection (GET /me/capabilities) that admits `operation`. */
export function projectionAdmits(projection: CapabilityProjection, operation: string): boolean {
  return (
    projection.status === 'ready' &&
    !isProjectionStale(projection, Date.now()) &&
    projection.admitted.has(operation)
  );
}

/**
 * OWNER-GRANT-001: the live projection is the only presentation input. A role label neither admits nor hides an
 * action (an invited administrator holds a live school grant and no user_roles row); the backend authorizes
 * every call.
 */
export function grantAdmission(projection: CapabilityProjection) {
  return {
    issue: projectionAdmits(projection, ISSUE_OPERATION),
    revoke: projectionAdmits(projection, REVOKE_OPERATION),
  };
}

/**
 * The school this page acts in: the profile's school, else the single school of the caller's own ACTIVE grants
 * (a server-authorized read, the same rule the backend applies when a profile names no school). Zero or several
 * schools fail closed: choosing among several is the feature-41 context switch.
 */
export function soleGrantSchool(
  grants: readonly { school_id: string | null; state: string }[]
): string | null {
  const schools = new Set(
    grants.filter((g) => g.state === 'ACTIVE' && g.school_id).map((g) => g.school_id as string)
  );
  return schools.size === 1 ? [...schools][0] : null;
}
