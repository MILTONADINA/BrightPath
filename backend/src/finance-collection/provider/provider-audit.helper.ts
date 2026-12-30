import type { AuditLogTx } from '../../audit/integrity/audit-legacy-with-fact.helper';

/** Closed audit vocabulary of the provider paths (features/feature-19, Security). */
export type ProviderAuditAction =
  | 'payment.intent.reserved'
  | 'payment.intent.indeterminate'
  | 'payment.intent.settled'
  | 'payment.intent.failed'
  | 'payment.evidence.accepted'
  | 'payment.evidence.rejected';

/**
 * Audit fact written on the effect's own transaction (FR-004). Opaque
 * identifiers only: no amount, payer, provider payload or credential. A
 * callback has no user, so `actorId` is null there. A rejection carries its
 * reason class in `error_message` (a closed word, never a payload).
 */
export function writeProviderAudit(
  tx: AuditLogTx,
  fact: {
    tenantId: string;
    organizationId: string;
    actorId: string | null;
    action: ProviderAuditAction;
    resourceType: 'FinanceProviderIntent' | 'FinanceProviderEvidence';
    resourceId: string | null;
    reasonClass?: string;
  },
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      school_id: fact.organizationId,
      user_id: fact.actorId,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      status:
        fact.action === 'payment.evidence.rejected' ? 'denied' : 'success',
      error_message: fact.reasonClass ?? null,
    },
  });
}
