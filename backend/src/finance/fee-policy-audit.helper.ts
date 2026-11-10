import type { Prisma } from '@prisma/client';

export type FeePolicyAuditRow = {
  id: string;
  tenant_id: string;
  policy_id: string;
  revision: number;
  status: string;
};

export interface FeePolicyAuditEntry {
  action: 'CREATE' | 'UPDATE';
  operation:
    | 'create-fee-policy-draft'
    | 'update-fee-policy-draft'
    | 'publish-fee-policy';
  userId: string;
  row: FeePolicyAuditRow;
  /** Changed field names only; amounts and names are never copied into the audit trail. */
  fields?: string[];
}

/**
 * BP-FEE-POLICY-DRAFT-001 / BP-FEE-POLICY-PUBLISH-001: one attributed audit fact
 * per fee-policy write. It runs on the same transaction client as the write, so
 * a failed audit insert rolls the draft edit or publication back.
 */
export async function writeFeePolicyAudit(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  entry: FeePolicyAuditEntry,
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: entry.row.tenant_id,
      user_id: entry.userId,
      action: entry.action,
      resource_type: 'FeePolicyVersion',
      resource_id: entry.row.id,
      changes: {
        action: entry.operation,
        policy_id: entry.row.policy_id,
        revision: entry.row.revision,
        status: entry.row.status,
        ...(entry.fields ? { fields: entry.fields } : {}),
      },
      status: 'success',
    },
  });
}
