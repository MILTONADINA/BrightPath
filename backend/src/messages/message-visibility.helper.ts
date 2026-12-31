import { Prisma } from '@prisma/client';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { listAuthorizedRelationshipConversationRecipientIds } from './conversation-recipient-directory.helper';
import { classifyConversationRelationshipTargets } from './conversation-send-policy.helper';
import { findRestrictedMessageIds } from '../communication/moderation/comm-moderation-restriction-enforce.helper';
import { restoredVersionContents } from './message-restored-version.helper';
import {
  groupAccess,
  groupHistoryWhere,
} from './conversation-group-window.helper';

/**
 * features/feature-09 FR-001 (BP-COMMS-BLOCK-001, BP-BLUEPRINT-0284-R03-AC-001).
 * After a block, or after a guardian relationship stops authorizing a counterpart,
 * search and historical reload return only what the viewer may currently see.
 *
 * - A counterpart in an active block with the viewer, in either direction, is hidden
 *   (the same mutual policy the send path uses). Lifting the block restores the view;
 *   nothing is deleted.
 * - Where the viewer is relation-bound (parent/teacher identities), a counterpart that
 *   the persisted school relationship no longer authorizes is hidden, using the same
 *   predicate (tenant plus school scope) that decides whether the viewer may send now.
 *
 * Filters are applied inside the query before its cap, so a result never carries a
 * count of hidden hits. When a bounded lookup overflows, `complete` is false and the
 * caller returns an empty result rather than a partially filtered one (fail closed).
 */
export const VISIBILITY_LOOKUP_CAP = 1000;

export interface HiddenCounterparts {
  hidden: string[];
  complete: boolean;
}

/** Counterparts in an active block with the viewer, in either direction. */
async function blockedCounterparts(
  prisma: PrismaService,
  tenantId: string,
  viewerId: string,
): Promise<HiddenCounterparts> {
  const rows = await prisma.comm_user_blocks.findMany({
    where: {
      tenant_id: tenantId,
      state: 'active',
      OR: [{ blocker_id: viewerId }, { blockee_id: viewerId }],
    },
    select: { blocker_id: true, blockee_id: true },
    take: VISIBILITY_LOOKUP_CAP + 1,
  });
  const hidden = new Set<string>();
  for (const row of rows.slice(0, VISIBILITY_LOOKUP_CAP)) {
    hidden.add(row.blocker_id === viewerId ? row.blockee_id : row.blocker_id);
  }
  return {
    hidden: [...hidden],
    complete: rows.length <= VISIBILITY_LOOKUP_CAP,
  };
}

/** Relationship-bound counterparts the viewer's current relationship no longer authorizes. */
async function revokedRelationshipCounterparts(
  prisma: PrismaService,
  tenantId: string,
  viewerId: string,
  candidateIds: readonly string[],
): Promise<string[]> {
  const candidates = [...new Set(candidateIds.filter((id) => id !== viewerId))];
  if (candidates.length === 0) return [];
  const viewerRows = await resolveActorRoleRows(prisma, tenantId, viewerId);
  const candidateRows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: the candidate set is capped at
    // VISIBILITY_LOOKUP_CAP; the complete role set per candidate is required.
    where: { tenant_id: tenantId, user_id: { in: candidates } },
    select: { user_id: true, role: true },
    distinct: ['user_id', 'role'],
  });
  const targets = classifyConversationRelationshipTargets(
    viewerRows,
    candidateRows,
  );
  const bound = [
    ...new Set([...targets.parentToEducator, ...targets.educatorToParent]),
  ];
  if (bound.length === 0) return [];
  const authorized = new Set(
    await listAuthorizedRelationshipConversationRecipientIds(
      prisma,
      tenantId,
      viewerId,
      bound,
    ),
  );
  return bound.filter((id) => !authorized.has(id));
}

/**
 * The counterparts hidden from the viewer: every active block, plus the relationship
 * check over `candidateIds` (the counterparts the read could return).
 */
export async function hiddenCounterpartIds(
  prisma: PrismaService,
  tenantId: string,
  viewerId: string,
  candidateIds: readonly string[],
): Promise<HiddenCounterparts> {
  const blocked = await blockedCounterparts(prisma, tenantId, viewerId);
  if (!blocked.complete || candidateIds.length > VISIBILITY_LOOKUP_CAP) {
    return { hidden: blocked.hidden, complete: false };
  }
  const revoked = await revokedRelationshipCounterparts(
    prisma,
    tenantId,
    viewerId,
    candidateIds,
  );
  return {
    hidden: [...new Set([...blocked.hidden, ...revoked])],
    complete: true,
  };
}

/** Counterparts that could appear in one conversation's history (past members too). */
export async function conversationCounterpartIds(
  prisma: PrismaService,
  tenantId: string,
  conversationId: string,
  viewerId: string,
): Promise<{ ids: string[]; complete: boolean }> {
  const rows = await prisma.conversation_participants.findMany({
    where: { conversation_id: conversationId, tenant_id: tenantId },
    select: { user_id: true },
    take: VISIBILITY_LOOKUP_CAP + 1,
  });
  return {
    ids: rows
      .slice(0, VISIBILITY_LOOKUP_CAP)
      .map((row) => row.user_id)
      .filter((id) => id !== viewerId),
    complete: rows.length <= VISIBILITY_LOOKUP_CAP,
  };
}

/** A where fragment that matches no row; used when visibility cannot be decided. */
const NO_ROWS: Prisma.conversation_messagesWhereInput = {
  id: { in: [] },
};

/**
 * The where fragment for one conversation's history as the viewer may currently see
 * it: not suppressed for the viewer, not sent by a hidden counterpart, and in a
 * group only what was sent after the viewer joined (FR-029).
 */
export async function visibleConversationHistoryWhere(
  prisma: PrismaService,
  tenantId: string,
  conversationId: string,
  viewerId: string,
): Promise<Prisma.conversation_messagesWhereInput> {
  const counterparts = await conversationCounterpartIds(
    prisma,
    tenantId,
    conversationId,
    viewerId,
  );
  const { hidden, complete } = await hiddenCounterpartIds(
    prisma,
    tenantId,
    viewerId,
    counterparts.ids,
  );
  if (!complete || !counterparts.complete) return NO_ROWS;
  return {
    suppressions: { none: { recipient_id: viewerId } },
    sender_id: { notIn: hidden },
    ...groupHistoryWhere(
      await groupAccess(prisma, tenantId, conversationId, viewerId),
    ),
  };
}

/**
 * features/feature-09 FR-006 (BP-COMMS-MESSAGE-LIFECYCLE-001) with FR-010. The ids
 * among `messageIds` that a viewer may see only as the moderated projection: a
 * message-scope moderation restriction is in force on it. When the lookup cannot be
 * decided every id is treated as moderated (fail closed). Content, versions and
 * evidence are never deleted; only the read projection changes, and lifting the
 * restriction (expiry or restoration) restores the ordinary view.
 */
export async function moderatedMessageIds(
  prisma: PrismaService,
  tenantId: string,
  messageIds: readonly string[],
  now: Date = new Date(),
): Promise<ReadonlySet<string>> {
  const found = await findRestrictedMessageIds(
    prisma,
    tenantId,
    messageIds,
    now,
  );
  return found.complete ? found.restricted : new Set(messageIds);
}

/**
 * Projects a page of message rows, telling the projector which rows are moderated.
 * One bounded restriction lookup per page; used by every history, preview and detail
 * read so no read path returns a restricted message body. FR-016
 * (BP-BLUEPRINT-0296-R02-AC-001): a row whose upheld appeal restored a named version
 * is projected with that version's content; an undecidable lookup withholds the page.
 */
export async function projectMessagesForViewer<T extends { id: string }, R>(
  prisma: PrismaService,
  tenantId: string,
  rows: readonly T[],
  project: (row: T, moderated: boolean) => Promise<R>,
): Promise<R[]> {
  const ids = rows.map((row) => row.id);
  const moderated = await moderatedMessageIds(prisma, tenantId, ids);
  const restored = await restoredVersionContents(prisma, tenantId, ids);
  return Promise.all(
    rows.map((row) =>
      project(
        withRestoredContent(row, restored.contents),
        !restored.complete || moderated.has(row.id),
      ),
    ),
  );
}

/** The row as read: the restored version's content replaces the live content. */
export function withRestoredContent<T extends { id: string }>(
  row: T,
  contents: ReadonlyMap<string, string>,
): T {
  const content = contents.get(row.id);
  return content === undefined ? row : { ...row, content };
}
