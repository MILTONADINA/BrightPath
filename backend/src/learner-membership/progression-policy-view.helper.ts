import type { Prisma } from '@prisma/client';
import type { ProgressionPolicyRecord } from './progression-policy-contract';
import { policyVersionRecord } from './progression-policy-record.helper';

/** The columns of a policy version that an answer states. */
export interface PolicyVersionRow {
  id: string;
  version: number;
  status: string;
  effective_from: Date;
  effective_to: Date | null;
  rule_ref: string;
  required_evidence: Prisma.JsonValue;
  notice_ref: string | null;
  appeal_ref: string | null;
}

/** The one answer shape of a version, for a first answer, a replay and a read. */
export function policySnapshot(
  row: PolicyVersionRow,
  record?: ProgressionPolicyRecord,
): Prisma.InputJsonObject {
  return {
    id: row.id,
    version: row.version,
    status: row.status,
    effective_from: row.effective_from.toISOString().slice(0, 10),
    effective_to: row.effective_to?.toISOString().slice(0, 10) ?? null,
    rule_ref: row.rule_ref,
    required_evidence: row.required_evidence,
    notice_ref: row.notice_ref,
    appeal_ref: row.appeal_ref,
    ...(record ? { record: policyVersionRecord(record, row) } : {}),
  };
}
