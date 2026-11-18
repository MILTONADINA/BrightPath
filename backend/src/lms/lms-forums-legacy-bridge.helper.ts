import { Inject, Injectable } from '@nestjs/common';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { PrismaService } from '../prisma/prisma.service';
import type { LmsDiscussionForumCreateDto } from './dto/create-forum.dto';
import type { LmsDiscussionLegacyPostDto } from './dto/create-forum-post.dto';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from './lms-discussion-contribution.port';
import { LmsDiscussionReplyService } from './lms-discussion-reply.service';
import {
  LmsDiscussionTransitionEngine,
  type LmsTransitionView,
} from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  lmsNotFound,
} from './lms-discussion-unlocking.helper';

/**
 * The single disabled-operation refusal of feature 67. An operation the
 * approved release profile does not admit (or that a legacy body cannot
 * express) answers this before any domain write. TODAY it carries the
 * already-registered OPERATION.NOT_PERMITTED code; the target is
 * RELEASE.OPERATION.DISABLED (404, feature 53, decision O-53-4), and this is
 * the one swap point. The text carries no identifier.
 */
export function lmsFeature67OperationDisabled(): never {
  throw new DomainException(
    ErrorCode.OPERATION_NOT_PERMITTED,
    'This operation is not enabled.',
  );
}

/** Raw row of discussion_forums as returned by the legacy insert. */
export interface LmsLegacyForumRow {
  id: string;
  tenant_id: string;
  course_id: string | null;
  subject_id: string | null;
  class_id: string | null;
  title: string;
  description: string | null;
  created_by: string;
  is_locked: boolean;
  created_at: Date;
  updated_at: Date;
}

/**
 * Legacy forum insert, predicated on tenant AND leaf school. The row is
 * written only when the class exists in the caller's tenant and in the
 * school the route-authorizing role rows were bound to, inside the same
 * statement (INSERT ... SELECT), so a class re-pointed between the check and
 * the write writes nothing. `is_locked` is never client input: a new forum
 * starts unlocked and a lock is only the versioned lock transition.
 */
export async function insertLmsLegacyForum(
  prisma: PrismaService,
  scope: { tenantId: string; organizationId: string; actorId: string },
  dto: LmsDiscussionForumCreateDto,
): Promise<LmsLegacyForumRow | null> {
  const rows = await prisma.$queryRaw<LmsLegacyForumRow[]>`
    INSERT INTO discussion_forums
      (tenant_id, course_id, subject_id, class_id, title, description,
       created_by, is_locked, created_at, updated_at)
    SELECT ${scope.tenantId}::uuid, ${dto.course_id ?? null}::uuid,
           ${dto.subject_id ?? null}::uuid, c.id, ${dto.title},
           ${dto.description ?? null}, ${scope.actorId}::uuid, false,
           NOW(), NOW()
    FROM classes c
    WHERE c.id = ${dto.class_id}::uuid
      AND c.tenant_id = ${scope.tenantId}::uuid
      AND c.organization_id = ${scope.organizationId}::uuid
    RETURNING id, tenant_id, course_id, subject_id, class_id, title,
              description, created_by, is_locked, created_at, updated_at`;
  return rows[0] ?? null;
}

/**
 * Migrates the legacy POST /lms/forums/:forumId/posts onto the reply
 * transition (FR-011). The bridge only RESOLVES: it finds the parent in the
 * caller's capability schools, requires it to belong to the path forum and
 * hands the reply service the parent's thread. Every rule (current audience,
 * published thread, lock transition and legacy lock flag under the thread
 * row lock, block, parent in the same thread and school, quarantined parent,
 * safe text, idempotent receipt) is decided once, by the reply service; none
 * is repeated here. What the legacy body cannot express is refused with the
 * disabled-operation response before anything is read or written.
 */
@Injectable()
export class LmsForumsLegacyBridge {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
    private readonly replies: LmsDiscussionReplyService,
  ) {}

  async createPost(
    actor: LmsDiscussionActor,
    forumId: string,
    dto: LmsDiscussionLegacyPostDto,
  ): Promise<LmsTransitionView> {
    if (dto.attachments != null) lmsFeature67OperationDisabled();
    const parentId = dto.parent_post_id;
    const intentId = dto.intent_id;
    if (!parentId || !intentId) lmsFeature67OperationDisabled();
    const parent = await this.engine.run((tx) =>
      this.port.findContribution(
        tx,
        actor.tenantId,
        actor.organizationIds,
        parentId,
      ),
    );
    if (!parent) lmsNotFound();
    if (parent.forumId !== forumId) {
      throw new DomainException(
        ErrorCode.LMS_DISCUSSION_PARENT_INVALID,
        'The parent is not an open contribution of this thread.',
      );
    }
    return this.replies.reply(actor, parent.topicId, {
      intent_id: intentId,
      parent_id: parent.id,
      body: dto.content,
    });
  }
}
