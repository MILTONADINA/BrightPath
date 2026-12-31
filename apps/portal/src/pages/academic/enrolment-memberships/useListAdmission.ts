/**
 * The learner and class lists are separately guarded operations. Each is read
 * only when the live projection admits one of its capabilities.
 */
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { projectionAdmits } from '@/pages/admin/role-grants/grant-access';

/** GET /students (students-list-read.decorator.ts). */
export const LEARNER_LIST_CAPABILITIES = ['BP-LEARNER-ONBOARD-BATCH-001'] as const;
/** GET /academic/cohorts (academic-cohort-version.controller.ts). */
export const CLASS_LIST_CAPABILITIES = ['BP-ACADEMIC-COHORT-001', 'BP-LEARNER-ONBOARD-001'] as const;

export function useListAdmission(capabilities: readonly string[]): boolean {
  const projection = useCapabilityProjection();
  return capabilities.some((capability) => projectionAdmits(projection, capability));
}
