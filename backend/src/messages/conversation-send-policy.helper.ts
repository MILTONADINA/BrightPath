import {
  ForbiddenException,
  HttpException,
  HttpStatus,
  ServiceUnavailableException,
} from '@nestjs/common';
import {
  expandRoleImplications,
  normalizeRole,
  type AppRole,
} from '../auth/app-roles';
import { UserRole } from '../auth/roles.decorator';
import type { ActorRoleRow } from '../common/organization-scope.helper';
import { claimCommDailySlot } from '../communication/comm-send-governance.helper';
import type { CommSendVerdict } from '../communication/comm-send-permission.guard';
import { PrismaService } from '../prisma/prisma.service';

export interface ConversationRecipientRoleRow {
  user_id: string;
  role: string;
}

export interface ConversationRelationshipTargets {
  senderRoles: string[];
  parentToEducator: string[];
  educatorToParent: string[];
  parentToPrincipal: string[];
}

const RELATION_BOUND_ROLES = new Set<string>([
  UserRole.PARENT,
  UserRole.STUDENT,
  UserRole.TEACHER,
  UserRole.CLASS_TEACHER,
  UserRole.HOD,
]);

export const canonicalAssignedRoles = (roles: readonly string[]): AppRole[] => [
  ...new Set(
    roles
      .map((role) => normalizeRole(role))
      .filter((role): role is NonNullable<typeof role> => role !== null),
  ),
];

const effectiveRoles = (roles: readonly string[]): Set<string> =>
  new Set(expandRoleImplications(canonicalAssignedRoles(roles)));

const isRelationBoundIdentity = (roles: readonly string[]): boolean => {
  const assigned = canonicalAssignedRoles(roles);
  return (
    assigned.length > 0 &&
    assigned.every((role) => RELATION_BOUND_ROLES.has(role))
  );
};

/**
 * Identify only the direct-message pairs governed by a persisted school
 * relationship. Independent staff/leadership roles retain the legacy direct
 * messaging reachability they legitimately held; a PARENT or TEACHER role
 * alone cannot turn client-selected membership into relationship authority.
 */
export function classifyConversationRelationshipTargets(
  senderRows: readonly ActorRoleRow[],
  recipientRows: readonly ConversationRecipientRoleRow[],
): ConversationRelationshipTargets {
  const senderRoles = canonicalAssignedRoles(senderRows.map((row) => row.role));
  const result: ConversationRelationshipTargets = {
    senderRoles,
    parentToEducator: [],
    educatorToParent: [],
    parentToPrincipal: [],
  };
  if (!isRelationBoundIdentity(senderRoles)) return result;

  const senderEffective = effectiveRoles(senderRoles);
  const senderIsParent = senderEffective.has(UserRole.PARENT);
  const senderIsEducator =
    senderEffective.has(UserRole.TEACHER) || senderEffective.has(UserRole.HOD);
  const byRecipient = new Map<string, string[]>();
  for (const row of recipientRows) {
    byRecipient.set(row.user_id, [
      ...(byRecipient.get(row.user_id) ?? []),
      row.role,
    ]);
  }

  for (const [recipientId, assignedRoles] of byRecipient) {
    const recipientEffective = effectiveRoles(assignedRoles);
    if (
      senderIsParent &&
      (recipientEffective.has(UserRole.PRINCIPAL) ||
        recipientEffective.has(UserRole.TVET_PRINCIPAL))
    ) {
      result.parentToPrincipal.push(recipientId);
    }
    if (!isRelationBoundIdentity(assignedRoles)) continue;
    const recipientIsEducator =
      recipientEffective.has(UserRole.TEACHER) ||
      recipientEffective.has(UserRole.HOD);
    if (senderIsParent && recipientIsEducator) {
      result.parentToEducator.push(recipientId);
    }
    if (senderIsEducator && recipientEffective.has(UserRole.PARENT)) {
      result.educatorToParent.push(recipientId);
    }
  }
  return result;
}

export function assertConversationMatrixAllows(verdict: CommSendVerdict): void {
  if (!verdict.allowed) {
    throw new ForbiddenException(
      'Your role is not permitted to send messages on the in_app channel',
    );
  }
  if (verdict.requiresApproval) {
    throw new ForbiddenException(
      'This communication requires approval before it can be dispatched',
    );
  }
}

interface DirectMessagePolicySettings {
  parents_can_message_teachers: boolean;
  parents_can_message_principal: boolean;
  teachers_can_message_parents: boolean;
}

export const conversationRelationshipsNeedPolicy = (
  targets: ConversationRelationshipTargets,
): boolean =>
  targets.parentToEducator.length > 0 ||
  targets.educatorToParent.length > 0 ||
  targets.parentToPrincipal.length > 0;

export function assertConversationTenantPolicy(
  settings: DirectMessagePolicySettings,
  targets: ConversationRelationshipTargets,
): void {
  if (
    targets.parentToEducator.length &&
    !settings.parents_can_message_teachers
  ) {
    throw new ForbiddenException(
      'Parent-to-teacher messaging is disabled by policy',
    );
  }
  if (
    targets.parentToPrincipal.length &&
    !settings.parents_can_message_principal
  ) {
    throw new ForbiddenException(
      'Parent-to-principal messaging is disabled by policy',
    );
  }
  if (
    targets.educatorToParent.length &&
    !settings.teachers_can_message_parents
  ) {
    throw new ForbiddenException(
      'Teacher-to-parent messaging is disabled by policy',
    );
  }
}

export async function claimConversationDailySlot(
  prisma: Pick<PrismaService, '$queryRaw'>,
  tenantId: string,
  senderId: string,
  limit: number,
): Promise<void> {
  let claimed = false;
  try {
    claimed = await claimCommDailySlot(prisma, {
      tenantId,
      userId: senderId,
      channel: 'in_app',
      limit,
    });
  } catch {
    throw new ServiceUnavailableException(
      'Unable to verify the communication daily limit',
    );
  }
  if (!claimed) {
    throw new HttpException(
      `Your daily in_app communication limit (${limit}) has been reached`,
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}
