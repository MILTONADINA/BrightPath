import type { AuditLogTx } from '../audit/integrity/audit-legacy-with-fact.helper';

/** Legacy finance mutations whose audit fact is written in-transaction (FR-004). */
export type FinanceLegacyAuditResource =
  'Invoice' | 'CreditNoteApplication' | 'FeeStructure';

export type FinanceLegacyAuditAction =
  | 'finance.invoice.bulk_issued'
  | 'finance.invoice.bulk_draft_issued'
  | 'finance.credit_note.redeemed'
  | 'finance.fee_structure.updated';

/**
 * FR-004 (BP-AUDIT-ATOMICITY-001, BP-GLOBAL-AC-007): the audit fact of a
 * legacy finance mutation is written through the SAME transaction client as
 * the effect, so the two commit or roll back together. It carries opaque
 * identifiers only: never an amount, currency, name, reason, payer detail,
 * credential or request payload. A failure here propagates and rolls the
 * effect back; it is never swallowed.
 */
export function writeFinanceLegacyAudit(
  tx: AuditLogTx,
  fact: {
    tenantId: string;
    actorId: string | null | undefined;
    resourceType: FinanceLegacyAuditResource;
    resourceId: string;
    organizationId: string | null | undefined;
    action: FinanceLegacyAuditAction;
  },
) {
  return tx.audit_logs.create({
    data: {
      tenant_id: fact.tenantId,
      user_id: fact.actorId ?? null,
      action: fact.action,
      resource_type: fact.resourceType,
      resource_id: fact.resourceId,
      school_id: fact.organizationId ?? null,
      status: 'success',
    },
  });
}
