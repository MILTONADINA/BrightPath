import { DomainException } from '../common/errors/domain.exception';
import { evaluateForumAnchor } from '../common/graph-lms-forum-model-policy-helper';
import { ErrorCode } from '../common/errors/error-codes';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsForumCreateDto } from './dto/lms-forum-lifecycle.dto';
import { forumEffectDigest } from './lms-forum-lifecycle.helper';
import {
  FORUM_COLUMNS,
  forumLifecycleView,
  forumNotFound,
  requireForumSchool,
  type LmsForumActor,
  type LmsForumRow,
} from './lms-forum-lifecycle.rows';

const ANCHOR_MESSAGE: Record<string, string> = {
  ANCHOR_MISSING:
    'A forum needs exactly one anchor: a course offering or a class',
  ANCHOR_AMBIGUOUS:
    'A forum needs exactly one anchor: a course offering or a class',
  ANCHOR_NOT_ENABLED:
    'Course-offering anchors are not enabled; anchor the forum to a class',
};

/**
 * Exactly one anchor (structural failure is 400, INV-AUTHZ-025), decided by
 * the D2 policy helper. The leaf school is then re-derived from the class,
 * never from the caller (ADR-006). A course offering carries no school link
 * in the schema, so offering-anchored creation stays DISABLED (refused before
 * any read) until offerings gain a leaf school (O-68-OFFERING-SCHOOL).
 */
async function anchorSchool(
  prisma: PrismaService,
  actor: LmsForumActor,
  dto: LmsForumCreateDto,
): Promise<string> {
  const anchor = evaluateForumAnchor(dto);
  if (!anchor.ok) {
    throw new DomainException(
      ErrorCode.FORUM_ANCHOR_INVALID,
      ANCHOR_MESSAGE[anchor.refusal],
    );
  }
  const klass = await prisma.classes.findFirst({
    where: { id: anchor.value.id, tenant_id: actor.tenantId },
    select: { organization_id: true },
  });
  return klass?.organization_id ?? forumNotFound();
}

function replayOrRefuse(row: LmsForumRow, digest: string) {
  if (row.create_effect_digest !== digest) {
    throw new DomainException(
      ErrorCode.IDEMPOTENCY_KEY_REUSED_WITH_DIFFERENT_REQUEST,
      'intent_id was already used for a different forum request',
    );
  }
  return forumLifecycleView(row);
}

/** POST /lms/forums: always inserts a draft plus its create transition. */
export async function createDraftForum(
  prisma: PrismaService,
  actor: LmsForumActor,
  dto: LmsForumCreateDto,
) {
  const organizationId = await anchorSchool(prisma, actor, dto);
  const roles = requireForumSchool(actor, organizationId);
  const digest = forumEffectDigest({
    title: dto.title,
    description: dto.description,
    course_offering_id: dto.course_offering_id,
    class_id: dto.class_id,
  });
  const find = () =>
    prisma.$queryRaw<LmsForumRow[]>`
      SELECT ${FORUM_COLUMNS} FROM discussion_forums
      WHERE tenant_id = ${actor.tenantId}::uuid
        AND organization_id = ${organizationId}::uuid
        AND create_intent_id = ${dto.intent_id}
      LIMIT 1`;
  const [existing] = await find();
  if (existing) return replayOrRefuse(existing, digest);
  const created = await prisma.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<LmsForumRow[]>`
      INSERT INTO discussion_forums
        (tenant_id, organization_id, course_offering_id, class_id, title,
         description, created_by, lifecycle_state, lifecycle_version,
         create_intent_id, create_effect_digest, created_at, updated_at)
      VALUES
        (${actor.tenantId}::uuid, ${organizationId}::uuid,
         ${dto.course_offering_id ?? null}::uuid, ${dto.class_id ?? null}::uuid,
         ${dto.title}, ${dto.description ?? null}, ${actor.actorId}::uuid,
         'draft', 1, ${dto.intent_id}, ${digest}, NOW(), NOW())
      ON CONFLICT DO NOTHING
      RETURNING ${FORUM_COLUMNS}`;
    if (!rows.length) return null;
    await tx.$executeRaw`
      INSERT INTO lms_forum_transitions
        (tenant_id, organization_id, forum_id, transition, from_state, to_state,
         base_version, new_version, reason, actor_id, authority, authority_roles,
         intent_id, effect_digest)
      VALUES
        (${actor.tenantId}::uuid, ${organizationId}::uuid, ${rows[0].id}::uuid,
         'create', NULL, 'draft', 0, 1, 'created as draft',
         ${actor.actorId}::uuid, 'route_role', ${roles}::text[],
         ${dto.intent_id}, ${digest})`;
    return rows[0];
  });
  if (created) return forumLifecycleView(created);
  const [raced] = await find();
  if (!raced) return forumNotFound();
  return replayOrRefuse(raced, digest);
}
