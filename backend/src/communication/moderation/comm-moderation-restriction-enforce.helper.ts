import { DomainException } from '../../common/errors/domain.exception';
import { ErrorCode } from '../../common/errors/error-codes';
import type { PrismaService } from '../../prisma/prisma.service';

/**
 * features/feature-09 FR-010 (BP-COMMS-MODERATION-RESTRICT-001) and FR-023. A
 * restriction recorded by a RESTRICTION step only means something if its effect is
 * refused while it is in force. This helper answers "is this target restricted now?"
 * for the two scopes a restriction may take (COMM_MODERATION_RESTRICTION_SCOPES):
 *
 * - `message`: the reported message itself is withheld (FR-006 projection) and a queued
 *   delivery that carries it is suppressed.
 * - `conversation_send`: the restricted author (subject) may not send in the
 *   conversation of the reported message.
 *
 * A restriction is in force when it has started, has not expired, and no RESTORATION
 * step of the same case was appended after it (restoration lifts it, FR-009). Every
 * query is tenant-predicated and bounded; when a bounded lookup overflows the answer is
 * "restricted" (fail closed), never a partially filtered one.
 *
 * Conversations carry no school id, so restrictions are tenant-scoped (as are the
 * moderation cases they come from).
 */
export const RESTRICTION_ENFORCE_CAP = 1000;

/** Outbox suppression reason when the queued row's message is restricted. */
export const SUPPRESS_MODERATION_RESTRICTED = 'MODERATION_RESTRICTED';

/** Refusal code of a send blocked by a conversation_send restriction. */
export const MODERATION_SEND_RESTRICTED =
  ErrorCode.COMMUNICATION_MODERATION_SEND_RESTRICTED;

export type RestrictionEnforceClient = Pick<
  PrismaService,
  'comm_moderation_restrictions' | 'comm_moderation_steps'
>;

interface RestrictionCandidate {
  report_id: string;
  step_id: string;
  message_id: string;
}

/**
 * Drops every candidate that a later RESTORATION of its case has lifted. A restoration
 * lifts a restriction when its step sequence is greater than the restriction step's
 * sequence in the same case. Returns null when the step lookup overflows (fail closed).
 */
async function dropLifted<T extends RestrictionCandidate>(
  prisma: RestrictionEnforceClient,
  tenantId: string,
  candidates: T[],
): Promise<T[] | null> {
  if (candidates.length === 0) return [];
  const reportIds = [...new Set(candidates.map((c) => c.report_id))];
  const steps = await prisma.comm_moderation_steps.findMany({
    where: {
      tenant_id: tenantId,
      report_id: { in: reportIds },
      kind: { in: ['RESTRICTION', 'RESTORATION'] },
    },
    select: { id: true, report_id: true, seq: true, kind: true },
    take: RESTRICTION_ENFORCE_CAP + 1,
  });
  if (steps.length > RESTRICTION_ENFORCE_CAP) return null;
  const seqById = new Map(steps.map((s) => [s.id, s.seq]));
  const lastRestoration = new Map<string, number>();
  for (const s of steps) {
    if (s.kind !== 'RESTORATION') continue;
    const prev = lastRestoration.get(s.report_id);
    if (prev === undefined || s.seq > prev)
      lastRestoration.set(s.report_id, s.seq);
  }
  return candidates.filter((c) => {
    const restoredAt = lastRestoration.get(c.report_id);
    if (restoredAt === undefined) return true;
    const restrictedAt = seqById.get(c.step_id);
    // A restriction step that cannot be found is treated as still in force.
    return restrictedAt === undefined || restrictedAt > restoredAt;
  });
}

export interface RestrictedMessages {
  restricted: ReadonlySet<string>;
  /** False when a bounded lookup overflowed; the caller treats every id as restricted. */
  complete: boolean;
}

/**
 * The subset of `messageIds` under a `message`-scope restriction in force at `now`.
 * At most RESTRICTION_ENFORCE_CAP ids are decided; more is reported incomplete.
 */
export async function findRestrictedMessageIds(
  prisma: RestrictionEnforceClient,
  tenantId: string,
  messageIds: readonly string[],
  now: Date,
): Promise<RestrictedMessages> {
  const ids = [...new Set(messageIds)];
  if (ids.length === 0) return { restricted: new Set(), complete: true };
  if (ids.length > RESTRICTION_ENFORCE_CAP) {
    return { restricted: new Set(ids), complete: false };
  }
  const rows = await prisma.comm_moderation_restrictions.findMany({
    where: {
      tenant_id: tenantId,
      scope: 'message',
      message_id: { in: ids },
      starts_at: { lte: now },
      expires_at: { gt: now },
    },
    select: { report_id: true, step_id: true, message_id: true },
    take: RESTRICTION_ENFORCE_CAP + 1,
  });
  if (rows.length > RESTRICTION_ENFORCE_CAP) {
    return { restricted: new Set(ids), complete: false };
  }
  const inForce = await dropLifted(prisma, tenantId, rows);
  if (inForce === null) return { restricted: new Set(ids), complete: false };
  return {
    restricted: new Set(inForce.map((r) => r.message_id)),
    complete: true,
  };
}

/** True when the one message is restricted now, or when that cannot be decided. */
export async function isMessageRestricted(
  prisma: RestrictionEnforceClient,
  tenantId: string,
  messageId: string,
  now: Date,
): Promise<boolean> {
  const found = await findRestrictedMessageIds(
    prisma,
    tenantId,
    [messageId],
    now,
  );
  return !found.complete || found.restricted.has(messageId);
}

/**
 * True when `subjectId` is under a `conversation_send` restriction in force for
 * `conversationId`, or when that cannot be decided (fail closed).
 */
export async function isConversationSendRestricted(
  prisma: RestrictionEnforceClient,
  tenantId: string,
  subjectId: string,
  conversationId: string,
  now: Date,
): Promise<boolean> {
  const rows = await prisma.comm_moderation_restrictions.findMany({
    where: {
      tenant_id: tenantId,
      scope: 'conversation_send',
      subject_id: subjectId,
      conversation_id: conversationId,
      starts_at: { lte: now },
      expires_at: { gt: now },
    },
    select: { report_id: true, step_id: true, message_id: true },
    take: RESTRICTION_ENFORCE_CAP + 1,
  });
  if (rows.length === 0) return false;
  if (rows.length > RESTRICTION_ENFORCE_CAP) return true;
  const inForce = await dropLifted(prisma, tenantId, rows);
  return inForce === null || inForce.length > 0;
}

/**
 * Refuses a send by `senderId` in `conversationId` while a conversation_send
 * restriction is in force (FR-010 "changed authority MUST refuse the effect": the
 * restriction is the changed authority of the restricted party). Nothing is written.
 */
export async function assertConversationSendNotRestricted(
  prisma: RestrictionEnforceClient,
  tenantId: string,
  senderId: string,
  conversationId: string,
  now: Date = new Date(),
): Promise<void> {
  if (
    await isConversationSendRestricted(
      prisma,
      tenantId,
      senderId,
      conversationId,
      now,
    )
  ) {
    throw new DomainException(
      MODERATION_SEND_RESTRICTED,
      'Sending in this conversation is restricted by a moderation decision',
    );
  }
}
