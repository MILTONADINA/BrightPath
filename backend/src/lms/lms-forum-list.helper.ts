import { BadRequestException } from '@nestjs/common';
import {
  LMS_FORUM_CAPABILITY,
  roleHoldsForumCapability,
  type LmsForumCapabilityGrants,
} from '../common/capabilities/lms-forum.capabilities';
import { PrismaService } from '../prisma/prisma.service';
import type { LmsForumListQueryDto } from './dto/lms-forum-lifecycle.dto';
import {
  FORUM_COLUMNS,
  forumEffectiveRoles,
  forumLifecycleView,
  type LmsForumActor,
  type LmsForumRow,
} from './lms-forum-lifecycle.rows';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

function holdsDraftRead(
  grants: LmsForumCapabilityGrants,
  roles: readonly string[],
): boolean {
  return (
    roleHoldsForumCapability(grants, LMS_FORUM_CAPABILITY.READ_DRAFTS, roles) ||
    roleHoldsForumCapability(grants, LMS_FORUM_CAPABILITY.REVIEW, roles)
  );
}

function decodeCursor(cursor?: string): { t: string; i: string } | null {
  if (!cursor) return null;
  try {
    const parsed = JSON.parse(Buffer.from(cursor, 'base64url').toString());
    if (typeof parsed.t === 'string' && typeof parsed.i === 'string') {
      if (!Number.isNaN(Date.parse(parsed.t))) return parsed;
    }
  } catch {
    /* fall through to the typed refusal below */
  }
  throw new BadRequestException('Invalid cursor');
}

/**
 * GET /lms/forums: only active forums are discoverable. Pre-active forums are
 * visible to their author and to holders of the review/draft-read capability in
 * that school. Every query carries tenant and school predicates.
 */
export async function listLmsForums(
  prisma: PrismaService,
  grants: LmsForumCapabilityGrants,
  actor: LmsForumActor,
  query: LmsForumListQueryDto,
) {
  const limit = Math.min(query.limit ?? DEFAULT_LIMIT, MAX_LIMIT);
  const cursor = decodeCursor(query.cursor);
  const { tenantWide, organizationIds } = actor.roleScope;
  const draftSchools = organizationIds.filter((org) =>
    holdsDraftRead(grants, forumEffectiveRoles(actor, org)),
  );
  const tenantDrafts =
    tenantWide && holdsDraftRead(grants, forumEffectiveRoles(actor, null));
  const rows = await prisma.$queryRaw<LmsForumRow[]>`
    SELECT ${FORUM_COLUMNS} FROM discussion_forums
    WHERE tenant_id = ${actor.tenantId}::uuid
      AND organization_id IS NOT NULL
      AND (${tenantWide}::boolean
           OR organization_id = ANY(${organizationIds}::uuid[]))
      AND (lifecycle_state = 'active'
           OR (lifecycle_state IN ('draft', 'reviewed')
               AND (created_by = ${actor.actorId}::uuid
                    OR ${tenantDrafts}::boolean
                    OR organization_id = ANY(${draftSchools}::uuid[]))))
      AND (${cursor?.t ?? null}::timestamptz IS NULL
           OR (created_at, id) < (${cursor?.t ?? null}::timestamptz,
                                  ${cursor?.i ?? null}::uuid))
    ORDER BY created_at DESC, id DESC
    LIMIT ${limit + 1}`;
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  const next =
    rows.length > limit && last
      ? Buffer.from(
          JSON.stringify({ t: last.created_at.toISOString(), i: last.id }),
        ).toString('base64url')
      : null;
  return { items: page.map(forumLifecycleView), next_cursor: next };
}
