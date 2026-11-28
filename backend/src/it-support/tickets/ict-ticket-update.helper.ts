/**
 * Assign (POST /tickets/:id/assignment) and status change (PATCH /tickets/:id).
 * FR-001, FR-003, FR-004, FR-010, FR-015, US-20.3.
 *
 * - The ticket is found by id AND tenant AND a leaf in the actor's grant for
 *   the operation's capability; a miss is the uniform not-found.
 * - Compare-and-set on `version`: concurrent assign/close produce one ordered
 *   outcome; the loser gets 409 ICT.VERSION.CONFLICT, never a lost update.
 * - Closure records an evidence class. Without an evidence reference it is
 *   "resolved locally, no provider effect evidenced"; it never claims that a
 *   provider acted.
 * - Effect, intent binding and audit fact commit in one transaction.
 */
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';
import { DomainException, ErrorCode } from '../../common/errors';
import {
  ICT_CAPABILITY,
  ICT_OPERATION,
  type IctGrantRow,
  type IctOperation,
  resolveIctCapabilityScope,
  scopeCoversLeaf,
} from '../../common/capabilities/ict-support.capabilities';
import type { IctSupportAssignTicketDto } from '../dto/assign-ticket.dto';
import type { IctSupportUpdateTicketStatusDto } from '../dto/update-ticket-status.dto';
import type { IctSupportTicketMutationDto } from '../dto/ict-ticket-response.dto';
import {
  ICT_TICKET_BOUNDS,
  ICT_TICKET_CLOSING_STATUSES,
  ICT_TICKET_OPEN_STATUSES,
  type IctResolutionEvidenceClass,
  type IctTicketStatus,
} from '../dto/ict-ticket-vocabulary';
import {
  type IctActorContext,
  ictNotFound,
  ictScope,
  leafScopeWhere,
} from './ict-ticket-access.helper';
import {
  type IctTicketAuditAction,
  type IctTicketAuditFacts,
  writeIctTicketAudit,
} from './ict-ticket-audit.helper';
import {
  clampCodePoints,
  contentRedactedNotice,
  screenIctTicketText,
} from './ict-ticket-content-screen.helper';
import {
  findIctIntent,
  ictIntentDigest,
  isUniqueViolation,
  recordIctIntent,
} from './ict-ticket-intent.helper';
import {
  ICT_TICKET_SELECT,
  type IctTicketRow,
  readTicketInLeaf,
  toIctTicketDto,
} from './ict-ticket-projection.helper';

type Notice = ReturnType<typeof contentRedactedNotice>;

interface Plan {
  semantic: Record<string, unknown>;
  /** Validates the current row and returns the column changes. */
  change: (
    row: IctTicketRow,
  ) => Prisma.ict_support_ticketsUpdateManyMutationInput;
  audit: (
    row: IctTicketRow,
    before: IctTicketRow,
  ) => { action: IctTicketAuditAction; facts: Partial<IctTicketAuditFacts> };
  notices: Notice[];
}

async function runTicketMutation(
  prisma: PrismaService,
  ctx: IctActorContext,
  ticketId: string,
  op: IctOperation,
  intentId: string,
  expectedVersion: number,
  plan: Plan,
): Promise<IctSupportTicketMutationDto> {
  const granted = op.capability
    ? leafScopeWhere(ictScope(ctx, op.capability))
    : null;
  if (!granted) throw ictNotFound(op.operationId);
  const ticket: IctTicketRow | null =
    await prisma.ict_support_tickets.findFirst({
      where: { id: ticketId, tenant_id: ctx.tenantId, AND: [granted] },
      select: ICT_TICKET_SELECT,
    });
  if (!ticket) throw ictNotFound(op.operationId);
  const leafId = ticket.organization_id;
  const binding = {
    tenantId: ctx.tenantId,
    organizationId: leafId,
    actorId: ctx.actorId,
    intentId,
    operation: op,
    digest: ictIntentDigest(
      op,
      ctx.actorId,
      { organizationId: leafId, ticketId },
      plan.semantic,
    ),
  };
  const replay = async (): Promise<IctSupportTicketMutationDto> => {
    const row = await readTicketInLeaf(prisma, ctx.tenantId, leafId, ticketId);
    if (!row) throw ictNotFound(op.operationId);
    return {
      ticket: toIctTicketDto(row),
      notices: plan.notices,
      replayed: true,
    };
  };

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      if (await findIctIntent(tx, binding)) return null;
      const current = await readTicketInLeaf(
        tx,
        ctx.tenantId,
        leafId,
        ticketId,
      );
      if (!current) throw ictNotFound(op.operationId);
      if (current.version !== expectedVersion) throw versionConflict();
      const updated = await tx.ict_support_tickets.updateMany({
        where: {
          id: ticketId,
          tenant_id: ctx.tenantId,
          organization_id: leafId,
          version: expectedVersion,
        },
        data: {
          ...plan.change(current),
          version: { increment: 1 },
          updated_at: new Date(),
        },
      });
      if (updated.count !== 1) throw versionConflict();
      const row = await readTicketInLeaf(tx, ctx.tenantId, leafId, ticketId);
      if (!row) throw ictNotFound(op.operationId);
      await recordIctIntent(tx, binding, ticketId, row.version);
      const audit = plan.audit(row, current);
      await writeIctTicketAudit(tx, {
        tenantId: ctx.tenantId,
        organizationId: leafId,
        actorId: ctx.actorId,
        ticketId,
        action: audit.action,
        facts: {
          ...audit.facts,
          operation_id: op.operationId,
          intent_id: intentId,
          version: row.version,
        },
      });
      return row;
    });
    if (!outcome) return replay();
    return {
      ticket: toIctTicketDto(outcome),
      notices: plan.notices,
      replayed: false,
    };
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
    if (!(await findIctIntent(prisma, binding))) throw error;
    return replay();
  }
}

function versionConflict(): DomainException {
  return new DomainException(
    ErrorCode.ICT_VERSION_CONFLICT,
    'This ticket changed since you loaded it. Reload and try again.',
  );
}

export async function assignIctTicket(
  prisma: PrismaService,
  ctx: IctActorContext,
  assigneeGrants: readonly IctGrantRow[],
  ticketId: string,
  dto: IctSupportAssignTicketDto,
): Promise<IctSupportTicketMutationDto> {
  const assigneeScope = resolveIctCapabilityScope(
    assigneeGrants,
    ICT_CAPABILITY.TICKET_READ,
  );
  return runTicketMutation(
    prisma,
    ctx,
    ticketId,
    ICT_OPERATION.TICKET_ASSIGN,
    dto.intent_id,
    dto.version,
    {
      semantic: { assignee_id: dto.assignee_id, version: dto.version },
      notices: [],
      change: (row) => {
        if (
          !(ICT_TICKET_OPEN_STATUSES as readonly string[]).includes(row.status)
        ) {
          throw assignmentConflict(
            'A resolved or closed ticket cannot be assigned.',
          );
        }
        // The assignee must hold an ICT grant for this ticket's leaf.
        if (!scopeCoversLeaf(assigneeScope, row.organization_id)) {
          throw assignmentConflict(
            'This person cannot take tickets for this school.',
          );
        }
        return { assigned_to: dto.assignee_id };
      },
      audit: () => ({
        action: 'ict.ticket.assigned',
        facts: { assignee_id: dto.assignee_id },
      }),
    },
  );
}

function assignmentConflict(message: string): DomainException {
  return new DomainException(ErrorCode.ICT_ASSIGNMENT_CONFLICT, message);
}

export function closureEvidenceClass(
  status: IctTicketStatus,
  evidenceRef: string | undefined,
): IctResolutionEvidenceClass | null {
  if (!ICT_TICKET_CLOSING_STATUSES.includes(status)) return null;
  return evidenceRef
    ? 'EVIDENCE_REFERENCED'
    : 'RESOLVED_LOCALLY_NO_PROVIDER_EFFECT_EVIDENCED';
}

export async function changeIctTicketStatus(
  prisma: PrismaService,
  ctx: IctActorContext,
  ticketId: string,
  dto: IctSupportUpdateTicketStatusDto,
): Promise<IctSupportTicketMutationDto> {
  const screened = screenIctTicketText(dto.resolution_note);
  const note =
    screened.text === null
      ? undefined
      : clampCodePoints(screened.text, ICT_TICKET_BOUNDS.RESOLUTION_NOTE_MAX);
  const evidenceClass = closureEvidenceClass(dto.status, dto.evidence_ref);
  const closing = evidenceClass !== null;
  return runTicketMutation(
    prisma,
    ctx,
    ticketId,
    ICT_OPERATION.TICKET_STATUS,
    dto.intent_id,
    dto.version,
    {
      semantic: {
        status: dto.status,
        version: dto.version,
        note: note ?? null,
        evidence_ref: dto.evidence_ref ?? null,
      },
      notices: screened.removed.length
        ? [contentRedactedNotice(screened.removed)]
        : [],
      change: (row) => ({
        status: dto.status,
        ...(note !== undefined ? { resolution_note: note } : {}),
        resolution_evidence_class: evidenceClass,
        resolution_evidence_ref: closing ? (dto.evidence_ref ?? null) : null,
        // Reopening clears the closure; the earlier closure stays in the audit trail.
        resolved_at: closing ? (row.resolved_at ?? new Date()) : null,
      }),
      audit: (row, before) => ({
        action: closing ? 'ict.ticket.closed' : 'ict.ticket.status_changed',
        facts: {
          from_status: before.status,
          to_status: row.status,
          ...(evidenceClass ? { evidence_class: evidenceClass } : {}),
          ...(screened.removed.length
            ? { redacted_classes: screened.removed }
            : {}),
        },
      }),
    },
  );
}
