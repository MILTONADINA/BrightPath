import { Inject, Injectable } from '@nestjs/common';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import { DomainException } from '../common/errors/domain.exception';
import { ErrorCode } from '../common/errors/error-codes';
import type { LmsDiscussionReplyDto } from './dto/lms-discussion-unlocking.dto';
import {
  LMS_DISCUSSION_CONTRIBUTIONS,
  type LmsDiscussionContributionPort,
} from './lms-discussion-contribution.port';
import { lmsContributionForAudience } from './lms-discussion-policy.helper';
import {
  LmsDiscussionTransitionEngine,
  type LmsTransitionView,
  lmsTransitionView,
} from './lms-discussion-transition.engine';
import {
  type LmsDiscussionActor,
  assertLmsSafeText,
  lmsInvalidTarget,
  lmsNotFound,
  lmsRequestDigest,
  lmsThreadLocked,
} from './lms-discussion-unlocking.helper';

function parentInvalid(): never {
  throw new DomainException(
    ErrorCode.LMS_DISCUSSION_PARENT_INVALID,
    'The parent is not an open contribution of this thread.',
  );
}

/**
 * Reply (FR-011, US-67.2). A reply needs only
 * the reply capability and a current audience relationship, never a
 * moderation capability. It takes the thread-root row lock before reading the
 * lock state, so a reply racing a lock either commits before the lock or is
 * refused with THREAD_LOCKED, never silently dropped. A parent in another
 * thread or school, a quarantined parent, a draft thread or a block on the
 * replier all deny before anything is written.
 */
@Injectable()
export class LmsDiscussionReplyService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  reply(
    actor: LmsDiscussionActor,
    topicId: string,
    dto: LmsDiscussionReplyDto,
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest('reply', { topicId, ...dto });
    return this.engine.run(async (tx) => {
      const prior = await this.engine.replay(
        tx,
        actor.tenantId,
        dto.intent_id,
        digest,
      );
      if (prior) return lmsTransitionView(prior);
      const topic = await lmsContributionForAudience(
        this.port,
        tx,
        actor,
        topicId,
      );
      if (topic.id !== topic.topicId) lmsInvalidTarget();
      const org = topic.organizationId;
      const pub = await this.engine.latest(
        tx,
        actor.tenantId,
        org,
        'topic',
        topic.id,
        ['draft', 'publish'],
      );
      if (pub?.operation === 'draft') lmsNotFound();
      await this.port.lockThread(tx, actor.tenantId, topic.id);
      const lock = await this.engine.latest(
        tx,
        actor.tenantId,
        org,
        'topic',
        topic.id,
        ['lock', 'unlock'],
      );
      if (topic.forumLocked || lock?.operation === 'lock') lmsThreadLocked();
      const blocked = await tx.lms_discussion_transitions.findFirst({
        where: {
          tenant_id: actor.tenantId,
          organization_id: org,
          operation: 'block',
          object_kind: 'participant',
          object_id: actor.actorId,
          scope_ref: topic.id,
        },
        select: { id: true },
      });
      if (blocked) {
        throw new DomainException(
          ErrorCode.LMS_DISCUSSION_PARTICIPANT_BLOCKED,
          'Replies from this participant are blocked in this thread.',
        );
      }
      const parentId = dto.parent_id ?? topic.id;
      if (parentId !== topic.id) {
        const parent = await this.port.findContribution(
          tx,
          actor.tenantId,
          [org],
          parentId,
        );
        if (!parent || parent.topicId !== topic.id) parentInvalid();
      }
      const quarantined = await this.engine.latest(
        tx,
        actor.tenantId,
        org,
        'contribution',
        parentId,
        ['quarantine'],
      );
      if (quarantined) parentInvalid();
      const body = assertLmsSafeText(dto.body);
      const id = await this.port.insertContribution(tx, {
        tenantId: actor.tenantId,
        forumId: topic.forumId,
        parentId,
        authorId: actor.actorId,
        body,
      });
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: org,
        operation: 'reply',
        objectKind: 'contribution',
        objectId: id,
        scopeRef: topic.id,
        baseVersion: 0,
        stateChanging: true,
        actorId: actor.actorId,
        capability: LMS_DISCUSSION_CAPABILITY.REPLY,
        reason: null,
        evidenceRef: null,
        outcome: { parent_id: parentId },
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      return lmsTransitionView(row);
    });
  }
}
