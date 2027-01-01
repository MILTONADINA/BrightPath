import { BadRequestException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import type { CommModerationRemedyDto } from '../dto/comm-moderation.dto';
import { RECIPIENT_LINK_PURPOSES } from '../dto/comm-recipient-link.dto';
import type { ModerationCase } from './comm-moderation-case.helper';
import { attachedFileIds } from './comm-moderation-remedy-check.helper';
import type { CommModerationRemedyTargetsResponseDto } from './comm-moderation-remedy-targets.dto';
import { toRemedyTargets } from './comm-moderation-remedy-targets.helper';
import { MODERATION_REMEDY_TARGET_UNKNOWN } from './comm-moderation-rules.helper';

/** The bound of each source of targets. */
export const REMEDY_TARGET_BOUND = 100;

type TargetDb = Pick<
  Prisma.TransactionClient,
  | 'conversation_participants'
  | 'conversation_messages'
  | 'guardians'
  | 'comm_recipient_relationships'
>;

/** features/feature-09 FR-024.c: the case's own list, every read by tenant. */
export async function readRemedyTargets(
  db: TargetDb,
  tenantId: string,
  found: ModerationCase,
): Promise<CommModerationRemedyTargetsResponseDto> {
  const members = await db.conversation_participants.findMany({
    where: {
      tenant_id: tenantId,
      conversation_id: found.target.conversationId,
    },
    select: { user_id: true, left_at: true },
    orderBy: { user_id: 'asc' },
    take: REMEDY_TARGET_BOUND + 1,
  });
  const message = await db.conversation_messages.findFirst({
    where: { id: found.target.messageId, tenant_id: tenantId },
    select: { attachments: true },
  });
  const fileIds = [...attachedFileIds(message?.attachments)].sort();
  const guardians = await db.guardians.findMany({
    where: {
      tenant_id: tenantId,
      user_id: {
        in: members.slice(0, REMEDY_TARGET_BOUND).map((m) => m.user_id),
      },
    },
    select: { id: true, user_id: true },
    take: REMEDY_TARGET_BOUND + 1,
  });
  const links = await db.comm_recipient_relationships.findMany({
    where: {
      tenant_id: tenantId,
      person_ref: {
        in: guardians.slice(0, REMEDY_TARGET_BOUND).map((g) => g.id),
      },
      purpose: { in: [...RECIPIENT_LINK_PURPOSES] },
    },
    select: { id: true, person_ref: true, purpose: true },
    orderBy: { id: 'asc' },
    take: REMEDY_TARGET_BOUND + 1,
  });
  return {
    data: toRemedyTargets(
      found.parties.senderId,
      members.slice(0, REMEDY_TARGET_BOUND),
      fileIds.slice(0, REMEDY_TARGET_BOUND),
      guardians.slice(0, REMEDY_TARGET_BOUND),
      links.slice(0, REMEDY_TARGET_BOUND),
    ),
    complete: [members, fileIds, guardians, links].every(
      (source) => source.length <= REMEDY_TARGET_BOUND,
    ),
  };
}

/**
 * A restoration names only targets of the case's own list. A message version
 * is not in that list: the upheld outcome names the versions, and the version
 * recheck decides them.
 */
export async function assertListedTargets(
  db: TargetDb,
  tenantId: string,
  found: ModerationCase,
  remedies: readonly Pick<CommModerationRemedyDto, 'kind' | 'target_ref'>[],
): Promise<void> {
  const named = remedies.filter((r) => r.kind !== 'message_version');
  if (named.length === 0) return;
  const { data } = await readRemedyTargets(db, tenantId, found);
  const listed = new Set(data.map((t) => `${t.kind}:${t.target_ref}`));
  if (named.some((r) => !listed.has(`${r.kind}:${r.target_ref}`))) {
    throw new BadRequestException(MODERATION_REMEDY_TARGET_UNKNOWN);
  }
}
