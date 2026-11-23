import type { CapabilityProjection } from '@/components/navigation/capability-projection/capabilityProjection.types';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';

/** Presentation authority is the live projection, never a role label.
 * The backend re-checks every call; a 401/403 also shows denied.
 */
export function canUseRosterBatch(projection: CapabilityProjection): boolean {
  return projectionAdmits(projection, 'BP-LEARNER-ONBOARD-BATCH-001');
}
