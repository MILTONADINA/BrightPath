import type { AuditLogTx } from '../../audit/integrity/audit-legacy-with-fact.helper';

export type LedgerAuditResource =
  'LedgerAllocation' | 'LedgerCredit' | 'LedgerReversal' | 'LedgerSettlement';

/**
 * Audit fact written on the ledger effect's own transaction (FR-004). It
 * carries opaque identifiers only: no amount, reason, payer or personal data.
 */
export function writeLedgerAudit(
  tx: AuditLogTx,
  fact: {
    tenantId: string;
    actorId: string | null;
    resourceType: LedgerAuditResource;
    resourceId: string;
    action: string;
  },
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      status: 'success',
    },
  });
}
