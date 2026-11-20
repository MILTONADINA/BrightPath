import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { isProjectionStale } from '@/components/navigation/capability-projection/capabilityProjectionStore';

export const GRANTS_PATH = '/admin/role-grants';
export const ISSUE_OPERATION = 'BP-GRANT-ISSUE-001';
export const REVOKE_OPERATION = 'BP-GRANT-REVOKE-001';
export function isSchoolAdministrator(roles: readonly { role: string }[]): boolean {
  return roles.some(({ role }) => ['admin', 'school_admin', 'school_administrator'].includes(role));
}
export function grantAdmission(roles: readonly { role: string }[], projection: CapabilityProjection) {
  const ready = isSchoolAdministrator(roles) && projection.status === 'ready' && !isProjectionStale(projection, Date.now());
  return {
    issue: ready && projection.status === 'ready' && projection.admitted.has(ISSUE_OPERATION),
    revoke: ready && projection.status === 'ready' && projection.admitted.has(REVOKE_OPERATION),
  };
}
