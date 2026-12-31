import { Injectable } from '@nestjs/common';
import { holdsCapability } from '../auth/role-grants/school-capability-holding.helper';
import { UserRole } from '../auth/roles.decorator';
import { resolveActorRoleRows } from '../common/organization-scope.helper';
import { PrismaService } from '../prisma/prisma.service';
import { canonicalAssignedRoles } from './conversation-send-policy.helper';

/**
 * features/feature-31 FR-029 rule 1: a group is created and managed only under
 * the stored named school grant `communication.group.manage` for its school.
 * A person whose role rows are only learner or guardian holds it never.
 */
export const CONVERSATION_GROUP_MANAGE_GRANTS = Symbol(
  'CONVERSATION_GROUP_MANAGE_GRANTS',
);

export interface ConversationGroupManageRequest {
  tenantId: string;
  /** The group's school; a grant for another school does not apply. */
  organizationId: string;
  actorId: string;
}

export interface ConversationGroupManageGrantSource {
  isGranted(request: ConversationGroupManageRequest): Promise<boolean>;
}

export class DenyAllConversationGroupManageGrants implements ConversationGroupManageGrantSource {
  isGranted(): Promise<boolean> {
    return Promise.resolve(false);
  }
}

const NEVER_MANAGES: ReadonlySet<string> = new Set([
  UserRole.STUDENT,
  UserRole.PARENT,
]);

@Injectable()
export class StoredConversationGroupManageGrants implements ConversationGroupManageGrantSource {
  constructor(private readonly prisma: PrismaService) {}

  async isGranted(request: ConversationGroupManageRequest): Promise<boolean> {
    const { tenantId, organizationId, actorId } = request;
    const rows = await resolveActorRoleRows(this.prisma, tenantId, actorId);
    const roles = canonicalAssignedRoles(rows.map((row) => row.role));
    if (roles.length > 0 && roles.every((role) => NEVER_MANAGES.has(role))) {
      return false;
    }
    return holdsCapability(
      tenantId,
      organizationId,
      'communication.group.manage',
      actorId,
      new Date(),
      this.prisma,
    );
  }
}
