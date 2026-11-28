/**
 * Minimized ticket projection (FR-009, SC-005). The Prisma `select` is the
 * schema-level allowlist: no tenant id, intent id or legacy provenance column
 * is ever read into a response.
 */
import type { Prisma } from '@prisma/client';
import type { IctSupportTicketDto } from '../dto/ict-ticket-response.dto';
import {
  ICT_RESOLUTION_EVIDENCE_LABEL,
  type IctResolutionEvidenceClass,
  type IctTicketCategory,
  type IctTicketEscalationClass,
  type IctTicketPriority,
  type IctTicketStatus,
} from '../dto/ict-ticket-vocabulary';

export const ICT_TICKET_SELECT = {
  id: true,
  organization_id: true,
  title: true,
  description: true,
  category: true,
  priority: true,
  status: true,
  requested_by: true,
  assigned_to: true,
  resolution_note: true,
  resolution_evidence_class: true,
  escalation_class: true,
  version: true,
  resolved_at: true,
  created_at: true,
  updated_at: true,
} as const;

export interface IctTicketRow {
  id: string;
  organization_id: string;
  title: string;
  description: string | null;
  category: string;
  priority: string;
  status: string;
  requested_by: string;
  assigned_to: string | null;
  resolution_note: string | null;
  resolution_evidence_class: string | null;
  escalation_class: string;
  version: number;
  resolved_at: Date | null;
  created_at: Date;
  updated_at: Date;
}

const iso = (value: Date | null | undefined): string | null =>
  value ? value.toISOString() : null;

export function toIctTicketDto(row: IctTicketRow): IctSupportTicketDto {
  const evidence =
    row.resolution_evidence_class as IctResolutionEvidenceClass | null;
  return {
    id: row.id,
    organization_id: row.organization_id,
    title: row.title,
    description: row.description ?? null,
    category: row.category as IctTicketCategory,
    priority: row.priority as IctTicketPriority,
    status: row.status as IctTicketStatus,
    requested_by: row.requested_by,
    assigned_to: row.assigned_to ?? null,
    resolution_note: row.resolution_note ?? null,
    resolution_evidence_class: evidence ?? null,
    resolution_outcome: evidence
      ? ICT_RESOLUTION_EVIDENCE_LABEL[evidence]
      : null,
    escalation_class: row.escalation_class as IctTicketEscalationClass,
    version: row.version,
    resolved_at: iso(row.resolved_at),
    created_at: iso(row.created_at) ?? '',
    updated_at: iso(row.updated_at) ?? '',
  };
}

/** Read one ticket by id inside an exact tenant + leaf predicate. */
export async function readTicketInLeaf(
  tx: Pick<Prisma.TransactionClient, 'ict_support_tickets'>,
  tenantId: string,
  organizationId: string,
  ticketId: string,
): Promise<IctTicketRow | null> {
  const row: IctTicketRow | null = await tx.ict_support_tickets.findFirst({
    where: {
      id: ticketId,
      tenant_id: tenantId,
      organization_id: organizationId,
    },
    select: ICT_TICKET_SELECT,
  });
  return row;
}
