import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import {
  LMS_FORUM_CAPABILITY,
  roleHoldsForumCapability,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import { forumRecordVisibility } from '../common/graph-lms-forum-model-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsForumTransitionDto } from './dto/lms-forum-lifecycle.dto';
import {
  TRANSITION_CAPABILITY,
  forumEffectDigest,
  nextForumState,
  type ForumTransition,
} from './lms-forum-lifecycle.helper';
import {
  FORUM_COLUMNS,
  forumLifecycleView,
  forumNotFound,
  requireForumSchool,
  type LmsForumActor,
  type LmsForumRow,
} from './lms-forum-lifecycle.rows';

/**
 * Apply one attributable lifecycle transition. Order: scope (404) -> draft
 * visibility (404) -> capability (403) -> replay -> state (409) -> base
 * version (409) -> compare-and-set write with its transition row.
 */
export async function applyForumTransition(
  prisma: PrismaService,
  grants: LmsForumCapabilityGrants,
  actor: LmsForumActor,
  transition: ForumTransition,
  forumId: string,
  dto: LmsForumTransitionDto,
) {
  const [forum] = await prisma.$queryRaw<LmsForumRow[]>`
    SELECT ${FORUM_COLUMNS} FROM discussion_forums
    WHERE id = ${forumId}::uuid AND tenant_id = ${actor.tenantId}::uuid
      AND organization_id IS NOT NULL
    LIMIT 1`;
  if (!forum) return forumNotFound();
  const roles = requireForumSchool(actor, forum.organization_id);
  const capability = TRANSITION_CAPABILITY[transition];
  const holds = roleHoldsForumCapability(grants, capability, roles);
  const visible = forumRecordVisibility({
    lifecycle_state: forum.lifecycle_state,
    isAuthor: forum.created_by === actor.actorId,
    holdsDraftRead:
      holds ||
      roleHoldsForumCapability(grants, LMS_FORUM_CAPABILITY.READ_DRAFTS, roles),
  });
  if (!visible.ok) return forumNotFound();
  if (!holds) {
    throw new DomainException(
      ErrorCode.CAPABILITY_REQUIRED,
      'This transition needs a capability the caller does not hold',
      { capability },
    );
  }
  const digest = forumEffectDigest({
    operation: transition,
    forum_id: forumId,
    base_version: dto.base_version,
    reason: dto.reason,
  });
  const [prior] = await prisma.$queryRaw<{ effect_digest: string }[]>`
    SELECT effect_digest FROM lms_forum_transitions
    WHERE tenant_id = ${actor.tenantId}::uuid AND forum_id = ${forumId}::uuid
      AND intent_id = ${dto.intent_id}
    LIMIT 1`;
  if (prior) {
    if (prior.effect_digest !== digest) {
      throw new DomainException(
        ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
        'intent_id was already used for a different request',
      );
    }
    return forumLifecycleView(forum);
  }
  const to = nextForumState(transition, forum.lifecycle_state);
  if (!to) {
    throw new DomainException(
      ErrorCode.FORUM_TRANSITION_INVALID,
      `Cannot ${transition} a forum that is ${forum.lifecycle_state}`,
    );
  }
  if (forum.lifecycle_version !== dto.base_version) conflict();
  const updated = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<LmsForumRow[]>`
      UPDATE discussion_forums
      SET lifecycle_state = ${to}, lifecycle_version = lifecycle_version + 1,
          updated_at = NOW()
      WHERE id = ${forumId}::uuid AND tenant_id = ${actor.tenantId}::uuid
        AND organization_id = ${forum.organization_id}::uuid
        AND lifecycle_version = ${dto.base_version}
        AND lifecycle_state = ${forum.lifecycle_state}
      RETURNING ${FORUM_COLUMNS}`;
    if (!rows.length) return null;
    await tx.$executeRaw`
      INSERT INTO lms_forum_transitions
        (tenant_id, organization_id, forum_id, transition, from_state, to_state,
         base_version, new_version, reason, actor_id, authority, authority_roles,
         intent_id, effect_digest)
      VALUES
        (${actor.tenantId}::uuid, ${forum.organization_id}::uuid,
         ${forumId}::uuid, ${transition}, ${forum.lifecycle_state}, ${to},
         ${dto.base_version}, ${dto.base_version + 1}, ${dto.reason},
         ${actor.actorId}::uuid, ${capability}, ${roles}::text[],
         ${dto.intent_id}, ${digest})`;
    return rows[0];
  });
  return updated ? forumLifecycleView(updated) : conflict();
}

function conflict(): never {
  throw new DomainException(
    ErrorCode.FORUM_VERSION_CONFLICT,
    'The forum changed since base_version; reload and retry',
  );
}
