import { Inject, Injectable } from '@nestjs/common';
import { LMS_DISCUSSION_CAPABILITY } from '../common/capabilities/lms-discussion.capabilities';
import type { LmsDiscussionLockDto } from './dto/lms-discussion-unlocking.dto';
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
  lmsInvalidTarget,
  lmsRequestDigest,
} from './lms-discussion-unlocking.helper';

/**
 * Lock and reopen one exact thread (FR-008). Both this transition and a reply
 * take the thread-root row lock, so no reply commits after a lock takes effect
 * (no exception is declared). Reopening needs the separate reopen capability.
 * Locking keeps every contribution readable; nothing is erased.
 */
@Injectable()
export class LmsDiscussionLockService {
  constructor(
    private readonly engine: LmsDiscussionTransitionEngine,
    @Inject(LMS_DISCUSSION_CONTRIBUTIONS)
    private readonly port: LmsDiscussionContributionPort,
  ) {}

  lock(actor: LmsDiscussionActor, topicId: string, dto: LmsDiscussionLockDto) {
    return this.threadTransition(actor, topicId, dto, 'lock');
  }

  reopen(
    actor: LmsDiscussionActor,
    topicId: string,
    dto: LmsDiscussionLockDto,
  ) {
    return this.threadTransition(actor, topicId, dto, 'unlock');
  }

  private threadTransition(
    actor: LmsDiscussionActor,
    topicId: string,
    dto: LmsDiscussionLockDto,
    operation: 'lock' | 'unlock',
  ): Promise<LmsTransitionView> {
    const digest = lmsRequestDigest(operation, { topicId, ...dto });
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
      await this.port.lockThread(tx, actor.tenantId, topic.id);
      const state = await this.engine.latest(
        tx,
        actor.tenantId,
        topic.organizationId,
        'topic',
        topic.id,
        ['lock', 'unlock'],
      );
      const locked = state?.operation === 'lock';
      if ((operation === 'lock') === locked) lmsInvalidTarget();
      await this.engine.assertBase(
        tx,
        actor.tenantId,
        topic.organizationId,
        'topic',
        topic.id,
        dto.base_version,
      );
      const row = await this.engine.append(tx, {
        tenantId: actor.tenantId,
        organizationId: topic.organizationId,
        operation,
        objectKind: 'topic',
        objectId: topic.id,
        scopeRef: topic.forumId,
        baseVersion: dto.base_version,
        stateChanging: true,
        actorId: actor.actorId,
        capability:
          operation === 'lock'
            ? LMS_DISCUSSION_CAPABILITY.LOCK
            : LMS_DISCUSSION_CAPABILITY.REOPEN,
        reason: dto.reason,
        evidenceRef: dto.evidence_ref ?? null,
        outcome: {},
        intentId: dto.intent_id,
        requestDigest: digest,
      });
      return lmsTransitionView(row);
    });
  }
}
