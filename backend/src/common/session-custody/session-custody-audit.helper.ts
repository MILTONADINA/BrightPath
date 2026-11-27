import type { Prisma } from '@prisma/client';
import { assertReceiptHasNoSecret } from './evidence-receipt-filter.helper';

/**
 * BPA-SESSION-CUSTODY - control-plane audit events (spec Security "Audit
 * events", Observability, BP-AUDIT-ATOMICITY-001).
 *
 * One event per custody evidence receipt, written with the transaction client
 * that creates the receipt, so the receipt and its audit row commit or roll
 * back together. Each event carries actor, time (DB default) and the receipt
 * digest plus counts/booleans/closed labels only; the facts pass the same
 * refusing secret filter as the receipt, so a value can never be audited.
 */
export const CUSTODY_AUDIT_EVENT_TYPES = [
  'CUSTODY_VERDICT_COMPUTED',
  'PARAMETER_COMPARISON',
  'LEGACY_INVENTORY_RUN',
  'LEGACY_REHEARSAL',
] as const;
export type CustodyAuditEventType = (typeof CUSTODY_AUDIT_EVENT_TYPES)[number];

/** Counts, booleans and closed labels; never a value. */
export type CustodyAuditFacts = Readonly<
  Record<string, number | boolean | string | null | readonly string[]>
>;

export interface CustodyAuditInput {
  readonly eventType: CustodyAuditEventType;
  /** The operator (auth user id) whose authority was rechecked for this step. */
  readonly actorId: string;
  readonly facts: CustodyAuditFacts;
}

export interface AuditedReceipt {
  readonly id: string;
  readonly evidence_digest: string;
}

/** Refuses secret-shaped or canary facts before any write. */
export function assertAuditFactsSafe(
  audit: CustodyAuditInput,
  canaries: readonly string[] = [],
): void {
  assertReceiptHasNoSecret(
    { event_type: audit.eventType, facts: audit.facts },
    canaries,
  );
}

export function writeCustodyAuditEvent(
  tx: Prisma.TransactionClient,
  receipt: AuditedReceipt,
  audit: CustodyAuditInput,
) {
  assertAuditFactsSafe(audit);
  return tx.session_custody_audit_events.create({
    data: {
      event_type: audit.eventType,
      actor_id: audit.actorId,
      receipt_id: receipt.id,
      receipt_digest: receipt.evidence_digest,
      facts: audit.facts as Prisma.InputJsonObject,
    },
  });
}
