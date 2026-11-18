import type { Prisma } from '@prisma/client';

/**
 * Control-plane audit facts (feature 08 Security: audit events are atomic and
 * redacted). Only operation class, outcome code, opaque ids and bounded
 * details are written: never manifest bytes, signatures, key ids, request
 * payloads or tenant/school/user identifiers in `details` (INV-SEC-005).
 */
export interface ControlAuditFact {
  action: string;
  resource_type: string;
  resource_id: string | null;
  outcome_code: string;
  actor_id: string | null;
  details?: Record<string, string | number | boolean | null>;
}

type AuditWriter = Pick<Prisma.TransactionClient, 'control_plane_audit_facts'>;

export async function writeControlAudit(
  db: AuditWriter,
  fact: ControlAuditFact,
): Promise<void> {
  await db.control_plane_audit_facts.create({
    data: {
      action: fact.action,
      resource_type: fact.resource_type,
      resource_id: fact.resource_id,
      outcome_code: fact.outcome_code,
      actor_id: fact.actor_id,
      details: (fact.details ?? {}) as Prisma.InputJsonObject,
    },
    select: { id: true },
  });
}
