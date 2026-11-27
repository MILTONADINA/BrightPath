/**
 * POST /it-support/tickets — FR-001, FR-003, FR-004, FR-010, FR-015, US-20.3.
 *
 * Requester = verified actor, leaf = the actor's live staff school; neither is
 * taken from the body. Text is screened before the write; the effect, the
 * intent binding and the audit fact commit in one transaction.
 */
import { PrismaService } from '../../prisma/prisma.service';
import { ICT_OPERATION } from '../../common/capabilities/ict-support.capabilities';
import type { IctSupportCreateTicketDto } from '../dto/create-ticket.dto';
import type { IctSupportTicketMutationDto } from '../dto/ict-ticket-response.dto';
import { ICT_TICKET_BOUNDS } from '../dto/ict-ticket-vocabulary';
import {
  type IctActorContext,
  ictCapabilityDenied,
  ictNotFound,
} from './ict-ticket-access.helper';
import { writeIctTicketAudit } from './ict-ticket-audit.helper';
import {
  clampCodePoints,
  contentRedactedNotice,
  screenIctTicketFields,
} from './ict-ticket-content-screen.helper';
import { classifyIctTicketEscalation } from './ict-ticket-escalation.helper';
import {
  type IctIntentBinding,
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

const OP = ICT_OPERATION.TICKET_CREATE;

export async function createIctTicket(
  prisma: PrismaService,
  ctx: IctActorContext,
  dto: IctSupportCreateTicketDto,
): Promise<IctSupportTicketMutationDto> {
  const leafId = ctx.leafId;
  // Not an enabled staff principal with a resolvable leaf: refuse, no effect.
  if (!leafId) throw ictCapabilityDenied(OP.operationId);

  const screened = screenIctTicketFields({
    title: dto.title,
    description: dto.description ?? null,
  });
  const title =
    clampCodePoints(
      screened.values.title ?? '',
      ICT_TICKET_BOUNDS.TITLE_MAX,
    ).trim() || '[redacted]';
  const description =
    screened.values.description === null
      ? null
      : clampCodePoints(
          screened.values.description,
          ICT_TICKET_BOUNDS.DESCRIPTION_MAX,
        );
  // Classified on the raw request (the result is an enum, never the text) so a
  // redaction marker cannot hide "reset my password" from the classifier.
  const escalation = classifyIctTicketEscalation({
    title: dto.title,
    description: dto.description ?? null,
  });
  const notices = screened.removed.length
    ? [contentRedactedNotice(screened.removed)]
    : [];

  const binding: IctIntentBinding = {
    tenantId: ctx.tenantId,
    organizationId: leafId,
    actorId: ctx.actorId,
    intentId: dto.intent_id,
    operation: OP,
    // Digest over screened values only: a stored hash of raw text could be
    // brute-forced back to a short secret.
    digest: ictIntentDigest(
      OP,
      ctx.actorId,
      { organizationId: leafId, ticketId: null },
      {
        title,
        description,
        category: dto.category,
        priority: dto.priority,
      },
    ),
  };

  const replay = async (
    ticketId: string,
  ): Promise<IctSupportTicketMutationDto> => {
    const row = await readTicketInLeaf(prisma, ctx.tenantId, leafId, ticketId);
    if (!row) throw ictNotFound(OP.operationId);
    return { ticket: toIctTicketDto(row), notices, replayed: true };
  };

  try {
    const outcome = await prisma.$transaction(async (tx) => {
      const existing = await findIctIntent(tx, binding);
      if (existing) return { replayId: existing } as const;
      const row = (await tx.ict_support_tickets.create({
        data: {
          tenant_id: ctx.tenantId,
          organization_id: leafId,
          requested_by: ctx.actorId,
          title,
          description,
          category: dto.category,
          priority: dto.priority,
          status: 'open',
          escalation_class: escalation,
          intent_id: dto.intent_id,
          version: 1,
        },
        select: ICT_TICKET_SELECT,
      })) as IctTicketRow;
      await recordIctIntent(tx, binding, row.id, row.version);
      const facts = {
        operation_id: OP.operationId,
        intent_id: dto.intent_id,
        version: row.version,
        to_status: row.status,
        escalation_class: escalation,
      };
      await writeIctTicketAudit(tx, {
        tenantId: ctx.tenantId,
        organizationId: leafId,
        actorId: ctx.actorId,
        ticketId: row.id,
        action: 'ict.ticket.created',
        facts,
      });
      if (screened.removed.length) {
        await writeIctTicketAudit(tx, {
          tenantId: ctx.tenantId,
          organizationId: leafId,
          actorId: ctx.actorId,
          ticketId: row.id,
          action: 'ict.ticket.redacted',
          facts: { ...facts, redacted_classes: screened.removed },
        });
      }
      return { row } as const;
    });
    if (outcome.replayId !== undefined) return replay(outcome.replayId);
    return { ticket: toIctTicketDto(outcome.row), notices, replayed: false };
  } catch (error) {
    // Lost the (tenant_id, intent_id) race: the winner's outcome is the answer.
    if (!isUniqueViolation(error)) throw error;
    const winner = await findIctIntent(prisma, binding);
    if (!winner) throw error;
    return replay(winner);
  }
}
