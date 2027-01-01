import type { StaffDataPartition } from '../common/capabilities/employment-relationships.capabilities';
import {
  employmentCapabilityGranted,
  partitionReadCapability,
  STAFF_DATA_PARTITIONS,
} from '../common/capabilities/employment-relationships.capabilities';
import type { EmploymentTx } from './employment-relationships.helper';

/**
 * One table per purpose partition (`hr_partition_*`). Each read and write goes
 * to exactly one table; there is no join, view or JSON column that spans
 * partitions. Sensitive values are stored encrypted (EncryptionService).
 */
export interface PartitionRow {
  id: string;
  employment_id: string;
  classification: string;
  payload_ciphertext: string | null;
  actor_id: string | null;
  [column: string]: unknown;
}

export interface PartitionDelegate {
  findMany(args: {
    where: Record<string, unknown>;
    take: number;
    orderBy: Record<string, 'asc' | 'desc'>[];
    select: Record<string, true>;
  }): Promise<PartitionRow[]>;
  create(args: { data: Record<string, unknown> }): Promise<PartitionRow>;
}

export function partitionDelegate(
  tx: EmploymentTx,
  partition: StaffDataPartition,
): PartitionDelegate {
  const delegates: Record<StaffDataPartition, unknown> = {
    contact: tx.hr_partition_contact,
    identity: tx.hr_partition_identity,
    safeguarding: tx.hr_partition_safeguarding,
    qualifications: tx.hr_partition_qualifications,
    health: tx.hr_partition_health,
    conduct: tx.hr_partition_conduct,
    performance: tx.hr_partition_performance,
    compensation: tx.hr_partition_compensation,
    bank_tax: tx.hr_partition_bank_tax,
  };
  return delegates[partition] as PartitionDelegate;
}

export const PARTITION_ROW_SELECT: Record<string, true> = {
  id: true,
  employment_id: true,
  classification: true,
  payload_ciphertext: true,
};

/** Partitions the caller's roles explicitly hold (deny-by-default grants). */
export function heldPartitions(
  roles: readonly string[],
): ReadonlySet<StaffDataPartition> {
  return new Set(
    STAFF_DATA_PARTITIONS.filter((p) =>
      employmentCapabilityGranted(partitionReadCapability(p), roles),
    ),
  );
}
