import { NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type {
  LmsForumCapability,
  LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import {
  FORUM_COUNTER_BOUND,
  audienceRelationshipVersion as policyAudienceVersion,
  decideForumCapability,
  forumContributionGate,
} from '../common/graph-lms-forum-model-policy-helper';
import { PrismaService } from '../prisma/prisma.service';
import {
  FORUM_COLUMNS,
  forumNotFound,
  requireForumSchool,
  type LmsForumActor,
  type LmsForumRow,
} from './lms-forum-lifecycle.rows';

/** Declared bound of the derived telemetry counters (US-68.2; D2 policy). */
export const COUNTER_BOUND = FORUM_COUNTER_BOUND;
/** One counted view per principal and topic per window (spec 68). */
export const VIEW_DEDUPE_MINUTES = 10;

type Db = PrismaService | Prisma.TransactionClient;

/**
 * School predicate for typed queries: the caller's scoped schools, or every
 * school of the tenant for a tenant-wide grant. Always paired with tenant_id.
 */
export function schoolWhere(
  actor: LmsForumActor,
): { in: string[] } | undefined {
  return actor.roleScope.tenantWide
    ? undefined
    : { in: actor.roleScope.organizationIds };
}

export interface ScopedForum {
  forum: LmsForumRow;
  organizationId: string;
  roles: string[];
}

/**
 * The forum a topic/reply operation runs in. Foreign, cross-school and
 * pre-active forums the caller did not author answer the uniform 404; any
 * other non-active forum refuses with FORUM_NOT_ACTIVE (no content echoed).
 */
export async function loadActiveForum(
  prisma: Db,
  actor: LmsForumActor,
  forumId: string,
): Promise<ScopedForum> {
  const [forum] = await prisma.$queryRaw<LmsForumRow[]>`
    SELECT ${FORUM_COLUMNS} FROM discussion_forums
    WHERE id = ${forumId}::uuid AND tenant_id = ${actor.tenantId}::uuid
      AND organization_id IS NOT NULL
    LIMIT 1`;
  if (!forum) return forumNotFound();
  const roles = requireForumSchool(actor, forum.organization_id);
  const gate = forumContributionGate({
    lifecycle_state: forum.lifecycle_state,
    isAuthor: forum.created_by === actor.actorId,
    holdsDraftRead: false,
  });
  if (!gate.ok) {
    if (gate.refusal !== 'FORUM_NOT_ACTIVE') return forumNotFound();
    throw new DomainException(
      ErrorCode.FORUM_NOT_ACTIVE,
      'The forum is not active',
    );
  }
  return { forum, organizationId: forum.organization_id as string, roles };
}

/** 403 with a typed code unless one effective role is granted the capability. */
export function requireCapability(
  grants: LmsForumCapabilityGrants,
  capability: LmsForumCapability,
  roles: readonly string[],
): void {
  if (!decideForumCapability(grants, capability, roles).ok) {
    throw new DomainException(
      ErrorCode.CAPABILITY_REQUIRED,
      'This action needs a capability the caller does not hold',
      { capability },
    );
  }
}

/**
 * Server-derived audience relationship version bound at creation (D2 policy):
 * the caller's school-effective roles and the forum anchor as observed now.
 * Provenance only; every later read recomputes the current relationship.
 */
export function audienceRelationshipVersion(
  roles: readonly string[],
  forum: LmsForumRow,
): string {
  return policyAudienceVersion({ effectiveRoles: roles, forum });
}

export function intentReused(): never {
  throw new DomainException(
    ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
    'intent_id was already used for a different request',
  );
}

export function versionConflict(): never {
  throw new DomainException(
    ErrorCode.FORUM_VERSION_CONFLICT,
    'The record changed since base_version; reload and retry',
  );
}

export function topicNotFound(): never {
  throw new NotFoundException('Not found');
}
