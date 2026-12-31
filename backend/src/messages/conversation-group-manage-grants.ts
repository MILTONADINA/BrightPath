/**
 * features/feature-31 FR-029 rule 1: who, besides the creator, holds the
 * group-manage operation for a school. No grant source is decided, so the bound
 * provider gives nothing and the staff path refuses. This admits no capability
 * and no role: a future grant source replaces the provider.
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
