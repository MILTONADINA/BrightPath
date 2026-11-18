/**
 * FR-004 (BP-AUDIT-WRITE-001 / BP-AUDIT-ATOMICITY-001): every protected ticket
 * mutation writes its audit fact through the SAME transaction client as the
 * effect. The fact carries opaque identifiers and closed-vocabulary values
 * only: never the title, description, resolution note, evidence reference,
 * credentials or other personal data (BP-GLOBAL-AC-007).
 */
import { Prisma } from '@prisma/client';

export const ICT_TICKET_AUDIT_RESOURCE = 'ict_support_ticket';

export type IctTicketAuditAction =
  | 'ict.ticket.created'
  | 'ict.ticket.assigned'
  | 'ict.ticket.status_changed'
  | 'ict.ticket.closed'
  | 'ict.ticket.redacted';

/** Values allowed in the `changes` JSON: opaque ids, enums, counts. */
export interface IctTicketAuditFacts {
  readonly operation_id: string;
  readonly intent_id: string;
  readonly version: number;
  readonly from_status?: string;
  readonly to_status?: string;
  readonly assignee_id?: string;
  readonly evidence_class?: string;
  readonly escalation_class?: string;
  readonly redacted_classes?: readonly string[];
}

export async function writeIctTicketAudit(
  tx: Pick<Prisma.TransactionClient, 'audit_logs'>,
  input: {
    tenantId: string;
    organizationId: string;
    actorId: string;
    ticketId: string;
    action: IctTicketAuditAction;
    facts: IctTicketAuditFacts;
  },
): Promise<void> {
  await tx.audit_logs.create({
    data: {
      tenant_id: input.tenantId,
      school_id: input.organizationId,
      user_id: input.actorId,
      action: input.action,
      resource_type: ICT_TICKET_AUDIT_RESOURCE,
      resource_id: input.ticketId,
      changes: { ...input.facts } as unknown as Prisma.InputJsonValue,
      status: 'success',
    },
  });
}
