import { ForbiddenException } from '@nestjs/common';
import { UserRole } from '../auth/roles.decorator';
import {
  resolveActorRoleRows,
  type ActorRoleRow,
} from '../common/organization-scope.helper';
import { USER_BLOCK_RECIPIENT_UNAVAILABLE } from '../communication/user-block-rules.helper';
import type { PrismaService } from '../prisma/prisma.service';
import {
  canonicalAssignedRoles,
  type ConversationRecipientRoleRow,
} from './conversation-send-policy.helper';
import { filterParticipantsToTenant } from './participant-tenant-filter';

/**
 * features/feature-31 FR-027: the server-derived audience of a send. A refusal
 * carries the one code that names no party.
 */
const unavailable = () =>
  new ForbiddenException(USER_BLOCK_RECIPIENT_UNAVAILABLE);

/**
 * A sender with no live, recognised role row in this tenant addresses nobody.
 * A role ends by its row being removed. Asked before the recipients are read;
 * the rows are returned so the audience is judged on the same read.
 */
export async function loadSenderRoleRows(
  prisma: PrismaService,
  tenantId: string,
  senderId: string,
): Promise<ActorRoleRow[]> {
  const rows = await resolveActorRoleRows(prisma, tenantId, senderId);
  if (canonicalAssignedRoles(rows.map((row) => row.role)).length === 0) {
    throw unavailable();
  }
  return rows;
}

/** The role rows of everyone addressed, in this tenant. */
export async function loadRecipientRoleRows(
  prisma: PrismaService,
  tenantId: string,
  targets: string[],
): Promise<ConversationRecipientRoleRow[]> {
  if (!targets.length) return [];
  return prisma.user_roles.findMany({
    // prisma-scan-allow-unbounded: the bounded active audience's complete
    // role set is required; a cap could hide the relationship-bearing row.
    where: { tenant_id: tenantId, user_id: { in: targets } },
    select: { user_id: true, role: true },
    distinct: ['user_id', 'role'],
  });
}

/** Anything that is not an explicit group is a two-party conversation. */
export async function isDirectConversation(
  prisma: PrismaService,
  conversationId: string,
  tenantId: string,
): Promise<boolean> {
  const conversation = await prisma.conversations.findFirst({
    where: { id: conversationId, tenant_id: tenantId },
    select: { type: true },
  });
  return conversation?.type !== 'group';
}

/** A direct conversation has one counterpart: a third member stops the send. */
export async function assertNoThirdParty(
  prisma: PrismaService,
  conversationId: string,
  tenantId: string,
  recipientIds: readonly string[],
): Promise<void> {
  if (recipientIds.length < 2) return;
  if (await isDirectConversation(prisma, conversationId, tenantId)) {
    throw unavailable();
  }
}

/** A participant row does not make another tenant's account a recipient. */
export async function assertRecipientsInTenant(
  prisma: PrismaService,
  recipientIds: readonly string[],
  tenantId: string,
): Promise<void> {
  const known = await filterParticipantsToTenant(
    prisma,
    [...recipientIds],
    tenantId,
  );
  if (known.length !== recipientIds.length) throw unavailable();
}

const isStudentOnly = (roles: readonly string[]): boolean =>
  roles.length > 0 && roles.every((role) => role === UserRole.STUDENT);

const isGuardianOnly = (roles: readonly string[]): boolean =>
  roles.includes(UserRole.PARENT) &&
  roles.every((role) => role === UserRole.PARENT || role === UserRole.STUDENT);

/**
 * Who may be addressed at all. Where the spec rows are silent, deny: a
 * recipient needs a live role in this tenant, no row names a student pair, and
 * a guardian addresses only staff linked to their own children. Returns the
 * recipients the relationship directory must therefore authorise.
 */
export function admitConversationRecipients(
  senderRows: readonly ActorRoleRow[],
  recipientIds: readonly string[],
  recipientRows: readonly ConversationRecipientRoleRow[],
): string[] {
  const senderRoles = canonicalAssignedRoles(senderRows.map((row) => row.role));
  if (isStudentOnly(senderRoles)) throw unavailable();
  for (const recipientId of recipientIds) {
    const roles = canonicalAssignedRoles(
      recipientRows
        .filter((row) => row.user_id === recipientId)
        .map((row) => row.role),
    );
    if (roles.length === 0 || isStudentOnly(roles)) throw unavailable();
  }
  return isGuardianOnly(senderRoles) ? [...recipientIds] : [];
}
