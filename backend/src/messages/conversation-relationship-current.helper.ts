import { normalizeRole } from '../auth/app-roles';
import { UserRole } from '../auth/roles.decorator';
import {
  resolveActorRoleRows,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { listAuthorizedRelationshipConversationRecipientIds } from './conversation-recipient-directory.helper';
import { classifyConversationRelationshipTargets } from './conversation-send-policy.helper';
import { loadConversationRecipientIds } from './messages-participant-read.helper';

/**
 * FR-028 (BP-MESSAGE-DIRECT-001, BP-BLUEPRINT-0284-R01-AC-001): after a guardian
 * relationship is revoked, search and conversation history reload return only
 * currently allowed data and no hit count. Participation in a conversation or
 * being a message's sender/recipient is history, not current authority: every
 * relationship-bound counterpart (parent <-> teacher/HOD) is re-checked against
 * the same live relationship directory the send policy uses. Counterparts of
 * independent staff/leadership roles are not relationship-bound and keep the
 * legacy reachability (classifyConversationRelationshipTargets).
 *
 * Blocking is not covered: no blocking contract exists (open question).
 */

const RELATIONSHIP_ROLES = new Set<string>([
  UserRole.PARENT,
  UserRole.TEACHER,
  UserRole.CLASS_TEACHER,
  UserRole.HOD,
]);

/** Only a caller holding a relationship-bearing role can have a revoked pair. */
function mayHoldRelationship(rows: readonly ActorRoleRow[]): boolean {
  return rows.some((row) => {
    const role = normalizeRole(row.role);
    return role !== null && RELATIONSHIP_ROLES.has(role);
  });
}

async function revokedAmong(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  callerRows: readonly ActorRoleRow[],
  counterpartIds: readonly string[],
): Promise<Set<string>> {
  const targets = [
    ...new Set(counterpartIds.filter((id) => id && id !== userId)),
  ];
  if (targets.length === 0) return new Set();
  const counterpartRows = await prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: bounded by the counterpart set (a page of
    // messages or one conversation's active audience); a cap could hide the
    // relationship-bearing row.
    where: { tenant_id: tenantId, user_id: { in: targets } },
    select: { user_id: true, role: true },
    distinct: ['user_id', 'role'],
  });
  const relationships = classifyConversationRelationshipTargets(
    callerRows,
    counterpartRows,
  );
  const bound = [
    ...new Set([
      ...relationships.parentToEducator,
      ...relationships.educatorToParent,
    ]),
  ];
  if (bound.length === 0) return new Set();
  const allowed = new Set(
    await listAuthorizedRelationshipConversationRecipientIds(
      prisma,
      tenantId,
      userId,
      bound,
    ),
  );
  return new Set(bound.filter((id) => !allowed.has(id)));
}

/** Counterparts whose relationship with the caller no longer exists. */
export async function revokedRelationshipCounterparts(
  prisma: PrismaService,
  tenantId: string,
  userId: string,
  counterpartIds: readonly string[],
): Promise<Set<string>> {
  if (counterpartIds.length === 0) return new Set();
  const callerRows = await resolveActorRoleRows(prisma, tenantId, userId);
  if (!mayHoldRelationship(callerRows)) return new Set();
  return revokedAmong(prisma, tenantId, userId, callerRows, counterpartIds);
}

/**
 * True when every relationship-bound active participant of the conversation is
 * still related to the caller. A false answer must be reported exactly like
 * "not a participant" so a former participant learns nothing.
 */
export async function conversationRelationshipsCurrent(
  prisma: PrismaService,
  conversationId: string,
  userId: string,
  tenantId: string,
): Promise<boolean> {
  const callerRows = await resolveActorRoleRows(prisma, tenantId, userId);
  if (!mayHoldRelationship(callerRows)) return true;
  const others = await loadConversationRecipientIds(
    prisma,
    conversationId,
    userId,
    tenantId,
  );
  const revoked = await revokedAmong(
    prisma,
    tenantId,
    userId,
    callerRows,
    others,
  );
  return revoked.size === 0;
}
