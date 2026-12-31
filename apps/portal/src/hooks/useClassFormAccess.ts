/**
 * P1-3: which reads the class form uses. A holder of the stored
 * BP-ACADEMIC-COHORT-001 school grant reads through the grant's own routes; any
 * other caller keeps the role-admitted lists. Nothing is read while unknown.
 */
import { useCapabilityProjection, useIsOperationAdmitted } from '@/components/navigation/capability-projection/useCapabilityProjection';

export interface ClassFormAccess {
  granted: boolean;
  ready: boolean;
}

export function useClassFormAccess(): ClassFormAccess {
  const projection = useCapabilityProjection();
  const granted = useIsOperationAdmitted('BP-ACADEMIC-COHORT-001');
  return {
    ready: projection.status !== 'loading',
    granted,
  };
}
