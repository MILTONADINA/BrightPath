/**
 * What the caller's stored grants show on the employment screens. Deny by
 * default; a role label never implies a grant, and the server decides again.
 */
import { useCapabilityProjection } from '@/components/navigation/capability-projection/useCapabilityProjection';
import { STAFF_DATA_PARTITIONS, type StaffDataPartition } from '@/lib/api/hr-employments';

export interface EmploymentGrants {
  /** Holds hr.employment.read at some school. */
  canRead: boolean;
  readable: StaffDataPartition[];
  writable: StaffDataPartition[];
  canLink: boolean;
}

export function useEmploymentGrants(): EmploymentGrants {
  const projection = useCapabilityProjection();
  const admitted = projection.status === 'ready' ? projection.admitted : new Set<string>();
  // One literal per partition: the capability-id census reads every ask.
  const reads: Record<StaffDataPartition, boolean> = {
    contact: admitted.has('hr.partition.contact.read'),
    identity: admitted.has('hr.partition.identity.read'),
    safeguarding: admitted.has('hr.partition.safeguarding.read'),
    qualifications: admitted.has('hr.partition.qualifications.read'),
    health: admitted.has('hr.partition.health.read'),
    conduct: admitted.has('hr.partition.conduct.read'),
    performance: admitted.has('hr.partition.performance.read'),
    compensation: admitted.has('hr.partition.compensation.read'),
    bank_tax: admitted.has('hr.partition.bank_tax.read'),
  };
  const writes: Record<StaffDataPartition, boolean> = {
    contact: admitted.has('hr.partition.contact.write'),
    identity: admitted.has('hr.partition.identity.write'),
    safeguarding: admitted.has('hr.partition.safeguarding.write'),
    qualifications: admitted.has('hr.partition.qualifications.write'),
    health: admitted.has('hr.partition.health.write'),
    conduct: admitted.has('hr.partition.conduct.write'),
    performance: admitted.has('hr.partition.performance.write'),
    compensation: admitted.has('hr.partition.compensation.write'),
    bank_tax: admitted.has('hr.partition.bank_tax.write'),
  };
  return {
    canRead: admitted.has('hr.employment.read'),
    readable: STAFF_DATA_PARTITIONS.filter((p) => reads[p]),
    writable: STAFF_DATA_PARTITIONS.filter((p) => writes[p]),
    canLink: admitted.has('hr.linkage.verify'),
  };
}
